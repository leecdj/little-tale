/**
 * gpt_rewrite_books.ts — 2단 분리 저작 파이프라인 (v3 · 베이크오프 판정 2026-08-06).
 *
 * ⚠️ 아래 시스템 프롬프트의 쪽 번호는 **10쪽 규격**이다(2026-08-30 · ADR-0047 전수 재배치).
 *    다만 이 파이프라인은 **보조·실험용**이지 기본 공정이 아니다(`book-authoring-standard.md` §7-c —
 *    기계 1단 창작은 «인과 조직 붕괴·무의미 구호»로 편집장 반려, 1단 창작 = 세션 직접 저작).
 *    저작 정본은 언제나 `docs/content/story-ux-principles.md`다.
 *
 *   npx tsx scripts/gpt_rewrite_books.ts <theme> [s0A s1B ...]      # 미지정 = 그 테마 8권
 *
 * ## 왜 2단인가 (블라인드 베이크오프 실측)
 * 같은 책을 ①한 콜에 전 제약(구 파이프라인) ②프리폼 창작+계약 후처리 ③직접 저작으로
 * 만들어 편집장이 라벨 없이 판정 → **①만 탈락**. 제약 40개를 한 생성에 다 지우면
 * 창작력이 죽는다. 그래서 분리한다:
 *
 *   1단 창작 콜 — 제약 최소(세계 사실·15역할·분량·하이브리드 문체) → 자유 저작
 *   2단 계약 콜 — 1단 문장을 최대 보존하며 토큰·존댓말만 입힘 (v4: 부록 낱말 직조 해제)
 *   게이트(check_book_prose) — 차단 시 위반 목록을 2단에 붙여 재시도(최대 2회)
 *
 * ## 하이브리드 문체 (편집장 판정: 판 가 50 + 판 다 50, 판 나 폐기)
 *   문체=가: 짧고 쉬운 문장, 살아있는 대화, 따뜻한 마무리 (AI 낭독 적합)
 *   장면=다: 역할놀이·몸 움직임·캐릭터성 있는 위기 유머 (그림 생성성)
 *
 * ⚠️ 모델 = gpt-5.5 · temperature 지정 금지(400 거부) · Edge 호출부 아님(절대룰 #2 대상 외).
 * 기준 원본 = docs/content/book-authoring-standard.md
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { checkProse, type Finding } from "./check_book_prose.ts";
import { goalPairForSeed } from "../supabase/functions/_shared/prompts/companionPalette.ts";
import { BOOK_PAGE_COUNT, proseFileName } from "./bookProseFiles.ts";
import { pageRolesFor, pageWithRole } from "../supabase/functions/_shared/pageMap10.ts";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const DIR = `${ROOT}/docs/content/book-prose-candidates`;
const MODEL = "gpt-5.5";
const MAX_RETRY = 2;

const env = Object.fromEntries(
  readFileSync(`${ROOT}/.env`, "utf8").split("\n")
    .filter((l) => l.includes("=") && !l.trim().startsWith("#"))
    .map((l) => [l.slice(0, l.indexOf("=")).trim(), l.slice(l.indexOf("=") + 1).trim().replace(/^["']|["']$/g, "")]),
);
const KEY = env.OPENAI_API_KEY;
if (!KEY) throw new Error("OPENAI_API_KEY 없음(.env)");

const rawArgs = process.argv.slice(2);
const INSPECT = rawArgs.includes("--inspect") || rawArgs.includes("--clarity") || rawArgs.includes("--flow");
const [theme, ...onlyKeys] = rawArgs.filter((a) => !a.startsWith("--"));
if (!theme) { console.error("사용: npx tsx scripts/gpt_rewrite_books.ts <theme> [s0A ...] [--inspect]"); process.exit(1); }

/**
 * 쪽 역할 이름 — **골격에서 파생한다**(`pageRolesFor`).
 *
 * 🔴 여기 15개짜리 이름 배열이 박혀 있었다. 10쪽 전환의 «기계적 치환» 패스가 이걸 **못 찾았다** —
 *    쪽 번호가 아니라 **이름**이라 숫자 grep에 안 걸린다(검수가 잡았다, 2026-08-30).
 *    길이가 `BOOK_PAGE_COUNT`와 우연히 맞는 동안은 안 터지고, 어긋나는 순간 `ROLES[i]`가
 *    `undefined`이거나 **조용히 틀린 라벨**을 준다(10쪽 p8 «해법»이 «해결»로, p9 «절정»이 «큰 위기»로).
 *    그래서 이름도 골격 단일 소스에서 읽는다.
 */
