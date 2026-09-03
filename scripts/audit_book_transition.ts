/**
 * audit_book_transition.ts — **쪽 안에서 장면이 튀는 자리에 이음말이 있는가.**
 *
 * ## 편집장 지적 (2026-09-04)
 * 「“비밀! 아주아주 소중한 거야.”  ⏎  {주인공:이가} 베개를 꼭 끌어안는 순간, 퍽!」
 * > "완전 다른 내용이 같은 페이지에 나오는거잖아 … 「그때」 이런식으로 상황에 맞는 연결어가 필요하잖아"
 *
 * 형제 권이 이미 답을 갖고 있다 — family-s3B p5는 「**그때** 퍽! 등 뒤 베개가 터졌어요」다.
 * 같은 사건인데 s3A만 이음말이 없다. 축은 실재하고 **불균등**하다.
 *
 * ## 왜 새 스크립트인가 (규칙은 이미 있는데)
 * 표준 §6-2 원칙 2에 「이음말은 논리대로(돌발=그때·순서=그러고는·반전=하지만)」가 있고
 * `gpt_rewrite_books.ts --inspect`에 구현도 돼 있다. 그런데 **4원칙 15불릿 중 1개**다 —
 * 한 콜에 열다섯을 지우면 어느 것도 전수로 안 걸린다(제약 누적 = 판 나를 죽인 그 실수).
 * 챗은 이미 단일축으로 쪼개 놨다(`audit_chat_*` 7종). 책에도 같은 분해를 준다.
 *
 * ## 🔴 정규식 게이트를 만들지 않는 이유
 * 표준 §6-2 가드: **「표면 지표(명사 겹침·연결어 수)로는 베스트가 안 갈렸다」** — 이미 반증된 프록시다.
 * 그래서 축 1(의미)은 **L2 LLM**이 보고, 축 2(계약)만 결정론으로 잰다.
 *
 * ## 두 축
 * - **축 1 (--llm)** — 한국어 쪽 안 장면 전환. 이음말이 빠진 자리를 LLM이 지목하고 «줄 머리 흡수» 안을 낸다.
 * - **축 2 (기본)** — 한↔영 이음말 정합. 48권 2,705줄이 **줄 단위로 짝**이라 결정론으로 잡힌다.
 *
 * ## A안 계약 (편집장 확정 2026-09-04)
 * 기존 줄 **머리에 흡수**만 한다 — 새 줄 금지·문장 재작성 금지. 검수 종결 24권을 보존한다.
 * 수정 후 `check_book_prose.ts`의 분량(줄)·분량(글자) 게이트를 반드시 다시 돌린다.
 *
 * 사용: node scripts/audit_book_transition.ts [--llm] [--theme <이름>] [--out <경로>]
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { listProseFiles, proseKeyOf, BOOK_PROSE_DIR } from "./bookProseFiles.ts";

const args = process.argv.slice(2);
const USE_LLM = args.includes("--llm");
const THEME = args[args.indexOf("--theme") + 1] && args.includes("--theme") ? args[args.indexOf("--theme") + 1] : undefined;
const OUT = args.includes("--out") ? args[args.indexOf("--out") + 1] : ".tmp-audit/transition-report.json";
/**
 * 🔴 한 판은 전수가 아니다 (2026-09-04 실측). 같은 48권에 같은 프롬프트를 두 번 돌렸더니
 * 원시 발견이 **29건 → 17건**이었다. LLM 심판은 재현되지 않는다 — 「한 번 돌렸고 N건 나왔다」는
 * 「N건이 있다」가 아니라 「이번에 N건을 봤다」다.
 * 그래서 여러 판을 돌려 **합집합**으로 묶는다. 같은 자리(권·쪽·줄)는 한 번만 센다.
 */
const PASSES = args.includes("--passes") ? Math.max(1, Number(args[args.indexOf("--passes") + 1]) || 1) : 1;
const PAGES = 10;
const EN_DIR = `${BOOK_PROSE_DIR}/en`;
const MODEL = "gpt-4o"; // ⚠️ 절대룰 #2 — 바꾸지 않는다

// ── 축 2: 한↔영 이음말 정합 (결정론) ──────────────────────────────────────────

