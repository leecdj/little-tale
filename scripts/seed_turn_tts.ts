/**
 * seed_turn_tts.ts — 챗 **턴 원테이크** 음성 코퍼스를 굽는다 (ADR-0041).
 *
 * 기존 `seed_tts_corpus.ts`(Typecast 버블별 q9)를 **대체하지 않고 나란히 둔다** — q9는
 * 플래그를 되돌렸을 때의 롤백 코퍼스다. 지우면 되돌리기가 공짜가 아니게 된다.
 *
 * 사용:
 *   node scripts/seed_turn_tts.ts                      # 열거만 (규모·비용 확인)
 *   node scripts/seed_turn_tts.ts --out <dir> --limit 3 # 로컬 산출물로 파이프라인 검증(업로드 X)
 *   node scripts/seed_turn_tts.ts --run                 # 실제 씨딩(업로드)
 *   node scripts/seed_turn_tts.ts --lang en --run       # 영어 코퍼스 씨딩
 *
 * 🔴 `--lang en`은 **영어 저작이 언 뒤에** 돌린다. 캐시 키가 문장 해시라, 저작이 한 줄이라도
 *    바뀌면 그 턴의 오디오는 영구 고아가 되고 돈은 이미 냈다(2026-09-01 기준 en.json은 매일 바뀐다).
 *
 * 🔴 `--run`은 **이미지와 같은 Gemini 선불 지갑**을 긁는다. 크레딧이 마르면 그림 생성이
 *    전면 429다. 잔액·자동충전 한도를 확인하고 돌릴 것(ADR-0041 Consequences).
 * 🔴 `--run`에는 `SUPABASE_SERVICE_ROLE_KEY`가 필요하다 — `story-tts` 버킷은 storage.objects
 *    정책이 0건이라 익명 키로는 쓰기가 불가능하다(설계상 그렇다).
 *
 * 공정: 열거 → Gemini 원테이크 합성 → mp3 인코딩 → Whisper 정렬 → 무음 스냅 → 업로드.
 * 정렬이 실패하면 그 턴은 **오프셋 없이** 올린다(프런트가 글자수 비례로 추정). 틀린
 * 오프셋을 올리는 것보다 없는 편이 낫다 — 어긋난 자막은 없는 것보다 나쁘다.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync, unlinkSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { renderAuthoredTurn } from "../supabase/functions/_shared/prompts/companionTemplates.ts";
import { deriveGameStateV2, type QaPair } from "../supabase/functions/_shared/prompts/companionGameState.ts";
import { hashTextForCache, nameHeadCount, turnCacheKeyBase } from "../supabase/functions/_shared/tts/ttsHelpers.ts";
import { synthesizeTurn, turnScript } from "../supabase/functions/_shared/tts/geminiTurnTts.ts";
import { offsetsFromWords, parseSilences, snapToSilence, type Silence } from "../supabase/functions/_shared/tts/turnAlign.ts";
import { stripLeadingEmoji } from "../src/lib/choiceCardArt.ts";
import { companionWrapUpText, WRAP_UP_THEMES } from "../src/lib/companionWrapUp.ts";

const THEMES = ["adventure", "magic", "friendship", "family", "growth", "nature"];
const SEEDS = [0, 1, 2, 3];
const QUESTIONS = 10; // sprout (companion은 sprout 전용)
// 받침 유무 두 쌍 — 두 쌍의 출력이 같아야 «이름과 무관한 턴»이고, 그때만 전역 캐시에 올린다.
const NAMES_KO_A = { childName: "체가", heroName: "체나" };
const NAMES_KO_B = { childName: "첵강", heroName: "첵낭" };
/**
 * 영어 열거용 이름 쌍 — **한글을 쓰지 않는다.**
 * 이름이 든 턴이 다시 생기면(현재 0턴) 그 꼬리에 한글이 섞이고, 목소리 판정은 문장에서
 * 나오므로(`chatTurnVoiceFor` → `ttsLanguageForText`) 한 글자만으로 영어 턴이 **한국어 지시로**
 * 구워진다. 받침 개념은 영어에 없지만, 두 쌍이 서로 다르기만 하면 이름 종속 판정은 그대로 선다.
 */
