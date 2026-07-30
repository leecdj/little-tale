# 2026-07-30 — uncast 동행 생물 helpee 승격 1·2차 (image/cast)

PR #637(1차) · #644(2차) 머지·배포·라이브 실측.

**발견 경로**: T7 검수 표를 CEO가 훑다가 잡았다 — 모험 s1B에서 아기 토끼가 프로즈에선 동행·발화하는데
`cast`(초상 락)에 없어, 이미지 계약("목록 외 캐릭터 금지")과 장면 텍스트가 충돌한다. 결과는 그림에서
누락되거나 페이지마다 다른 토끼. **T7이 만든 문제가 아니라 원래 있던 캐스트 배정 구멍**이고,
검수 표가 그걸 보이게 만든 것.

**해결**: 팔레트 goal에 `helpee` 배정(배관 무변경 — `deriveCompanionCast`·`buildSceneSpecForPage`가
이미 소비). 1차 = adventure 토끼 4 + family 댕댕이·무당벌레, 2차 = nature 아기 새·반딧불이·
아기 부엉이·고슴도치. 2차에서 `helpee.expressions` override 스키마 신설(구출형 프리셋 곡선이
안 맞는 서사용 — 수줍음형 반딧불이·서프라이즈형 댕댕이).

**교훈(재발 방지 도구화)**: 1차에서 `pages`를 **단일 경로로 실측**해 mid 분기에서만 등장하는 p9를
놓쳤고 reviewer의 512경로 전수 대조가 잡았다 → `scripts/measure_helpee_pages.ts`(전 답변 분기 합집합)
신설 + 전수 가드를 `assert.deepEqual`로 강화해 CI가 pages 오기입을 상시 검증한다.

**보류(재론 시 근거)**: magic 젤리곰은 `goal.3`이 s2B(반짝 연못)와 **공유**라 승격하면 연못
에피소드까지 오염된다 — goal 분리 설계가 선행이다. 어미 새·엄마 부엉이는 helpee 슬롯이 goal당
1개인 구조 한계.

**검증**: verify 클린(5,430 pass) · reviewer 1차 FAIL→수정→PASS, 2차 FAIL(배포세트 오기재)→정정→PASS ·
Gemini 실렌더(무지개 구슬 p3·p18에 하늘색 스카프 토끼 동일 디자인) · Edge 배포 후 라이브 실호출로
nature 아기 새 helpee + cast 페이지 팔레트 일치 확인.