/** 한국어 전환 표지 — 줄 «머리»에 서는 것만. 실측 상위 어절에서 뽑았다(추측 아님). */
export const KO_HEAD = ["그때", "그런데", "하지만", "그러자", "그러곤", "그러고는", "그러다", "그리고",
  "이윽고", "드디어", "마침내", "어느새", "그래도", "그럼", "오히려", "이제", "다시", "대신",
  "그래서", "먼저", "이번엔", "이번에는", "다음엔", "다음에는", "잠시 후", "얼마 뒤", "때마침", "마침", "곧"];
/** EN만 판정의 반증용 — 머리가 아니어도 한국어가 전환을 표시하고 있는가. */
const KO_ANY = [...KO_HEAD, "그러며", "하더니", "더니", "자마자", "순간"];

/** 영어는 전환을 문장 «안»에서도 받는다(「finally reached」) — KO만 판정엔 이 넓은 집합을 쓴다. */
const EN_ANY_WORDS = ["just then", "then", "but", "suddenly", "all at once", "finally", "at last",
  "soon", "now", "again", "still", "instead", "yet", "however", "meanwhile", "before long",
  "in no time", "once more", "right away", "that's when", "that’s when", "this time",
  "next time", "after that", "later", "by then", "as soon as", "the moment"];
/** 맨접속은 «머리»에 설 때만 전환으로 친다 — 문장 안 and·so는 접속이지 전환이 아니다(오탐 350건 실측). */
const EN_HEAD_ONLY = ["and", "so", "next"];
const EN_ANY_RE = new RegExp(`(^|[^\\w])(${EN_ANY_WORDS.join("|")})([^\\w]|$)`, "i");
/** 「next to」는 자리를 가리키는 말이지 전환이 아니다. */
const EN_POSITIONAL = /\bnext to\b/i;

