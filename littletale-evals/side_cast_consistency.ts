/**
 * side_cast_consistency.ts — 조연(helper·helpee) 일관성 측정 하네스
 *
 * 왜 필요한가: 목표는 "조연이 20페이지 내내 같은 인물로 보인다"인데,
 *   지금 그걸 **재는 수단이 0건**이다. 흔들려도 아무도 모르고(조용한 실패),
 *   무엇을 고쳐도 좋아졌는지 증명할 수 없다. 이 도구가 그 기준선을 만든다.
 *
 * 무엇을 재는가 — 편집장이 지목한 결함 4종을 각각 지표로:
 *   M1 성인성   어른 호칭 helper(엄마·아빠·할머니·선생님·형)가 **어른**으로 그려졌나
 *               (실측 2026-08-01: family `엄마`가 티아라 쓴 소녀로 렌더됨)
 *   M2 단일성   조연이 정확히 1개체인가 (복제 아티팩트)
 *   M3 무문자   이미지에 글자가 0개인가 (`PAGE 5 OF 20` 박힘 실측)
 *   M4 시그니처 저작 외형의 핵심 특징이 유지되나 (아기 별의 "작은 팔다리" 소실 실측)
 *
 * ⚠️ **런타임 비용 0** — 프로덕션 코드를 건드리지 않는다. 로컬에서 프로덕션과 **같은
 *   프롬프트 조립기**(`buildPageImagePrompt`)와 같은 모델로 렌더해 점수만 낸다.
 *
 * ⚠️ **하네스가 프로덕션과 다른 점**(DEV-LESSONS W26 — 반드시 리포트에 남는다):
 *   채움 : storyBible(ready) · sceneSpec · helper/helpeeAnchor(appearance) · 주인공 참조 · theme
 *   미채움: setting(bookSetting) · 원격 referenceImageUrl · 실제 사용자 초상(로컬 생성본 사용)
 *   → 이 목록은 `meta.harnessGaps`로 결과 JSON에 함께 저장된다.
 *
 * 사용:
 *   GEMINI_API_KEY 필요(.env — 리포 루트 또는 상위).
 *   node littletale-evals/side_cast_consistency.ts --books 2 --pages 4 --out runs/base
 *   node littletale-evals/side_cast_consistency.ts --dry            # 콜 0회, 표본 계획만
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
const N_BOOKS = Number(arg("books", "3"));
const N_PAGES = Number(arg("pages", "4"));
const OUT_DIR = resolve(ROOT, "littletale-evals", arg("out", "runs/side-cast"));

// ── env ──
// 워크트리는 `.env`를 갖지 않는다(gitignore). 리포 루트에서 위로 몇 단계 올라가며 찾는다 —
// `.worktrees/<name>`(2단계)든 임시 워크트리(더 깊음)든 같은 코드로 걸리게.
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

/** 어른 호칭 — M1 판정 대상. 라벨에 이 중 하나가 들어가면 "어른으로 그려져야 한다". */
const ADULT_LABELS = ["엄마", "아빠", "할머니", "할아버지", "선생님", "형", "언니", "누나", "오빠"];

/** 표본 — 6테마를 고르게 덮되 helpee 유무가 갈리는 조합을 섞는다. */
const SAMPLE: Array<{ theme: string; seed: number; pick: 0 | 1 }> = [
  { theme: "family", seed: 0, pick: 0 },      // helper 엄마(kin) + helpee 댕댕이 — M1 핵심
  { theme: "magic", seed: 0, pick: 0 },       // helpee 아기 별 — M4 핵심(팔다리)
  { theme: "adventure", seed: 0, pick: 1 },   // helpee 아기 토끼 — 최빈 조연
  { theme: "growth", seed: 0, pick: 0 },      // helper 전부 peer, helpee 0 — helper 단독 경로
  { theme: "nature", seed: 0, pick: 1 },      // helpee 아기 새
  { theme: "friendship", seed: 0, pick: 0 },  // helpee 세계관 2변형 보유
];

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

