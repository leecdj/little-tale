import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  CHAT_TURN_VOICE_KO,
  CHAT_TURN_VOICE_EN,
  chatTurnVoiceFor,
  parseTurnOffsets,
  defaultBackoffMs,
  sampleRateFromMimeType,
  turnCacheIdentity,
  GeminiTtsNoAudioError,
  GeminiTtsNotConfiguredError,
  MAX_PERSONA_CHARS,
  audioFromResponse,
  geminiTurnRequestBody,
  synthesizeTurn,
  turnScript,
} from "./geminiTurnTts.ts";
import { GEMINI_PCM_SAMPLE_RATE, pcmToWav, wavDurationSec } from "./pcmWav.ts";
import { hashTextForCache, turnCacheKeyBase } from "./ttsHelpers.ts";

/**
 * 챗 낭독을 Typecast(버블별) → Gemini(턴 통짜)로 옮기며 생긴 계약들.
 * 근거·판정 경위는 geminiTurnTts.ts 헤더와 ADR-0041.
 */

const ascii = (b: Uint8Array, at: number, len: number) =>
  String.fromCharCode(...b.subarray(at, at + len));

test("pcmToWav: 브라우저가 읽을 수 있는 RIFF/WAVE 헤더를 씌운다", () => {
  const pcm = new Uint8Array(480 * 2); // 20ms @24k
  const wav = pcmToWav(pcm);
  assert.equal(ascii(wav, 0, 4), "RIFF");
  assert.equal(ascii(wav, 8, 4), "WAVE");
  assert.equal(ascii(wav, 12, 4), "fmt ");
  assert.equal(ascii(wav, 36, 4), "data");
  const v = new DataView(wav.buffer);
  assert.equal(v.getUint16(20, true), 1, "포맷 1 = PCM");
  assert.equal(v.getUint16(22, true), 1, "모노");
  assert.equal(v.getUint32(24, true), GEMINI_PCM_SAMPLE_RATE);
  assert.equal(v.getUint16(34, true), 16, "16비트");
  assert.equal(v.getUint32(40, true), pcm.length, "data 길이 = PCM 길이");
  assert.equal(v.getUint32(4, true), 36 + pcm.length, "RIFF 크기 = 36 + data");
  assert.equal(wav.length, 44 + pcm.length);
});

test("pcmToWav: 잘린 샘플(홀수 바이트)은 버린다 — 끝에서 «틱» 소리가 난다", () => {
  const wav = pcmToWav(new Uint8Array(101));
  assert.equal(new DataView(wav.buffer).getUint32(40, true), 100);
  assert.equal(wav.length, 144);
});

test("wavDurationSec: 24kHz 모노 1초 = 48000바이트", () => {
  assert.equal(wavDurationSec(pcmToWav(new Uint8Array(48000))), 1);
  assert.equal(wavDurationSec(new Uint8Array(10)), 0, "헤더도 안 되는 입력은 0");
});

test("turnScript: 버블은 개행 하나로 잇는다 (캐시 정체성의 원본)", () => {
  assert.equal(turnScript(["안녕!", " 반가워. ", "", "  "]), "안녕!\n반가워.");
  // 씨더와 서버가 같은 문자열을 만들어야 같은 캐시다 — 공백 정책이 계약이다.
  assert.equal(turnScript(["  가  "]), "가");
});

test("turnScript가 정규화까지 한다 — 호출부에 맡기면 씨더/서버가 갈라진다", () => {
  // 물결표는 Typecast를 500으로 죽였던 문자고, 마크다운은 그대로 낭독된다.
  assert.equal(turnScript(["괜찮니~?", "**좋아**"]), "괜찮니?\n좋아");
  // 멱등 — 이미 정규화된 입력이 와도 결과가 안 바뀐다(이중 정규화 안전).
  assert.equal(turnScript([turnScript(["괜찮니~?"])]), "괜찮니?");
});

