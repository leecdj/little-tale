/**
 * exp_notext_position.ts — R5 2차 실험: NO_TEXT 가드의 **위치**가 글자 렌더를 막는가
 *
 * 1차(exp_page_label_text.ts)에서 확정된 것:
 *   · 프롬프트 첫 줄 `for PAGE {n} of 20`은 유발원이 **아니다**(60장 중 지문 렌더 0장) → 기각.
 *   · 실제 글자 3건은 전부 장면 콘텐츠 발. 교차표 = 글자 품는 사물 있는 페이지 17%(2/12) vs 없는 페이지 2%(1/48).
 *
 * 왜 "문구 추가"가 아니라 "위치"인가:
 *   실패한 두 건 모두 **국소 억제 문구가 이미 있었다**.
 *     growth p1 소품: "...colorful book spines, no readable letters"  → 모델이 없던 표지판을 만들어 "어린이책 읽어보세요"를 씀
 *     family p1 소품: "...marked only with a shiny red star sticker, no readable letters or numbers" → 달력에 숫자를 그림
 *   즉 지시어는 이미 충분히 들어가 있고 **지고 있다**. 말을 더 얹는 건 이미 실패한 처방의 반복이다.
 *   아직 안 건드린 변수는 위치다 — 현재 NO_TEXT_BLOCK 뒤로 style·consistency·CRITICAL 블록이 온다.
 *
 * 설계 — 검정력을 표본 폭이 아니라 **반복**으로 만든다:
 *   글자가 실제로 나온 트리거 페이지 2개를 각 팔에서 REPS번씩 렌더한다.
 *   같은 페이지를 반복하므로 페이지 간 분산(1차에서 조건 차이보다 컸던 그것)이 제거된다.
 *     A(현행) = 프로덕션 프롬프트 그대로
 *     B(처치) = NO_TEXT_BLOCK을 **맨 끝**으로 이동, 문구는 한 글자도 안 바꿈
 *   프롬프트는 프로덕션 조립기 산출물을 후처리로만 가른다 → 프로덕션 변경 0줄.
 *
 * 초상은 1차 실행분을 재사용한다(재생성 0장).
 *
 * 사용:
 *   node littletale-evals/exp_notext_position.ts --dry
 *   node littletale-evals/exp_notext_position.ts --reps 12 --out runs/r5-position
 */
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

import { renderAuthoredTurn } from "../supabase/functions/_shared/prompts/companionTemplates.ts";
import { deriveGameStateV2, type QaPair } from "../supabase/functions/_shared/prompts/companionGameState.ts";
import { buildAuthoredBookOutputs } from "../supabase/functions/_shared/prompts/companionBook.ts";
import { buildPageImagePrompt, storyBibleReadyForImagePrompt, NO_TEXT_BLOCK } from "../supabase/functions/_shared/prompts/image.ts";
import { CHARACTER_IMAGE_STYLE_VARIANT_HINTS } from "../supabase/functions/_shared/characterImageStyles.ts";
import { PAGE_MODEL_PRIMARY } from "../supabase/functions/_shared/imageModels.ts";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, "..");

const arg = (k: string, d: string) => {
  const i = process.argv.indexOf(`--${k}`);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : d;
};
const DRY = process.argv.includes("--dry");
const REPS = Number(arg("reps", "12"));
const OUT_DIR = resolve(ROOT, "littletale-evals", arg("out", "runs/r5-position"));
/** 1차 실행 산출물 — 초상 재사용 원본. */
const PRIOR_DIR = resolve(ROOT, "littletale-evals", arg("prior", "runs/r5-page-label"));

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

/** 1차에서 글자가 실제로 나온 페이지 — 저작 소품이 글자를 부르는 대표 2종. */
const TRIGGERS: Array<{ theme: string; seed: number; pick: 0 | 1; page: number; why: string }> = [
  { theme: "family", seed: 0, pick: 0, page: 1, why: "벽걸이 달력 — 숫자를 부름" },
  { theme: "growth", seed: 0, pick: 0, page: 1, why: "도서관 책장 — 없던 표지판을 만들어 글자를 씀" },
];

