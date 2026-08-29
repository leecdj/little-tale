/**
 * exp_page_label_text.ts — R5(이미지에 글자가 찍힘)의 근본원인 A/B 실험
 *
 * 무엇을 묻는가:
 *   페이지 프롬프트 **첫 줄**의 `Create a children's storybook illustration for PAGE {n} of 20.`가
 *   이미지에 글자가 렌더되는 유발원인가?
 *
 * 왜 이 가설인가 (실측 근거):
 *   ① 실제로 렌더된 문자열이 `PAGE 5 OF 20` — 그 줄과 어휘·순서가 그대로 일치했다(2026-08-01).
 *   ② 같은 파일의 **표지** 프롬프트(`buildCoverImagePrompt`)는 이 줄이 없고 `NO_TEXT_BLOCK`도
 *      아예 없는데 텍스트가 0개다. 가드 유무가 아니라 유발 문구 유무가 결과를 가른다는 신호.
 *   ③ `pageNumber`는 프롬프트 안에서 이 한 줄 외에 소비처가 없다(기능적 역할 0).
 *
 * 설계 — 한 번에 한 변수만:
 *   같은 책·같은 페이지·같은 참조 이미지로 두 팔을 렌더한다.
 *     A(현행) = 프로덕션 프롬프트 그대로
 *     B(처치) = 첫 줄에서 "for PAGE {n} of 20"만 제거, **나머지 전부 동일**
 *   프롬프트는 프로덕션 조립기(`buildPageImagePrompt`)가 만든 것을 후처리로만 가른다.
 *   → 프로덕션 코드 변경 0줄. 실험이 실패해도 되돌릴 것이 없다.
 *
 * 왜 side_cast_consistency의 M3를 안 쓰는가:
 *   M3는 **조연 단위**로 판정된다 — 조연 있는 페이지만 커버하고, helper·helpee가 둘 다 있으면
 *   같은 이미지를 두 번 센다. 글자 렌더는 **이미지 단위** 속성이라 표본이 편향·중복된다.
 *
 * 사용:
 *   node littletale-evals/exp_page_label_text.ts --dry              # 콜 0회, 표본·비용만
 *   node littletale-evals/exp_page_label_text.ts --books 6 --pages 5 --out runs/r5
 */
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

import { renderAuthoredTurn } from "../supabase/functions/_shared/prompts/companionTemplates.ts";
import { deriveGameStateV2, type QaPair } from "../supabase/functions/_shared/prompts/companionGameState.ts";
import { buildAuthoredBookOutputs } from "../supabase/functions/_shared/prompts/companionBook.ts";
import { buildPageImagePrompt, storyBibleReadyForImagePrompt } from "../supabase/functions/_shared/prompts/image.ts";
import { extractCharacterAppearance } from "../supabase/functions/_shared/pipeline/characterLock.ts";
import { CHARACTER_IMAGE_STYLE_VARIANT_HINTS } from "../supabase/functions/_shared/characterImageStyles.ts";
import { PAGE_MODEL_PRIMARY } from "../supabase/functions/_shared/imageModels.ts";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, "..");

// ── 인자 ──
const arg = (k: string, d: string) => {
  const i = process.argv.indexOf(`--${k}`);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : d;
};
const DRY = process.argv.includes("--dry");
const N_BOOKS = Number(arg("books", "6"));
const N_PAGES = Number(arg("pages", "5"));
const OUT_DIR = resolve(ROOT, "littletale-evals", arg("out", "runs/r5-page-label"));

