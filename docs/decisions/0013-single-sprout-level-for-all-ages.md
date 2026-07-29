---
adr: 0013
status: accepted
date: 2026-07-10
topic: product
supersedes:
superseded-by:
---

# ADR-0013: 4~8세 전원 sprout 단일 레벨 (sprout/strong 레벨 구분 폐지)

## Context

원래 제품은 두 연령 모드를 분기했다: **sprout**(4-6세, 10문항, 선택형 버튼 2개, 전조작기) / **strong**(6-8세, 15문항, 선택형 버튼 3개, 구체적 조작기). 사용자는 온보딩/이야기 설정에서 레벨을 골랐고, 백엔드는 `getQuestionCountForLevel`·`getChatPhase`로 문항수·Phase를 분기했다.

이 구분은 실사용에서 이득보다 비용이 컸다:
- **선택 마찰** — 부모가 아이 "레벨"을 고르게 하는 단계가 전환 퍼널에 마찰을 더한다(제품 우선순위 ②전환율).
- **품질·신뢰성 2배 부담** — sprout/strong 양쪽을 각각 저작·검수·QA해야 하고, 한 쪽만 고쳐 다른 쪽이 깨지는 패턴이 반복됐다(절대룰 #5의 존재 이유).
- **strong 미성숙** — 결정론 북·질문 신뢰성 작업(로드맵 Phase 1)은 sprout를 먼저 견고화하는 순서였고, strong은 "안정화된 sprout를 미러"로 나중에 확장할 계획이었다(로드맵 Phase 3). 즉 strong은 아직 출시 품질이 아니었다.

sprout 단일 경험이 4~8세 전 구간에 충분하다는 판단(sprout 산문·질문이 8세에도 유치하지 않게 저작됨)에 따라 레벨 구분을 폐지한다.

## Decision

**제품은 4~8세 전원에게 sprout 단일 레벨을 제공한다. 레벨 선택 UI를 폐지한다.**

- **프론트엔드:** 이야기 설정에서 레벨 선택 제거. 온보딩·마케팅 카피는 레벨 분기 없이 4~8세 단일 경험으로 통일. (구현 = PR #105, `feat/remove-story-level-section`.)
- **런타임:** 모든 사용자에게 sprout 전달.
- **백엔드 `strong` 분기 = park(삭제 아님).** `getQuestionCountForLevel`·`getChatPhase`·types.ts의 sprout/strong 타입 등 분기 코드는 **남긴다.** UI에서 도달 불가일 뿐, 향후 별도 스프린에서 재개 가능하게 보존한다.
- **절대룰 #5는 유효.** strong 코드가 잔존하므로 sprout 수정이 strong 분기를 깨뜨리지 않도록 코드 변경 시 양쪽을 검증한다(재개 대비).

going-forward 스탠스다. PR #105는 이 결정의 첫 구현 스텝이고, 이 ADR이 이후 모든 작업(로드맵·저작·검수·문서)의 권위 기준이다.

## Consequences

- **로드맵 Phase 3(strong 확장, 6-8세)는 활성 이니셔티브에서 내려간다** → "park·재개 가능"으로 재프레이밍(로드맵 표·스펙 정합). Phase 3은 더 이상 sprout 견고화의 후속 필수 단계가 아니다.
- 저작·검수·QA 범위가 sprout 6테마로 단일화 → Phase 1 결정론 북(ADR-0006, PR #107)이 곧 전 제품의 책 경험.
- 권위 문서: 제품 정의는 `docs/PRODUCT.md`(이미 "4~8세 단일 경험" + "strong 코드 잔재·park" 명시), UI는 `docs/DESIGN.md`가 반영.
- ~~재개 시(strong을 다시 켤 때): 이 ADR을 대체하는 새 ADR로 결정하고, 질문 15Q·힌트 3개·팔레트·책 미러 설계를 sprout 결정론 구조 계승으로 되살린다.~~
  **[2026-07-30 갱신] 재개 경로는 닫혔다 — [ADR-0018](0018-strong-retired-sprout-unified.md)이 strong 영구 폐기(sprout 통합 확정)를 결정.** park → 폐기.
- 리스크: strong 분기 코드가 dead-ish로 방치되면 리팩터 때 실수로 깨질 수 있다 → 절대룰 #5 유지로 방어(근거는 ADR-0018로 갱신 — 재개 대비가 아니라 flag-OFF 롤백 공유).
