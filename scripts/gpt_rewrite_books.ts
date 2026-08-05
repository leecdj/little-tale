/**
 * gpt_rewrite_books.ts — 구조 기준 기반 GPT 배치 재저작 파이프라인.
 *
 *   npx tsx scripts/gpt_rewrite_books.ts <theme> [s0A s1B ...]      # 미지정 = 그 테마 8권
 *
 * ## 왜 (편집장 결정 2026-08-06)
 * 편집장이 권을 GPT에 하나씩 복사해 재작성하는 수동 왕복은 40권부터 성립하지 않는다.
 * "GPT API 있으니까 연결해서 알아서 생성하면 되지 않나" — 이 스크립트가 그것이다.
 * 사람 몫은 "권마다 왕복"에서 **"테마당 신·구 비교 아티팩트 한 번 판정"**으로 준다.
 *
 * ## 파이프라인
 *   기준 문서(docs/content/book-structure-standard.md) 규칙 + 테마 시그니처 + 수정 계약(잠금)
 *   → gpt-5.5 권당 1콜(15쪽 전체, 토큰 원형 유지 지시)
 *   → check_book_prose 게이트 — BLOCK이면 위반 목록을 붙여 재시도(최대 2회)
 *   → 통과본만 후보 JSON에 외과 반영(리터럴 치환) → gen_book_prose는 호출자가 돌린다
 *   → 실패 권은 원문 유지 + 리포트(사람 저작으로 폴백)
 *
 * ⚠️ 모델 = gpt-5.5 (beatEnricher와 동일 — 저작 품질 사람급 실측 5.88).
 *    temperature 지정 금지(모델이 400으로 거부, beatEnricher.ts:17 실측).
 * ⚠️ 이 스크립트는 Edge 호출부가 아니다 — 절대룰 #2(모델 동시 수정)의 대상 밖(로컬 저작 도구).
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { checkProse, type Finding } from "./check_book_prose.ts";
import { selectAppendixWords } from "../src/lib/appendix/selectAppendixWords.ts";
import { distinctiveWordsFor, universalWords } from "../src/lib/appendix/wordDictionary.ts";
import { goalPairForSeed } from "../supabase/functions/_shared/prompts/companionPalette.ts";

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

const [theme, ...onlyKeys] = process.argv.slice(2);
if (!theme) { console.error("사용: npx tsx scripts/gpt_rewrite_books.ts <theme> [s0A ...]"); process.exit(1); }

/** 테마 시그니처 — 기준 문서 §4의 실행 사양. 저작 프롬프트가 읽는 원본. */
const SIGNATURE: Record<string, string> = {
  adventure: `반복 엔진 = **3회 시도 + 에스컬레이션**(아기돼지 삼형제형). 시도① p4(실패) → 시도② p8(거의!) → 시도③ p10~11(성공), 판이 매번 커진다. 후렴 = 시도 직전 외침 구호.`,
  family: `반복 엔진 = **소리 단서 연쇄**(사과가 쿵!형 — 사건에 붙는 의성어). 집안 소리 단서가 p3·p6·p8 하나씩 쌓여 p11 해답으로 모인다. 후렴 = 같은 의성어가 점점 커지며 3회. 위기는 작고 정서적. 클로징 = 소리가 잦아들고 품에 안기는 잠자리 의식.`,
  friendship: `반복 엔진 = **문답 반복**(빨간모자형). 같은 물음("같이 ~할래?" 계열, 권마다 고유 문답)이 p4에서 막히고 p8에서 또 막히고 p11에서 열린다. 위기 = 마음의 문. 클로징 = 서로 묻고 답하는 내일 약속 문답.`,
  growth: `반복 엔진 = **시도·실패·재시도 3반복**(rule of three). 실패① p4 · 실패② p8(모양이 다른 실패) · 성공 p11. 후렴 = 자기 응원구("한 번 더!" 계열 권마다 고유). 위기 = 포기 유혹(내적). 클로징 = 아침의 나와 지금의 나를 잇는 거울 회수.`,
  magic: `반복 엔진 = **누적**(브레멘·팥죽 할멈형). 마법 요소·친구가 p4·p6·p8 하나씩 쌓여 p11에서 전원 합동으로 발동한다. 후렴 = 쌓일 때마다 목록을 소리 내 외는 누적 리듬 3회. 위기 = 쌓은 것이 흩어질 위기. 클로징 = 마법의 여운 하나가 남아 깜빡이는 밤.`,
  nature: `반복 엔진 = **부름과 응답**(달님 안녕형 의인화). 같은 부름이 p4·p8에서 응답 없고 p11에서 자연이 응답한다. 후렴 = 같은 부름 3회, 3번째만 응답. 위기 = 자연의 침묵. 클로징 = 해질녘 자연이 먼저 인사를 되돌려주는 장면.`,
};

