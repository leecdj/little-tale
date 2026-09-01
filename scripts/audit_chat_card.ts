/**
 * audit_chat_card.ts — **카드**의 영어가 아이가 고를 만한 말인가.
 *
 * ## 왜 새로 만드나 (편집장 지적 2026-09-01)
 * > "힌트 번역이 적합한지 모르겠다 특히 q1 그리고 «let's do the jumping exercise» 이런 것도 이상해"
 *
 * 영어 챗 공정 8단계 중 **④ 목소리 감사(`audit_chat_voice`)가 카드를 대상에서 뺀다**
 * (그 파일의 `SPOKEN` 세트 — 「카드는 모양 계약이 따로 지배한다」). 그런데 그 «모양 계약»은
 * 시제·주어·길이만 규정한다. **소리말이 살아 있는지, 낱말이 그 뜻인지는 아무도 안 봤다.**
 * 그 구멍으로 이런 것들이 라이브에 남았다(전부 실물):
 *   「배낭 메고 씩씩하게 출발!」 → `Wear bag and start off!`   (관사가 없어 비문)
 *   「신발 끈」               → `shoe strings`                (영어에 없는 말 — shoelaces)
 *   「지팡이 붕붕!」          → `Wave the magic stick`        (지팡이는 wand · 「붕붕」 증발)
 *   「만세 점프」            → label은 `Hooray Jump`인데 나머지 셋은 `jumping exercises`
 *                              (기쁨의 동작이 체조가 됐고, **한 카드가 두 가지를 말한다**)
 *
 * ## 🔴 왜 `audit_chat_voice`를 카드에 그냥 못 돌리나
 * 그 프롬프트의 첫 계명이 「English cannot drop the subject」다. 그런데 카드 `qFrag`·`value`는
 * **주어가 없어야** 프레임(`Should we ___?` · `We ___!`)에 꽂힌다. 그대로 돌리면 고치려다
 * 카드를 전부 비문으로 만든다. 그래서 계약이 반대인 공정을 따로 둔다.
 *
 * ## 배치를 «턴»이 아니라 «카드»로 묶는다
 * 한 카드는 `label`·`display`·`qFrag`·`value` 네 줄이 **같은 하나**를 가리켜야 한다.
 * 줄을 흩어 보내면 그 불일치(만세 점프)를 볼 수가 없다 — 그래서 카드 단위로 모아 보낸다.
 *
 * 사용: node scripts/audit_chat_card.ts <lang> [테마…] [--dry] [--limit N]
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { chatKindOf } from "./chatKind.ts";

const args = process.argv.slice(2);
const lang = args.find((a) => !a.startsWith("--")) ?? "en";
const DRY = args.includes("--dry");
const li = args.indexOf("--limit");
const LIMIT = li >= 0 ? Number(args[li + 1]) || 0 : 0;
/** ⚠️ `--limit 6`의 `6`이 테마로 새면 필터가 조용히 빗나간다(첫 판에 실제로 그랬다). */
const themes = args
  .filter((a, i) => !a.startsWith("--") && !(li >= 0 && i === li + 1))
  .slice(1);
const FILE = `docs/content/chat-i18n/${lang}.json`;
const MODEL = "gpt-4o";   // ⚠️ 절대룰 #2

function loadKey(n: string): string | undefined {
  if (process.env[n]) return process.env[n];
  if (existsSync(".env")) for (const l of readFileSync(".env", "utf8").split("\n")) {
    const m = l.match(new RegExp(`^${n}=["']?([^"'\n]+)["']?`)); if (m) return m[1];
  }
  return undefined;
}
const KEY = loadKey("OPENAI_API_KEY");
if (!KEY) { console.error("OPENAI_API_KEY 없음"); process.exit(1); }