const NAMES_EN_A = { childName: "Chega", heroName: "Chena" };
const NAMES_EN_B = { childName: "Chekgang", heroName: "Cheknang" };

const env: Record<string, string> = {};
if (existsSync(".env")) {
  for (const line of readFileSync(".env", "utf8").split("\n")) {
    const m = line.match(/^([A-Z_]+)=["']?([^"'\n]+)["']?/);
    if (m) env[m[1]] = m[2];
  }
}
const arg = (name: string): string | undefined => {
  const i = process.argv.indexOf(name);
  return i >= 0 ? process.argv[i + 1] : undefined;
};
const RUN = process.argv.includes("--run");
/** 어느 말의 코퍼스를 굽나. 키는 스크립트 해시라 언어별로 자연히 갈린다(네임스페이스 분리 불필요). */
const LANG = (arg("--lang") ?? "ko").toLowerCase();
const NAMES_A = LANG === "ko" ? NAMES_KO_A : NAMES_EN_A;
const NAMES_B = LANG === "ko" ? NAMES_KO_B : NAMES_EN_B;
const OUT_DIR = arg("--out");
const LIMIT = Number(arg("--limit") ?? 0) || 0;

// ── 열거: 상태 dedupe BFS. 턴 단위이고, 이름에 종속된 턴은 제외한다 ──────────
type TurnItem = { bubbles: string[]; script: string };
const turns = new Map<string, TurnItem>(); // script → item (중복 제거)
const labels = new Map<string, TurnItem>(); // 카드 라벨(버블 1개짜리 턴)
let nameBoundTurns = 0;
/** 이름 종속이지만 **꼬리는 이름이 없어** 씨딩한 턴 수 (Q1 인사 분할이 만든 경로). */
let nameBoundTails = 0;

for (const theme of THEMES) {
  for (const seed of SEEDS) {
    let frontier: QaPair[][] = [[]];
    for (let q = 1; q <= QUESTIONS; q++) {
      const next: QaPair[][] = [];
      const seen = new Set<string>();
      for (const answers of frontier) {
        const state = deriveGameStateV2(answers, theme, seed);
        const stateKey = JSON.stringify(state);
        if (seen.has(stateKey)) continue;
        seen.add(stateKey);
        const tA = renderAuthoredTurn({ q, theme, seed, ...NAMES_A, state, language: LANG });
        const tB = renderAuthoredTurn({ q, theme, seed, ...NAMES_B, state, language: LANG });
        const bubblesA = [...tA.say, tA.questionBubble].map((t) => t.trim()).filter(Boolean);
        const bubblesB = [...tB.say, tB.questionBubble].map((t) => t.trim()).filter(Boolean);
        const scriptA = turnScript(bubblesA);
        // 두 이름 쌍의 스크립트가 다르면 그 턴은 이름에 종속 → 전역 캐시 금지(런타임 스토리 스코프).
        if (scriptA !== turnScript(bubblesB)) {
          /**
           * [Q1 무음] 이름 종속 턴이라도 **이름 없는 꼬리는 씨딩한다.**
           *
           * Q1 인사가 «접두부(이름) | 장소·초대·질문(이름 없음)»으로 갈리면서 생긴 경로다.
           * 꼬리를 구워 두면 런타임은 앞머리 한 조각(2.5초)만 콜드로 물고, 그것도 아이가
           * 테마를 고르기 전에 미리 굽는다 — 종전엔 턴 전체 13초를 매 세션 콜드로 물었다.
           *
           * 🔴 경계는 `nameHeadCount` **한 곳**에서만 나온다. 여기서 따로 세면 런타임이
           *    다른 경계로 조회해 씨딩분이 통째로 빗나간다(ADR-0041 결함 클래스).
           */
          const cut = nameHeadCount(bubblesA, NAMES_A.childName);
          const tailA = cut ? bubblesA.slice(cut) : [];
          const tailScript = tailA.length ? turnScript(tailA) : "";
          if (tailScript && tailScript === turnScript(bubblesB.slice(cut))) {
            if (!turns.has(tailScript)) turns.set(tailScript, { bubbles: tailA, script: tailScript });
            nameBoundTails++;
          } else {
            nameBoundTurns++;
          }
        }
        else if (!turns.has(scriptA)) turns.set(scriptA, { bubbles: bubblesA, script: scriptA });
        // 카드 라벨 — 문맥 없이 한 줄씩. 두 이름 쌍의 렌더가 같은 것만(이름 든 라벨은 유저별).
        for (let ci = 0; ci < tA.choices.length; ci++) {
          const la = stripLeadingEmoji(tA.choices[ci].display);
          if (!la.trim() || la !== stripLeadingEmoji(tB.choices[ci]?.display ?? "")) continue;
          const ls = turnScript([la]);
          if (ls && !labels.has(ls)) labels.set(ls, { bubbles: [la], script: ls });
        }
        // 🔴 **선택지마다 frontier를 넓힌다.** 안 넓히면 상태가 빈 답변 하나뿐이라 이후 턴을
        //    통째로 못 본다(2026-08-27에 실제로 그렇게 짜서 코퍼스를 과소 집계했다).
        //    상태 dedupe(seen)가 폭발을 막고, 그래도 넘치면 가정이 틀린 것이므로 죽는다.
        for (const c of tA.choices) {
          next.push([...answers, { question: tA.questionBubble, answer: c.value, optionId: c.id }]);
        }
      }
      frontier = next;
      if (frontier.length > 2048) throw new Error(`frontier 폭주: ${frontier.length} (state dedupe 가정 재검토)`);
    }
  }
}