test("turnCacheIdentity: 해시와 이름판정이 **같은 문자열**에서 나온다 (q9 사고 재발 방지)", async () => {
  const storyId = "11111111-2222-3333-4444-555555555555";
  // 이름이 **다른 버블**에 있어도 턴 전체가 이름 종속이다 — 버블 단위로 검사하면
  // 그 턴이 전역 캐시로 새어 membership oracle이 살아난다(2026-07-30 적발된 그 벡터).
  const withName = await turnCacheIdentity(["안녕!", "지우야, 가자."], { childName: "지우", storyId });
  assert.equal(withName.nameBearing, true);
  assert.ok(withName.keyBase.startsWith(`${storyId}/t-`), "이름 든 턴은 스토리 스코프");

  const noName = await turnCacheIdentity(["안녕!", "같이 가자."], { childName: "지우", storyId });
  assert.equal(noName.nameBearing, false);
  assert.match(noName.keyBase, /^t\d+\//, "이름 없으면 전역 공유(버전 접두는 TURN_VER가 정한다)");

  // 해시는 정규화된 스크립트에서 나온다 — 표기만 다른 입력은 같은 캐시를 맞춰야 한다
  const a = await turnCacheIdentity(["괜찮니~?"], { storyId });
  const b = await turnCacheIdentity(["괜찮니?"], { storyId });
  assert.equal(a.hash, b.hash);
  assert.equal(a.script, "괜찮니?");
});

/**
 * 🔴 [이름 충돌 2026-10-07] 이름이 들어도 **전역 자리는 계산할 수 있어야** 한다.
 *
 * `isNameBearingText`는 `script.includes(name)` 이라, 턴 문장이 아이 이름을 **우연히**
 * 부분문자열로 품기만 해도 키가 스토리 스코프로 옮겨 가 씨딩 코퍼스(6,084건)를 통째로 못 썼다.
 * 콜드는 대기 상한 8초를 늘 넘으므로 그 턴은 확정 무음이다 — 라이브 A/B 로 증명:
 * 같은 문장에 아이 이름만 "토토"(3.8s·cached) ↔ "하늘"(11.4s·미스)로 갈렸다.
 *
 * 그래서 읽기용 전역 키를 따로 낸다. **쓰기는 여전히 `keyBase`** — 그 분리가 깨지면
 * 이름에서 나온 문장이 전역에 생겨 q9 membership oracle 이 되살아난다.
 */
test("turnCacheIdentity: globalKeyBase는 이름과 무관하게 전역 — 읽기로 씨딩분을 쓴다", async () => {
  const storyId = "11111111-2222-3333-4444-555555555555";
  const withName = await turnCacheIdentity(["안녕!", "지우야, 가자."], { childName: "지우", storyId });
  assert.equal(withName.nameBearing, true);
  assert.ok(withName.keyBase.startsWith(`${storyId}/t-`), "쓰는 자리는 스토리 스코프를 유지한다");
  assert.match(withName.globalKeyBase, /^t\d+\//, "읽는 자리는 전역 — 씨딩분을 조회할 수 있어야 한다");
  assert.notEqual(withName.keyBase, withName.globalKeyBase);

  // 전역 자리는 **같은 해시**다 — 다른 해시를 쓰면 씨딩분을 영원히 못 맞춘다.
  assert.equal(withName.globalKeyBase, `${withName.globalKeyBase.split("/")[0]}/${withName.hash}`);

  // 이름 무관 턴은 두 키가 **같다** → 조회가 한 번뿐이라 추가 비용이 0이다.
  const noName = await turnCacheIdentity(["안녕!", "같이 가자."], { childName: "지우", storyId });
  assert.equal(noName.keyBase, noName.globalKeyBase);
});

test("표본율은 모델이 선언한 값을 쓴다 — 하드코딩만 두면 조용히 음높이가 틀어진다", () => {
  assert.equal(sampleRateFromMimeType("audio/L16;codec=pcm;rate=24000"), 24000);
  assert.equal(sampleRateFromMimeType("audio/L16;codec=pcm;rate=48000"), 48000);
  assert.equal(sampleRateFromMimeType("audio/L16;codec=pcm"), 0, "없으면 0 — 호출부가 기본값");
  assert.equal(sampleRateFromMimeType(""), 0);
});

test("재시도에 백오프가 있다 — 이미지와 같은 선불 지갑이라 연타가 곧 비용이다", () => {
  assert.equal(defaultBackoffMs(0), 500);
  assert.equal(defaultBackoffMs(1), 1500);
  assert.ok(defaultBackoffMs(1) > defaultBackoffMs(0), "지수적으로 벌어진다");
});

test("연기 지시는 짧게 — 301자에서 Gemini가 0/7로 오디오를 못 냈다", () => {
  for (const [name, v] of [["ko", CHAT_TURN_VOICE_KO], ["en", CHAT_TURN_VOICE_EN]] as const) {
    assert.ok(
      v.persona.length <= MAX_PERSONA_CHARS,
      `${name} 페르소나 ${v.persona.length}자 > 상한 ${MAX_PERSONA_CHARS}자`,
    );
  }
});

test("목소리는 **읽을 문장**이 고른다 — 호출부가 언어를 몰라도 옳아진다", () => {
  assert.equal(chatTurnVoiceFor("안녕! 나는 밀리야."), CHAT_TURN_VOICE_KO);
  assert.equal(chatTurnVoiceFor("Hi there! I'm Milli."), CHAT_TURN_VOICE_EN);
  // 한글이 한 글자라도 있으면 한국어. **부분 번역 폴백**(영어 챗은 키 단위라 미번역 키가
  // 한국어로 남는다)이 만드는 혼합 스크립트가 이쪽으로 떨어진다 — 섞인 문장을 영어 지시로
  // 읽히면 발음이 깨지므로 이게 옳은 동작이다. 「섞이지 않게」는 저작 쪽 게이트가 지킨다
  // (`prompts/chatEnTtsLanguage.test.ts` — 영어 턴 전수 한글 0건).
  assert.equal(chatTurnVoiceFor("Hi, 민준!"), CHAT_TURN_VOICE_KO);
  // 숫자·기호뿐이면 오늘의 동작(한국어).
  assert.equal(chatTurnVoiceFor("123!"), CHAT_TURN_VOICE_KO);
});

/**
 * 🔴 이 파이프라인이 **실제로 겪은 사고**를 소스로 묶는다: 합성 파라미터는 캐시 해시 입력에
 *    안 들어가므로(해시 입력 = 스크립트 문자열뿐), 목소리만 고치고 `TURN_VER` 범프를 잊으면
 *    그 사이 캐시된 오디오가 **옛 목소리를 영구히 서빙한다.** 조용히 틀리는 종류의 실패라
 *    사람의 기억이 아니라 테스트가 지켜야 한다.
 *
 * 깨졌다면 순서: ① `TURN_VER` 범프 ② 이 기대값 갱신 ③ **코퍼스 재씨딩**(안 하면 전 사용자가
 * 콜드 8~10초를 맞고 그 비용이 Gemini 지갑을 긁는다 — 지갑은 이미지 생성과 공유다).
 */
test("목소리를 바꾸면 캐시 버전을 함께 범프한다 — 잊으면 옛 목소리가 영구 서빙된다", async () => {
  const fingerprint = await hashTextForCache([
    CHAT_TURN_VOICE_KO.voiceName, CHAT_TURN_VOICE_KO.persona,
    CHAT_TURN_VOICE_EN.voiceName, CHAT_TURN_VOICE_EN.persona,
  ].join("\x1f"));
  const ver = turnCacheKeyBase("").replace("/", "");
  assert.equal(
    `${ver}:${fingerprint.slice(0, 12)}`,
    "t2:1a12500babfa",
    "목소리(배우·연기 지시)와 캐시 버전이 어긋났다 — 위 주석의 ①②③을 순서대로 할 것",
  );
});

test("두 언어는 **같은 배우**를 쓴다 — 언어가 달라도 같은 사람이어야 한 목소리다", () => {
  assert.equal(CHAT_TURN_VOICE_EN.voiceName, CHAT_TURN_VOICE_KO.voiceName);
  assert.notEqual(CHAT_TURN_VOICE_EN.persona, CHAT_TURN_VOICE_KO.persona);
});

test("영어 지시는 영어로 쓴다 — 한글이 섞이면 그 판정을 한 이유가 사라진다", () => {
  assert.ok(!/[가-힣]/.test(CHAT_TURN_VOICE_EN.persona), "영어 페르소나에 한글이 있다");
});

test("목소리 미지정 합성은 스크립트의 언어로 굽는다 (기본 인자 계약)", async () => {
  const seen: string[] = [];
  const fetchImpl = (async (_u: string, init?: { body?: string }) => {
    seen.push(JSON.parse(String(init?.body)).contents[0].parts[0].text);
    return {
      ok: true,
      json: async () => ({
        candidates: [{ content: { parts: [{ inlineData: { data: "QUJD", mimeType: "audio/L16;rate=24000" } }] } }],
      }),
    };
  }) as unknown as typeof fetch;
  await synthesizeTurn("k", "안녕!", undefined, { fetchImpl, backoffMs: () => 0 });
  await synthesizeTurn("k", "Hello!", undefined, { fetchImpl, backoffMs: () => 0 });
  assert.ok(seen[0].startsWith(CHAT_TURN_VOICE_KO.persona), "한국어 스크립트에 한국어 지시가 안 붙었다");
  assert.ok(seen[1].startsWith(CHAT_TURN_VOICE_EN.persona), "영어 스크립트에 영어 지시가 안 붙었다");
});

/**
 * 🔴 씨더가 목소리를 **명시하면** 영어 코퍼스가 한국어 지시로 구워져 Edge와 갈라진다.
 *    캐시 키는 스크립트 해시뿐이라 그 갈라짐은 조용하다 — 먼저 구워진 소리가 영구히 서빙된다.
 *    이 파이프라인이 실제로 겪은 사고 클래스(ADR-0041 «씨더와 서버가 같은 문자열»)라 소스로 막는다.
 */
test("씨더는 synthesizeTurn에 목소리를 넘기지 않는다 — 넘기면 영어가 한국어 지시로 구워진다", () => {
  const src = readFileSync(new URL("../../../../scripts/seed_turn_tts.ts", import.meta.url), "utf8");
  const call = src.match(/synthesizeTurn\([^)]*\)/g) ?? [];
  assert.ok(call.length > 0, "씨더에서 synthesizeTurn 호출을 못 찾았다 (경로가 바뀌었나)");
  for (const c of call) {
    assert.equal(c.split(",").length, 2, `씨더가 목소리를 명시하고 있다: ${c}`);
  }
});

test("요청 본문: 연기 지시 + 빈 줄 + 본문, 오디오 모달리티, 지정 목소리", () => {
  const body = JSON.parse(geminiTurnRequestBody("가.\n나.", CHAT_TURN_VOICE_KO));
  assert.equal(body.contents[0].parts[0].text, `${CHAT_TURN_VOICE_KO.persona}\n\n가.\n나.`);
  assert.deepEqual(body.generationConfig.responseModalities, ["AUDIO"]);
  assert.equal(
    body.generationConfig.speechConfig.voiceConfig.prebuiltVoiceConfig.voiceName,
    "Leda",
  );
});

test("응답 파싱: 오디오 파트를 찾고, 없으면 finishReason을 돌려준다", () => {
  const ok = audioFromResponse({
    candidates: [{
      content: { parts: [{ text: "무시" }, { inlineData: { data: "QUJD", mimeType: "audio/L16;rate=24000" } }] },
    }],
  });
  assert.deepEqual(ok, { ok: true, base64: "QUJD", mimeType: "audio/L16;rate=24000" });
  assert.deepEqual(
    audioFromResponse({ candidates: [{ finishReason: "SAFETY", content: { parts: [] } }] }),
    { ok: false, finishReason: "SAFETY" },
  );
  assert.deepEqual(audioFromResponse({}), { ok: false, finishReason: "unknown" });
});

const okResponse = (pcmBytes: number) => ({
  ok: true,
  json: () =>
    Promise.resolve({
      candidates: [{ content: { parts: [{ inlineData: { data: btoa("\0".repeat(pcmBytes)) } }] } }],
    }),
});

test("키가 없으면 미구성 오류 — 엣지가 501로 바꾼다", async () => {
  await assert.rejects(
    () => synthesizeTurn(undefined, "가."),
    (e: Error) => e instanceof GeminiTtsNotConfiguredError,
  );
});

test("성공하면 WAV 바이트를 돌려준다", async () => {
  const wav = await synthesizeTurn("k", "가.", CHAT_TURN_VOICE_KO, {
    fetchImpl: (() => Promise.resolve(okResponse(96))) as unknown as typeof fetch,
  });
  assert.equal(ascii(wav, 0, 4), "RIFF");
  assert.equal(wav.length, 44 + 96);
});

test("4xx는 재시도하지 않는다 — 다시 보내도 같은 답이고 아픈 서비스를 더 때린다", async () => {
  let calls = 0;
  await assert.rejects(() =>
    synthesizeTurn("k", "가.", CHAT_TURN_VOICE_KO, {
      fetchImpl: (() => {
        calls++;
        return Promise.resolve({ ok: false, status: 400, text: () => Promise.resolve("bad") });
      }) as unknown as typeof fetch,
    })
  );
  assert.equal(calls, 1);
});

test("429·5xx와 «오디오 없음»은 재시도한다", async () => {
  let calls = 0;
  const wav = await synthesizeTurn("k", "가.", CHAT_TURN_VOICE_KO, {
    attempts: 3,
    backoffMs: () => 0,
    fetchImpl: (() => {
      calls++;
      if (calls === 1) return Promise.resolve({ ok: false, status: 503, text: () => Promise.resolve("") });
      if (calls === 2) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ candidates: [{ finishReason: "OTHER", content: { parts: [] } }] }),
        });
      }
      return Promise.resolve(okResponse(48));
    }) as unknown as typeof fetch,
  });
  assert.equal(calls, 3);
  assert.equal(wav.length, 44 + 48);
});