/**
 * 🔴 **실행 가드.** 이 파일의 프롬프트에는 두 종류의 쪽 정보가 섞여 있다:
 *   ① 골격에서 **파생**되는 것 — `ROLES`·`HELPER_JOIN_PAGE`(아래)
 *   ② 문장 안에 **박힌 좌표** — 「구호 점층 p3→p6→p9」·「%OBSTACLE_ACT%는 p5」 등
 * ②는 10쪽 규격으로 일괄 치환돼 있다. 그래서 라이브 상수가 아직 15인 지금 이 스크립트를 돌리면
 * **총 쪽수는 15라 지시하면서 사건 배치는 10쪽 좌표를 지시하는 자기모순**이 된다(토큰이 엉뚱한
 * 쪽에 꽂힌다). 실제 위험은 낮다 — 이 파이프라인은 보조·실험용이고 기본 공정은 세션 직접
 * 저작이다(`book-authoring-standard.md` §7-c). 그래도 **조용히 깨지게 두지는 않는다.**
 */
if (BOOK_PAGE_COUNT !== 10) {
  console.error(
    `⛔ 이 스크립트의 프롬프트는 10쪽 전용이다 — 현행 계약은 ${BOOK_PAGE_COUNT}쪽이라 사건 배치가 어긋난다.\n` +
    `   컷오버(Phase 4) 후에 쓰거나, 그 전에 쓰려면 프롬프트의 박힌 좌표를 그 장수로 다시 놓아라(ADR-0047).`,
  );
  process.exit(2);
}

const ROLES = pageRolesFor(BOOK_PAGE_COUNT);
/** 조력자(짝꿍) 합류 쪽 — 게이트(`check_book_prose` BLOCK 2-a2)와 **같은 파생**을 쓴다. */
const HELPER_JOIN_PAGE = pageWithRole(/결심/, BOOK_PAGE_COUNT);

/** 1단 — 창작. 제약을 최소로 유지하는 것이 이 파이프라인의 존재 이유다. 여기에 규칙을 더하지 마라. */
const STAGE1_SYS = `너는 4~8세 그림책 작가다. 부모가 소리 내어 읽어 주는 ${BOOK_PAGE_COUNT}쪽 동화를 최고로 재밌게 써라.

## 스타일 — 견본에서 배워라 (편집장이 완벽 판정한 책이 사용자 메시지에 실려 있다)
견본은 **다른 무대**의 책이다. 문장·소재·구호를 베끼지 말고, 다음 네 가지를 그대로 재현하라:
- **한 권 = 한 질문**: 모든 쪽이 목표 질문의 한 걸음이다. 실패가 다음 행동을 낳는다(병렬 나열 금지).
- **구호 점층 3회**: 책의 의식·구호가 시도 지점(**p3→p6→p9** 부근)에서 실패→미완→성공으로 반복되며 판이 커진다.
- **심고 거두기**: 앞에서 심은 소품·사건이 **해결(p8)·절정(p9)**에서 돌아온다. 실패의 원인이 성공의 열쇠가 된다. (회수 쪽은 10쪽 골격에서 폐지됐다 — ADR-0047.)
- **리듬**: 짧고 쉬운 문장, 살아있는 주고받는 대화가 진행을 끌고, 놀이는 역할놀이로, 위기엔 유머로. 무섭지 않게, 마무리(**p10**)는 따뜻하게 — 단 성장은 설명이 아니라 행동으로, 끝은 **미래 동행 선언**(회수·시리즈 훅 금지).

## 문체 4지시 (v4 — 실물 그림책 7권 실측에서 뽑음. 견본보다 우선한다)
- **감정은 감탄사+대사가 먼저**: "마음이 쿵쾅쿵쾅했어요" 같은 감정 서술로 때우지 않는다 → "앗! 간식이 기우뚱!"
- **쪽의 마지막 줄은 다음 쪽을 당긴다**: 질문·외침·낌새 중 하나(**마지막 쪽 p10** 여운만 예외). "~했답니다"로 닫아 버리지 않는다.
- **의성어는 사건의 효과음일 때만**("철퍼덕!" 단독 줄 환영). 장식 의태어 나열(파닥파닥·모락모락 도배)은 금지.
- **리듬에 낙차를**: 쪽마다 아주 짧은 줄(2~6자) 하나 이상 + 긴 호흡 문장도 하나쯤. 비슷한 길이로 고르게 쓰지 않는다.
- 대사는 반드시 곡선 따옴표(" ")로 감싼다 — 따옴표 없는 대사 금지.

## 형식
- 쪽당 4~7줄, 공백 제외 90자 이내. 서술은 존댓말(~어요/~지요/~답니다), 대사는 자유.
- 쪽 역할 순서: ${ROLES.map((r, i) => `${i + 1}${r}`).join(" ")}.
- 주인공은 "별이", 여정을 함께하는 동행은 "짝꿍"이라고만 부른다(종 미정).
  ⚠️ "짝꿍"과 참고 원고의 다른 인물(친구·아기 동물·가족 등)은 **다른 존재다** — 합치거나 서로 바꾸지 마라.
  참고 원고에 "친구"가 나오면 그 친구는 짝꿍이 아니라 이야기 속 인물이니 그대로 "친구"로 둔다.
- 짝꿍은 **${HELPER_JOIN_PAGE}쪽(결심)부터 등장**한다. 1~${HELPER_JOIN_PAGE - 1}쪽에서 별이는 혼자 무대·다른 인물과 논다(전 책 공통 구조).
- 무대·장소·소품·인물은 참고 원고에 있는 것만 쓴다. 새 장소·새 소품·새 인물 발명 금지 —
  재미는 문장과 몸 움직임으로 만든다.
- 참고 원고의 위기·해결 방식은 유지하되 문장과 장면은 자유롭게 새로 써라.
- 대시(—)와 "~처럼" 직유는 쓰지 않는다.

JSON만: {"pages":["p1 전문(줄바꿈 \\n)", ... ${BOOK_PAGE_COUNT}개]}`;