/** 한 페이지 이미지에 대해 M1~M4를 **한 번의 Vision 콜**로 판정한다. */
async function judgePage(
  b64: string,
  side: { name: string; authored: string; isAdultLabel: boolean },
  label: string,
): Promise<{ m1: boolean | null; m2: boolean | null; m3: boolean | null; m4: number | null; note: string } | null> {
  // ⚠️ M4를 "0~1 분수"로 물으면 모델이 전부 1.0으로 뭉갠다(2026-08-01 베이스라인 실측:
  //    11행 전부 1.0, 누락 목록 전부 공란 = 신호 0). 그래서 저작 문장을 **항목으로 쪼개
  //    항목마다 예/아니오**를 강제한다 — 분수는 우리가 계산한다.
  const traits = side.authored
    .replace(/^[^—-]*[—-]\s*/, "")     // "이름 — " 접두 제거
    .split(/[,·]/).map((t) => t.trim()).filter((t) => t.length >= 2).slice(0, 8);
  const traitList = traits.length ? traits : [side.authored.slice(0, 60)];

  const prompt = `You are auditing one page illustration from a Korean children's picture book (ages 4-8).

Focus ONLY on the side character named "${side.name}".

For EACH authored trait below, answer whether it is ACTUALLY VISIBLE in this image.
Judge each independently and strictly. If a trait is stated but you cannot see it, answer false.

TRAITS:
${traitList.map((t, i) => `${i}. ${t}`).join("\n")}

Answer STRICTLY as JSON, nothing else:
{
  "present": true|false,          // is "${side.name}" visible in this image at all?
  "count": <integer>,             // how many separate copies of "${side.name}" appear
  "is_adult": true|false|null,    // drawn as an ADULT (grown-up body/clothing)? null if not human-form
  "has_text": true|false,         // does the image contain ANY letters, words, numbers, or written characters?
  "traits": [                     // one entry per TRAIT above, same order
    {"i": 0, "visible": true|false, "why": "<short reason if false, else empty>"}
  ]
}`;

  const j = await callJSON(JUDGE_URL, {
    contents: [{ role: "user", parts: [{ inlineData: { mimeType: "image/png", data: b64 } }, { text: prompt }] }],
    generationConfig: { responseMimeType: "application/json" },
  }, label);
  const raw = j?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!raw) return null;
  try {
    const v = JSON.parse(raw);
    const items: Array<{ i: number; visible: boolean; why?: string }> = Array.isArray(v.traits) ? v.traits : [];
    const kept = items.filter((t) => t.visible === true).length;
    return {
      // M1 성인성 — 어른 호칭 조연만 대상. 대상이 아니면 null(집계 제외).
      m1: side.isAdultLabel ? v.is_adult === true : null,
      // M2 단일성 — 등장했다면 정확히 1개체.
      m2: v.present ? v.count === 1 : null,
      // M3 무문자 — 글자 0.
      m3: v.has_text === false,
      // M4 시그니처 유지율 — **우리가 센다**(모델에게 분수를 맡기지 않는다).
      m4: items.length ? Number((kept / items.length).toFixed(3)) : null,
      note: items.filter((t) => t.visible === false)
        .map((t) => `${traitList[t.i] ?? `#${t.i}`}${t.why ? `(${t.why})` : ""}`).join(", "),
    };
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
  theme: string; seed: number; pick: string; role: "helper" | "helpee";
  name: string; page: number; adultLabel: boolean;
  m1: boolean | null; m2: boolean | null; m3: boolean | null; m4: number | null; missing: string;
};

const rows: Row[] = [];
const plan: any[] = [];
mkdirSync(OUT_DIR, { recursive: true });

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

  const cand = outline.filter((o) => (o.sceneSpec?.cast ?? []).some((c: any) => c.ref === "helper" || c.ref === "helpee"));
  const step = Math.max(1, Math.floor(cand.length / N_PAGES));
  const pages = cand.filter((_, i) => i % step === 0).slice(0, N_PAGES);
  const tag = `${theme}-s${seed}${pick ? "B" : "A"}`;
  plan.push({ tag, helper: helper?.name ?? null, helpee: helpee?.name ?? null, pages: pages.map((p: any) => p.page) });
  console.log(`■ ${tag} | helper=${helper?.name ?? "—"} helpee=${helpee?.name ?? "—"} | pages=${pages.map((p: any) => p.page).join(",")}`);
  if (DRY) continue;

  const dir = resolve(OUT_DIR, tag);
  mkdirSync(dir, { recursive: true });

  // 초상 — 프로덕션과 동일한 조연 초상 프롬프트 경로를 쓰되, 하네스는 helper의 외형 저작 유무를
  //   그대로 노출한다(현재 helper는 trait이 카드 문구라 외형 지시가 없다 — 그게 M1이 잡는 대상).
  const P: Record<string, { b64: string; ap?: any }> = {};
  const portraits: Array<[string, string, string]> = [
    ["hero", `동화 주인공 캐릭터: ${heroName} — ${heroDesc}. 전신·정면·흰 배경, 편안한 중립 표정.`, heroName],
  ];
  if (helper) portraits.push(["helper", `동화 속 조력자 캐릭터: ${helper.name} — ${helper.trait ?? ""}. 주인공이 아닌 동행 캐릭터로, 전신·정면·흰 배경, 감정이 드러나지 않는 중립 표정.`, helper.name]);
  if (helpee) portraits.push(["helpee", `동화 속 조력자 캐릭터: ${helpee.name} — ${helpee.traitByWorld?.human ?? helpee.trait ?? ""}. 주인공이 아닌 동행 캐릭터로, 전신·정면·흰 배경, 감정이 드러나지 않는 중립 표정.`, helpee.name]);

  for (const [k, desc, nm] of portraits) {
    console.log(`  → ${k} 초상…`);
    const b = await genImage([{ text: `${desc}\n\nSTYLE: ${ART}` }], `${tag}-${k}`);
    if (!b) { console.error(`  ! ${k} 초상 실패`); continue; }
    writeFileSync(resolve(dir, `_ref-${k}.png`), Buffer.from(b, "base64"));
    let ap: any; try { ap = await extractCharacterAppearance(`data:image/png;base64,${b}`, nm, KEY); } catch {}
    P[k] = { b64: b, ap };
  }
  if (!P.hero) { console.error("  ! 주인공 초상 실패 — 이 권 건너뜀"); continue; }

  const character = { name: heroName, type: "boy", characterType: "human", customTypeDescription: heroDesc };
  for (const o of pages) {
    const cast = o.sceneSpec?.cast ?? [];
    const needHelper = !!helper && cast.some((c: any) => c.ref === "helper");
    const needHelpee = !!helpee && cast.some((c: any) => c.ref === "helpee");
    const prompt = buildPageImagePrompt(
      character as any, o.page, o.imagePrompt ?? o.sceneDescription ?? "", undefined, storyBible as any,
      {
        attachedReferencePortrait: true, theme, sceneSpec: o.sceneSpec,
        ...(needHelper ? { helperAnchor: { name: helper.name, appearance: P.helper?.ap }, helperReferenceAttached: !!P.helper } : {}),
        ...(needHelpee ? { helpeeAnchor: { name: helpee.name, appearance: P.helpee?.ap }, helpeeReferenceAttached: !!P.helpee } : {}),
      } as any,
    );
    const parts: unknown[] = [{ inlineData: { mimeType: "image/png", data: P.hero.b64 } }];
    if (needHelper && P.helper) parts.push({ inlineData: { mimeType: "image/png", data: P.helper.b64 } });
    if (needHelpee && P.helpee) parts.push({ inlineData: { mimeType: "image/png", data: P.helpee.b64 } });
    parts.push({ text: prompt });

    console.log(`  → p${o.page} 렌더 (참조 ${parts.length - 1}장)…`);
    const img = await genImage(parts, `${tag}-p${o.page}`);
    if (!img) continue;
    writeFileSync(resolve(dir, `p${String(o.page).padStart(2, "0")}.png`), Buffer.from(img, "base64"));

    for (const [role, m, need] of [["helper", helper, needHelper], ["helpee", helpee, needHelpee]] as const) {
      if (!need || !m) continue;
      const authored = role === "helpee" ? (m.traitByWorld?.human ?? m.trait ?? "") : (m.trait ?? "");
      const isAdult = ADULT_LABELS.some((a) => String(m.name).includes(a));
      const v = await judgePage(img, { name: m.name, authored, isAdultLabel: isAdult }, `${tag}-p${o.page}-${role}`);
      if (!v) continue;
      rows.push({ theme, seed, pick: pick ? "B" : "A", role, name: m.name, page: o.page,
        adultLabel: isAdult, m1: v.m1, m2: v.m2, m3: v.m3, m4: v.m4, missing: v.note });
    }
  }
}