const ROLES = ["무대 도착", "놀이", "발견", "곤경", "결심·조력자", "이동", "걸림돌", "본무대", "위기", "착지", "절정", "축하", "회수", "되짚기", "작별"];

const SYSTEM = (themeSig: string) => `너는 4~8세 그림책 전문 작가다. 아래 계약과 기준 **안에서만** 15쪽 동화를 재저작한다.

## 절대 잠금 (하나라도 어기면 실패)
1. 토큰을 **글자 그대로** 유지한다(내용 수정·삭제 금지, 같은 쪽 안에서 문장 위치 이동만 허용):
   %PLAY_ACT%(p2) %APPROACH_ACT%(p3) %OBSTACLE_ACT%(p7) %MID_ACT%(p8) %SOL1_ACT%(p10) %CELEBRATE_ACT%(p12) %HELPER_가% %HELPER_와%
   {주인공:이가} {주인공:이는} {주인공} 등 중괄호 토큰도 그대로.
2. 조력자는 %HELPER_가%/%HELPER_와%로만 부른다 — 종(강아지·새 등)·신체(코·날개·킁킁·포르르)·소지품 특정 금지. 아이가 두 조력자 중 하나를 고르므로 특정하면 거짓이 된다.
3. 쪽 역할 고정: ${ROLES.map((r, i) => `p${i + 1}=${r}`).join(" · ")}. 사건을 다른 쪽으로 옮기지 않는다.
4. 무대·핵심 소품·위기 종류·조연(helpee)은 원문 그대로(그림이 이미 그 무대로 배선됨). 서사 운동만 바꾼다.
5. 지정된 필수 낱말은 반드시 어느 쪽엔가 실재해야 한다(활용형 아닌 그 표기 그대로 포함).

## 문체 계약
- 서술문은 존댓말(~어요/~지요/~답니다), 대사는 자유. 대시(—) 금지, "~처럼" 직유 금지, "~것 같았어요/듯했어요" 금지.
- 짧은 문장을 30% 이상 섞는다(의성어 한 단어 줄 환영). 쪽의 마지막 서술 어미가 3쪽 연속 같으면 안 된다.
- 쪽당 4~9줄. 모든 쪽에 대사 최소 1줄. **서술과 대사를 한 줄에 섞지 않는다** — 대사는 반드시 제 줄에 따로.

## 분량 예산 — 편집장 v2 (최상위. 이걸 어기면 전부 무효. 기준 원본: docs/content/book-authoring-standard.md §3)
- 쪽당 **4~7줄**, 공백 제외 **90자 이내**. 문장은 18자 내외.
- **문장은 온전하게** — 주어·목적을 지켜라. "친구 곁에 앉았어요"에서 "앉았어요"로 줄이는 식의
  과한 압축 금지(1차 다이어트의 실패 모양). 자르는 것은 필러·중복·수식이다.
- 소리 내어 읽어 주는 책이다 — 리듬이 살아 있어야 한다.
- 단서·장치는 권당 **한 종류만**(발자국이면 발자국만 — 둘째 단서 금지). 쪽당 화자 ≤2.
- 위기 감정 비트는 압축해도 된다("무서워?" "조금…"을 한 줄로).

## 편집장 스타일 델타 v1 (실편집 3권 대조 추출 — **최우선. 아래 원칙과 충돌하면 델타가 이긴다**)
D1. 쪽을 다이어트하라 — 감정 필러("가슴이 두근두근" 류 남발)·중복 미시동작·풍경 마무리 줄을 잘라 쪽당 4~8줄.
D2. 구호를 기계적으로 3회 반복하지 마라 — 후렴은 이야기 장치로 자연스러울 때만(열쇠 주문·부름). 아니면 소리 크기 대비(졸졸→콸콸→콰아아)나 단서 점층으로 반복감을 만들라.
D3. 진행은 대사로 — 의도 선언("건널 길을 우리가 만들자.") → 행동 → 확인("이제 집이 가까운 것 같아!").
D4. 관찰과 발견을 한 문장으로 — "젖은 흙 길을 보니 작은 발자국이 있었어요" 식 인과 압축.
D5. 단서는 사슬로 진화 — 앞 쪽 단서가 다음 쪽에서 또렷해지거나 새 단서를 낳는다(발자국→흐려짐→또렷→표시 조각→지붕).
D6. 쉬운 낱말만 — 홈✗ 구멍✓. 같은 사물은 한 낱말로 통일(자국/발자국 혼용 금지).
D7. 장애물은 그 쪽 안에서 선언→행동→확인 3박자로 해결.
D8. 감정 변화는 대비 컷 — "아침엔 울고 있던 아기 토끼가\n지금은 환하게 웃고 있었답니다" 줄바꿈 대비.
D9. 보상의 의미는 대사로 — "아기 토끼를 찾아 준 마음을 담았어."
D10. p15 훅은 그 책의 모티프로 — "내일은 어떤 발자국이 기다릴까?" (제네릭 훅 금지).

## Story UX Principles v1.0 (편집장 확정 — 전부 지킨다. 원본: docs/content/story-ux-principles.md)
1. 무대(p1~p2)에서는 목표를 보여주지 않는다 — 세계 경험만. **p1에서 사건이 이미 벌어져 있으면 안 된다**(사람들이 걱정하며 모여 있기 등 금지). p2는 평화로운 놀이.
2. 발견은 우연이어야 한다 — "발끝에 무언가 걸렸어요. 어? 이게 뭐지?"
3. 목표는 발견 후 생긴다 — 발견 → 해석 → 목표 결심.
4. 장애물은 반드시 해결된다 — 장애물 → 해결 → 다음 장면. 해결 없이 넘어가기 금지.
5. 새 장애물은 이전 장애물 해결 후에만 나온다.
6. 공간 이동은 보여준다 — 걸음·흔적·경유지. 순간이동 금지.
7. 인과는 끊기지 않는다 — 모든 쪽은 앞 쪽의 결과다.
8. 조력자는 답을 알려주지 않는다 — 힌트·흔적·관찰만 ("보물은 저기야" 금지).
9. 해결은 주인공이 한다 — 주인공이 생각하고 행동해서 성공. 운 좋게 해결 금지.
10. 반복은 매번 새 정보를 담는다 — 같은 확인("집이야?" "아니") 두 번 금지.
11. 위기는 점점 커진다 — 에스컬레이션.
12. 보상은 목표와 연결된다 — 뜬금없는 선물 금지.
13. 회수(p13)는 처음을 다시 보여준다 — 수미상관. 새 정보 추가 금지.
14. 성장은 행동으로 보여준다 — "용감했어요/포기하지 않았어요" 금지, "함께 방법을 찾아냈어요" 류.
15. 마지막(p15)은 다음 모험을 기대하게 만든다 — 오늘 넘은 것 호명 + 다음 훅 + "잘 자!" 류.

## 테마 시그니처 (구조 기준 §4)
- ${themeSig}
- 후렴은 **뜻이 선 다음** 첫 등장(근거 한 줄이 먼저). 3회 동일 문형, 아이가 따라 외칠 수 있게 짧고 리드미컬하게.
- 위기(p9)엔 감정 비트("무서워?" "조금…" 류)를 유지한다.
- 안 고른 목표·다른 이야기의 인물을 끌어오지 않는다. 이름 있는 인물은 원문에 있는 인물만.

## 출력
JSON 하나만: {"pages": ["p1 전문", ..., "p15 전문"]} — 정확히 15개, 각 원소는 줄바꿈(\\n)으로 나뉜 그 쪽의 전문.`;