const SYSTEM = `You are fixing the ENGLISH on the CHOICE CARDS of a children's story-chat.

# WHAT A CARD IS
A card is what a 4-8 year old TAPS to choose what happens next. Four fields spell ONE card:
  label   — a NOUN PHRASE naming a character or thing.
  display — the card face the child reads. Very short (it must fit a square card). Ends with !
  qFrag   — BASE-FORM verb phrase, NO SUBJECT. It is dropped into \`Should we ___, or ___?\`
  value   — PAST-TENSE verb phrase, NO SUBJECT. It is dropped into \`We ___!\`

🔴 **NEVER put a subject on qFrag or value.** \`tiptoed quietly\` is right; \`we tiptoed quietly\` is WRONG.
   This is the OPPOSITE of the rule for Milli's spoken lines. Cards are frames, not sentences.
🔴 **In qFrag and value a sound word goes at the END, never at the front**, and the line
   **never ends with . ! or ?** — the frame supplies that. (2026-09-01: putting the sound first
   made \`We swish swish, grabbed it!\`, and trailing \`!\` doubled the frame's own — 18 lines.)
   Right: \`grabbed it like a ghost, swish swish\` · \`pushed it out with Dad — whoosh\`
🔴 **Do not mix \`my\` and \`our\` in one card.** The child and Milli do it together.
🔴 **Keep the leading emoji of \`display\` exactly as it is.**

# WHAT BREAKS (all seen for real in this file)
1. 🔴 **The wrong word.** 「신발 끈」are *shoelaces*, not shoe strings. A bag worn on the back
   is a *backpack*. A wizard's 「지팡이」is a *wand*. Use the word an English picture book would use.
   ⚠️ **But do not over-apply.** 「나뭇가지」is a *stick* or a *branch* — **never** a wand.
   「막대기」is a stick. Only a magic 지팡이 is a wand. Changing a real word to a fancier one
   is the same mistake as leaving a wrong one (a model turned a long branch into a wand here).
2. 🔴 **Broken English.** \`Wear bag and start off!\` has no article. A card is short — it is still English.
3. 🔴 **The sound word vanishes.** 「붕붕」「수리수리」「쫑긋」「짝짝」carry the fun of the card.
   If the Korean has a sound word, put an English one in the SAME place — \`Swish swish!\`,
   \`Abracadabra!\`, \`Clap clap!\`. **If the Korean has no sound word, do not invent one.**
4. 🔴 **The four fields disagree.** 「만세 점프」became \`Hooray Jump\` in label but \`jumping exercises\`
   in the other three — one card said two different things, and turned joy into gym class.
   The four fields must name the SAME action.
   ⚠️ **But "the same action" is not "the same words."** \`label\` is a NAME TAG; the others are
   what you DO. If the **Korean** label and display already differ (「고슴도치 구하기」 /
   「🍁 낙엽 속 친구를 만나자!」), the English differs too — leave it. Only align when the
   English drifted apart on its own. (2026-09-01: aligning goal cards weakened 「구출」to
   \`Help\` and invented a 「마지막」that the Korean never had — 12 lines reverted.)
5. 🔴 **Never rename a character.** 「참새」·「파랑새」 have fixed English names set elsewhere
   (\`little bird\`, \`blue bird\`) and the card art is drawn to them. Changing one to
   \`sparrow\`/\`bluebird\` splits one character into two. Keep the name you are given.

# KEEP (do not undo work already done)
- The event itself: same object, same action, same order. Never swap a penguin for a bird.
- 🔴 **Never add an action or a thing the Korean does not have.** 「아빠랑 같이 하자」means
  *do it with Dad* — **not** riding on his shoulders. 「콧노래 부르며 가 볼까」has 「가」in it;
  dropping it leaves the child standing still. Being more vivid is not your job here.
- The Korean's own shape. 「~하자!」→ \`Let's ...!\` · 「~출발!」→ a short exclamation.
  **Do not force every card into one style** — the Korean mixes them on purpose.
- Simple words (a Korean elementary curriculum's vocabulary). If a word gets hard, pick a plainer one.
- \`{이름}\` / \`{주인공}\` placeholders exactly as they are.

# EXAMPLES — study the REASONING, never copy the words
🔴 These two are **not** in your input. Answer every numbered card from **its own Korean**.
   (A model once pasted the backpack answer onto the shoelaces card and the event was lost.)

CARD adventure.play.1
  label "Wearing a bag" · display "🎒 Wear bag and start off!"
  qFrag "wear our bag and start off" · value "wore my bag and set off"
→ \`Wear bag\` has no article, and a bag worn on the back is a **backpack**. Fix ALL FOUR:
  {"ok": false, "why": "관사 없는 비문 · 배낭은 backpack",
   "fields": {"label": "Backpack on", "display": "🎒 Backpack on — let's go!",
              "qFrag": "put on our backpacks and set off", "value": "put on my backpack and set off"}}

CARD magic.celebrate.1
  label "Hooray Jump" · display "🙌 Let's do jumping exercises!"
  qFrag "do some jumping exercises" · value "did jumping exercises"
→ 「만세 점프」is a jump of JOY, not gym class — and the label already says so while the other
  three do not. One card must say one thing. 「폴짝폴짝」is a sound word; keep it.
  {"ok": false, "why": "기쁨의 동작이 체조가 됐고 label과 나머지가 어긋남 · 폴짝폴짝 소실",
   "fields": {"label": "Hooray Jump", "display": "🙌 Let's do a hooray jump!",
              "qFrag": "do a hop-hop hooray jump", "value": "did a hop-hop hooray jump"}}

# OUTPUT
Each CARD has a NUMBER. For every number, first ANSWER FOUR CHECKS, then fix if any is true.

  "wrongWord"     — does any field use a word English does not use for THIS thing?
                    (shoe strings→shoelaces · a bag on the back→backpack · a wizard's 지팡이→wand)
                    Say false if the current word is already right — 나뭇가지 IS a stick.
  "brokenEnglish" — is a countable noun standing bare, with no a/an/the/my/our in front?
                    \`Wear bag and start off!\` → true (it must be \`my backpack\`).
                    \`Grab the long stick!\` → false (it has \`the\`).
                    Also true for any wording an English picture book would not print.
  "lostSound"     — does the Korean have a sound word (붕붕·짝짝·쫑긋·폴짝·킁킁·수리수리)
                    that the English does not carry over?
  "disagree"      — do the fields name different actions from each other?

Return ONLY a flat JSON object keyed by the number:
  {"1": {"checks": {"wrongWord": false, "brokenEnglish": false, "lostSound": false, "disagree": false}}}
  {"2": {"checks": {"wrongWord": true, "brokenEnglish": true, "lostSound": false, "disagree": true},
         "why": "<KOREAN, one short clause>",
         "fields": {"label": "...", "display": "...", "qFrag": "...", "value": "..."}}}

	RULES
1. If ANY check is true you MUST return "fields" — **every field that card has**, including the
   ones you did not change. That is what keeps the four in agreement.
2. Answer the checks honestly. "A child could still understand it" is NOT a reason to say false —
   \`shoe strings\` is understandable and still wrong.
3. **Answer each card from ITS OWN Korean.** Your fix must contain the thing that card's Korean
   names. If the Korean says 「신발 끈」your fix says shoelaces — never a backpack from another card.
4. "why" in KOREAN, one short clause.
Return every number. No prose, no fence.`;

