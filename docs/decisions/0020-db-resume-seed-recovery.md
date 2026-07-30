---
adr: 0020
status: accepted
date: 2026-07-30
topic: dialogue
supersedes:
superseded-by:
---

# ADR-0020: DB 이어하기 시드 복원 — 1차 goal 역복원 · 2차 결정론 해시 폴백

## Context

책장 진행중 탭이 DB in-progress row를 "채택(adopt)"해 이어하기를 제공하게 됐다(NEXT 1).
그런데 클라이언트 `variationSeed`(0-3)는 DB `ProgressPayload`에 저장되지 않으며, 이 시드는
라이브 무대 배경(`StageBackdrop` → `bgKeyFor`/`sceneKeyForActSeed`)을 **직접 결정**한다 —
틀린 시드로 재개하면 아이가 보던 배경이 바뀐다. 책 생성의 "Q1 역파생"(ADR-0003,
`companionBook.ts`)은 백엔드 경로일 뿐 라이브 스테이지엔 대응물이 없다(검수에서 확인).
아동 대면 렌더링 계약을 바꾸는 결정이라 ADR로 남긴다.

## Decision

채택 시 시드는 다음 순서로 정한다 (`src/lib/dbResume.ts`):

1. **goal 역복원(1차)** — 저장된 answers의 goal `optionId`를 시드 0..3의 `GOAL_PAIR`와
   대조(`goalBranch`)해 **유일하게 매칭되는 시드**를 원본으로 복원한다. Q3+ 진행분
   (실사용 대부분)은 정확 복원된다. 인접 시드가 같은 goal을 공유해 모호하면(예:
   `adventure.goal.1` → 시드 0·1) 복원하지 않는다.
2. **결정론 해시 폴백(2차)** — `row.id` 해시(0-3). 원본 복원이 아니라 **재개 간 동일성**만
   보장한다. 이 경우 Act1 base 씬이 원 세션과 다를 수 있음을 **감수한다**.

DB에 시드 컬럼을 추가하는 안(정확 복원 100%)은 기각 — 마이그레이션 적용 의존(머지≠적용
사고 경로)과 스키마 확장 대비, goal 역복원이 실사용 구간을 이미 커버한다. 시드 미복원
구간(goal 미답 초반 이탈)은 로컬 기록이 살아있을 확률이 높아 이 카드 자체가 잘 안 뜬다.

## Consequences

- 채택 재개의 배경 연속성: Q3(목표 선택) 이후 = 원본과 동일 · 그 이전 = Act1 base 씬이
  바뀔 수 있음(수용된 트레이드오프 — 문서·코드 주석에 명시).
- `answers`의 `optionId`는 이 복원의 입력이므로 채택 매핑에서 **보존이 계약**이다
  (벗기면 시드가 맞아도 goal 배경이 base로 떨어진다).
- 향후 `ProgressPayload`에 시드를 실으면 이 ADR의 1·2차는 3차 폴백으로 내려간다 —
  그 변경은 이 ADR을 supersede하지 않는다(복원 전략 자체는 유지).
