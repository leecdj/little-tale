---
adr: 0011
status: accepted
date: 2026-07-16
topic: voice
supersedes:
superseded-by:
---

# ADR-0011: 질문 TTS 합성정책 v2 — smart 문맥 하이브리드 + 튜플 캐시 계약

## Context

companion 챗 TTS는 문장별 정규식 → Typecast 감정 프리셋(고정 강도 1.0) 매핑이었다. 2026-07-16 편집장 블라인드 청음(실코퍼스 6문장 × 3방식: 현행 preset / preset+`emotion_intensity` / `smart`(previous_text·next_text 문맥 연기), 18샘플 실합성)으로 판정: **smart가 전반 우세, whisper 신호 문장만 preset+강도가 확연히 우위**. smart는 앞뒤 문맥이 소리를 바꾸므로, 캐시 정체성(텍스트 해시)과 씨딩 열거 단위까지 함께 바뀌는 파이프라인 계약 변경이다.

## Decision

1. **하이브리드 정책** (`synthPlanForBubble`): whisper 신호 = preset whisper + intensity 1.3 · 그 외 문맥 있으면 smart(같은 턴의 앞/뒤 버블) · 문맥 없으면 기존 preset 폴백.
2. **튜플 캐시 계약**: smart 합성의 캐시 해시 = `(prev, text, next)` 튜플(`\x1f` 구분). 프런트(useBubbleSequencer·q1VoicePrefetch)·서버(generate-tts)·씨더(seed_tts_corpus)가 **같은 튜플을 보내야 같은 캐시**다(3자 결정성 계약). 버전 접두사 q9로 범프.
3. **열거 단위 = 프로덕션 버블 통짜**: story-questions는 e980cbe(2026-07-15)부터 버블을 문장 분할하지 않는다 — 씨더·비교 도구가 `splitBubbleSentences`를 쓰면 캐시가 전부 미스(2026-07-16 리뷰 적발). 씨딩·해시의 단위는 항상 "generate-tts에 실제로 오는 text 그대로".

## Consequences

- (+) 상황 연기(몰입) — LLM 주석 파이프라인 없이 규칙+API 기능만으로 달성. 런타임 LLM 0콜 유지.
- (−) 캐시 파편화: 같은 문장도 문맥이 다르면 별도 항목(씨딩 대상 1,372건/41k자, 문장 단위 738건 대비 증가). 문구 수정 시 이웃 버블의 smart 캐시도 미스(재합성)된다.
- (−) 문맥 없는 폴백 경로(useQuestionAudio 단건 재생)는 preset으로 합성 — smart 캐시와 다른 항목(의도된 이원화).
- 미확인: smart의 prev/next가 Typecast 크레딧에 포함되는지 — 첫 `--run`에서 잔량 대조.
- 정책·강도값(1.3)은 청음으로 재조정 가능(범프 비용만) — one-way는 "튜플 캐시 계약 + 통짜 단위"쪽이다.
