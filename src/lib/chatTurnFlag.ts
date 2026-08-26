/**
 * chatTurnFlag — 챗 낭독 턴 원테이크(ADR-0041)의 **단일 스위치**.
 *
 * 🔴 왜 모듈로 뺐나 (2026-08-27 검수): 훅 안에만 있던 탓에 선굽기(`q1VoicePrefetch`)가
 *    이 판정을 못 보고, **플래그 OFF인 프로덕션에서도 매 「이야기 시작」마다 Gemini 콜드
 *    합성 1회를 태우고 있었다.** 아무도 안 읽는 오디오였고, 지갑은 이미지 생성과 공유다.
 *    스위치가 한 곳에 있어야 «켜는 쪽»과 «데우는 쪽»이 같은 답을 본다.
 *
 * 기본 OFF — 명시적으로 "1"일 때만 켠다. 켜기 전 선행조건은 BACKLOG ⑤·⑥.
 */
export function isChatTurnTtsEnabled(): boolean {
  return import.meta.env.VITE_CHAT_TTS_TURN === "1";
}