/**
 * [ADR-0041 ①] 힌트 카드 라벨도 **버블 하나짜리 턴**으로 씨딩한다.
 *
 * 왜 같이 굽나: 버블 낭독만 옮겼더니 같은 화면에서 «버블=Leda, 카드 라벨=Typecast child»가 되어
 * 아이 목소리가 둘이 됐다. 라벨은 `useQuestionAudio`가 읽고, 그쪽도 이제 턴 경로를 탄다.
 * 클라가 보내는 문자열은 `stripLeadingEmoji(option.display)` 그대로다 — 정규화는 turnScript가 한다.
 * 이름이 든 라벨(두 이름 쌍의 렌더가 다른 것)은 전역 캐시 금지라 제외한다(버블과 같은 정책).
 */
/**
 * 🔴 [2026-10-07] **피날레 마무리 멘트도 씨딩한다** — 챗이 말하는 마지막 한 줄이다.
 *
 * 그 줄(`src/lib/companionWrapUp.ts`)은 버블 경로로 승격돼 **같은 턴 TTS 를 타는데**, 종전엔
 * 아이 이름을 호명해 문장이 아이마다 달라 **씨딩이 구조적으로 불가**했다. 그래서 매 완주마다
 * 콜드 합성(8.5~29.5초, 이미지와 같은 지갑)이 나가고, 대기 상한 8초를 넘겨 **늘 무음**이었다.
 *
 * 같은 날 이름 호명을 걷어 **테마당 한 줄**로 수렴했다 — 그런데 **씨딩 후보에 안 넣어서
 * 「캐시 가능해졌지만 아무도 굽지 않는」 상태**가 됐다(검수 적발 2026-10-07 2차: producer 만
 * 있고 consumer 0 = orphan 의 변형). 여기 넣어 12줄로 닫는다.
 *
 * ⚠️ 언어 인자는 **`"ko"`/`"en"`** 이다 — `"korean"`/`"english"` 를 넘기면 `=== "en"` 판정이
 *    늘 거짓이 되어 **영어 자리에 한국어가 구워진다**(그 실수를 임시 스크립트에서 한 번 했다).
 * ⚠️ 이름 무관이라 전역이 맞다 — 혹시 이름이 되살아나면 `chatTurnTtsWiring.test.ts` ⑨ 가
 *    CI 에서 먼저 빨개진다(그 가드가 이 12줄을 센다).
 */
const wrapUps = new Map<string, TurnItem>();
for (const lang of ["ko", "en"]) {
  if (LANG !== lang) continue; // 씨딩은 한 번에 한 언어 — 호출부 계약(--lang)과 같게
  for (const theme of WRAP_UP_THEMES) {
    const line = companionWrapUpText(theme, undefined, lang).trim();
    if (!line) continue;
    const s = turnScript([line]);
    if (s && !wrapUps.has(s) && !turns.has(s) && !labels.has(s)) {
      wrapUps.set(s, { bubbles: [line], script: s });
    }
  }
}