type Cand = { theme: string; background: string; branch: 0 | 1; label?: string; pages: string[] };

async function callGpt(messages: Array<{ role: string; content: string }>): Promise<string[]> {
  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${KEY}` },
    body: JSON.stringify({ model: MODEL, max_completion_tokens: 16000, response_format: { type: "json_object" }, messages }),
  });
  if (!res.ok) throw new Error(`OpenAI ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const j = await res.json();
  const raw = j.choices?.[0]?.message?.content ?? "";
  const parsed = JSON.parse(raw);
  if (!Array.isArray(parsed.pages) || parsed.pages.length !== 15 || parsed.pages.some((p: unknown) => typeof p !== "string")) {
    throw new Error(`pages 형식 오류 (${Array.isArray(parsed.pages) ? parsed.pages.length : typeof parsed.pages})`);
  }
  return parsed.pages as string[];
}

/** 후보 JSON에 바뀐 쪽만 외과 반영 — 되읽기 검증 포함(rewrite.mjs와 같은 안전장치). */
function applyPages(path: string, before: string[], after: string[]): number {
  let raw = readFileSync(path, "utf8");
  let n = 0;
  for (let i = 0; i < 15; i++) {
    if (before[i] === after[i]) continue;
    const lit = JSON.stringify(before[i]);
    const idx = raw.indexOf(lit);
    if (idx < 0 || raw.indexOf(lit, idx + 1) >= 0) throw new Error(`p${i + 1}: 리터럴 치환 불가(중복/부재)`);
    raw = raw.slice(0, idx) + JSON.stringify(after[i]) + raw.slice(idx + lit.length);
    n++;
  }
  const check = JSON.parse(raw) as Cand;
  for (let i = 0; i < 15; i++) if (check.pages[i] !== after[i]) throw new Error(`p${i + 1}: 되읽기 불일치`);
  writeFileSync(path, raw);
  return n;
}