// ── 처치: NO_TEXT_BLOCK을 맨 끝으로 이동 (문구 불변) ──
function moveNoTextToEnd(prompt: string): string {
  const withBreak = `${NO_TEXT_BLOCK}\n\n`;
  if (!prompt.includes(withBreak)) {
    throw new Error(
      "NO_TEXT_BLOCK을 프롬프트에서 찾지 못했다 — 실험 계약 위반.\n" +
      "supabase/functions/_shared/prompts/image.ts 의 buildPageImagePrompt 조립 순서를 확인할 것.",
    );
  }
  const removed = prompt.replace(withBreak, "");
  if (removed.includes(NO_TEXT_BLOCK)) throw new Error("NO_TEXT_BLOCK이 2회 이상 등장 — 처치가 애매해진다");
  return `${removed.trimEnd()}\n\n${NO_TEXT_BLOCK}`;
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

// ── 고정 입력 (1차와 동일 — 초상 재사용의 전제) ──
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
if (!storyBibleReadyForImagePrompt(storyBible)) throw new Error("storyBible 요건 미충족");

type Row = { theme: string; page: number; rep: number; arm: "A" | "B"; hasText: boolean; verbatim: string; where: string };
const rows: Row[] = [];
mkdirSync(OUT_DIR, { recursive: true });

const heroPath = resolve(PRIOR_DIR, "_ref-hero.png");
if (!DRY && !existsSync(heroPath)) throw new Error(`1차 주인공 초상이 없다: ${heroPath} — --prior 경로 확인`);
const heroB64 = DRY ? "" : readFileSync(heroPath).toString("base64");

for (const trig of TRIGGERS) {
  const { theme, seed, pick, page } = trig;
  const answers: QaPair[] = [];
  for (let q = 1; q <= 10; q++) {
    const st = deriveGameStateV2(answers, theme, seed);
    const t = renderAuthoredTurn({ q, theme, seed, childName, heroName, state: st });
    const c = t.choices[q === 3 ? pick : 0];
    answers.push({ question: t.questionBubble, answer: c.value, optionId: c.id });
  }
  const book = buildAuthoredBookOutputs({ theme, variationSeed: seed, allAnswers: answers, childName, heroName });
  const o = (book.outline20 as any[]).find((x) => x.page === page);
  if (!o) throw new Error(`${theme} p${page} 없음`);

  const character = { name: heroName, type: "boy", characterType: "human", customTypeDescription: heroDesc };
  const promptA = buildPageImagePrompt(
    character as any, page, o.imagePrompt ?? o.sceneDescription ?? "", undefined, storyBible as any,
    { attachedReferencePortrait: true, theme, sceneSpec: o.sceneSpec } as any,
  );
  const promptB = moveNoTextToEnd(promptA);

  const tag = `${theme}-p${page}`;
  console.log(`■ ${tag} — ${trig.why}`);
  console.log(`   프롬프트 길이 A=${promptA.length} B=${promptB.length} (같아야 정상: ${promptA.length === promptB.length ? "OK" : "⚠️ 다름"})`);
  if (DRY) continue;

  const dir = resolve(OUT_DIR, tag);
  mkdirSync(dir, { recursive: true });
  const parts: unknown[] = [{ inlineData: { mimeType: "image/png", data: heroB64 } }];

  for (let rep = 1; rep <= REPS; rep++) {
    // 팔 순서를 반복마다 교대 — 실행 순서가 결과에 스며드는 경로를 막는다.
    const order: Array<"A" | "B"> = rep % 2 === 1 ? ["A", "B"] : ["B", "A"];
    for (const armName of order) {
      const text = armName === "A" ? promptA : promptB;
      console.log(`  → ${tag} rep${rep} arm${armName}…`);
      const img = await genImage([...parts, { text }], `${tag}-r${rep}-${armName}`);
      if (!img) continue;
      writeFileSync(resolve(dir, `r${String(rep).padStart(2, "0")}-${armName}.png`), Buffer.from(img, "base64"));
      const v = await judgeText(img, `${tag}-r${rep}-${armName}-judge`);
      if (!v) continue;
      rows.push({ theme, page, rep, arm: armName, hasText: v.hasText, verbatim: v.verbatim, where: v.where });
    }
  }
}

// ── 집계 ──
const byArm = (theme: string | null, arm: "A" | "B") => {
  const s = rows.filter((r) => r.arm === arm && (theme === null || r.theme === theme));
  return s.length ? { withText: s.filter((r) => r.hasText).length, n: s.length, pct: Math.round(s.filter((r) => r.hasText).length / s.length * 100) } : null;
};
const summary: Record<string, unknown> = {
  전체_A_현행: byArm(null, "A"),
  전체_B_가드맨끝: byArm(null, "B"),
};
for (const t of TRIGGERS) {
  summary[`${t.theme}p${t.page}_A`] = byArm(t.theme, "A");
  summary[`${t.theme}p${t.page}_B`] = byArm(t.theme, "B");
}

const out = {
  meta: {
    가설: "NO_TEXT_BLOCK이 프롬프트 중간에 있어 장면 prior에 진다 — 맨 끝으로 옮기면 이긴다",
    처치: "NO_TEXT_BLOCK 위치만 이동, 문구 불변",
    기각된_1차가설: "첫 줄 'for PAGE {n} of 20'이 유발원 — 60장 중 지문 렌더 0장으로 기각",
    reps: REPS, triggers: TRIGGERS,
  },
  summary, rows,
};
if (!DRY) writeFileSync(resolve(OUT_DIR, "result.json"), JSON.stringify(out, null, 2));

if (DRY) {
  console.log(`\n── 계획 ──\n트리거 ${TRIGGERS.length}개 × ${REPS}반복 × 2팔 = 렌더 ${TRIGGERS.length * REPS * 2}장 (초상 재사용 0장)`);
  console.log(`대략 원가: ${TRIGGERS.length * REPS * 2}장 × ≈51원 ≈ ${(TRIGGERS.length * REPS * 2 * 51).toLocaleString()}원`);
} else {
  console.log("\n── 요약 ──");
  for (const [k, v] of Object.entries(summary)) {
    if (v == null) { console.log(`${k}: (표본 없음)`); continue; }
    console.log(`${k}: ${(v as any).withText}/${(v as any).n} = ${(v as any).pct}%`);
  }
  const hits = rows.filter((r) => r.hasText);
  if (hits.length) {
    console.log("\n── 글자가 잡힌 이미지 ──");
    for (const r of hits) console.log(`${r.arm} ${r.theme} p${r.page} rep${r.rep} "${r.verbatim.replace(/\n/g, " / ")}" @${r.where}`);
  }
  console.log(`\n✔ ${resolve(OUT_DIR, "result.json")}`);
}