/** 2단 — 계약 맞춤. 창작을 존중한다: 문장 추가·삭제 최소, 치환과 직조만. */
const STAGE2_SYS = `아래 원고에 기계 계약만 입혀라. **원고의 문장·장면·유머를 최대한 보존한다** — 새 내용 발명 금지.

1. 토큰 치환(각 쪽에서 해당하는 행동 문장을 토큰 줄로 바꾼다 — 토큰은 글자 그대로):
   p1의 놀이 행동 한 문장 → "{주인공:이는} %PLAY_ACT%."
   p2의 다가가는 행동 → "{주인공:이는} %APPROACH_ACT%."
   p5의 빠져나오는 행동 → "{주인공:이는} %OBSTACLE_ACT%."
   p6의 살펴보는 행동 → "{주인공:이는} %MID_ACT%."
   p8 첫머리에 → "{주인공:이는} %HELPER_와% [권마다 다른 협력 동작]." + "%SOL1_ACT%" 두 줄
   (v4.1: "힘을 모았어요" 고정 문구 금지 — 48권 공통 상용구 사고. 눈을 맞췄어요/등을 맞댔어요 등 변주)
   p10의 기뻐하는 행동 → "{주인공:이는} %CELEBRATE_ACT%."
2. 이름 치환: 별이가→{주인공:이가} · 별이는→{주인공:이는} · 별이와→{주인공:과와} · 그 외 별이→{주인공}.
   "짝꿍"**만** %HELPER_가%(주어)/%HELPER_와%("~와 함께" 꼴)로 치환한다. "친구"·아기 동물·가족 등
   다른 인물은 **절대 %HELPER%로 치환하지 않는다** — 그 이름 그대로 둔다. "짝꿍은/짝꿍도"처럼 토큰이
   못 담는 조사면 문장을 %HELPER_가% 꼴로 살짝 고친다. 짝꿍의 종·신체(킁킁·날개·꼬리)·소지품 묘사는 제거.
   %HELPER% 토큰은 **p4부터만** — p1~p3에 짝꿍이 있으면 그 줄을 빼거나 별이 단독 행동으로 고친다.
3. 서술문은 존댓말 종결(~어요/~지요/~답니다)로, 쪽의 마지막 서술 어미가 3쪽 연속 같지 않게.
   대사와 서술을 한 줄에 섞지 않는다. 대사는 곡선 따옴표(" ")로 감싼다. 쪽당 4~7줄·90자 유지.
4. 문어체(살포시·사뿐히·은은하게) 금지, "~것 같았어요/듯했어요" 금지.
5. 원고의 쪽끝 훅(질문·외침·낌새)과 리듬 낙차(짧은 줄)는 보존한다 — 계약을 입히다 지우지 않는다.

JSON만: {"pages":["p1 전문", ... ${BOOK_PAGE_COUNT}개]}`;

