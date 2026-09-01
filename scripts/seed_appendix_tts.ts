/**
 * seed_appendix_tts.ts — 부록 낱말·뜻풀이 TTS 전역 캐시 씨딩.
 *
 *   node scripts/seed_appendix_tts.ts          # 열거만 — 건수·글자 수(=크레딧) 리포트
 *   node scripts/seed_appendix_tts.ts --run    # 실제 씨딩 (순차 호출, 페이싱)
 *
 * 원리: 부록 낱말·뜻풀이는 **저작물이라 아이 이름이 안 들어간다.** 그래서
 * `kind:"question"` 경로의 `q9/{hash}.mp3` 전역 캐시에 그대로 얹힌다
 * (`_shared/tts/ttsHelpers.ts` `questionCacheKey`) → 첫 사용자부터 캐시 히트, 유저당 0원.
 *
 * ⚠️ `--run`은 크레딧을 실제로 소모한다(1크레딧 = 1글자). 리포트로 규모를 먼저 확인할 것.
 * 필요 env(.env): VITE_SUPABASE_URL, VITE_SUPABASE_PUBLISHABLE_KEY
 *
 * 선례: `scripts/seed_tts_corpus.ts` (429 페이싱·재시도 패턴을 그대로 따른다)
 */
import { readFileSync, existsSync } from "node:fs";
import { distinctiveWordsFor } from "../src/lib/appendix/wordDictionary.ts";
import { appendixAudioTexts, appendixTtsBody } from "../src/lib/appendix/appendixAudio.ts";

/**
 * 저작이 끝난 테마 전량을 굽는다. `distinctiveWordsFor`가 미저작 키에 빈 배열을 주므로
 * 여기 나열해 두면 저작이 끝나는 대로 자동으로 포함된다(따로 고칠 곳이 없다).
 */
const THEME_BG: Record<string, string[]> = {
  nature: ["시냇가", "꽃밭", "큰 나무", "단풍 언덕"],
  adventure: ["숲속 산책길", "시냇가", "초록 언덕", "깜깜 동굴"],
  magic: ["마법 숲", "마법사 탑", "반짝 연못", "하늘 사탕성"],
  family: ["거실 소파", "고소한 부엌", "마당 그네", "포근한 침대"],
  friendship: ["놀이터", "나무 아지트", "잔디 운동장", "소풍 언덕"],
  growth: ["도서관", "작은 무대", "미술 교실", "자전거 동산"],
};
const RUN = process.argv.includes("--run");
/** `_shared/tts/rateLimit.ts`의 `TTS_Q_STORY_MAX` 기본값. 표시·안내용이라 어긋나도 동작엔 영향 없다. */
const STORY_MAX = 200;

const env: Record<string, string> = {};
if (existsSync(".env")) {
  for (const line of readFileSync(".env", "utf8").split("\n")) {
    const m = line.match(/^([A-Z_]+)=["']?([^"'\n]+)["']?/);
    if (m) env[m[1]] = m[2];
  }
}
const base = env.VITE_SUPABASE_URL;
const key = env.VITE_SUPABASE_PUBLISHABLE_KEY;

/**
 * ⚠️ **id로 중복을 없앤다.** 정서·태도 낱말(옛 「범용어」)은 2026-09-01부터 여러 배경 풀에
 * 같은 id로 들어간다 — 그대로 세면 같은 클립을 몇 번씩 굽고 크레딧이 그만큼 샌다.
 */
const words = [
  ...new Map(
    Object.entries(THEME_BG)
      .flatMap(([t, bgs]) => bgs.flatMap((bg) => distinctiveWordsFor(t, bg)))
      .map((w) => [w.id, w] as const),
  ).values(),
];
const texts = appendixAudioTexts(words);
const chars = texts.reduce((a, t) => a + t.length, 0);

