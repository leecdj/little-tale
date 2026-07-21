---
adr: 0014
status: accepted
date: 2026-07-21
topic: stage-ui
supersedes:
superseded-by:
---

# ADR-0014: 선택 반영 배경 — 아이가 고른 목표를 배경에 (프런트 미러 + 자산 게이트)

## Context

무대 배경은 지금까지 **테마 × seed × act(진행)** 만 반영했다(ADR-0008·0009). 하지만 아이가 Q3에 고른
**목표**(예: family 부엌 seed1 = 별 쿠키 굽기 vs 호랑이 인형 구출)는 배경에 전혀 안 보여, 이야기가
"진짜 내가 정한 대로 흘러간다"는 몰입이 약했다. 목표를 배경에 반영하려면 두 문제를 풀어야 했다:

1. **프런트가 아이가 고른 목표 분기(0/1)를 결정론적으로 알아야 한다.** 백엔드 `resolveGoalIndex`는
   프런트에 없고, 목표쌍은 `companionPalette.ts`의 `GOAL_PAIR_INDEX`(24 seed×2 goal 전수)가 진실이다.
2. **엣지 배포 0** 제약 — 배경은 프런트+정적 자산만으로 끝나야 한다(런칭 전 회귀 표면 최소화).

## Decision

**아이가 Q3에 고른 목표를 배경에 반영한다.** 배경 축을 4개로 확장: `theme × seed × goal × act`.

- **막(act) = 3막**(Q1–3 도입 / Q4–7 목표 / Q8–10 절정), 전환점 Q1/Q4/Q8. act마다 다른 "샷".
- **분기 판정 = 프런트 미러**(`src/lib/backgroundSlots.ts`): `GOAL_PAIR`가 백엔드 `GOAL_PAIR_INDEX`를
  optionId 쌍으로 미러하고, `goalBranch`가 answers에 보존된 목표 카드 `optionId`를 그 쌍과 대조해
  0/1을 낸다. **드리프트는 가드 테스트가 백엔드 `goalPairForSeed`를 실제 import해 CI에서 막는다.**
- **자산 게이트 = `SEEDS_WITH_GOAL_BG`** — 목표 배경 자산이 저작·배포된 seed만 목표 배경을 쓰고,
  나머지는 `bgKeyFor`가 null → 기존 `sceneKeyForActSeed ?? currentSceneIndex` 경로 그대로(하위호환).
- **절대 안 깨진다** — 목표 미정(Q3 전)·자유입력·리줌으로 optionId 소실·미매핑 seed는 전부 base
  씬으로 폴백. 파일 결손 시 `StageBackdrop`의 2중 폴백(씬→테마→그라데이션)이 최종 안전망.
- **파일 규약**: `{theme}-s{seed}-g{branch}-a{act}.webp`(+`-wide`). `sceneBgSrcForScene`의 문자열 키
  메커니즘을 그대로 재사용.
- **폐기**: Stage 1의 "같은 부엌 시간대"(`family-3-a1/a3`)는 축이 시간대라 목표축과 다르다 → 폐기
  (자산 저작된 적 없음). `SCENES_WITH_ACTS`를 비우고 문자열 키 메커니즘만 승계.

## Consequences

- (+) 아이가 고른 목표가 Q4부터 배경으로 보인다 — 공동 저자 몰입 강화. seed당 목표 분기(A/B)가 다른 그림.
- (+) 엣지 배포 0. 기존 자산·동작 파괴 0(비옵트인 seed는 정확히 기존 경로).
- (+) 드리프트가 CI 하드게이트 — 프런트 미러가 백엔드 목표쌍과 어긋나면 빌드 실패(SC4).
- (−) **유지보수 계약이 하나 생겼다**: 백엔드 `GOAL_PAIR_INDEX`를 바꾸면 프런트 `GOAL_PAIR`도 갱신해야
  한다(가드가 잡아주지만 수동). 이건 gameSlots.ts 선례와 같은 성격의 의도된 비용이다.
- (−) 자산 생산 부담: 전 seed×목표×act2/act3 = ~101장(+wide ≈202 렌더). **점진 롤아웃**(`SEEDS_WITH_GOAL_BG`가
  자산 있는 seed만 켬)으로 흡수. Phase 1 = family.1만.

## Alternatives

- **백엔드가 응답에 분기를 실어줌** — 프런트 미러 불필요하나 엣지 배포가 생기고(제약 위반) 검증 표면 증가.
  gameSlots.ts가 이미 "프런트 미러 + 가드"로 같은 문제를 풀어 선례가 있어 채택 안 함.
- **act3를 목표×위기결과까지 분기** — 2^n 자산 폭발. act3는 목표 절정까지만(위기결과 미반영)으로 충분.
- **act1(도입)도 소소한 선택 반영** — 도입은 목표-중립(정체 선택 = Q3 목표)이라 base 씬 유지.
