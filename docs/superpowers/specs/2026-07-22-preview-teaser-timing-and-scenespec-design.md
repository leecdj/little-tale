# 채팅 티저 미리보기 — 오퍼 타이밍 이동 + SceneSpec 구조화 (2026-07-22)

> 상태: 확정(사용자 판정 2026-07-22). 두 변경은 독립 브랜치/PR로 진행.
> 계기: "티저 이미지 퀄리티를 힌트카드 파이프라인처럼 구조화 + 더 빠르게 못 보나" (사용자).
> 선행 실측: `2026-07-20-preview-latency-design.md` §2-B — 티저 파이프라인 총 ~23초
> (gpt-4o 4.7초 + 이미지 17초, 데이터 의존이라 직렬 필수).

---

## 0. 판정에서 확정된 팩트 (스트림의 전제 교정)

| 스트림의 가정 | 실제 |
|---|---|
| "내용을 Q3까지만 줄일까" | 이미 Q1~Q3만 사용 (`generate-preview-pages/index.ts` `allAnswers.slice(0,3)`) |
| "생성을 더 일찍 착수 못 하나" | 이미 최속 시점(Q3 답 직후) 착수 — Q1~Q3 내용이 필요한 이상 물리적 하한 |

진짜 병목 = **오퍼가 프리페치와 동시에 떠서** 흡수 시간이 "오퍼 읽고 탭하는 몇 초"뿐.
남은 레버는 내용 범위가 아니라 **오퍼의 턴 배치**. 이미지 모델은 이미 stable
flash(`imageModels.ts` PAGE_MODEL_PRIMARY) — preview 계열은 503 이력으로 제거됨.

## 1. 결정 ① — 오퍼를 Q4 답변 후로 이동 (지연 마스킹)

- **프리페치**: 현행 유지 — Q3 답 직후(=Q4 요청 경계), 내용 Q1~Q3.
- **Q4**: 보류하지 않고 정상 전달 (현행은 오퍼가 Q4를 가로채 보류).
- **오퍼**: Q4에 답한 직후(=Q5 요청 경계) 표시, Q5를 보류. "계속 이야기하기" 탭이 해제.
  - 그림 감상 시간 확보(다음 질문 보류) 패턴은 2026-07-11 결정 그대로 유지 — 한 턴 뒤로만.
- **효과**: Q4 읽기+생각+답변 시간(TTS 낭독 포함 수십 초)이 생성 ~18-23초를 흡수 → 탭 즉시 공개.
  내용·비용 불변(dedup 재사용, 생성은 어차피 무조건 1회).
- **상수**: `PREVIEW_OFFER_AFTER_QUESTION = PREVIEW_AFTER_QUESTION + 1` 신설.
  `PREVIEW_AFTER_QUESTION`(=4)은 내용/프리페치 경계 의미로 유지.
- **게임 슬롯 정합**: `isSlotAllowedAt`의 Q4 금지가 이 변경으로 **오퍼 턴과 정확히 일치**하게 된다
  (Q4에 답한 직후 = 오퍼 턴 = 게임 금지). 값 변경 없음, 주석만 정정.
- **반증 시나리오**(기각 조건): 아이가 Q4를 몇 초 만에 탭해 흡수 부족 → 실플레이 QA에서
  "Q4 전달→답 제출" 간격 실측으로 확인.
- 🚫 **킬스위치**: 이 변경 후 체감 대기 ~0이므로 파이프라인 자체 고속화(gpt-4o 병렬화 등)는
  사용자에게 안 보이는 최적화 — 착수 금지.

## 2. 결정 ② — 티저 sceneSpec 구조화 (본편 경로 재사용)

- 현행: gpt-4o 자유서술 `sceneDescription` + 금지규칙 문자열 접두(1주인공·no triptych…)를
  계속 덧대는 중 — "모델이 조용히 어기는" 패턴(카드 레시피 교훈)과 동일.
- 변경: `generate-preview-pages`가 **SceneSpec**(cast/action/place/crowd/emotion)을 함께 산출,
  프런트가 `generate-images`에 `sceneSpec`으로 전달 — **본편 페이지와 동일 경로**
  (`buildPageImagePrompt`가 SCENE 산문을 CAST MANIFEST/SUBJECT LOCK/CROWD 블록으로 교체,
  PR#253 검증 완료).
- **hero 단독 cast 강제**: Q1~Q3 시점엔 조연 미확정·참조초상 미첨부. cast에 비-hero가 오면
  모델이 외형을 지어냄(동료 종 오류 재발 경로) → **비-hero 포함 시 sceneSpec 전체 기각**
  = 산문 폴백 (all-or-nothing, `isValidSceneSpec` 게이트 철학 동일).
- `sceneDescription`은 계속 산출·전달 — sceneSpec 기각 시 폴백 + `generate-images` 필수 파라미터.
- 금지규칙 접두(`StoryStudio.tsx` runPreviewSamplePipeline)는 유지 — sceneSpec 존재 시
  프롬프트에서 미사용, 폴백 경로에서만 유효한 안전장치.
- 배포: 머지 후 `supabase functions deploy generate-preview-pages` (generate-images는 무변경).

## 3. 검증

- 기계: `npm run typecheck` + `npm test` (경계 헬퍼·sceneSpec 정규화 순수 로직 테스트).
- 수동(배포 후): 새 스토리 Q3~Q5 진행 —
  ① Q3 답 직후 네트워크 탭에 generate-preview-pages 착수 확인(오퍼 없음)
  ② Q4 정상 전달·답변 → 오퍼 카드 → 탭 시 즉시(진행바 없이) 공개
  ③ Q4 답변 턴에 장면완성 연출과 오퍼 카드가 겹치는데 과하지 않은지 육안 판단(TODO 주은 확인)
  ④ 티저 이미지: 주인공 1명·글자 0·풀블리드 + Supabase 로그 프롬프트에 "SCENE CAST" 블록 존재