/** 통합 검수 패스(--inspect) — 가이드라인 최적화(편집장 2026-08-06 15:4x):
 * 결함 목록을 누적하지 않는다(제약 누적 = 판 나를 죽인 그 실수). 실지적 15결함을 접으면
 * 3원칙이 남는다 — 개별 결함은 원칙 아래 "사례"로만 존재한다. 새 실지적이 오면 목록에
 * 붙이기 전에 기존 원칙의 사례인지 먼저 본다(표준 §6-2). */
const INSPECT_SYS = `너는 4~8세 그림책 검수원이다. 문체는 이미 좋다 — 바꾸지 마라.
네 원칙으로 모든 쪽을 순서대로 검사하고, 어긋난 곳을 고쳐라. 어긋남 없는 쪽은 글자 하나 바꾸지 않는다.

원칙 1 — 심고 거둔다. 모든 사건·부름·구호·회수는 글 안에 심긴 원인에서 나온다.
  · 사건 앞에 원인 성질이 보인다 ("이끼가 미끌미끌했어요" → 미끄러진다. 초록색으로는 못 미끄러진다)
  · 물건·인물을 부르는 이름엔 보이는 근거가 먼저다 (조각을 "꼬리"라 부르려면 꼬리인 근거가 먼저)
  · 구호·회수는 뜻이 선 다음이다 (왜 "낮은 곳"인지 근거가 구호보다 먼저)
  · 던진 **사건**은 줍는다 — 발에 걸린 것의 정체, 인물이 반응한 소리. (한 줄 장식 묘사는 대상 아님)
  · 위기와 해결의 도구는 이미 무대에 심긴 것만 쓴다
  판정: "이 줄의 원인이 글 안에 보이는가? 이 줄이 던진 것을 뒤에서 줍는가?"

원칙 2 — 소리 내어 읽어 자연스럽다. 부모가 읽고 여섯 살이 듣고 바로 그려진다.
  · 비문·없는 말 금지 ("한 걸음이 이끌어 주었어요"✗ · "마른 돌가"✗)
  · 한 따옴표 = 한 사람의 말 ("무서워? 조금…"을 한 줄에 합치지 않는다)
  · 이음말은 논리대로: 돌발=그때 · 순서=그러고는·그리고 · 반전=하지만
  판정: "소리 내어 읽으면 자연스러운가? 아이 머릿속에 그림이 바로 그려지는가?"

원칙 3 — 발견이 먼저다. 내레이터가 인물보다 먼저 답·속마음을 말하지 않는다.
  (숨은 아이를 만나기 전에 "아이는 셋이 되고 싶었답니다"✗ — 긴장은 인물이 발견할 때 풀린다)

원칙 4 — 과정이 보이고, 끝이 당긴다. (v4 — 편집장 연결성 실지적 4건, 2026-08-07)
  · 긴장은 끊기지 않는다 — 위기 예고 뒤에 평온한 장면을 끼워 김을 빼지 않는다
  · 해결은 결과만 말하지 않는다 — 생각→시도→성공이 행동으로 보인다 ("힘을 모아 넘겼어요" 한 줄✗)
  · 보상엔 감정이 붙는다 — 물건만 받고 끝나지 않고 기쁨·고마움이 대사로 산다
  · 마지막 여운은 **미래 동행을 선언한다** — 회수도 시리즈 훅도 아니다(원칙 15 · ADR-0047로 회수 쪽이 폐지됐다).
    이야기 속 대상에게 건네는 반말 부름 + 앞으로도 함께하자는 한마디. 아무 밤 풍경으로 끝내지 않는다
  판정: "빠진 과정을 아이가 상상으로 메워야 하는가? 쪽의 끝이 다음 쪽을 당기는가?"

가드(고치지 마라): 새 위기의 돌발은 정상 · **마지막 쪽(p10)** 마무리의 닫힘은 정상 · 시적 놀이 표현·압축 리듬("길은 둘, 대답은 메아리뿐")·
장식 묘사(벽 그림·바람 소리)는 결함이 아니다 — 그림책의 인과 절반은 그림이 잇는다.
고침은 **지우거나 바꾸는 것**으로만 — 설명을 덧붙이는 새 줄 추가 금지, 쪽의 줄 수를 늘리지 마라(s3 회귀 실측 2026-08-06).
지켜라: %…%·{…} 토큰 원형·위치 · 무대·인물·위기 종류 유지 · 쪽당 4~7줄, 공백 제외 90자 ·
서술은 존댓말, 대사와 서술 한 줄에 안 섞음 · 대시(—)·"~처럼" 직유 금지.

JSON만: {"pages":["p1 전문(줄바꿈 \\n)", ... ${BOOK_PAGE_COUNT}개]}`;

