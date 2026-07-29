---
adr: 0018
status: accepted
date: 2026-07-30
topic: product
supersedes:
superseded-by:
---

# ADR-0018: strong 레벨 영구 폐기 — 4~8세 sprout 단일로 통합 확정

## Context

ADR-0013(2026-07-10)은 4~8세 전원 sprout 단일 레벨을 결정하면서 백엔드 `strong` 분기를
**park(삭제 아님, 향후 재개 대비)** 로 보존했다. 이후 20일간 제품은 sprout 단일로만 저작·검수·
출시 준비가 진행됐고(companion 저작 48조합·게임 24종·감사 시리즈 전부 sprout 기준),
strong 재개를 전제로 한 작업은 0건이었다.

## Decision (편집장 결정, 2026-07-30)

- **strong은 제품에서 영구 폐기한다.** "park(재개 대비)"가 아니라 **sprout으로 통합 완료**가
  제품의 최종 상태다. 재개 계획 없음 — ADR-0013의 "재개 시 새 ADR" 경로는 닫는다.
- **코드 잔존분은 레거시다.** 단, **즉시 삭제 금지** — strong 분기 일부는 companion
  **flag-OFF 롤백 경로와 물리적으로 공유**된다(`companionNative = flag && storyLevel==='sprout'`
  구조라 non-companion 분기는 flag OFF일 때도 실행됨 — `chat-summary-titles/index.ts:94`,
  `story-questions/index.ts` non-companion 경로, BACKLOG 플래그 정리 항목 B등급 참조).
  삭제/정리는 **별도 cleanup 스프린**에서 "조건을 sprout로 재작성"하는 방식으로 진행한다.

## Consequences

- 절대룰 #5의 **근거가 바뀐다**: "재개 대비 보존"이 아니라 "잔존 코드가 flag-OFF 롤백과
  얽혀 있어 깨뜨리면 비상 경로가 죽는다". 규칙 자체(수정 시 양쪽 검증)는 cleanup 전까지 유효.
- 신규 기능·저작·감사에서 strong은 **고려 대상이 아니다.** "strong도 되나?"는 질문 자체가 무효.
- 로드맵 Phase 3(strong 확장)은 park → **폐기**로 종결 분류 변경(BACKLOG).
- 문서에서 "향후 재개 가능" 문구 제거: PRODUCT.md·CLAUDE.md·BACKLOG 동기(이 ADR과 같은 PR).
- ADR-0013의 핵심 결정(sprout 단일)은 그대로 유효 — 이 ADR은 0013을 대체하지 않고
  strong 코드의 처분(park→폐기)만 확정한다.
