/**
 * gpt_rewrite_books.ts — 2단 분리 저작 파이프라인 (v3 · 베이크오프 판정 2026-08-06).
 *
 *   npx tsx scripts/gpt_rewrite_books.ts <theme> [s0A s1B ...]      # 미지정 = 그 테마 8권
 *
 * ## 왜 2단인가 (블라인드 베이크오프 실측)
 * 같은 책을 ①한 콜에 전 제약(구 파이프라인) ②프리폼 창작+계약 후처리 ③직접 저작으로
 * 만들어 편집장이 라벨 없이 판정 → **①만 탈락**. 제약 40개를 한 생성에 다 지우면
 * 창작력이 죽는다. 그래서 분리한다:
 *
 *   1단 창작 콜 — 제약 최소(세계 사실·15역할·분량·하이브리드 문체) → 자유 저작
 *   2단 계약 콜 — 1단 문장을 최대 보존하며 토큰·필수 낱말·존댓말만 입힘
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

const rawArgs = process.argv.slice(2);
const CLARITY = rawArgs.includes("--clarity");
const [theme, ...onlyKeys] = rawArgs.filter((a) => !a.startsWith("--"));
if (!theme) { console.error("사용: npx tsx scripts/gpt_rewrite_books.ts <theme> [s0A ...] [--clarity]"); process.exit(1); }

const ROLES = ["무대", "놀이", "발견", "문제", "결심", "이동", "작은 위기+해결", "전진·단서", "큰 위기", "해결", "절정", "보상", "회수", "성장", "작별"];

/** 1단 — 창작. 제약을 최소로 유지하는 것이 이 파이프라인의 존재 이유다. 여기에 규칙을 더하지 마라. */
const STAGE1_SYS = `너는 4~8세 그림책 작가다. 부모가 소리 내어 읽어 주는 15쪽 동화를 최고로 재밌게 써라.

## 스타일 (편집장 확정 하이브리드)
- 문장은 짧고 쉬운 말로. 아이가 바로 느끼는 표현("길이 과자 소리를 내네?").
- 대화가 살아 있게 — 인물끼리 주고받는 말("네 집 지붕은 어떤 클로버야?").
- 놀이 장면은 역할놀이·상상놀이로 기억에 남게("나는 낙엽 여왕!").
- 행동은 몸의 움직임으로("폴짝, 한 걸음 뛰었어요"). 그림으로 그리기 좋은 장면.
- 위기엔 캐릭터성 있는 유머("내 신발, 꿀꺽했어!"). 무섭게 만들지 않는다.
- 마무리(p13~15)는 따뜻하고 차분하게.

## 형식
- 쪽당 4~7줄, 공백 제외 90자 이내. 서술은 존댓말(~어요/~지요/~답니다), 대사는 자유.
- 쪽 역할 순서: ${ROLES.map((r, i) => `${i + 1}${r}`).join(" ")}.
- 주인공은 "별이", 여정을 함께하는 동행은 "짝꿍"이라고만 부른다(종 미정).
  ⚠️ "짝꿍"과 참고 원고의 다른 인물(친구·아기 동물·가족 등)은 **다른 존재다** — 합치거나 서로 바꾸지 마라.
  참고 원고에 "친구"가 나오면 그 친구는 짝꿍이 아니라 이야기 속 인물이니 그대로 "친구"로 둔다.
- 짝꿍은 **5쪽(결심)부터 등장**한다. 1~4쪽에서 별이는 혼자 무대·다른 인물과 논다(전 책 공통 구조).
- 무대·장소·소품·인물은 참고 원고에 있는 것만 쓴다. 새 장소·새 소품·새 인물 발명 금지 —
  재미는 문장과 몸 움직임으로 만든다.
- 참고 원고의 위기·해결 방식은 유지하되 문장과 장면은 자유롭게 새로 써라.
- 대시(—)와 "~처럼" 직유는 쓰지 않는다.

JSON만: {"pages":["p1 전문(줄바꿈 \\n)", ... 15개]}`;