console.log(`대상 ${texts.length}건 · ${chars}자(= 크레딧)`);
if (!RUN) {
  console.log("열거만 했다. 실제 씨딩은 --run (크레딧 소모)");
  process.exit(0);
}
if (!base || !key) {
  console.error(".env에 VITE_SUPABASE_URL·VITE_SUPABASE_PUBLISHABLE_KEY 필요");
  process.exit(1);
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * 🔴 **실행마다 새 버킷을 쓴다.**
 *
 * `generate-tts`의 비용 가드는 축이 셋인데(`_shared/tts/rateLimit.ts`), 그중 `story` 축은
 * **시간 창이 없다** — 키가 `story:<storyId>`라 한 번 찬 카운터는 영원히 안 내려간다(상한 200).
 * 그런데 이 씨더는 `"appendix-seed"` 하나를 계속 재사용했다 → **평생 200회 합성**이 상한이 됐고,
 * 실측(2026-08-04) 그 버킷이 소진돼 11분 대기를 무한 반복했다(141/500에서 정지).
 *
 * 고침 = **실행 단위로 버킷을 나눈다.** 가드를 없애는 게 아니라 *평생 누적*을 *실행별 누적*으로
 * 바꾸는 것이다. 실행당 200회 상한은 그대로 남으므로, 500건을 처음부터 구우려면 몇 번 나눠
 * 실행해야 한다 — 그 이상은 사람이 의식적으로 다시 돌려야 한다는 뜻이고, 그게 가드의 목적이다.
 *
 * ⚠️ 한 실행 안에서 버킷을 돌리지 않는다. 그건 우회다.
 */
const RUN_ID = `appendix-seed-${new Date().toISOString().slice(0, 16).replace(/[-:T]/g, "")}`;
console.log(`버킷 ${RUN_ID} (실행당 합성 상한 ${STORY_MAX})`);

let ok = 0, cached = 0, fail = 0;
/** 같은 항목에서 429가 이어진 횟수 — 어느 축에 걸렸는지 판별한다. */
let stuck = 0;
for (let i = 0; i < texts.length; i++) {
  try {
    const res = await fetch(`${base}/functions/v1/generate-tts`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
      body: JSON.stringify(appendixTtsBody(texts[i], RUN_ID)),
    });
    if (res.status === 429) {
      /**
       * ip 축은 **10분 창**이라 한 번 기다리면 풀린다. 기다린 뒤에도 또 429면 남은 축은
       * story(창 없음) 또는 global(하루)뿐이다 — **더 기다려도 안 풀린다.** 옛 코드는
       * 여기서 무한 재시도해 반나절을 태웠다. 진단을 찍고 멈춘다.
       */
      if (stuck >= 1) {
        console.log(`\n⛔ [${i}] 11분 대기 뒤에도 429 — ip 축(10분 창)이 아니다.`);
        console.log(`   남은 축 = story(창 없음·상한 ${STORY_MAX}) 또는 global(하루).`);
        console.log(`   이 실행의 합성분 ${ok}건으로 버킷이 찼다. **다시 실행하면 새 버킷으로 이어진다.**`);
        break;
      }
      stuck++;
      console.log(`[${i}] 429 — 11분 대기 후 1회만 재시도(ip 축이면 여기서 풀린다)`);
      await sleep(11 * 60_000);
      i--;
      continue;
    }
    stuck = 0;
    const d = (await res.json().catch(() => null)) as { cached?: boolean } | null;
    if (res.ok) {
      if (d?.cached) cached++;
      else ok++;
    } else {
      fail++;
      console.log(`[${i}] HTTP ${res.status}`);
    }
  } catch (e) {
    fail++;
    console.log(`[${i}] ERR ${String(e).slice(0, 80)}`);
  }
  if (i % 10 === 0) console.log(`  ${i}/${texts.length} (신규 ${ok} · 캐시 ${cached} · 실패 ${fail})`);
  await sleep(1200); // 기존 씨더보다 짧게 — 건수가 1/10 수준이라 IP 한도에 여유가 있다
}
console.log(`끝: 신규 ${ok} · 캐시히트 ${cached} · 실패 ${fail}`);
const done = ok + cached;
if (done < texts.length) {
  console.log(`\n남은 ${texts.length - done}건 — 같은 명령을 다시 실행하면 새 버킷으로 이어진다(이미 구운 것은 캐시라 0원).`);
}