test("재시도를 다 쓰면 «오디오 없음»으로 끝난다 — 호출부는 텍스트로 폴백한다", async () => {
  await assert.rejects(
    () =>
      synthesizeTurn("k", "가.", CHAT_TURN_VOICE_KO, {
        attempts: 2,
        backoffMs: () => 0,
        fetchImpl: (() =>
          Promise.resolve({
            ok: true,
            json: () => Promise.resolve({ candidates: [{ finishReason: "SAFETY", content: { parts: [] } }] }),
          })) as unknown as typeof fetch,
      }),
    (e: Error) => e instanceof GeminiTtsNoAudioError && e.message.includes("SAFETY"),
  );
});

test("마지막 시도 뒤에는 자지 않는다 — 폴백 경로에 헛대기를 얹지 않기 위해", async () => {
  // [회귀] 검수 실측: attempts=3 전부 실패 시 defaultBackoffMs(2)=4500ms를 뒤따를 재시도도
  // 없이 그대로 잤다(총 6502ms). "음성 실패 → 텍스트 폴백"이 가장 지연에 민감한 지점이다.
  const noAudio = () =>
    Promise.resolve({
      ok: true,
      json: () => Promise.resolve({ candidates: [{ finishReason: "SAFETY", content: { parts: [] } }] }),
    });
  const delays: number[] = [];
  await assert.rejects(() =>
    synthesizeTurn("k", "가.", CHAT_TURN_VOICE_KO, {
      attempts: 3,
      backoffMs: (i) => { delays.push(i); return 0; },
      fetchImpl: noAudio as unknown as typeof fetch,
    })
  );
  assert.deepEqual(delays, [0, 1], "3번 시도 = 대기 2번. 마지막 실패 뒤 대기는 순수 낭비다");
});

