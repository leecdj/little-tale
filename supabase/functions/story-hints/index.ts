import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { handleCors } from "../_shared/cors.ts";
import { errorResponse, successResponse } from "../_shared/response.ts";
import { fetchWithRetry } from "../_shared/fetchWithRetry.ts";
import {
  jsonBadRequest,
  responseFromZodError,
  storyHintsBodySchema,
} from "../_shared/validateRequestBody.ts";
import { guardPaidCall, CHAT_LLM_LIMITS_DEFAULT } from "../_shared/rateLimit.ts";
import {
  DEFAULT_GUIDED_QUESTION_COUNT,
  getChatPhase,
  getChatPhaseInfo,
  type ChatPhase,
} from "../_shared/types.ts";
import { buildStaticHintsSystemBase, buildCreativeHintGuide, buildHintCallbackGuide } from "../_shared/prompts/index.ts";
import { clipHint } from "../_shared/hintFormatting.ts";
import {
  buildDeterministicStoryMemory,
  renderStoryMemoryForPrompt,
} from "../_shared/storyMemory.ts";
import { isDialogueEnrichmentEnabled, isCompanionChatEnabled } from "../_shared/featureFlags.ts";
import { buildRecallCausalityGuide, buildHintAlignmentGuide } from "../_shared/dialogueContext.ts";
import { buildThemeAnchorGuide } from "../_shared/themePalette.ts";
import { classifyQuestionForm, formHintTemplate, formFallback } from "../_shared/questionForms.ts";
import { sanitizeHints } from "../_shared/hintSanitizer.ts";
import {
  detectAnswerEndingType,
  type AnswerEndingType,
} from "../_shared/answerAnalysis.ts";
import { buildCompanionHintGuide, phaseLocalIndex } from "../_shared/companionChat.ts";
import { resolveStoryLevel } from "../_shared/storyLevelPolicy.ts";

type HintType = "direction" | "answer";

/**
 * 질문 본문은 보통 2~3문장(앞은 장면·공감, 마지막만 묻는 문장).
 * 힌트 2개는 반드시 "마지막 문장"에 대응해야 하므로 분리한다.
 */
