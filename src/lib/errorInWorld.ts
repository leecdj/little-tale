/**
 * errorInWorld.ts — 순수 로직 (런타임 import 없음 → node:test 가능).
 * 에러 순간의 아이 채널: 어른 토스트(부모 채널)와 별개로, 컴패니언이 세계 안에서
 * 재시도를 청한다 — "내 답이 말없이 사라졌다"는 체감 제거 (몰입 스프린트 S7).
 * 문구는 고정 1종(결정론) — 테마·이름 치환 없음(누수 위험 0).
 */
export const RETRY_BUBBLE_TEXT = '앗! 이야기가 잠깐 딴 길로 샜나 봐. 카드를 다시 골라줄래?';

/** 시퀀서·TTS 파이프라인에 태울 단일 버블 배열 */
export function retrySayBubbles(): string[] {
  return [RETRY_BUBBLE_TEXT];
}