/** 2단 — 계약 맞춤. 창작을 존중한다: 문장 추가·삭제 최소, 치환과 직조만. */
const STAGE2_SYS = `아래 원고에 기계 계약만 입혀라. **원고의 문장·장면·유머를 최대한 보존한다** — 새 내용 발명 금지.

1. 토큰 치환(각 쪽에서 해당하는 행동 문장을 토큰 줄로 바꾼다 — 토큰은 글자 그대로):
   p2의 놀이 행동 한 문장 → "{주인공:이는} %PLAY_ACT%."
   p3의 다가가는 행동 → "{주인공:이는} %APPROACH_ACT%."
   p7의 빠져나오는 행동 → "{주인공:이는} %OBSTACLE_ACT%."
   p8의 살펴보는 행동 → "{주인공:이는} %MID_ACT%."
   p10 첫머리에 → "{주인공:이는} %HELPER_와% 힘을 모았어요." + "%SOL1_ACT%" 두 줄
   p12의 기뻐하는 행동 → "{주인공:이는} %CELEBRATE_ACT%."
2. 이름 치환: 별이가→{주인공:이가} · 별이는→{주인공:이는} · 별이와→{주인공:과와} · 그 외 별이→{주인공}.
   "짝꿍"**만** %HELPER_가%(주어)/%HELPER_와%("~와 함께" 꼴)로 치환한다. "친구"·아기 동물·가족 등
   다른 인물은 **절대 %HELPER%로 치환하지 않는다** — 그 이름 그대로 둔다. "짝꿍은/짝꿍도"처럼 토큰이
   못 담는 조사면 문장을 %HELPER_가% 꼴로 살짝 고친다. 짝꿍의 종·신체(킁킁·날개·꼬리)·소지품 묘사는 제거.
   %HELPER% 토큰은 p5부터만 — p1~p4에 짝꿍이 있으면 그 줄을 빼거나 별이 단독 행동으로 고친다.
3. 필수 낱말을 자연스러운 자리에 직조(그 표기 그대로): 사용자 메시지의 목록.
4. 서술문은 존댓말 종결(~어요/~지요/~답니다)로, 쪽의 마지막 서술 어미가 3쪽 연속 같지 않게.
   대사와 서술을 한 줄에 섞지 않는다. 쪽당 4~7줄·90자 유지.
5. 문어체(살포시·사뿐히·은은하게) 금지, "~것 같았어요/듯했어요" 금지.

JSON만: {"pages":["p1 전문", ... 15개]}`;

/** 이해성 패스(--clarity) — 편집장 실지적 2026-08-06 07:37에서 일반화한 3결함만 최소 수정.
 * 재저작이 아니다: 문장이 이미 좋다는 판정 위에서, 4~8세가 인과를 못 따라가는 지점만 잇는다. */
const CLARITY_SYS = `너는 4~8세 이해성 검사원이다. 아래 동화 원고의 문장은 이미 좋다(간결·가독) — 문체를 바꾸지 마라.
오직 아래 3가지 결함만 찾아, **걸린 쪽만 최소로** 고쳐라. 안 걸린 쪽은 글자 하나 바꾸지 말고 그대로 반환한다.

1. 원인 없는 결과: 사건이 일어나는데 그 원인이 되는 성질이 글에 없다.
   예: "이끼가 초록초록했어요 → 앗, 내 발이 춤춰!" — 아이는 초록색과 미끄러짐을 못 잇는다.
   고침: 사건 앞에 원인 성질을 심는다("이끼가 미끌미끌했어요"). 색·모양 묘사만으로 사건을 일으키지 않는다.
2. 장면 도약: 다른 대상·장소·소리로 넘어가는데 연결어가 없다.
   예: "발끝에 빨간 조각들이 톡 걸렸지요. / 풀숲에서 낑낑 소리가 났어요." — 갑자기 낑낑?
   고침: "그때/그러자/그런데" 같은 연결어 한 단어를 문장 앞에 더한다.
3. 부름 비약: 인물이 A를 보고 B라고 부르는데 A→B 연결이 글에 없다.
   예: 빨간 조각을 보고 "어? 너는 누구 꼬리니?" — 조각이 왜 꼬리인지 아이는 모른다.
   고침: 연결 한 조각을 심거나("조각이 살랑 움직였지요"), 부름을 눈에 보이는 것에 맞춘다.
4. 참조 불명: 주어를 생략해 무엇이 무엇인지 알 수 없다.
   예: "별이는 조약돌을 높이 들었어요. / 커다란 나무와 딱 맞았지요." — 뭐가 나무와 맞았는지 모른다.
   고침: 주어와 관계를 살린다("조약돌의 나무 그림이 바로 앞 커다란 나무와 똑같이 생겼지요").
5. 연결어가 논리에 안 맞다: 순차인데 "그때", 반전인데 연결어 없음.
   구분 — 돌발·동시="그때" · 순서대로="그러고는·그리고" · 반전="하지만·그런데".
   예: "'보물 지도다!' / 그때 나무 구멍에 대고 외쳤어요. / … / 나온 건 껍질뿐이었어요."
   고침: "그러고는 나무 구멍에 대고 외쳤어요. / … / 하지만 나온 건 껍질뿐이었어요."

지켜라: %…%·{…} 토큰 원형 그대로 · 이야기·구조·등장 순서·낱말 유지 · 쪽당 4~7줄, 공백 제외 90자 ·
서술은 존댓말(~어요/~지요/~답니다), 대사와 서술을 한 줄에 안 섞음 · 대시(—)·"~처럼" 직유 금지.

JSON만: {"pages":["p1 전문(줄바꿈 \\n)", ... 15개]}`;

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
  if (!Array.isArray(parsed.pages) || parsed.pages.length !== 15 || parsed.pages.some((p: unknown) => typeof p !== "string")) {
    throw new Error(`pages 형식 오류 (${Array.isArray(parsed.pages) ? parsed.pages.length : typeof parsed.pages})`);
  }
  return parsed.pages as string[];
}