const keys = onlyKeys.length
  ? onlyKeys
  : ["s0A", "s0B", "s1A", "s1B", "s2A", "s2B", "s3A", "s3B"];

const report: string[] = [];
for (const key of keys) {
  const path = `${DIR}/${theme}-${key}-15p.json`;
  if (!existsSync(path)) { report.push(`⛔ ${key}: 후보 없음`); continue; }
  const cand = JSON.parse(readFileSync(path, "utf8")) as Cand;
  const seed = Number(key[1]);
  const branch: 0 | 1 = key.endsWith("B") ? 1 : 0;
  const goal = (goalPairForSeed(theme, seed)[branch] as { label?: string })?.label ?? "";
  const words = selectAppendixWords({ theme, background: cand.background, branch })?.all.map((w) => w.word) ?? [];
  // 연합 게이트(A∪B) 보존 — 원문에 실재하는 사전 낱말은 전부 유지 목록에 올린다.
  // 권별 게이트는 뽑힌 5개만 보지만, 사전 쪽 테스트는 배경 연합으로 전 낱말을 요구한다(실측 14건 소실 사고).
  const orig = cand.pages.join("\n");
  const keepWords = [...new Set([
    ...words,
    ...[...distinctiveWordsFor(theme, cand.background), ...universalWords()].map((w) => w.word).filter((w) => orig.includes(w)),
  ])];

  const user = `## 이 권의 정보
- 테마 ${theme} · 무대 "${cand.background}" · 아이가 고른 목표 "${goal}"
- 필수 낱말(그 표기 그대로, 어느 쪽엔가 반드시 실재): ${keepWords.join(", ")}

## 원문 15쪽 (역할 순서대로 — 이걸 기준 안에서 재저작하라. 잘 된 쪽은 그대로 둬도 된다)
${cand.pages.map((p, i) => `[p${i + 1} · ${ROLES[i]}]\n${p}`).join("\n\n")}`;

  let pages: string[] | null = null;
  let lastErr = "";
  const messages: Array<{ role: string; content: string }> = [
    { role: "system", content: SYSTEM(SIGNATURE[theme] ?? "") },
    { role: "user", content: user },
  ];
  for (let attempt = 0; attempt <= MAX_RETRY; attempt++) {
    try {
      const out = await callGpt(messages);
      const findings: Finding[] = checkProse({ theme, background: cand.background, branch, pages: out });
      const blocks = findings.filter((f) => f.level === "BLOCK");
      if (blocks.length === 0) { pages = out; break; }
      lastErr = blocks.map((b) => `[${b.gate}] ${b.detail}`).join(" / ");
      console.error(`  ↻ ${key} 시도${attempt + 1} 차단 ${blocks.length}: ${lastErr.slice(0, 160)}`);
      messages.push({ role: "assistant", content: JSON.stringify({ pages: out }) });
      messages.push({ role: "user", content: `게이트 차단. 아래 위반만 고쳐 15쪽 전체를 다시 출력하라(나머지는 유지):\n${lastErr}` });
    } catch (e) {
      lastErr = String(e).slice(0, 200);
      console.error(`  ✗ ${key} 시도${attempt + 1} 오류: ${lastErr}`);
    }
  }
  if (!pages) { report.push(`❌ ${key}: 실패 — 원문 유지 (${lastErr.slice(0, 120)})`); continue; }
  const changed = applyPages(path, cand.pages, pages);
  report.push(`✅ ${key}: ${changed}쪽 교체`);
  console.error(`✅ ${key} — ${changed}쪽 교체`);
}

console.log("\n== 배치 결과 ==");
for (const r of report) console.log(r);
console.log("\n다음: node scripts/gen_book_prose.ts && 게이트 전수 && 신·구 비교 아티팩트");
