import { test } from "node:test";
import assert from "node:assert/strict";
import {
  CHAT_TURN_VOICE,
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
    candidates: [{ content: { parts: [{ text: "무시" }, { inlineData: { data: "QUJD" } }] } }],
  });
  assert.deepEqual(ok, { ok: true, base64: "QUJD" });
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
        fetchImpl: (() =>
          Promise.resolve({
            ok: true,
            json: () => Promise.resolve({ candidates: [{ finishReason: "SAFETY", content: { parts: [] } }] }),
          })) as unknown as typeof fetch,
      }),
    (e: Error) => e instanceof GeminiTtsNoAudioError && e.message.includes("SAFETY"),
  );
});
