/**
 * pcmWav — 원시 PCM(s16le)에 RIFF/WAVE 헤더를 씌운다. 순수 함수(node:test 가능).
 *
 * 왜 필요한가: Gemini TTS는 **컨테이너 없는 24kHz s16le mono PCM**을 base64로 준다
 * (Typecast는 mp3를 그대로 줬다). 브라우저 `<audio>`는 헤더 없는 PCM을 못 읽으므로
 * 44바이트 헤더를 붙여 WAV로 만든다.
 *
 * 🔴 왜 Edge에서 mp3로 인코딩하지 않나: Deno 런타임에 ffmpeg가 없고, 순수 TS mp3
 *    인코더를 들이는 건 이 경로가 감당할 무게가 아니다. 대신 **씨딩(로컬·ffmpeg 있음)이
 *    mp3를 굽고**, Edge 콜드 경로만 WAV를 쓴다. 씨딩된 코퍼스가 사실상 전부이므로
 *    무거운 WAV는 예외 경로에만 남는다 (실측: 같은 턴이 mp3 q4 97KB / WAV 648KB,
 *    참고로 교체 전 Typecast 320k mp3가 531KB였다).
 */

/** 이 파이프라인이 다루는 Gemini TTS 출력 규격 — 바꾸려면 씨더·재생 양쪽을 함께 본다. */
export const GEMINI_PCM_SAMPLE_RATE = 24000;
export const GEMINI_PCM_CHANNELS = 1;
const BITS_PER_SAMPLE = 16;

/**
 * s16le PCM → WAV 바이트. `pcm`은 복사되지 않고 그대로 뒤에 붙는다.
 * 홀수 바이트(샘플이 잘린 응답)는 마지막 반쪽을 버린다 — 잘린 샘플이 들어가면
 * 재생 끝에 «틱» 소리가 난다.
 */
export function pcmToWav(
  pcm: Uint8Array,
  sampleRate: number = GEMINI_PCM_SAMPLE_RATE,
  channels: number = GEMINI_PCM_CHANNELS,
): Uint8Array {
  const bytesPerSample = BITS_PER_SAMPLE / 8;
  const blockAlign = channels * bytesPerSample;
  const dataLen = pcm.length - (pcm.length % blockAlign);
  const out = new Uint8Array(44 + dataLen);
  const view = new DataView(out.buffer);
  const ascii = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i++) out[offset + i] = s.charCodeAt(i);
  };
  ascii(0, "RIFF");
  view.setUint32(4, 36 + dataLen, true); // 이후 청크 크기
  ascii(8, "WAVE");
  ascii(12, "fmt ");
  view.setUint32(16, 16, true);          // fmt 청크 길이(PCM=16)
  view.setUint16(20, 1, true);           // 포맷 1 = PCM
  view.setUint16(22, channels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * blockAlign, true); // byte rate
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, BITS_PER_SAMPLE, true);
  ascii(36, "data");
  view.setUint32(40, dataLen, true);
  out.set(pcm.subarray(0, dataLen), 44);
  return out;
}

/** WAV 바이트의 재생 길이(초). 경계 오프셋 검증·예산 계산에 쓴다. */
export function wavDurationSec(wav: Uint8Array): number {
  if (wav.length < 44) return 0;
  const view = new DataView(wav.buffer, wav.byteOffset, wav.byteLength);
  const byteRate = view.getUint32(28, true);
  const dataLen = view.getUint32(40, true);
  return byteRate > 0 ? dataLen / byteRate : 0;
}