/** 후보 JSON에 바뀐 쪽만 외과 반영 — 되읽기 검증 포함. */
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

const keys = onlyKeys.length ? onlyKeys : ["s0A", "s0B", "s1A", "s1B", "s2A", "s2B", "s3A", "s3B"];
const report: string[] = [];

for (const key of keys) {
  const path = `${DIR}/${theme}-${key}-15p.json`;
  if (!existsSync(path)) { report.push(`⛔ ${key}: 후보 없음`); continue; }
  const cand = JSON.parse(readFileSync(path, "utf8")) as Cand;
  const seed = Number(key[1]);
  const branch: 0 | 1 = key.endsWith("B") ? 1 : 0;
  const goal = (goalPairForSeed(theme, seed)[branch] as { label?: string })?.label ?? "";
  const sel = selectAppendixWords({ theme, background: cand.background, branch })?.all.map((w) => w.word) ?? [];
  const orig = cand.pages.join("\n");
  const keepWords = [...new Set([
    ...sel,
    ...[...distinctiveWordsFor(theme, cand.background), ...universalWords()].map((w) => w.word).filter((w) => orig.includes(w)),
  ])];

  // 참고 원고는 토큰을 사람 말로 풀어 준다 — 1단이 토큰을 몰라야 자유롭게 쓴다.
  const refPages = cand.pages.map((p) => p
    .replace(/\{주인공:이가\}/g, "별이가").replace(/\{주인공:이는\}/g, "별이는")
    .replace(/\{주인공:과와\}/g, "별이와").replace(/\{주인공[^}]*\}/g, "별이")
    // "친구"가 아니라 "짝꿍" — 우정 테마의 진짜 친구(목표 인물)와 조력자가 1단에서 합쳐진 사고(2026-08-06).
    .replace(/%HELPER_가%/g, "짝꿍이").replace(/%HELPER_와%/g, "짝꿍과")
    .replace(/%[A-Z0-9_가-힣]+%\.?/g, "").replace(/\n{2,}/g, "\n").trim());

  const stage1User = `무대: ${cand.background} · 아이가 고른 목표: ${goal}

## 참고 원고 (세계 사실 유지용 — 문장·장면은 자유)
${refPages.map((p, i) => `[p${i + 1} · ${ROLES[i]}]\n${p}`).join("\n\n")}`;

  let pages: string[] | null = null;
  let lastErr = "";
  try {
    let messages: Array<{ role: string; content: string }>;
    if (CLARITY) {
      // 이해성 패스 — 창작 없음, 현재 원고(토큰 포함)를 최소 수정
      messages = [
        { role: "system", content: CLARITY_SYS },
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
        { role: "user", content: `필수 낱말: ${keepWords.join(", ")}\n\n## 원고\n${draft.map((p, i) => `[p${i + 1}]\n${p}`).join("\n\n")}` },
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
        messages.push({ role: "user", content: `게이트 차단. 아래 위반만 고쳐 15쪽 전체를 다시 출력(나머지 보존):\n${lastErr}` });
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
