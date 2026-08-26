import { test } from "node:test";
import assert from "node:assert/strict";
import {
  CHAT_TURN_VOICE,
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
  assert.ok(noName.keyBase.startsWith("t1/"), "이름 없으면 전역 공유");

  // 해시는 정규화된 스크립트에서 나온다 — 표기만 다른 입력은 같은 캐시를 맞춰야 한다
  const a = await turnCacheIdentity(["괜찮니~?"], { storyId });
  const b = await turnCacheIdentity(["괜찮니?"], { storyId });
  assert.equal(a.hash, b.hash);
  assert.equal(a.script, "괜찮니?");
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
  assert.ok(
    CHAT_TURN_VOICE.persona.length <= MAX_PERSONA_CHARS,
    `페르소나 ${CHAT_TURN_VOICE.persona.length}자 > 상한 ${MAX_PERSONA_CHARS}자`,
  );
});

test("요청 본문: 연기 지시 + 빈 줄 + 본문, 오디오 모달리티, 지정 목소리", () => {
  const body = JSON.parse(geminiTurnRequestBody("가.\n나.", CHAT_TURN_VOICE));
  assert.equal(body.contents[0].parts[0].text, `${CHAT_TURN_VOICE.persona}\n\n가.\n나.`);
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
  const wav = await synthesizeTurn("k", "가.", CHAT_TURN_VOICE, {
    fetchImpl: (() => Promise.resolve(okResponse(96))) as unknown as typeof fetch,
  });
  assert.equal(ascii(wav, 0, 4), "RIFF");
  assert.equal(wav.length, 44 + 96);
});

test("4xx는 재시도하지 않는다 — 다시 보내도 같은 답이고 아픈 서비스를 더 때린다", async () => {
  let calls = 0;
  await assert.rejects(() =>
    synthesizeTurn("k", "가.", CHAT_TURN_VOICE, {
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
  const wav = await synthesizeTurn("k", "가.", CHAT_TURN_VOICE, {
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
      synthesizeTurn("k", "가.", CHAT_TURN_VOICE, {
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
    synthesizeTurn("k", "가.", CHAT_TURN_VOICE, {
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
    synthesizeTurn("k", "가.", CHAT_TURN_VOICE, {
      attempts: 2,
      backoffMs: (i) => { delays.push(i); return 0; },
      fetchImpl: down as unknown as typeof fetch,
    })
  );
  assert.deepEqual(delays, [0], "2번 시도 = 대기 1번");
});

test("성공하면 대기가 아예 없다", async () => {
  const delays: number[] = [];
  await synthesizeTurn("k", "가.", CHAT_TURN_VOICE, {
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