test("HTTP 실패 경로도 마지막 시도 뒤에는 자지 않는다", async () => {
  const down = () => Promise.resolve({ ok: false, status: 503, text: () => Promise.resolve("") });
  const delays: number[] = [];
  await assert.rejects(() =>
    synthesizeTurn("k", "가.", CHAT_TURN_VOICE_KO, {
      attempts: 2,
      backoffMs: (i) => { delays.push(i); return 0; },
      fetchImpl: down as unknown as typeof fetch,
    })
  );
  assert.deepEqual(delays, [0], "2번 시도 = 대기 1번");
});

test("성공하면 대기가 아예 없다", async () => {
  const delays: number[] = [];
  await synthesizeTurn("k", "가.", CHAT_TURN_VOICE_KO, {
    backoffMs: (i) => { delays.push(i); return 0; },
    fetchImpl: (() => Promise.resolve(okResponse(48))) as unknown as typeof fetch,
  });
  assert.deepEqual(delays, []);
});


// ── 버블 경계 오프셋 (ADR-0041 §5) ─────────────────────────────────────────
// 어긋난 오프셋은 **자막과 음성이 어긋난 채** 아이에게 나간다. 의심스러우면 버린다(null).
test("오프셋: 정상값은 그대로 통과한다", () => {
  assert.deepEqual(parseTurnOffsets([0, 4.88, 10.8], 3), [0, 4.88, 10.8]);
  assert.deepEqual(parseTurnOffsets([0], 1), [0]);
});