const items = [...turns.values(), ...labels.values(), ...wrapUps.values()];
const chars = items.reduce((s, it) => s + it.script.length, 0);
console.log(`턴 원테이크 코퍼스 [${LANG}] — 이름 무관 ${turns.size}턴 + 카드 라벨 ${labels.size}건 + 마무리멘트 ${wrapUps.size}건 = ${items.length}건 · ${chars.toLocaleString()}자`);
console.log(`  (이름 종속 ${nameBoundTurns}턴은 씨딩 대상이 아니다 — 런타임에 스토리 스코프로 굽는다)`);
console.log(`  (그중 ${nameBoundTails}턴은 **이름 없는 꼬리**를 씨딩했다 — 런타임 콜드는 앞머리 한 조각뿐)`);
if (!RUN && !OUT_DIR) {
  console.log("\n[dry] --out <dir> 로 로컬 검증, --run 으로 실제 씨딩. 샘플 3턴:");
  for (const it of items.slice(0, 3)) console.log("  ─ " + it.script.replace(/\n/g, " ⏎ ").slice(0, 90));
  process.exit(0);
}

const GEMINI_KEY = process.env.GEMINI_API_KEY || env.GEMINI_API_KEY;
const OPENAI_KEY = process.env.OPENAI_API_KEY || env.OPENAI_API_KEY;
if (!GEMINI_KEY) { console.error("❌ GEMINI_API_KEY 없음"); process.exit(1); }

const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || env.SUPABASE_SERVICE_ROLE_KEY;
const SUPA_URL = env.VITE_SUPABASE_URL;
if (RUN && (!SERVICE_KEY || !SUPA_URL)) {
  console.error("❌ --run 에는 SUPABASE_SERVICE_ROLE_KEY + VITE_SUPABASE_URL 이 필요하다 (story-tts는 익명 쓰기 불가)");
  process.exit(1);
}
if (OUT_DIR) mkdirSync(OUT_DIR, { recursive: true });

const ff = (args: string[]) => execFileSync("ffmpeg", ["-y", ...args], { stdio: ["ignore", "pipe", "pipe"] });

/** 무음 구간 — ⚠️ `-v error`를 쓰지 말 것. silencedetect는 info 레벨로 찍혀서 통째로 삼켜진다. */
function silences(path: string): Silence[] {
  const out = execFileSync(
    "ffmpeg",
    ["-i", path, "-af", "silencedetect=noise=-35dB:d=0.20", "-f", "null", "-"],
    { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] },
  ) as unknown as string;
  return parseSilences(out);
}
async function transcribeWords(mp3: string): Promise<{ word: string; start: number }[] | null> {
  if (!OPENAI_KEY) return null;
  const form = new FormData();
  form.append("file", new Blob([readFileSync(mp3)]), "turn.mp3");
  form.append("model", "whisper-1");
  form.append("language", LANG);   // 정렬 전사는 **그 말로** 받아야 낱말 경계가 맞는다
  form.append("response_format", "verbose_json");
  form.append("timestamp_granularities[]", "word");
  const res = await fetch("https://api.openai.com/v1/audio/transcriptions", {
    method: "POST", headers: { Authorization: `Bearer ${OPENAI_KEY}` }, body: form,
  });
  if (!res.ok) return null;
  const data = await res.json().catch(() => null);
  const words = (data as { words?: { word: string; start: number }[] } | null)?.words;
  return Array.isArray(words) ? words : null;
}

/**
 * 이미 올라가 있는가 — **재개 가능성의 전부**다.
 *
 * 왜 필요한가: 526턴 순차 씨딩은 ~80분이다. 중간에 끊기면(네트워크·크레딧 소진·손) 재실행이
 * 처음부터 다시 굽게 되어 **이미 낸 돈을 두 번 낸다**. 키가 내용 주소라 존재 확인만으로
 * 안전하게 건너뛸 수 있다 — 같은 스크립트면 같은 해시, 같은 오디오다.
 * 조회 실패는 «없음»으로 흘린다(다시 굽는 쪽이 안전 — 덮어쓰기라 정확성은 안 깨진다).
 */