function extractAnswerTargetSentence(fullQuestion: string): {
  preamble: string;
  answerTarget: string;
} {
  const normalized = String(fullQuestion ?? "")
    .replace(/\r\n/g, "\n")
    .replace(/\n+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!normalized) return { preamble: "", answerTarget: "" };

  const chunks = normalized
    .split(/(?<=[.!?。！？…])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  if (chunks.length <= 1) {
    return { preamble: "", answerTarget: normalized };
  }

  const answerTarget = chunks[chunks.length - 1]!;
  const preamble = chunks.slice(0, -1).join(" ");
  return { preamble, answerTarget };
}

/** 모델 분류 실패 시 — ★ 타깃 문장만 보고 보조 판정 */
function guessHintTypeFromTarget(target: string): HintType {
  const t = target.replace(/\s+/g, " ").trim();
  if (!t) return "answer";

  if (
    /할까|갈까|볼까|할래\?|할래$|어떻게\s*해|어디로\s*갈|먼저\s*뭘|뭐부터|어느\s*쪽으로|선택해|정할래|다음엔\s*뭘|이어서\s*뭘|어떻게\s*할래|무엇을\s*할|뭘\s*할/i.test(
      t,
    )
  ) {
    return "direction";
  }

  if (
    /어떤\s*색|뭐가\s*있|누가\s*있|뭐\s*발견|어떻게\s*생겼|어떤\s*모습|이름이\s*뭐|뭐\s*였어|뭐\s*였지|기분이\s*어때|보여|들려|냄새|어떤\s*소리|어떤\s*느낌/i.test(
      t,
    )
  ) {
    return "answer";
  }

  if (/어떻게\s*느껴|어떤\s*기분|어떤\s*생각/.test(t)) return "answer";

  return "answer";
}

/** 모델이 ```json ... ``` 또는 앞뒤 잡담을 붙인 경우 */
function stripMarkdownFence(s: string): string {
  let t = s.trim();
  const fenced = /^```(?:json)?\s*\n?([\s\S]*?)\n?```/im.exec(t);
  if (fenced?.[1]) t = fenced[1].trim();
  return t;
}

function extractJsonSlice(s: string): string {
  const t = stripMarkdownFence(s);
  const arrStart = t.indexOf("[");
  const objStart = t.indexOf("{");
  if (arrStart >= 0 && (objStart < 0 || arrStart < objStart)) {
    const end = t.lastIndexOf("]");
    if (end > arrStart) return t.slice(arrStart, end + 1);
  }
  if (objStart >= 0) {
    const end = t.lastIndexOf("}");
    if (end > objStart) return t.slice(objStart, end + 1);
  }
  return t.trim();
}

function isMetaHintString(s: string): boolean {
  const u = s.trim();
  if (!u) return true;
  if (/^```/.test(u)) return true;
  if (/^json$/i.test(u)) return true;
  if (/^\[\s*"/.test(u) && u.includes("]")) return true;
  return false;
}

/** 조사/절 미완으로 끝나는 조각 문장 제거 (버튼 품질) */
const INCOMPLETE_ENDINGS_DESC = [
  "에서",
  "으로",
  "에게",
  "한테",
  "까지",
  "부터",
  "처럼",
  "만큼",
  "에",
  "로",
  "를",
  "을",
  "이",
  "가",
  "은",
  "는",
  "와",
  "과",
  "도",
  "만",
];

function endsWithIncompleteFragment(s: string): boolean {
  const t = s.trim();
  return INCOMPLETE_ENDINGS_DESC.some((e) => t.endsWith(e));
}

function flattenHintEntry(s: string): string[] {
  const t = s.trim();
  if (/^\[[\s\S]*\]$/.test(t)) {
    try {
      const inner = JSON.parse(t);
      if (Array.isArray(inner)) {
        return inner.map((x) => String(x).trim()).filter(Boolean);
      }
    } catch {
      /* ignore */
    }
  }
  return isMetaHintString(t) ? [] : [t];
}

function parseHintTypeFromUnknown(v: unknown): HintType | null {
  if (v === "direction" || v === "answer") return v;
  if (typeof v === "string") {
    const x = v.trim().toLowerCase();
    if (x === "direction" || x === "answer") return x;
  }
  return null;
}

/**
 * JSON 슬라이스 + 레거시 배열/hint1·2 + hintType 추출
 */
function extractHintsAndTypeFromSlice(
  slice: string,
  hintsRawLines: string,
): { rawHints: string[]; hintType: HintType | null } {
  let hintType: HintType | null = null;
  const out: string[] = [];

  try {
    const parsed = JSON.parse(slice);
    if (Array.isArray(parsed)) {
      for (const v of parsed) {
        out.push(...flattenHintEntry(String(v)));
      }
    } else if (parsed && typeof parsed === "object") {
      const o = parsed as Record<string, unknown>;
      hintType = parseHintTypeFromUnknown(o.hintType);
      if (Array.isArray(o.hints)) {
        for (const v of o.hints) {
          out.push(...flattenHintEntry(String(v)));
        }
      } else {
        const h1 = o.hint1;
        const h2 = o.hint2;
        if (typeof h1 === "string") out.push(...flattenHintEntry(h1));
        if (typeof h2 === "string") out.push(...flattenHintEntry(h2));
      }
    }
  } catch {
    const lines = hintsRawLines
      .split("\n")
      .map((line: string) =>
        line
          .replace(/^\d+\.\s*["']?/, "")
          .replace(/["']$/, "")
          .trim(),
      )
      .filter((line: string) => line.length > 0 && !isMetaHintString(line));
    for (const line of lines) {
      out.push(...flattenHintEntry(line));
    }
  }

  return { rawHints: out, hintType };
}

function finalizeHintList(
  rawHints: string[],
  isSprout: boolean,
  cap?: number,
): string[] {
  const cleaned = rawHints
    .map((h) => clipHint(h, isSprout, cap))
    .filter(
      (h) =>
        h.length >= 2 &&
        !isMetaHintString(h) &&
        !endsWithIncompleteFragment(h),
    );

  const seen = new Set<string>();
  const unique: string[] = [];
  for (const h of cleaned) {
    const k = h.toLowerCase();
    if (seen.has(k)) continue;
    seen.add(k);
    unique.push(h);
    if (unique.length >= 2) break;
  }
  return unique;
}

function parseHintsFromModelContent(
  hintsRaw: string,
  isSprout: boolean,
  targetForHints: string,
  opts?: { cap?: number; formFallback?: [string, string] },
): { hintsList: string[]; hintType: HintType } {
  const cap = opts?.cap;
  const slice = extractJsonSlice(hintsRaw);
  const { rawHints, hintType: modelType } = extractHintsAndTypeFromSlice(slice, hintsRaw);
  let hintType: HintType = modelType ?? guessHintTypeFromTarget(targetForHints);
  let hintsList = finalizeHintList(rawHints, isSprout, cap);

  if (hintsList.length < 2) {
    hintType = modelType ?? guessHintTypeFromTarget(targetForHints);
    // enrichment면 질문 형식에 맞는 폴백 문장, 아니면 기존 binary 폴백쌍.
    const fallbackRaw = opts?.formFallback ??
      (hintType === "direction"
        ? isSprout
          ? ["가까이 가봐", "멀리서 지켜봐"]
          : ["가까이 다가가봐", "먼저 주변 살펴봐"]
        : isSprout
          ? ["파란 꽃이야", "작은 토끼야"]
          : ["빛나는 꽃이야", "귀여운 동물이야"]);
    hintsList = finalizeHintList([...fallbackRaw], isSprout, cap);
  }

  return { hintsList: hintsList.slice(0, 2), hintType };
}

function fallbackPair(isSprout: boolean, hintType: HintType): [string, string] {
  if (isSprout) {
    return hintType === "direction"
      ? ["가까이 가봐", "멀리서 지켜봐"]
      : ["파란 꽃이야", "작은 토끼야"];
  }
  return hintType === "direction"
    ? ["가까이 다가가봐", "먼저 주변 살펴봐"]
    : ["빛나는 꽃이야", "귀여운 동물이야"];
}

function getPhaseHintToneGuide(phase: ChatPhase, isSprout: boolean): string {
  const guides: Record<ChatPhase, string> = {
    A: `톤: 캐릭터·세계 안전한 출발. 갈등·위험 도입 금지.
좋은 hint 예: ${isSprout ? '"엄마 손 잡고 가볼래" / "친구 부르며 출발할래"' : '"천천히 발걸음 옮겨볼래" / "주변을 살펴볼래"'}`,
    B: `톤: 평범한 일상·작은 소망 도입. 갑작스러운 큰 변화 X.
좋은 hint 예: ${isSprout ? '"꽃밭에서 놀래" / "친구 만나러 갈래"' : '"좋아하는 곳으로 가볼래" / "오늘 무엇을 해볼까 고민할래"'}`,
    C: `톤: 새 발견·만남·예상치 못한 사건. 변화 시작.
좋은 hint 예: ${isSprout ? '"신비한 빛 따라갈래" / "조심스럽게 다가갈래"' : '"신호를 따라가볼래" / "잠깐 숨어서 살펴볼래"'}`,
    D: `톤: 작은 시련·선택·망설임. 단, 무겁지 않게 (4-8세 부담 X).
좋은 hint 예: ${isSprout ? '"용기 내볼래" / "도움 구해볼래"' : '"마음 단단히 먹어볼래" / "다른 방법 찾아볼래"'}`,
    E: `톤: 큰 선택·용기·마음 변화. 절정 단계.
좋은 hint 예: ${isSprout ? '"마음 다잡고 도전할래" / "솔직하게 말해볼래"' : '"진심을 보여줄래" / "끝까지 해볼래"'}
**중요: 새 갈등 추가 금지** (이미 클라이맥스).`,
    F: `톤: 따뜻한 정리·안심·마무리.
좋은 hint 예: ${isSprout ? '"고맙다고 말할래" / "오늘 추억 그릴래"' : '"마음 깊이 새겨볼래" / "함께한 시간 기억할래"'}
**중요: 새 갈등·위험·새 모험 절대 금지** (이야기 끝나가는 중).`,
  };
  return guides[phase];
}

function getEndingHintToneGuide(endingType: AnswerEndingType): string {
  const guides: Partial<Record<AnswerEndingType, string>> = {
    imperative: `직전 답이 행동 명령형 ('~봐'). 다음 hint는 행동 결과 반영 또는 다음 행동 제안.
예: 답 "숲으로 가봐" → hint "더 깊이 들어가볼래" / "잠깐 멈춰볼래"`,
    descriptive: `직전 답이 묘사·식별형 ('~이야'). 다음 hint는 발견 후 행동 또는 묘사 확장.
예: 답 "노란 꽃이야" → hint "꽃을 따라가볼래" / "향기 맡아볼래"`,
    suggestive: `직전 답이 제안·결심형 ('~할래'). 다음 hint는 제안 구체화 또는 함께할 방법.
예: 답 "친구 부를래" → hint "큰 소리로 불러볼래" / "신호 보내볼래"`,
    questioning: `직전 답이 의문·고민형 ('~할까'). 다음 hint는 다음 전개를 상상해서 잇는 옵션.
예: 답 "어떻게 됐을까" → hint "갑자기 빛이 쏟아졌어" / "작은 문이 나타났어"`,
  };
  return guides[endingType] || "";
}

serve(async (req) => {
  const cors = handleCors(req);
  if (cors) return cors;

  // Sprint 3.3 진단 — 실측 telemetry
  const t0 = Date.now();

  try {
    let raw: unknown;
    try {
      raw = await req.json();
    } catch {
      return jsonBadRequest("body: Invalid JSON", [
        { path: "body", message: "Request body must be valid JSON" },
      ]);
    }

    const parsedBody = storyHintsBodySchema.safeParse(raw);
    if (!parsedBody.success) {
      return responseFromZodError(parsedBody.error);
    }

    // ── 비용 가드 [P0-1] — 검증 통과 직후, 유료 LLM 호출 **전**.
    //    힌트 생성 — 챗과 같은 예산 축을 쓴다.
    //    verify_jwt=false라 무인증 도달이 가능하고 건당 실과금이다(프로덕션 실측 확인).
    //    잘못된 요청은 위 zod에서 이미 걸러졌으므로 예산을 소모하지 않는다.
    const rlBlocked = await guardPaidCall(req, "llm-chat", CHAT_LLM_LIMITS_DEFAULT, "CHAT_RL");
    if (rlBlocked) return rlBlocked;

    const {
      currentQuestion,
      previousAnswers,
      character,
      storyLevel: rawStoryLevel,
      storyTheme,
      currentQuestionNumber,
      totalQuestions,
    } = parsedBody.data;
    // [보안 P1-8] 연령 레벨은 서버가 확정한다 — 클라 값을 그대로 쓰면 "strong" 한 줄로
    // LLM 0콜 경로가 최대비용 경로로 바뀐다. 근거는 storyLevelPolicy.ts.
    const storyLevel = resolveStoryLevel(rawStoryLevel);
    const cleanQuestion = String(currentQuestion ?? "")
      .split(/[①②]/)[0]
      .trim();
    const { preamble, answerTarget } = extractAnswerTargetSentence(cleanQuestion);
    const targetForHints = answerTarget || cleanQuestion;

    const totalQ = totalQuestions ?? DEFAULT_GUIDED_QUESTION_COUNT;
    const qn = currentQuestionNumber ?? Math.max(1, previousAnswers.length);
    const currentPhase = getChatPhase(qn, totalQ, storyLevel);

    const lastAnswer = String(
      previousAnswers[previousAnswers.length - 1]?.answer ?? "",
    );
    const answerEndingType = detectAnswerEndingType(lastAnswer);

    // [보안 7단계 P1-13] 질문 원문에는 아이 실명이 섞일 수 있다 — 길이만 남긴다.
    console.log(
      "story-hints: target:",
      targetForHints.length,
      "chars | full:",
      cleanQuestion.length,
      "chars",
    );

    const OPENAI_API_KEY = Deno.env.get("OPENAI_API_KEY");
    if (!OPENAI_API_KEY) {
      throw new Error("OPENAI_API_KEY is not configured");
    }

    const conversationContext = previousAnswers.length > 0
      ? `지금까지의 이야기:\n${previousAnswers.map((a, i: number) => `질문 ${i + 1}: ${a.question}\n답변: ${a.answer}`).join("\n\n")}`
      : "이제 막 이야기를 시작하려고 해요!";

    const characterContext = character
      ? `주인공: ${character.name} - ${character.description ?? ""}
성격: ${character.personality ?? ""}
꿈: ${character.dream ?? ""}`
      : "";

    const isSprout = storyLevel === "sprout";
    const levelLabel = isSprout ? "새싹(4-6세)" : "튼튼(6-8세)";
    const companionOn = isCompanionChatEnabled();
    // 26 = Strong companion-native 출시 전까지 dead(현재 Sprout 20만 실질 발동).
    const companionCap = companionOn ? (isSprout ? 20 : 26) : undefined;
    const maxChars = companionCap ?? (isSprout ? 9 : 13);

    // 이전 답변 목록 — 힌트 중복 방지용
    const prevAnswerList = previousAnswers.length > 0
      ? previousAnswers.map((a) => `"${a.answer}"`).join(", ")
      : "";

    const phaseInfo = getChatPhaseInfo(storyLevel)[currentPhase];
    const phaseGuide = `**현재 이야기 단계: ${currentPhase} — ${phaseInfo.koreanDesc}**
**Narrative 기능:** ${phaseInfo.spineHint}

**Phase별 hint 톤 가이드:**
${getPhaseHintToneGuide(currentPhase, isSprout)}`;

    const endingGuide =
      answerEndingType !== "normal" && answerEndingType !== "word"
        ? `**직전 답변 어미 유형: ${answerEndingType}**
${getEndingHintToneGuide(answerEndingType)}`
        : "";

    const systemPrompt = `너는 어린이 동화책 **갈래 힌트** 생성기다. (버튼 2개용 짧은 문장)

## 절대 규칙 (위반 시 실패)
- 힌트 2개는 **오직 아래 「★ 답해야 할 질문 한 문장」에만** 대응한다.
- 질문이 여러 문장이어도, 앞 문장은 장면·공감일 뿐이다. **앞 문장을 요약하거나 대신 답하는 힌트 금지.**
- 정확히 2개. 두 hint 모두 같은 hintType (direction 또는 answer)이어야 한다.
- 두 hint는 같은 타입 안에서 서로 다른 선택지를 제시 (예: direction이면 둘 다 행동 제안).
- ❌ 절대 금지: 하나는 direction(행동), 하나는 answer(묘사) 섞기
- 반말, 따뜻하고 긍정적으로.
- 의성어·의태어 금지 (예: 살금살금, 두근두근) — 버튼이 서술문처럼 들리면 안 됨.
- 조사로 끝내지 말 것 (…에, …에서, …을, …는 같은 미완 금지).
- 각 힌트는 **한국어로 완결된 짧은 말**로 끝낼 것. 권장 어미: direction → "~봐" "~해봐" / answer → "~야" "~이야"
- 각 힌트 최대 약 ${maxChars}자 (공백 포함).
- markdown, 코드펜스, 설명 문장 금지.
- **주인공 이름 금지**: 힌트에는 주인공 이름을 절대 넣지 말 것 (예: "루비가 ~" ❌ → "~" ✅). 힌트는 아이가 말하거나 고를 짧은 행동·묘사이며, 이름 없이 자연스러워야 함.
${prevAnswerList ? `
## ⚠️ 힌트 반복 금지 (단, 콜백은 예외 허용)
아이가 이미 한 답변: ${prevAnswerList}
위 답변과 **같은 단어·같은 뜻**을 그대로 되풀이하는 힌트는 만들지 말 것 — 새로운 방향이나 새로운 표현으로.
- **예외(콜백은 권장)**: 답에 나온 **사물·인물·장소를 *새 행동/새 방향*으로 잇는 건 OK** (예: "그 열쇠로 문을 열어봐" ✅ — 열쇠는 다시 등장하되 행동은 새것). 같은 명사가 들어가도 전개가 새로우면 허용.` : ""}

## 이야기 단계 인지
${phaseGuide}
${endingGuide ? `\n## 직전 답변 어미 인지\n${endingGuide}\n` : ""}
## 먼저 질문 타입을 판단해 hintType에 넣어라
- "direction" — **다음 전개를 *상상해서* 잇게 하는 질문** (무슨 일이 벌어졌을까, 그 다음 무슨 일이 등 — 단순 길 고르기 "어디로 갈까"는 지양)
- "answer" — **묘사·식별·*상상한 대상*을 말하게 하는 질문** (뭐가 숨어 있었을까, 어떤 소리가 들렸을까, 어떤 색, 누가 있어 등)

### direction일 때 힌트 성격
아이가 고르면 **이야기 진행 방향**이 갈라지는 짧은 행동 제안.
${isSprout
  ? `예시 톤: "꽃 쪽으로 가봐" / "친구 불러봐" / "잠깐 숨어봐"`
  : `예시 톤: "가까이 다가가봐" / "먼저 주변 살펴봐" / "도움 요청해봐"`}

### answer일 때 힌트 성격
아이가 질문에 **말로 답할 때 참고할 수 있는 구체적 예시** (그대로 말해도 되는 수준).
${isSprout
  ? `예시 톤: "파란 꽃이야" / "작은 토끼야" / "반짝이는 돌이야"`
  : `예시 톤: "은빛 꽃이야" / "귀여운 아기 여우야" / "따뜻한 빛 돌이야"`}

✅ 좋은 예 (반드시 따를 것 — 두 hint 같은 hintType)
질문: "그 문 뒤에서 무슨 일이 일어났을까?"
hintType: direction
hints: ["반짝이는 보물이 가득했어", "작은 용이 쿨쿨 자고 있었어"]  ← 둘 다 상상 전개(서로 완전 다름)
질문: "이 강아지한텐 무슨 비밀이 있었을까?"
hintType: answer
hints: ["사실은 하늘을 날 수 있어", "별이랑 이야기를 나눌 수 있어"]  ← 둘 다 상상 답
❌ 나쁜 예 (절대 금지 — hintType 섞임)
질문: "그 문 뒤에서 무슨 일이 일어났을까?"
hints: ["반짝이는 보물이 가득했어", "노란색이야"]  ← 상상 전개 + 단순 속성 섞임
hints: ["작은 용이 자고 있었어", "그냥 문이야"]  ← 상상 + 밋밋 섞임

## 맥락 (힌트 문구에 장면 장황히 재서술하지 말 것)
${characterContext ? `${characterContext}\n\n` : ""}${conversationContext}

## 질문 전체 (참고)
${cleanQuestion}

## ★ 답해야 할 질문 한 문장 (힌트·hintType 판단의 유일한 기준)
${targetForHints}
${preamble ? "\n(위 한 문장 앞은 맥락일 뿐. 힌트는 반드시 ★ 한 문장에만 대응한다.)" : ""}

레벨: ${levelLabel} | 테마: ${storyTheme}

## 출력 (JSON만, 다른 텍스트·키 추가 금지)
{"hintType":"direction 또는 answer","hints":["힌트1","힌트2"]}`;

    const userPrompt =
      `「${targetForHints}」에 맞춰 hintType을 정하고, hints에 서로 다른 힌트 2개만 담은 JSON 객체 한 개만 반환해.`;

    // Sprint 3.3.1 — Prompt caching:
    //   system: buildStaticHintsSystemBase(level) (~1,075 tokens 정적)
    //   user:   기존 inline systemPrompt 내용 + userPrompt (dynamic part)
    const staticSystemBase = buildStaticHintsSystemBase(storyLevel);
    // M3(Path B) — 힌트도 질문과 *같은* 결정론 기억판(주인공·테마·단계·usedOpeners)을 보게 →
    //   헤더·도입어 수준의 정렬 확보(질문·힌트가 같은 그림). story-questions와 동일 빌더/입력.
    //   동적(user) 부분 주입 → 정적 base 캐시 보존.
    // 범위 한정: coveredIntents(의도 다양화)·semantic(장소/약속 callback)은 양쪽 deferred → enrichment.
    // 미세 비대칭: 클라가 hints엔 stripQuestionForStoryHints 적용본을 보냄(questions는 원문) —
    //   도입어 추출엔 실무상 영향 0이나 완전 일치는 M4(client previousQuestions 일관화)에서.
    const memChar = (character ?? {}) as { name?: string; type?: string };
    const storyMemoryBlock = renderStoryMemoryForPrompt(
      buildDeterministicStoryMemory({
        protagonistName: memChar.name ?? "주인공",
        protagonistType: memChar.type ?? "주인공",
        theme: storyTheme || "adventure",
        level: storyLevel,
        phase: currentPhase,
        questionNumber: qn,
        previousQuestions: previousAnswers.map((a) => a.question),
      }),
    );
    // 리서치3 — 창작형 힌트: 완성 답 대신 '불씨'(발산적 상상 2개). 질문 창작성 안 죽이게.
    const creativeHintGuide = buildCreativeHintGuide(storyLevel);
    // R1-A — 아이가 앞서 만든 요소(장소·물건·인물·약속) 관련 시 힌트에서 자연스럽게 이어줌.
    const hintCallbackGuide = buildHintCallbackGuide();
    // 대화 엔진 강화 (flag ON): 질문과 *같은* 회상/인과 가이드 + 힌트=예시·질문 정합(문제2·3·#9).
    //   힌트는 이미 conversationContext(전체 답변)를 systemPrompt에 담고 있어 답변 재주입 불필요.
    //   OFF면 enrichmentBlock="" → 기존 combinedUserContent와 byte-동일.
    const enrichment = isDialogueEnrichmentEnabled();
    // 질문 형식 분류 → 힌트를 그 형식의 완결 문장으로. cap/폴백도 enrichment 분기(OFF byte-동일).
    const qForm = classifyQuestionForm(targetForHints);
    const hintCap = companionCap ?? (enrichment ? (isSprout ? 22 : 30) : undefined);
    const formFallbackPair = enrichment ? formFallback(qForm, storyLevel) : undefined;
    const formGuide = enrichment
      ? `\n\n## 이번 질문 형식\n힌트 2개를 **이 형식의 완결 문장**으로: ${formHintTemplate(qForm)}\n명사 조각(예 "포도야") 금지 — "포도가 나타났어"처럼 완결. 서로 다른 방향, 온-테마.`
      : "";
    const enrichmentBlock = enrichment
      ? `${buildThemeAnchorGuide(storyTheme || "adventure", storyLevel)}\n\n${buildRecallCausalityGuide(storyLevel)}\n\n${buildHintAlignmentGuide(storyLevel)}\n\n`
      : "";
    const companionHintBlock = companionOn
      ? (() => { const { phase, index } = phaseLocalIndex(storyLevel, qn); return buildCompanionHintGuide(storyLevel, phase, index) + "\n\n"; })()
      : "";
    const combinedUserContent = `${storyMemoryBlock}\n\n${companionHintBlock}${enrichmentBlock}${creativeHintGuide}\n\n${hintCallbackGuide}\n\n${systemPrompt}${formGuide}\n\n---\n\n${userPrompt}`;

    const tFetchStart = Date.now();
    const response = await fetchWithRetry("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${OPENAI_API_KEY}`,
        "Content-Type": "application/json",
      },
      timeoutMs: 25_000,
      body: JSON.stringify({
        model: "gpt-4o",
        messages: [
          { role: "system", content: staticSystemBase },
          { role: "user", content: combinedUserContent },
        ],
        temperature: 0.65,
        max_completion_tokens: 220,
        response_format: { type: "json_object" },
      }),
    });
    const openaiMs = Date.now() - tFetchStart;
    console.log(`[story-hints] openai_ms=${openaiMs}`);

    const defaultHintType: HintType = guessHintTypeFromTarget(targetForHints);

    if (!response.ok) {
      const errorText = await response.text();
      console.error("OpenAI API error:", response.status, errorText);
      console.log("story-hints: fallback (API error)");
      const pair = formFallbackPair ?? fallbackPair(isSprout, defaultHintType);
      const safePair = sanitizeHints([...pair], character?.name);
      return successResponse({
        hints: `1. ${safePair[0]}\n2. ${safePair[1]}`,
        hintsList: safePair,
        hintType: defaultHintType,
      });
    }

    const data = await response.json();
    const hintsRaw = data.choices?.[0]?.message?.content || "";
    const { hintsList, hintType } = parseHintsFromModelContent(
      hintsRaw,
      isSprout,
      targetForHints,
      { cap: hintCap, formFallback: formFallbackPair },
    );
    const safeHints = sanitizeHints(hintsList, character?.name);
    const hints = `1. ${safeHints[0]}\n2. ${safeHints[1]}`;

    // [보안 7단계 P1-13] safeHints는 아이에게 그대로 보여줄 문장이고 이름이 섞일 수 있다.
    // (sanitizeHints는 문법용 이름 치환이지 로그 안전용이 아니다.) 개수·길이만 남긴다.
    console.log("story-hints:", hintType, safeHints.length, "hints", safeHints.map((h) => h.length), "chars");

    // Sprint 3.3 진단 telemetry
    const totalMs = Date.now() - t0;
    console.log(`[story-hints] TOTAL_ms=${totalMs} openai_ms=${openaiMs} sprout=${isSprout}`);

    return successResponse({ hints, hintsList: safeHints, hintType });
  } catch (error) {
    console.error("Error in story-hints function:", error);
    return errorResponse(
      error instanceof Error ? error.message : "Failed to generate hints",
      500,
    );
  }
});