type Cand = { theme: string; background: string; branch: 0 | 1; label?: string; pages: string[] };

async function callGpt(messages: Array<{ role: string; content: string }>): Promise<string[]> {
  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${KEY}` },
    body: JSON.stringify({ model: MODEL, max_completion_tokens: 16000, response_format: { type: "json_object" }, messages }),
  });
  if (!res.ok) throw new Error(`OpenAI ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const j = await res.json();
  const parsed = JSON.parse(j.choices?.[0]?.message?.content ?? "");
  if (!Array.isArray(parsed.pages) || parsed.pages.length !== BOOK_PAGE_COUNT || parsed.pages.some((p: unknown) => typeof p !== "string")) {
    throw new Error(`pages 형식 오류 (${Array.isArray(parsed.pages) ? parsed.pages.length : typeof parsed.pages})`);
  }
  return parsed.pages as string[];
}

/** 후보 JSON에 바뀐 쪽만 외과 반영 — 되읽기 검증 포함. */
function applyPages(path: string, before: string[], after: string[]): number {
  let raw = readFileSync(path, "utf8");
  let n = 0;
  for (let i = 0; i < BOOK_PAGE_COUNT; i++) {
    if (before[i] === after[i]) continue;
    const lit = JSON.stringify(before[i]);
    const idx = raw.indexOf(lit);
    if (idx < 0 || raw.indexOf(lit, idx + 1) >= 0) throw new Error(`p${i + 1}: 리터럴 치환 불가(중복/부재)`);
    raw = raw.slice(0, idx) + JSON.stringify(after[i]) + raw.slice(idx + lit.length);
    n++;
  }
  const check = JSON.parse(raw) as Cand;
  for (let i = 0; i < BOOK_PAGE_COUNT; i++) if (check.pages[i] !== after[i]) throw new Error(`p${i + 1}: 되읽기 불일치`);
  writeFileSync(path, raw);
  return n;
}

// [앵커 정렬 2026-08-06] 편집장 판정 "숲속 산책길(s0A)만 완벽" 원인 = 앵커 비대칭(예문·베이크오프·
// 실편집이 전부 s0 소재). 처방 = s0A 전문을 견본으로 모든 생성에 주입 — 검사로 앵커 품질을 만들 수
// 없고, 앵커는 생성에 넣어야 한다.
const ANCHOR_PAGES: string[] = (JSON.parse(readFileSync(`${DIR}/${proseFileName("adventure-s0A")}`, "utf8")) as Cand).pages
  .map((p) => p
    .replace(/\{주인공:이가\}/g, "별이가").replace(/\{주인공:이는\}/g, "별이는")
    .replace(/\{주인공:과와\}/g, "별이와").replace(/\{주인공[^}]*\}/g, "별이")
    .replace(/%HELPER_가%/g, "짝꿍이").replace(/%HELPER_와%/g, "짝꿍과")
    .replace(/%[A-Z0-9_가-힣]+%\.?/g, "").replace(/\n{2,}/g, "\n").trim());

const keys = onlyKeys.length ? onlyKeys : ["s0A", "s0B", "s1A", "s1B", "s2A", "s2B", "s3A", "s3B"];
const report: string[] = [];