async function alreadySeeded(keyBase: string): Promise<boolean> {
  for (const ext of ["mp3", "wav"]) {
    try {
      const res = await fetch(`${SUPA_URL}/storage/v1/object/info/story-tts/${keyBase}.${ext}`, {
        headers: { Authorization: `Bearer ${SERVICE_KEY}` },
      });
      if (res.ok) return true;
    } catch { /* 조회 실패 = 없음으로 본다 */ }
  }
  return false;
}

async function upload(key: string, body: Uint8Array | string, contentType: string) {
  const res = await fetch(`${SUPA_URL}/storage/v1/object/story-tts/${key}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${SERVICE_KEY}`,
      "Content-Type": contentType,
      "x-upsert": "true",
    },
    body: typeof body === "string" ? body : (body as unknown as BodyInit),
  });
  if (!res.ok) throw new Error(`upload ${key}: ${res.status} ${(await res.text()).slice(0, 200)}`);
}

const work = LIMIT > 0 ? items.slice(0, LIMIT) : items;
let ok = 0, noOffsets = 0, failed = 0, skipped = 0;
for (let i = 0; i < work.length; i++) {
  const it = work[i];
  const hash = await hashTextForCache(it.script);
  const keyBase = turnCacheKeyBase(hash); // 이름 무관 턴만 여기 오므로 전역(버전 접두는 TURN_VER가 정한다)
  const stem = `${OUT_DIR ?? "/tmp"}/${hash}`;
  try {
    if (RUN && await alreadySeeded(keyBase)) {
      skipped++;
      if (skipped % 25 === 0 || i === work.length - 1) console.log(`  [${i + 1}/${work.length}] 이미 있음 — 건너뜀 (누적 ${skipped})`);
      continue;
    }
    // 🔴 목소리를 **명시하지 않는다** — `chatTurnVoiceFor(script)`가 문장의 언어로 고른다.
    //    여기서 한 목소리를 박으면 영어 코퍼스가 한국어 지시로 구워져 Edge와 소리가 갈라진다.
    const wav = await synthesizeTurn(GEMINI_KEY, it.script);
    writeFileSync(`${stem}.wav`, wav);
    ff(["-loglevel", "error", "-i", `${stem}.wav`, "-q:a", "4", `${stem}.mp3`]);

    let offsets: number[] | null = null;
    if (it.bubbles.length > 1) {
      const words = await transcribeWords(`${stem}.mp3`);
      const raw = words ? offsetsFromWords(it.bubbles, words) : null;
      if (raw) {
        let sil: Silence[] = [];
        try { sil = silences(`${stem}.mp3`); } catch (e) { sil = parseSilences(String((e as { stderr?: unknown }).stderr ?? "")); }
        // 10ms로 반올림 — 지각 한참 아래이고, 부동소수 잡음이 빠져 JSON이 안정적이 된다.
        offsets = snapToSilence(raw, sil).map((n) => Math.round(n * 100) / 100);
      }
    } else {
      offsets = [0];
    }
    if (!offsets) noOffsets++;

    if (RUN) {
      await upload(`${keyBase}.mp3`, readFileSync(`${stem}.mp3`), "audio/mpeg");
      if (offsets) await upload(`${keyBase}.offsets.json`, JSON.stringify(offsets), "application/json");
    }
    if (OUT_DIR && offsets) writeFileSync(`${stem}.offsets.json`, JSON.stringify(offsets));
    if (!OUT_DIR) { unlinkSync(`${stem}.wav`); unlinkSync(`${stem}.mp3`); }
    ok++;
    console.log(`  [${i + 1}/${work.length}] ${keyBase} · 버블 ${it.bubbles.length} · 오프셋 ${offsets ? offsets.map((n) => n.toFixed(2)).join(",") : "없음(추정 폴백)"}`);
  } catch (e) {
    failed++;
    console.error(`  [${i + 1}/${work.length}] 실패: ${e instanceof Error ? e.message : e}`);
  }
}
console.log(`\n완료 — 성공 ${ok} · 건너뜀 ${skipped} · 오프셋 없음 ${noOffsets} · 실패 ${failed}${RUN ? " (업로드됨)" : OUT_DIR ? ` (로컬: ${OUT_DIR})` : ""}`);