type Row = { key: string; ko: string; en: string; kind: string };
type Verdict = { ok: boolean; why?: string; fields?: Record<string, string> };

const data = JSON.parse(readFileSync(FILE, "utf8")) as Record<string, { ko: string; en: string }>;
const CARD = new Set(["display", "value", "qFrag", "label"]);

/** 카드 하나 = 키의 마지막 마디를 뗀 나머지. 네 필드가 같은 base를 공유한다. */
const byCard = new Map<string, Row[]>();
for (const [key, v] of Object.entries(data)) {
  if (themes.length && !themes.some((t) => key.startsWith(`${t}.`))) continue;
  const kind = chatKindOf(key);
  if (!CARD.has(kind) || !v.en?.trim() || !v.ko?.trim()) continue;
  const base = key.slice(0, key.lastIndexOf("."));
  if (!byCard.has(base)) byCard.set(base, []);
  byCard.get(base)!.push({ key, ko: v.ko, en: v.en, kind });
}
let cards = [...byCard.entries()];
if (LIMIT) cards = cards.slice(0, LIMIT);
const lines = cards.reduce((a, [, r]) => a + r.length, 0);
console.log(`카드 ${cards.length}장 · ${lines}줄${themes.length ? ` (${themes.join(", ")})` : ""}${DRY ? " [dry]" : ""}`);

