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
import { distinctiveWordsFor, universalWords } from "../src/lib/appendix/wordDictionary.ts";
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

const env: Record<string, string> = {};
if (existsSync(".env")) {
  for (const line of readFileSync(".env", "utf8").split("\n")) {
    const m = line.match(/^([A-Z_]+)=["']?([^"'\n]+)["']?/);
    if (m) env[m[1]] = m[2];
  }
}
const base = env.VITE_SUPABASE_URL;
const key = env.VITE_SUPABASE_PUBLISHABLE_KEY;

const words = [
  ...Object.entries(THEME_BG).flatMap(([t, bgs]) => bgs.flatMap((bg) => distinctiveWordsFor(t, bg))),
  ...universalWords(),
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
let ok = 0, cached = 0, fail = 0;
for (let i = 0; i < texts.length; i++) {
  try {
    const res = await fetch(`${base}/functions/v1/generate-tts`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
      body: JSON.stringify(appendixTtsBody(texts[i], "appendix-seed")),
    });
    if (res.status === 429) {
      console.log(`[${i}] 429 — 11분 대기 후 재개`);
      await sleep(11 * 60_000);
      i--;
      continue;
    }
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