// ── 집계 ──
const rate = (f: (r: Row) => boolean | null) => {
  const vals = rows.map(f).filter((x): x is boolean => x !== null);
  return vals.length ? { pass: vals.filter(Boolean).length, n: vals.length, pct: Math.round(vals.filter(Boolean).length / vals.length * 100) } : null;
};
const m4s = rows.map((r) => r.m4).filter((x): x is number => typeof x === "number");
const summary = {
  M1_성인성: rate((r) => r.m1),
  M2_단일성: rate((r) => r.m2),
  M3_무문자: rate((r) => r.m3),
  M4_시그니처평균: m4s.length ? Number((m4s.reduce((s, x) => s + x, 0) / m4s.length).toFixed(3)) : null,
};

const out = { meta: { books: N_BOOKS, pagesPerBook: N_PAGES, sample: plan, harnessGaps: HARNESS_GAPS }, summary, rows };
if (!DRY) writeFileSync(resolve(OUT_DIR, "result.json"), JSON.stringify(out, null, 2));

console.log("\n── 요약 ──");
for (const [k, v] of Object.entries(summary)) {
  if (v == null) { console.log(`${k}: (표본 없음)`); continue; }
  console.log(typeof v === "number" ? `${k}: ${v}` : `${k}: ${(v as any).pass}/${(v as any).n} = ${(v as any).pct}%`);
}
const worst = rows.filter((r) => (r.m4 ?? 1) < 0.8 || r.m1 === false || r.m2 === false || r.m3 === false);
if (worst.length) {
  console.log("\n── 실패 항목 ──");
  for (const r of worst) console.log(`${r.theme} p${r.page} ${r.role}(${r.name}) m1=${r.m1} m2=${r.m2} m3=${r.m3} m4=${r.m4} 누락="${r.missing}"`);
}
if (!DRY) console.log(`\n✔ ${resolve(OUT_DIR, "result.json")}`);