test("오프셋: 첫 값이 0이 아니면 버린다 — 첫 버블은 항상 처음부터다", () => {
  assert.equal(parseTurnOffsets([0.5, 4.88], 2), null);
});

test("오프셋: 단조 증가가 아니면 버린다 — 같거나 뒤로 가면 경계가 아니다", () => {
  assert.equal(parseTurnOffsets([0, 4.88, 4.88], 3), null, "같은 값");
  assert.equal(parseTurnOffsets([0, 5.0, 3.0], 3), null, "뒤로 감");
});

test("오프셋: 개수가 버블 수와 다르면 버린다 — 한 칸만 밀려도 전부 어긋난다", () => {
  assert.equal(parseTurnOffsets([0, 4.88], 3), null, "모자람");
  assert.equal(parseTurnOffsets([0, 4.88, 10.8], 2), null, "남음");
});

test("오프셋: 숫자가 아니거나 유한하지 않으면 버린다", () => {
  assert.equal(parseTurnOffsets([0, "4.88"], 2), null);
  assert.equal(parseTurnOffsets([0, NaN], 2), null);
  assert.equal(parseTurnOffsets([0, Infinity], 2), null);
  assert.equal(parseTurnOffsets([0, -1], 2), null);
});

test("오프셋: 배열이 아니거나 비어 있으면 버린다 (씨딩 전·파싱 실패 경로)", () => {
  assert.equal(parseTurnOffsets(null, 2), null);
  assert.equal(parseTurnOffsets({ 0: 0 }, 2), null);
  assert.equal(parseTurnOffsets([], 0), null, "버블 0개는 애초에 성립하지 않는다");
});