/** 카드 단위로 묻는다 — 번호는 **카드**에 붙고, 응답은 그 카드의 필드 전체를 돌려준다. */
async function polish(batch: Array<[string, Row[]]>): Promise<Map<string, Verdict>> {
  const user = batch.map(([base, rows], i) =>
    `CARD ${i + 1} — ${base}\n` +
    rows.map((r) => `  [${r.kind}]\n     KOREAN:  ${r.ko}\n     ENGLISH: ${r.en}`).join("\n"),
  ).join("\n\n");
  const r = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${KEY}` },
    body: JSON.stringify({
      model: MODEL, temperature: 0.2, response_format: { type: "json_object" },
      messages: [{ role: "system", content: SYSTEM }, { role: "user", content: user }],
    }),
  });
  if (!r.ok) throw new Error(`OpenAI ${r.status}: ${(await r.text()).slice(0, 200)}`);
  const raw = JSON.parse((await r.json()).choices?.[0]?.message?.content ?? "{}") as Record<string, unknown>;
  const out = new Map<string, Verdict>();
  batch.forEach(([base], i) => {
    const v = raw[String(i + 1)];
    if (v && typeof v === "object") out.set(base, v as Verdict);
  });
  return out;
}

/** display의 앞머리 이모지 — 모델이 떨어뜨리면 되돌린다(카드 그림과 짝이라 잃으면 안 된다). */
const leadEmoji = (s: string): string => {
  const m = s.match(/^(\p{Extended_Pictographic}(️|‍\p{Extended_Pictographic})*\s*)/u);
  return m ? m[1] : "";
};

type Fix = { key: string; kind: string; ko: string; before: string; after: string; why: string };
const fixes: Fix[] = [];
/** 낱말이 통째로 갈린 것 — **적용은 한다.** 사람이 집중해서 볼 자리로만 분리한다. */
const swaps: Fix[] = [];
/** 다른 카드와 답이 겹쳐 **되돌린** 것 — 복사 사고의 서명이라 적용하지 않는다. */
const crossed: Fix[] = [];
/** 배치 안에서 카드별 확정 후보 — 교차 탐지가 이걸 본다. */
const seenAfter = new Map<string, Fix[]>();
/** 내용어만 비교하려고 걷어내는 기능어. 짧은 낱말(≤2자)은 길이로 이미 걸린다. */
const STOP = new Set(["the","and","our","its","let","lets","with","for","this","that","was","were",
  "are","did","does","start","started","begin","began","went","get","got","out","off","away","then",
  // 🔴 아래 넷은 **실사고로 추가**됐다 — 「신발 끈…set off」가 「backpack…set off」로 바뀌었는데
  //    `set`이 겹친다는 이유로 가드를 통과했다. 사건을 가리키지 않는 낱말은 증거가 못 된다.
  "set","put","tight","tightly","along","together","back","again","once","very","some","into",
  /**
   * 🔴 **아포스트로피가 붙은 형태를 빠뜨리면 이 판정이 통째로 죽는다** (검수 지적 2026-09-01).
   * 정규식이 `'`를 남기므로 실제 토큰은 `let's`다. `let`·`lets`만 막아 두었더니 거의 모든
   * `display`가 전·후 다 「Let's …!」로 시작해 **항상 겹침으로 판정**됐고, 그래서
   * 「하이파이브 → fighting spirit」이 «집중해서 볼 자리»가 아니라 본 표에 묻혔다.
   */
  "let's","don't","doesn't","can't","won't","it's","that's","we'll","we're"]);
/**
 * **카드 한 장씩 묻는다.**
 *
 * 6장→4장→2장→1장으로 좁혀 왔다. 실측으로 확인한 것: 같은 카드(`Wear bag and start off!`)를
 * **단독으로 물으면 모델이 정확히 잡고**(wrongWord·brokenEnglish 둘 다 true, 네 필드를 다
 * 돌려준다), 두 장을 함께 물으면 **두 번째 카드를 소홀히 한다**. 한 카드가 이미 네 줄이고
 * 검사가 넷이라, 한 번에 하나가 이 판정의 한계다.
 *
 * 대가는 콜 수(카드 수만큼)다. 품질을 콜 수와 바꾸지 않는다 — 이 공정이 존재하는 이유가
 * 「대충 ok」로 흘러간 카드들이기 때문이다.
 */
const SIZE = 1;
let done = 0;
for (let i = 0; i < cards.length; i += SIZE) {
  const batch = cards.slice(i, i + SIZE);
  try {
    const got = await polish(batch);
    for (const [base, rows] of batch) {
      const v = got.get(base);
      if (!v?.fields) continue;
      // 네 검사 중 하나라도 참이어야 손을 댄다 — 「이해는 된다」는 통과 사유가 아니다.
      if (!Object.values(v.checks ?? {}).some(Boolean)) continue;

      /** 이 카드에서 실제로 달라지는 필드만 모은다(이모지 복원까지 마친 최종 문자열). */
      const cand: Fix[] = [];
      for (const r of rows) {
        let after = (v.fields[r.kind] ?? "").trim();
        if (!after || after === r.en) continue;
        // 🔴 이모지 복원 — 카드 그림과 짝이라 잃으면 그 카드만 얼굴이 없어진다.
        if (r.kind === "display") {
          const want = leadEmoji(r.en);
          if (want && !after.startsWith(want.trim())) {
            after = want + after.replace(/^\p{Extended_Pictographic}+\s*/u, "");
          }
        }
        cand.push({ key: r.key, kind: r.kind, ko: r.ko, before: r.en, after, why: v.why ?? "" });
      }
      if (!cand.length) continue;

      /**
       * ⚠️ **낱말이 통째로 갈린 카드**는 버리지 않고 «볼 자리»로 분리한다.
       *
       * 처음엔 이걸 버렸는데 **정당한 낱말 교체를 잃었다** — `bag`→`backpack`은 겹치는 낱말이
       * 없는 게 당연하다(그게 고치는 이유다). 영어 전·후 비교로는 «낱말 교체»와 «사건 교체»를
       * 가를 수 없다. 그래서 적용은 하되 보고서에서 따로 모아 사람 눈이 갈 자리를 좁힌다.
       *
       * 진짜 사고의 서명은 아래 `crossed`가 잡는다.
       */
      const words = (t: string) => new Set(
        t.toLowerCase().replace(/[^a-z\s']/g, " ").split(/\s+/)
          .filter((w) => w.length > 2 && !STOP.has(w)),
      );
      const wb = words(cand.map((c) => c.before).join(" "));
      const wa = words(cand.map((c) => c.after).join(" "));
      const swapped = wb.size > 0 && wa.size > 0 && ![...wa].some((w) => wb.has(w));

      for (const c of cand) {
        (swapped ? swaps : fixes).push(c);
        if (!DRY) data[c.key] = { ...data[c.key], en: c.after, [lang]: c.after };
      }
      seenAfter.set(base, cand);
    }


  } catch (e) { console.error(`\n  배치 실패(${i}): ${(e as Error).message}`); }
  done += batch.length;
  process.stdout.write(`\r  ${done}/${cards.length}장 · 누적 ${fixes.length}건   `);
}
console.log("");

/**
 * 🔴 **교차 탐지 — 이 공정의 진짜 안전장치** (2026-09-01 실사고).
 * few-shot 예시의 답이 **다른 카드**에 붙어 「신발 끈 꽉 묶고 출발」이 `Backpack on`이 됐다.
 * 그 사고의 서명은 «두 카드가 같은 답을 받는 것»이다 — 그건 번역이 아니라 복사다.
 * 어느 쪽이 원래 주인인지 알 수 없으므로 **둘 다 현행으로 되돌린다.**
 *
 * ⚠️ 배치가 아니라 **전 범위**로 본다. 카드를 한 장씩 묻게 되면서 배치 지역 검사가
 * 무의미해졌고, 예시 복사는 배치와 무관하게 어디서나 일어날 수 있다.
 */
{
  /**
   * ⚠️ **한국어가 같으면 영어가 같은 것이 정답이다.**
   * 처음엔 «같은 값을 받은 카드가 둘 이상»이면 복사로 봤는데, 「만세 점프」처럼 **6개 테마에
   * 같은 한국어로 존재하는 카드**가 통째로 되돌려졌다(2026-09-01 — 편집장이 지적한 바로 그
   * 카드가 그래서 안 고쳐졌다). 복사의 서명은 «같은 답»이 아니라
   * **«서로 다른 한국어인데 같은 답»**이다.
   */
  const byValue = new Map<string, Map<string, string[]>>();   // (kind+영어) → 한국어 → 카드들
  for (const [base, cand] of seenAfter) {
    for (const c of cand) {
      const k = `${c.kind}\u001f${c.after.toLowerCase()}`;
      if (!byValue.has(k)) byValue.set(k, new Map());
      const byKo = byValue.get(k)!;
      const ko = c.ko.trim();
      if (!byKo.has(ko)) byKo.set(ko, []);
      if (!byKo.get(ko)!.includes(base)) byKo.get(ko)!.push(base);
    }
  }
  const guilty = new Set<string>();
  for (const byKo of byValue.values()) {
    if (byKo.size < 2) continue;   // 한국어가 하나뿐 = 같은 카드가 여러 테마에 있는 것 = 정상
    for (const bases of byKo.values()) bases.forEach((b) => guilty.add(b));
  }
  for (const base of guilty) {
    for (const c of seenAfter.get(base) ?? []) {
      if (!DRY) data[c.key] = { ...data[c.key], en: c.before, [lang]: c.before };
      for (const arr of [fixes, swaps]) {
        const i = arr.findIndex((f) => f.key === c.key);
        if (i >= 0) arr.splice(i, 1);
      }
      crossed.push(c);
    }
  }
}
if (!DRY) writeFileSync(FILE, JSON.stringify(data, null, 2) + "\n");

const esc = (s: string) => s.replace(/\|/g, "·");
const report = [
  `# 영어 챗 **카드** 보고 (${lang}${themes.length ? ` · ${themes.join(", ")}` : ""})`,
  ``,
  `카드 ${cards.length}장(${lines}줄)을 보고 **${fixes.length + swaps.length}건**을 고쳤다(되돌림 ${crossed.length}건).`,
  ``,
  `자 = 카드 계약(`+"`chatKind.ts`"+` KIND_CONTRACT) + 이 공정의 네 가지: 틀린 낱말 · 비문 · 사라진 소리말 · 네 필드 불일치.`,
  `🔴 이 공정은 \`audit_chat_voice\`와 **계약이 반대**다 — 카드 \`qFrag\`·\`value\`는 주어가 없어야 프레임에 꽂힌다.`,
  ``,
  `| 종류 | 키 | 한국어 | 전 | 후 | 왜 |`,
  `|---|---|---|---|---|---|`,
  ...fixes.map((f) => `| ${f.kind} | \`${f.key}\` | ${esc(f.ko)} | ${esc(f.before)} | **${esc(f.after)}** | ${esc(f.why)} |`),
  ``,
  ...(swaps.length ? [
    `## ⚠️ 낱말이 통째로 갈린 것 ${swaps.length}건 (**적용됨** — 여기만 집중해서 보면 된다)`,
    ``,
    `전·후에 겹치는 내용어가 없다. 대개 정당한 낱말 교체(\`bag\`→\`backpack\`)지만,`,
    `사건 자체가 바뀐 것도 이 모양이라 사람 눈이 갈 자리로 분리했다.`,
    ``,
    `| 종류 | 키 | 한국어 | 전 | 후 |`,
    `|---|---|---|---|---|`,
    ...swaps.map((f) => `| ${f.kind} | \`${f.key}\` | ${esc(f.ko)} | ${esc(f.before)} | **${esc(f.after)}** |`),
    ``,
  ] : []),
  ...(crossed.length ? [
    `## 🔴 다른 카드와 답이 겹쳐 **되돌린** 것 ${crossed.length}건 (적용 안 함)`,
    ``,
    `두 카드가 같은 답을 받았다 = 번역이 아니라 **복사**다(2026-09-01 실사고의 서명).`,
    `어느 쪽이 주인인지 알 수 없어 둘 다 현행으로 되돌렸다. 그 카드들은 아직 안 고쳐진 상태다.`,
    ``,
    `| 종류 | 키 | 한국어 | 현행(유지) | 모델이 낸 것(버림) |`,
    `|---|---|---|---|---|`,
    ...crossed.map((f) => `| ${f.kind} | \`${f.key}\` | ${esc(f.ko)} | ${esc(f.before)} | ~~${esc(f.after)}~~ |`),
    ``,
  ] : []),
].join("\n");
writeFileSync(`docs/content/chat-i18n/${lang}-audit-card.md`, report);
console.log(`고친 것 ${fixes.length + swaps.length}건(그중 낱말교체 ${swaps.length}) · 되돌림 ${crossed.length}건 · 보고서: docs/content/chat-i18n/${lang}-audit-card.md`);