for (const key of keys) {
  const path = `${DIR}/${proseFileName(`${theme}-${key}`)}`;
  if (!existsSync(path)) { report.push(`⛔ ${key}: 후보 없음`); continue; }
  const cand = JSON.parse(readFileSync(path, "utf8")) as Cand;
  const seed = Number(key[1]);
  const branch: 0 | 1 = key.endsWith("B") ? 1 : 0;
  const goal = (goalPairForSeed(theme, seed)[branch] as { label?: string })?.label ?? "";
  // v4: 부록 낱말 직조 계약 해제(편집장 2026-08-07) — 부록은 재저작 후 개편. keepWords 주입 삭제.

  // 참고 원고는 토큰을 사람 말로 풀어 준다 — 1단이 토큰을 몰라야 자유롭게 쓴다.
  const refPages = cand.pages.map((p) => p
    .replace(/\{주인공:이가\}/g, "별이가").replace(/\{주인공:이는\}/g, "별이는")
    .replace(/\{주인공:과와\}/g, "별이와").replace(/\{주인공[^}]*\}/g, "별이")
    // "친구"가 아니라 "짝꿍" — 우정 테마의 진짜 친구(목표 인물)와 조력자가 1단에서 합쳐진 사고(2026-08-06).
    .replace(/%HELPER_가%/g, "짝꿍이").replace(/%HELPER_와%/g, "짝꿍과")
    .replace(/%[A-Z0-9_가-힣]+%\.?/g, "").replace(/\n{2,}/g, "\n").trim());

  const stage1User = `무대: ${cand.background} · 아이가 고른 목표: ${goal}

## 견본 (편집장 완벽 판정 — 다른 무대다. 리듬·사슬만 배우고 문장·소재는 절대 베끼지 마라)
${ANCHOR_PAGES.map((p, i) => `[p${i + 1}] ${p.replace(/\n/g, " / ")}`).join("\n")}

## 참고 원고 (세계 사실 유지용 — 문장·장면은 자유)
${refPages.map((p, i) => `[p${i + 1} · ${ROLES[i]}]\n${p}`).join("\n\n")}`;

  let pages: string[] | null = null;
  let lastErr = "";
  try {
    let messages: Array<{ role: string; content: string }>;
    if (INSPECT) {
      // 검사 패스 — 창작 없음, 현재 원고(토큰 포함)를 최소 수정
      messages = [
        { role: "system", content: INSPECT_SYS },
        // 부록 사전 낱말(A∪B 연합 계약)은 L1 게이트가 뽑힌 5개만 차단한다 — 나머지 연합 낱말이
        // 검사 수정에 씻겨 나가면 npm test에서야 잡힌다(2026-08-06 북적북적·나뭇가지 실사고). 보존 목록 주입.
        { role: "user", content: `## 원고\n${cand.pages.map((p, i) => `[p${i + 1} · ${ROLES[i]}]\n${p}`).join("\n\n")}` },
      ];
    } else {
      // 1단 창작
      const draft = await callGpt([
        { role: "system", content: STAGE1_SYS },
        { role: "user", content: stage1User },
      ]);
      // 2단 계약 맞춤 (+게이트 재시도)
      messages = [
        { role: "system", content: STAGE2_SYS },
        { role: "user", content: `## 원고\n${draft.map((p, i) => `[p${i + 1}]\n${p}`).join("\n\n")}` },
      ];
    }
    for (let attempt = 0; attempt <= MAX_RETRY; attempt++) {
      try {
        const out = await callGpt(messages);
        const findings: Finding[] = checkProse({ theme, background: cand.background, branch, pages: out });
        const blocks = findings.filter((f) => f.level === "BLOCK");
        if (blocks.length === 0) { pages = out; break; }
        lastErr = blocks.map((b) => `[${b.gate}] ${b.detail}`).join(" / ");
        console.error(`  ↻ ${key} 맞춤${attempt + 1} 차단 ${blocks.length}: ${lastErr.slice(0, 160)}`);
        messages.push({ role: "assistant", content: JSON.stringify({ pages: out }) });
        messages.push({ role: "user", content: `게이트 차단. 아래 위반만 고쳐 ${BOOK_PAGE_COUNT}쪽 전체를 다시 출력(나머지 보존):\n${lastErr}` });
      } catch (e) { lastErr = String(e).slice(0, 200); console.error(`  ✗ ${key} 맞춤${attempt + 1}: ${lastErr}`); }
    }
  } catch (e) { lastErr = String(e).slice(0, 200); console.error(`  ✗ ${key} 창작: ${lastErr}`); }

  if (!pages) { report.push(`❌ ${key}: 실패 — 원문 유지 (${lastErr.slice(0, 120)})`); continue; }
  const changed = applyPages(path, cand.pages, pages);
  report.push(`✅ ${key}: ${changed}쪽 교체`);
  console.error(`✅ ${key} — ${changed}쪽 교체`);
}

console.log("\n== 배치 결과 ==");
for (const r of report) console.log(r);
console.log("\n다음: node scripts/gen_book_prose.ts && 게이트 전수 && 신·구 비교 아티팩트");
