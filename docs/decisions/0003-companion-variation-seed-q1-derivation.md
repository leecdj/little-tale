---
adr: 0003
status: accepted
date: 2026-07-05
topic: dialogue
supersedes:
superseded-by:
---

# ADR-0003: companion 변주 시드 + Q1 역파생 배경 결정

- **관련**: ADR-0002 (companion 선택-기반 Pixar), spec 2026-07-05-companion-choice-pixar-design.md

## 맥락

같은 테마 재방문 시 시작 배경이 `backgrounds[0]` 고정 + goal/helper 후보가 LLM 앞쪽 편향 → 체감 재플레이 변주 없음 (사용자 실측 지적). DB `stories` 테이블은 컬럼 명시형이라 시드 컬럼 추가 = 마이그레이션 필요.

## 결정

1. **variationSeed(0-3)**: 프론트가 세션 시작 시 랜덤 생성 → localStorage `SavedStory`에 저장(이어하기 복원) → `story-questions`·`chat-summary-titles` 요청 body로 전달 (zod optional, 미전달=0=기존 동작).
2. **시작 배경 = `backgrounds[seed % 4]`**, goal/helper 카드 후보 = 4개 중 시드 연속 2개(wrap). 위기 세트는 기존대로 goal 인덱스 시드 → 배경×목표×위기 조합 변주.
3. **Q1 역파생을 1차 소스로**: `deriveGameState`는 Q1 질문 텍스트에서 팔레트 배경명을 감지하면 시드보다 우선 사용. **대화 텍스트가 진실의 원천** — DB 스키마 무변경으로 resume(시드 소실) 시에도 배경이 중간에 바뀌지 않음.
4. **역파생을 계약으로 강제** (reviewer FAIL 해소): Q1 turn guide가 배경명 verbatim 발화를 지시하고, `validateCompanionOutput`의 `requireBackgroundInSay`가 Q1 say에 배경명 리터럴 포함을 검증(미포함 → retry 재작성, fail-open). 시드는 `chat-summary-titles`까지 스레딩되어 역파생 실패 시 2차 백업.

## 대안과 기각 사유

- **DB 컬럼 추가**: 마이그레이션 + 3레이어 변경 대비 이득 없음 (Q1 역파생이 동일 보장).
- **캐릭터/제목 해시 시드**: 같은 캐릭터 재플레이 시 변주 실패.
- **B안(위기 소품 선반영, 체호프의 총)**: 위기1 세트가 Q3(goal) 확정 전엔 미정이라 구조적으로 불가 + 미사용 소품·지시 과부하 리스크 → **보류** (실측 부족 시 위기2 한정 파일럿 재검토).

## 결과

- 같은 테마 재방문 시 배경 4 × 목표 조합 4 = 사실상 다른 모험.
- 실패 모드 바운드: Q1이 배경명 재현을 2회 모두 실패하면(best-of fail-open) 역파생 miss → `chat-summary-titles`는 클라이언트 시드로 정확 폴백, `story-questions` 후속 턴은 시드 일치로 동일 배경 유지.
- 배포 후 확인: `[D10] mustIncludeOverride` 로그의 배경이 실제 세션 배경과 일치하는지 1회 실측.