const unquote = (l: string) => l.trim().replace(/^[“"']/, "");
export const koHead = (l: string) => KO_HEAD.find((k) => unquote(l).startsWith(k));
const koAny = (l: string) => KO_ANY.find((k) => l.includes(k));
/**
 * 🔴 두 방향은 **같은 자를 쓰면 안 된다**(2026-09-04 실측: 같이 쓰면 EN만이 6→77로 부푼다).
 * - KO만 판정: 한국어가 머리에 표지를 세웠는데 영어가 **어디에도** 안 받았는가 → `enMark`(줄 전체)
 * - EN만 판정: 영어가 **머리에** 표지를 세웠는데 한국어엔 없는가 → `enHead`(줄 머리)
 * 영어는 전환을 문장 안에서도 받지만(「finally reached」), 문장 안의 then·but은 접속이지 전환이 아니다.
 */
export function enHead(l: string): string | undefined {
  const t = unquote(l);
  if (EN_POSITIONAL.test(t)) return undefined;
  return [...EN_HEAD_ONLY, ...EN_ANY_WORDS].find((w) => new RegExp(`^${w}\\b`, "i").test(t));
}

export function enMark(l: string): string | undefined {
  const t = unquote(l);
  if (EN_POSITIONAL.test(t)) return undefined;
  const head = EN_HEAD_ONLY.find((w) => new RegExp(`^${w}\\b`, "i").test(t));
  if (head) return head;
  const m = EN_ANY_RE.exec(t);
  return m ? m[2] : undefined;
}

/**
 * 축 1 제안을 **결정론으로 거른다.** 프롬프트에 다 썼는데도 모델이 어긴 것들이다
 * (편집장이 첫 판에서 즉시 발견, 2026-09-04). 층을 지킨다 —
 * 「어디가 튀는가」는 의미(L2), 「거기 붙여도 되는가」는 계약(여기)이다.
 */
export const ALLOWED_ADD = ["그때", "그러고는", "그리고", "하지만", "그런데", "그러자", "어느새", "이윽고", "그러다"];
/**
 * 줄의 **첫 마디**가 이미 뒤를 당기고 있으면 이음말은 군더더기다.
 * 🔴 초판은 줄 «끝»(`…$`)을 봤는데 실제 사례는 전부 줄 «앞»에 있었다 —
 * 「밟자마자 뿅! 몸이 튀어…」·「{주인공:이가} 속상해하자, %HELPER_가%…」. 자를 반대로 들었다.
 * 그래서 첫 쉼표(또는 앞 20자) 안에서만 찾는다.
 */
const LINK_ENDING = /(?:자마자|더니|[가-힣]자,|는 순간|던 순간)/;
const ALREADY_LINKED = (line: string) => {
  const head = line.split(/[,!?.]/)[0].slice(0, 24) + (line.includes(",") ? "," : "");
  return LINK_ENDING.test(head);
};

export function rejectAdd(before: string, add: string, lineNo: number): string | undefined {
  if (lineNo === 1) return "쪽 첫 줄 — 이을 앞이 없다";
  if (/^\s*[“"']/.test(before)) return "대사 줄 — 따옴표 안에 이음말이 들어간다";
  if (koHead(before)) return `이미 「${koHead(before)}」로 열린다`;
  if (!ALLOWED_ADD.includes(add)) return `허용 목록 밖 이음말 「${add}」 — 문어체·조어 위험`;
  if (ALREADY_LINKED(before.trim())) return "앞 어절이 이미 이어 준다(-자/-자마자/-더니/-순간)";
  return undefined;
}

export type Gap = { book: string; page: number; line: number; ko: string; en: string; kind: "KO만" | "EN만"; mark: string };

export function findParityGaps(books: Array<{ key: string; ko: string[]; en: string[] }>): Gap[] {
  const out: Gap[] = [];
  for (const b of books) {
    b.ko.forEach((p, pi) => {
      const kl = p.split("\n"), el = (b.en[pi] ?? "").split("\n");
      if (kl.length !== el.length) return; // 줄 수가 다르면 짝을 못 맞춘다(다른 게이트 몫)
      kl.forEach((k, li) => {
        const e = el[li] ?? "";
        const kh = koHead(k);
        const base = { book: b.key, page: pi + 1, line: li + 1, ko: k.trim(), en: e.trim() };
        if (kh && !enMark(e)) out.push({ ...base, kind: "KO만", mark: kh });
        else if (!kh && !koAny(k)) { const eh = enHead(e); if (eh) out.push({ ...base, kind: "EN만", mark: eh }); }
      });
    });
  }
  return out;
}

// ── 축 1: 한국어 쪽 안 장면 전환 (LLM · L2) ─────────────────────────────────

const SYSTEM = `너는 4~8세 그림책 검수원이다. **딱 한 가지만** 본다.

# 보는 것
한 쪽 안에서 **장면이 튀는 자리에 이음말이 있는가.**
앞줄과 뒷줄이 완전히 다른 일인데 아무 표지 없이 붙어 있으면 아이는 그림을 다시 그려야 한다.

실제 반려 사례 (family-s3A p5):
  “비밀! 아주아주 소중한 거야.”
  {주인공:이가} 베개를 꼭 끌어안는 순간, 퍽!     ← 대화하다가 갑자기 사건. 표지가 없다.
형제 권(family-s3B)은 같은 사건을 이렇게 쓴다:
  **그때** 퍽! 등 뒤 베개가 터졌어요.            ← 「그때」가 돌발을 연다.

# 이음말은 논리대로 (표준 §6-2 원칙 2)
  돌발·갑작스러운 사건 = **그때** · 순서·이어짐 = **그러고는 / 그리고** · 반전 = **하지만 / 그런데**
  결과 = **그러자** · 시간 경과 = **어느새 / 이윽고**
상황에 안 맞는 이음말은 없느니만 못하다. 「그때」를 기계적으로 박지 마라.

# 🔴 고치는 방법 (편집장 확정 — 어기면 반려)
- **기존 줄의 «머리»에 이음말만 얹는다.** 줄을 새로 만들지 않는다. 문장을 다시 쓰지 않는다.
- 낱말·사건·순서·따옴표·토큰(%…%·{…})은 **글자 하나도** 바꾸지 않는다.
- 쪽의 줄 수는 그대로, 공백 제외 글자 수는 **102자를 넘기면 안 된다**(현재 글자 수를 함께 준다).

# 결함이 아닌 것 (고치지 마라 — 과탐지가 최악이다)
- **사건이 갑자기 일어나는 것 자체는 정상이다** — 그림책의 인과 절반은 그림이 잇는다.
  원인을 «설명하는 줄»을 요구하지 마라. 다만 돌발에도 **표지 한 낱말**은 필요하다.
  「원인을 더 써라」는 반려다. 「그때를 붙여라」는 이 감사가 찾는 것이다.
- 대사와 대사가 이어지는 것 · 의성어 한 줄 · 시적 압축 리듬 · 장식 묘사
- 쪽의 **첫 줄** — 앞이 없으니 이을 것도 없다
- 이미 이음말이 있거나, 앞줄이 「~하자」·「~더니」·「~순간」으로 이미 이어 준 자리

# ⚠️ 줄 수는 신경 쓰지 마라
이음말은 **기존 줄의 머리에 얹는 것**이라 줄이 늘지 않는다. 8줄짜리 쪽도 대상이다 —
오히려 쪽이 빽빽할수록 장면이 튄다. 글자 예산은 사람이 판에서 보고 정하니 너는 판정만 해라.

# 출력
각 쪽에 번호가 있다. **열 쪽을 하나도 빠짐없이** 본 다음 오직 이 JSON만 낸다:

{"checked": <실제로 검사한 쪽 수>, "findings": [ {"page": <쪽>, "line": <1부터 세는 줄 번호>, "add": "<그 줄 머리에 붙일 이음말 한 낱말>", "why": "<한국어 한 구절>"} ]}

- 걸리는 자리가 없으면 findings 를 빈 배열로 둔다.
- checked 는 반드시 열이다 — 열보다 작으면 네가 건너뛴 것이다.
- 한 쪽에 두 자리가 걸리면 둘 다 넣는다.
- 산문·코드펜스 금지.
`;

type Finding = { page: number; line: number; add: string; why?: string };
type Reply = { checked?: number; findings?: Finding[] };

function loadKey(): string | undefined {
  if (process.env.OPENAI_API_KEY) return process.env.OPENAI_API_KEY;
  if (existsSync(".env")) for (const l of readFileSync(".env", "utf8").split("\n")) {
    const m = l.match(/^OPENAI_API_KEY=["']?([^"'\n]+)["']?/); if (m) return m[1];
  }
  return undefined;
}

/** 공백·토큰을 뺀 글자 수 — check_book_prose.ts의 분량(글자) 게이트와 같은 셈법. */
export const charsOf = (page: string) =>
  page.replace(/[\s%{}A-Z_:가-힣]*?%|\{[^}]+\}/g, "").replace(/\s/g, "").length;

async function judgeBook(key: string, pages: string[], apiKey: string): Promise<Reply> {
  const body = pages.map((p, i) => {
    const lines = p.split("\n").map((l, j) => `  ${j + 1}| ${l}`).join("\n");
    return `[쪽 ${i + 1}] (현재 ${p.split("\n").length}줄 · ${charsOf(p)}자)\n${lines}`;
  }).join("\n\n");
  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({
      model: MODEL, response_format: { type: "json_object" }, max_completion_tokens: 4000,
      messages: [{ role: "system", content: SYSTEM }, { role: "user", content: `제목: ${key}\n\n${body}` }],
    }),
  });
  if (!res.ok) throw new Error(`OpenAI ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const j = await res.json();
  return JSON.parse(j.choices?.[0]?.message?.content ?? "{}") as Reply;
}

type Jump = { book: string; page: number; line: number; add: string; why: string; before: string; chars: number; lines: number };

// ── CLI ─────────────────────────────────────────────────────────────────────
// 🔴 테스트·다른 스크립트가 이 모듈을 import하면 CLI가 돌면 안 된다(check_book_prose와 같은 규율).
if (import.meta.main) {
const books: Array<{ key: string; ko: string[]; en: string[] }> = [];
for (const f of listProseFiles(EN_DIR, PAGES)) {
  const key = proseKeyOf(f, PAGES);
  if (THEME && !key.startsWith(THEME)) continue;
  books.push({
    key,
    ko: (JSON.parse(readFileSync(`${BOOK_PROSE_DIR}/${f}`, "utf8")) as { pages: string[] }).pages,
    en: (JSON.parse(readFileSync(`${EN_DIR}/${f}`, "utf8")) as { pages: string[] }).pages,
  });
}

/* 이미 낸 리포트에 결정론 필터만 다시 먹인다 — API를 다시 부르지 않는다.
   필터를 «베껴 쓰지» 않으려면 자가 재적용이 유일한 정직한 경로다(DEV-LESSONS: 베낀 테스트). */
if (args.includes("--refilter")) {
  const rep = JSON.parse(readFileSync(OUT, "utf8")) as { jumps: Jump[] };
  const kept = rep.jumps.filter((j) => !rejectAdd(j.before, j.add, j.line));
  for (const j of rep.jumps) { const r = rejectAdd(j.before, j.add, j.line);
    if (r) console.log(`   ↩︎ ${j.book} p${j.page}L${j.line}: ${r}`); }
  const lost = rep.jumps.length - kept.length;
  writeFileSync(OUT, JSON.stringify({ ...rep, jumps: kept }, null, 2));
  console.log(`재필터 — 축 1 ${rep.jumps.length} → ${kept.length} (이미 이음말이 있어 버린 제안 ${lost})`);
  process.exit(0);
}

const gaps = findParityGaps(books);
console.log(`축 2 · 한↔영 이음말 정합 — ${books.length}권 검사, 어긋난 자리 ${gaps.length}`);
console.log(`   KO만(영어가 흘림) ${gaps.filter((g) => g.kind === "KO만").length} · EN만(영어가 지어냄) ${gaps.filter((g) => g.kind === "EN만").length}`);

const jumps: Jump[] = [];
const skipped: string[] = [];
type Dropped = { book: string; page: number; line: number; add: string; why: string; before: string; reason: string };
const dropped: Dropped[] = [];

if (USE_LLM) {
  const apiKey = loadKey();
  if (!apiKey) { console.error("OPENAI_API_KEY 없음 — 축 1은 건너뛴다"); process.exit(1); }
  const seen = new Set<string>();
  for (let pass = 1; pass <= PASSES; pass++) {
  if (PASSES > 1) process.stdout.write(`\n  ${pass}판 `);
  for (const b of books) {
    try {
      const v = await judgeBook(b.key, b.ko, apiKey);
      /* 🔴 «검사한 쪽 수»를 같이 받는 이유: 처음엔 쪽별 map을 요구했더니 모델이 예시를 베껴
         `{"1":{"ok":true}}` 한 쪽만 돌려주고 나머지 아홉 쪽을 안 봤다 — 그런데 결과는
         「결함 0」으로 초록이었다. 침묵과 통과가 구별이 안 되면 그 게이트는 거짓말을 한다. */
      if ((v.checked ?? 0) < PAGES) skipped.push(`${b.key}(${v.checked ?? 0}/${PAGES}쪽)`);
      for (const f of v.findings ?? []) {
        const page = b.ko[f.page - 1]; if (!page || !f.add) continue;
        const lines = page.split("\n");
        const before = lines[f.line - 1]; if (!before) continue;
        /* 🔴 「이미 이음말이 있는 줄은 빼라」를 프롬프트에 썼지만 모델은 안 지켰다 — 29건 중 7건이
           「그런데 그런데 호랑이 인형이…」였다(편집장 즉시 발견 2026-09-04). 줄 머리에 표지가
           **있는가**는 정규식이 답하는 계약이지 LLM이 판단할 의미가 아니다. 층을 지킨다:
           의미(어디가 튀는가)는 L2, 계약(이미 있는가)은 여기서 결정론으로 막는다. */
        const reject = rejectAdd(before, f.add, f.line);
        if (reject) {
          const at = `${b.key}/${f.page}/${f.line}`;
          if (!seen.has(`x${at}`)) { seen.add(`x${at}`);
            dropped.push({ book: b.key, page: f.page, line: f.line, add: f.add,
              why: f.why ?? "", before, reason: reject }); }
          continue;
        }
        const at = `${b.key}/${f.page}/${f.line}`;
        if (seen.has(at)) continue;   // 다른 판이 이미 찾은 자리
        seen.add(at);
        jumps.push({ book: b.key, page: f.page, line: f.line, add: f.add,
          why: f.why ?? "", before, chars: charsOf(page), lines: lines.length });
      }
      process.stdout.write(".");
    } catch (e) { process.stdout.write("!"); console.error(`\n${b.key}: ${(e as Error).message}`); }
  }
  }
  console.log(`\n축 1 · 쪽 안 장면 전환 — 이음말이 빠진 자리 ${jumps.length} (${PASSES}판 합집합)`);
  if (skipped.length) console.log(`   ⚠️ 열 쪽을 다 못 본 권 ${skipped.length}: ${skipped.join(" · ")}`);
  if (dropped.length) console.log(`   ↩︎ 필터가 버린 제안 ${dropped.length}: ${dropped.map((d) => `${d.book} p${d.page}L${d.line}(${d.reason})`).join(" · ")}`);
}

writeFileSync(OUT, /* 버린 제안도 남긴다 — 편집장이 필터를 뒤집을 수 있어야 한다(「뭘 바꿨는지 다 보여줘」). */
  JSON.stringify({ generatedAt: new Date().toISOString(), books: books.length, passes: PASSES, gaps, jumps, dropped }, null, 2));
console.log(`리포트 → ${OUT}`);
}