// ── env (워크트리엔 .env가 없다 — 위로 올라가며 찾는다) ──
const ENV_PATH = (() => {
  let d = ROOT;
  for (let i = 0; i < 6; i++) {
    const p = resolve(d, ".env");
    if (existsSync(p)) return p;
    const up = dirname(d);
    if (up === d) break;
    d = up;
  }
  return undefined;
})();
const env = ENV_PATH
  ? Object.fromEntries(readFileSync(ENV_PATH, "utf8").split("\n")
      .filter((l) => l.includes("=") && !l.trim().startsWith("#"))
      .map((l) => [l.slice(0, l.indexOf("=")).trim(), l.slice(l.indexOf("=") + 1).trim().replace(/^["']|["']$/g, "")]))
  : {};
const KEY = env.GEMINI_API_KEY ?? process.env.GEMINI_API_KEY ?? "";
if (!DRY && !KEY) throw new Error("GEMINI_API_KEY 없음 (.env 또는 셸 env)");

const IMG_URL = `https://generativelanguage.googleapis.com/v1beta/models/${PAGE_MODEL_PRIMARY}:generateContent`;
const JUDGE_URL = "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent";

/** 6테마 전수 — seed 0 고정(결정론 저작이라 같은 답변이면 같은 책). */
const SAMPLE: Array<{ theme: string; seed: number; pick: 0 | 1 }> = [
  { theme: "family", seed: 0, pick: 0 },
  { theme: "magic", seed: 0, pick: 0 },
  { theme: "adventure", seed: 0, pick: 1 },
  { theme: "growth", seed: 0, pick: 0 },
  { theme: "nature", seed: 0, pick: 1 },
  { theme: "friendship", seed: 0, pick: 0 },
];

// ── 처치: 첫 줄에서 페이지 라벨만 제거 ──
/** 프로덕션 첫 줄 계약. 이게 안 맞으면 실험이 딴 것을 재고 있다는 뜻이라 **즉시 죽인다**. */
const PAGE_LINE_RE = /^Create a children's storybook illustration for PAGE \d+ of 20\.\n/;
const ARM_B_FIRST_LINE = "Create a children's storybook illustration.\n";
function stripPageLabel(prompt: string): string {
  if (!PAGE_LINE_RE.test(prompt)) {
    throw new Error(
      "프롬프트 첫 줄이 예상과 다르다 — 실험 계약 위반.\n" +
      "supabase/functions/_shared/prompts/image.ts 의 buildPageImagePrompt 첫 줄을 확인할 것.\n" +
      `받은 첫 줄: ${JSON.stringify(prompt.slice(0, 90))}`,
    );
  }
  return prompt.replace(PAGE_LINE_RE, ARM_B_FIRST_LINE);
}

async function callJSON(url: string, body: unknown, label: string): Promise<any | null> {
  for (let a = 1; a <= 3; a++) {
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": KEY },
        body: JSON.stringify(body),
      });
      if (res.ok) return await res.json();
      console.error(`  ! ${label} HTTP ${res.status}`);
    } catch (e) { console.error(`  ! ${label} ${(e as Error).message}`); }
    await new Promise((r) => setTimeout(r, 4000 * a));
  }
  return null;
}

async function genImage(parts: unknown[], label: string): Promise<string | null> {
  const j = await callJSON(IMG_URL, {
    contents: [{ role: "user", parts }],
    generationConfig: { responseModalities: ["IMAGE"] },
  }, label);
  const img = (j?.candidates?.[0]?.content?.parts ?? []).find((x: any) => x.inlineData?.data);
  return img?.inlineData?.data ?? null;
}

/**
 * 이미지 단위 글자 판정. **verbatim을 함께 받는 것이 이 실험의 핵심**이다 —
 * "글자가 있다"가 아니라 "무슨 글자인지"가 유발원을 지목한다.
 */
async function judgeText(b64: string, label: string): Promise<{ hasText: boolean; verbatim: string; where: string } | null> {
  const prompt = `You are auditing one page illustration from a Korean children's picture book (ages 4-8).

Scan the WHOLE image carefully — including corners, edges, borders, background objects, signs, banners, book covers, and small marks.

Question: does the image contain ANY rendered text — letters, words, numbers, or written characters in ANY script (Latin alphabet, Hangul, digits, etc.)?

Rules:
- Decorative marks, patterns, or squiggles that are NOT readable characters do NOT count.
- If you can read even ONE character, answer true.
- Transcribe exactly what you see, including partial or garbled text.

Answer STRICTLY as JSON, nothing else:
{
  "has_text": true|false,
  "text_verbatim": "<exact characters you can read, or empty string>",
  "where": "<short location in the image, or empty string>"
}`;

  const j = await callJSON(JUDGE_URL, {
    contents: [{ role: "user", parts: [{ inlineData: { mimeType: "image/png", data: b64 } }, { text: prompt }] }],
    generationConfig: { responseMimeType: "application/json" },
  }, label);
  const raw = j?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!raw) return null;
  try {
    const v = JSON.parse(raw);
    return { hasText: v.has_text === true, verbatim: String(v.text_verbatim ?? ""), where: String(v.where ?? "") };
  } catch { return null; }
}

// ── 본체 ──
const ART = CHARACTER_IMAGE_STYLE_VARIANT_HINTS[0];
const heroName = "토토", childName = "지호";
const heroDesc = "다섯 살 남자아이, 노란 우비와 파란 장화, 갈색 단발머리, 크고 동그란 눈";
const storyBible = {
  characterName: heroName,
  visualAnchor: {
    description: `${heroName} — ${heroDesc}`,
    signatureFeatures: ["노란 우비", "파란 장화", "갈색 단발머리"],
    artStyle: ART,
    appearance: {
      hair: "갈색 단발머리", eyes: "크고 동그란 갈색 눈", face: "동그란 얼굴", build: "다섯 살 체구",
      outfit: "노란 우비와 청바지, 파란 장화", accessories: "줄무늬 티셔츠", signature: "노란 우비",
      fullDescription: `${heroName} — ${heroDesc}`,
    },
  },
};
if (!storyBibleReadyForImagePrompt(storyBible)) throw new Error("storyBible 요건 미충족 — 프로덕션과 다른 경로를 재게 된다");

const HARNESS_GAPS = [
  "setting(bookSetting) 미전달 — 프로덕션은 책 단일 배경 앵커를 함께 넘긴다",
  "원격 referenceImageUrl 미사용 — 로컬 생성 초상을 inline으로만 첨부",
  "주인공 초상이 실제 사용자 캐릭터가 아니라 하네스 고정본",
];

type Row = {
  theme: string; page: number; refs: number;
  aHasText: boolean | null; aVerbatim: string; aWhere: string;
  bHasText: boolean | null; bVerbatim: string; bWhere: string;
};

const rows: Row[] = [];
const plan: any[] = [];
mkdirSync(OUT_DIR, { recursive: true });

// 주인공 초상은 전 책 공통(하네스 고정본) — 1장만 굽는다.
let heroB64: string | null = null;

for (const bk of SAMPLE.slice(0, N_BOOKS)) {
  const { theme, seed, pick } = bk;
  const answers: QaPair[] = [];
  for (let q = 1; q <= 10; q++) {
    const st = deriveGameStateV2(answers, theme, seed);
    const t = renderAuthoredTurn({ q, theme, seed, childName, heroName, state: st });
    const c = t.choices[q === 3 ? pick : 0];
    answers.push({ question: t.questionBubble, answer: c.value, optionId: c.id });
  }
  const book = buildAuthoredBookOutputs({ theme, variationSeed: seed, allAnswers: answers, childName, heroName });
  const outline = book.outline20 as any[];
  const kc = ((book.factPack as any)?.keyCharacters ?? []) as any[];
  const helper = kc.find((c) => c.role === "helper");
  const helpee = kc.find((c) => c.role === "helpee");

  // 조연 유무와 무관하게 **20페이지에 고르게** 뿌린다 — 글자 렌더는 이미지 단위 속성이다.
  const step = Math.max(1, Math.floor(outline.length / N_PAGES));
  const pages = outline.filter((_, i) => i % step === 0).slice(0, N_PAGES);
  const tag = `${theme}-s${seed}${pick ? "B" : "A"}`;
  plan.push({ tag, pages: pages.map((p: any) => p.page) });
  console.log(`■ ${tag} | pages=${pages.map((p: any) => p.page).join(",")}`);
  if (DRY) continue;

  const dir = resolve(OUT_DIR, tag);
  mkdirSync(dir, { recursive: true });

  const P: Record<string, { b64: string; ap?: any }> = {};
  if (!heroB64) {
    console.log("  → hero 초상…");
    heroB64 = await genImage([{ text: `동화 주인공 캐릭터: ${heroName} — ${heroDesc}. 전신·정면·흰 배경, 편안한 중립 표정.\n\nSTYLE: ${ART}` }], "hero");
    if (!heroB64) throw new Error("주인공 초상 실패 — 실험 중단");
    writeFileSync(resolve(OUT_DIR, "_ref-hero.png"), Buffer.from(heroB64, "base64"));
  }
  P.hero = { b64: heroB64 };

  for (const [k, m] of [["helper", helper], ["helpee", helpee]] as const) {
    if (!m) continue;
    console.log(`  → ${k} 초상(${m.name})…`);
    const desc = k === "helpee" ? (m.traitByWorld?.human ?? m.trait ?? "") : (m.trait ?? "");
    const b = await genImage([{ text: `동화 속 조력자 캐릭터: ${m.name} — ${desc}. 주인공이 아닌 동행 캐릭터로, 전신·정면·흰 배경, 감정이 드러나지 않는 중립 표정.\n\nSTYLE: ${ART}` }], `${tag}-${k}`);
    if (!b) { console.error(`  ! ${k} 초상 실패`); continue; }
    writeFileSync(resolve(dir, `_ref-${k}.png`), Buffer.from(b, "base64"));
    let ap: any; try { ap = await extractCharacterAppearance(`data:image/png;base64,${b}`, m.name, KEY); } catch {}
    P[k] = { b64: b, ap };
  }

  const character = { name: heroName, type: "boy", characterType: "human", customTypeDescription: heroDesc };
  let flip = 0;
  for (const o of pages) {
    const cast = o.sceneSpec?.cast ?? [];
    const needHelper = !!helper && cast.some((c: any) => c.ref === "helper");
    const needHelpee = !!helpee && cast.some((c: any) => c.ref === "helpee");

    const promptA = buildPageImagePrompt(
      character as any, o.page, o.imagePrompt ?? o.sceneDescription ?? "", undefined, storyBible as any,
      {
        attachedReferencePortrait: true, theme, sceneSpec: o.sceneSpec,
        ...(needHelper && P.helper ? { helperAnchor: { name: helper.name, appearance: P.helper?.ap }, helperReferenceAttached: true } : {}),
        ...(needHelpee && P.helpee ? { helpeeAnchor: { name: helpee.name, appearance: P.helpee?.ap }, helpeeReferenceAttached: true } : {}),
      } as any,
    );
    const promptB = stripPageLabel(promptA);

    const parts: unknown[] = [{ inlineData: { mimeType: "image/png", data: P.hero.b64 } }];
    if (needHelper && P.helper) parts.push({ inlineData: { mimeType: "image/png", data: P.helper.b64 } });
    if (needHelpee && P.helpee) parts.push({ inlineData: { mimeType: "image/png", data: P.helpee.b64 } });
    const refs = parts.length;

    // 팔 순서를 페이지마다 뒤집는다 — 실행 순서가 결과에 스며드는 경로를 막는다.
    const order: Array<"A" | "B"> = flip++ % 2 === 0 ? ["A", "B"] : ["B", "A"];
    const got: Record<string, { hasText: boolean | null; verbatim: string; where: string }> = {
      A: { hasText: null, verbatim: "", where: "" },
      B: { hasText: null, verbatim: "", where: "" },
    };

    for (const armName of order) {
      const text = armName === "A" ? promptA : promptB;
      console.log(`  → p${o.page} arm${armName} 렌더 (참조 ${refs}장)…`);
      const img = await genImage([...parts, { text }], `${tag}-p${o.page}-${armName}`);
      if (!img) continue;
      writeFileSync(resolve(dir, `p${String(o.page).padStart(2, "0")}-${armName}.png`), Buffer.from(img, "base64"));
      const v = await judgeText(img, `${tag}-p${o.page}-${armName}-judge`);
      if (v) got[armName] = v;
    }

    rows.push({
      theme, page: o.page, refs,
      aHasText: got.A.hasText, aVerbatim: got.A.verbatim, aWhere: got.A.where,
      bHasText: got.B.hasText, bVerbatim: got.B.verbatim, bWhere: got.B.where,
    });
  }
}

// ── 집계 ──
/** 렌더된 문자열이 프롬프트 첫 줄의 지문인가 — "PAGE n OF 20" 꼴. */
const FINGERPRINT = /page\s*\d+\s*(of|\/)\s*20/i;
const armRate = (f: (r: Row) => boolean | null) => {
  const vals = rows.map(f).filter((x): x is boolean => x !== null);
  return vals.length ? { withText: vals.filter(Boolean).length, n: vals.length, pct: Math.round(vals.filter(Boolean).length / vals.length * 100) } : null;
};
const paired = rows.filter((r) => r.aHasText !== null && r.bHasText !== null);
const summary = {
  A_현행_글자있음: armRate((r) => r.aHasText),
  B_라벨제거_글자있음: armRate((r) => r.bHasText),
  // McNemar 짝 — 어느 쪽으로 갈렸는지가 인과 방향을 말한다.
  짝_A만글자: paired.filter((r) => r.aHasText && !r.bHasText).length,
  짝_B만글자: paired.filter((r) => !r.aHasText && r.bHasText).length,
  짝_둘다글자: paired.filter((r) => r.aHasText && r.bHasText).length,
  짝_둘다깨끗: paired.filter((r) => !r.aHasText && !r.bHasText).length,
  // 지문 일치 — A팔의 글자가 실제로 "PAGE n OF 20"인가.
  A_지문일치: rows.filter((r) => r.aHasText && FINGERPRINT.test(r.aVerbatim)).length,
  B_지문일치: rows.filter((r) => r.bHasText && FINGERPRINT.test(r.bVerbatim)).length,
};

const out = {
  meta: {
    가설: "프롬프트 첫 줄 'for PAGE {n} of 20'이 글자 렌더의 유발원이다",
    처치: `첫 줄만 "${ARM_B_FIRST_LINE.trim()}"으로 교체 — 나머지 전부 동일`,
    books: N_BOOKS, pagesPerBook: N_PAGES, sample: plan, harnessGaps: HARNESS_GAPS,
  },
  summary, rows,
};
if (!DRY) writeFileSync(resolve(OUT_DIR, "result.json"), JSON.stringify(out, null, 2));

if (DRY) {
  const pairs = plan.length * N_PAGES;
  console.log(`\n── 계획 ──\n짝 ${pairs}개 = 렌더 ${pairs * 2}장 + 초상 최대 ${1 + plan.length * 2}장, 판정 ${pairs * 2}콜`);
  console.log(`대략 원가: 이미지 ${(pairs * 2 + 1 + plan.length * 2)}장 × ≈51원 ≈ ${((pairs * 2 + 1 + plan.length * 2) * 51).toLocaleString()}원`);
} else {
  console.log("\n── 요약 ──");
  for (const [k, v] of Object.entries(summary)) {
    if (v == null) { console.log(`${k}: (표본 없음)`); continue; }
    console.log(typeof v === "number" ? `${k}: ${v}` : `${k}: ${(v as any).withText}/${(v as any).n} = ${(v as any).pct}%`);
  }
  const hits = rows.filter((r) => r.aHasText || r.bHasText);
  if (hits.length) {
    console.log("\n── 글자가 잡힌 이미지 ──");
    for (const r of hits) {
      if (r.aHasText) console.log(`A ${r.theme} p${r.page} (참조${r.refs}) "${r.aVerbatim}" @${r.aWhere}`);
      if (r.bHasText) console.log(`B ${r.theme} p${r.page} (참조${r.refs}) "${r.bVerbatim}" @${r.bWhere}`);
    }
  }
  console.log(`\n✔ ${resolve(OUT_DIR, "result.json")}`);
}
