# companion 골든템플릿 v2 마이그레이션 — 설계 (2026-07-13)

## 목표 · 성공기준 (0단계)

**목표:** 최종 워크북(`companion-edit-workbook-v1.6-final.xlsx`)의 **새 골든템플릿**을
`companionPalette.ts`(챗) + `companionBook.ts`/`companionBookProse.ts`(결정론 20p 책)에 반영한다.
매 턴 선택(목표·동료·해결=착지)이 20p 책까지 결정론으로 전파되게 한다.

**성공기준 (측정 가능):**
1. adventure 8경로(4시드×2목표) 챗이 워크북 골든템플릿(Q1~Q10)대로 렌더된다 — `renderAuthoredTurn` 출력 = 워크북 셀.
2. adventure 완주 시 20p 책이 **1위기 구조**(놀이→복선→위기→착지→절정→회수)로 조립되고, 목표 A/B·동료 A/B·해결(착지) A/B가 책에 반영된다.
3. `npm run typecheck` 클린 + `companion*.test.ts` 통과.
4. adventure 양 경로(A/B) 렌더 육안 검증 — 목표 일관성(고른 목표를 끝까지) + 회수(반대목표 되갚음).
5. 나머지 5테마는 **동일 구조 재사용**, 콘텐츠만 이관(구조 재작업 0).

**비목표(deferred):** 콘텐츠 문구 완성도·연결성 폴리싱(xlsx 편집 라운드), `apply_workbook.ts` 자동 스크립트.

## 배경 — 왜 구조 변경인가 (증거)

현재 코드 = **옛 템플릿(2위기)**, 워크북 = **새 템플릿(1놀이+1위기+착지+회수)**. 서로 다르다.

| 턴 | 현재 `renderAuthoredTurn` | 워크북 골든 (README) |
|---|---|---|
| Q1 | 초대 | 초대 |
| Q2 | 씨앗(낌새·접근) | 씨앗 |
| Q3 | 목표선택 ★분기 | 목표선택 ★분기 |
| Q4 | 동료 | 동료 |
| Q5 | **위기1**(도구 해결) | **걸림돌·놀이**(폴짝/데굴, 도구 없음) |
| Q6 | 전진(advance) | 전진 **+복선** |
| Q7 | **위기2**(도구 해결) | **큰 위기 1개** ★동료활약 |
| Q8 | 절정 | **착지 A/B → 절정** |
| Q9 | 여운+휴식 | 보상 **+반대목표 회수** |
| Q10 | 작별 | 작별+훅 |

증거: palette id=역할기반(`adventure.goal.0`), 워크북=`adventure.q3.s0A.a`; palette에 `adventure.q\d` id 0건;
워크북 문자열("보물 찾으러 출발"·"폴짝 뛰어나오자"·"몰래 돌아가자") palette 0 hit; adventure 신규 에셋 62개;
책 프로즈 2위기(p9·p12) vs 워크북 1위기.

## 확정 결정 (사용자 승인)

- **D1** 새 템플릿 전면 마이그레이션 (챗+책 구조 재설계). adventure 레퍼런스 → 검증 → 5테마.
- **D2** 책도 1위기로 (20p를 워크북 골든에 정렬).
- **D3 (①)** 착지/에코는 **슬롯 확장** — 프로즈 배열 유지 + 조립 시 `pickedResult`/`solutionIds`로 채움. E/M 배열 폭발 없음.
- **D4 (②)** 선택상태 운반은 `allAnswers[optionId]` 그대로 — 새 상태 타입 없음. `pickedResult(i)` 인덱싱 재사용.
- **D5 (③)** seed는 Q1 배경 역파싱으로 락, 책은 완주 시 조립, TTS는 content-addressed(텍스트 해시). Q1 이후 seed 재랜덤 금지.

## 데이터 모델 — `SeedEpisode` v3 델타 (최소 변경, 기존 컨벤션 유지)

기존 필드 대부분 유지. 델타만:

- **변경** `crisisPick: [[number,number],[number,number]]`(2위기) → `crisisPick: [number, number]`
  (분기 bi → `challengeSets` 단일 인덱스). `crisisIntros: [[a1,a2],[b1,b2]]` → `crisisIntros?: [string, string]`(분기별 1개).
- **추가** `obstaclePlay: { bubble: string; question: string; options: [SeedApproach, SeedApproach] }`
  — Q5 걸림돌·놀이. **시드당 1개(경로 공유)** — README 레버3. 도구/아이템 없음.
- **의미 이동** `glimpses` = Q6 **복선**(전진 후 다음 위기 예고). `echoes` = Q9 **보상+반대목표 회수**(문안에 회수 포함).
- **착지 = 새 필드 없음.** Q7 크위기 = `challengeSets[crisisPick[bi]]`, 그 2솔루션 = 동료A활약/동료B활약.
  아이가 고른 솔루션의 `result` = 착지(Q8 버블1). 절정 = `climaxes[bi]`.
- **책 필드**(summaries/titles/bookIntro/bookEnding/beatOverrides) 유지.

id 스킴: palette는 **역할기반 유지**(렌더러가 seed/index 조회 — 워크북 id는 편집 뷰일 뿐). 단
per-(seed,path) 크위기 솔루션은 `challengeSets` 확장으로 수용(테마당 최대 8세트). `deriveGameStateV2`의
`/\.cs\d+\.s[01]$/` 정규식 그대로 유효.

## 챗 — `renderAuthoredTurn` 새 switch

| Q | say[0] (에코) | say[1] (merge) | 질문·카드 |
|---|---|---|---|
| 1 | greeting | invite.bubble | invite.question / play pool |
| 2 | resultBubble | ep.sense | ep.senseQuestion / approaches |
| 3 | resultBubble | ep.situation | ep.goalQuestion / goalPair |
| 4 | ep.goalResults[bi] | helperIntro | helperLead / helperPair |
| 5 | resultBubble | ep.obstaclePlay.bubble | ep.obstaclePlay.question / options |
| 6 | resultBubble | ep.glimpses[bi] (복선) | ep.mids/midQuestions / advance |
| 7 | resultBubble | ep.crisisIntros[bi] ?? set.crisisIntro | set.crisisQuestion / **set.solutions(동료활약)** |
| 8 | 착지 = 고른 solution.result | ep.climaxes[bi] | celebrateLead / celebrate |
| 9 | resultBubble | ep.echoes[bi] (보상+회수) | restLead / rest |
| 10 | farewellSignal | ep.farewells[bi] | farewellQuestion / farewell |

## 책 — 20p 페이지맵 (1위기, 마무리 압축본)

중복 병합(결심+외침 · 해냈다+축하)으로 여유 페이지를 위기 빌드업에 투입, 절정을 p16으로 늦춰 마무리를 4개 뚜렷한 비트로.

```
p1  도입(무대+주인공)      INTRO_PROSE[theme][bg]
p2  놀이(Q1)               PLAY_PROSE[theme][bg]
p3  낌새(Q2)               ep.sense
p4  상황공개(Q3)           ep.situation
p5  목표 결심+외침(Q3)      goalOpt.introFrag + value + ep.goalResults[bi]  ← 병합
p6  조력자 등장(Q4)        helperOpt.introFrag
p7  동행 출발              transition
p8  걸림돌·놀이(Q5)        ep.obstaclePlay (bookSafe) — 웃음 한 박자
p9  전진(Q6)               advance
p10 복선(Q6)               ep.glimpses[bi]
p11 위기 도입(Q7)          ep.crisisIntros?[bi] ?? set.crisis
p12 위기 외침(Q7)          set.crisisQuestion (따옴표 대사)
p13 착지(Q7 해결=동료활약)  %ITEM% + %SOL_ACT%  ← 고른 solution.result
p14 위기 넘김·목표 코앞     결정론 이음새
p15 절정 직전(마지막 힘)    빌드업
p16 절정(달성!)            ep.climaxes[bi]
p17 해냈다+만세(승리+축하)  pickedResult(celebrate)  ← 병합
p18 회수(반대목표)         ep.echoes[bi] 의 회수절
p19 되짚기+고마움          결정론 + helper 고마움
p20 작별+훅(Q10)           ep.bookEnding[bi] / farewellSignal
```

슬롯(D3): `%HELPER_가/와%`·`%ITEM%`·`%SOL_ACT%`(고른 위기 해결 = 착지)·(신규) `%RETRIEVAL%`(회수, 필요 시).
`companionBook.ts` `fillSlots`에서 `pickedResult`/`solutionIds`로 채움 — 프로즈 배열은 (theme,seed,branch) 1벌.

## 코드겐 — xlsx → palette 매핑

워크북 시트(테마별) 열 → palette 필드:

| 워크북 | palette 필드 |
|---|---|
| Q1 F(초대 버블) | `invite.bubble` |
| Q1 카드(play) | `playActions`/play pool |
| Q2 E/F/G/H·I | `ep.sense`·`ep.senseQuestion`·`ep.approaches[].{display,value,result=echo}` |
| Q3 F/G/H·I | `ep.situation`·`ep.goalQuestion`·`goalPairs[seed][].{...}` |
| Q4 E(목표결과)/H·I | `ep.goalResults[bi]`·`helpers` |
| Q5 F/G/H·I | `ep.obstaclePlay.{bubble,question,options}` |
| Q6 F/G/H·I | `ep.glimpses[bi]`(복선)·`ep.mids`/`midQuestions` |
| Q7 F/G/H·I | `challengeSets[].{crisis,crisisQuestion,solutions[].{display,value,item,result=착지}}` |
| Q8 E/L(착지A/B)/F(절정) | solution.result(착지) / `ep.climaxes[bi]` |
| Q9 F/H·I | `ep.echoes[bi]`(보상+회수) / `restActions` |
| Q10 F/H·I | `ep.farewells[bi]`·`farewellSignal` / `farewellActions` |
| E/M(prev A/B 에코) | 카드의 `result` 필드 (resultBubble 소스) |

ID_MAP 시트(id→역할·시드·범위·라벨·메아리)가 라우팅 키. 반영은 테마 단위. adventure는 신중 수동(스크립트 보조 가능),
검증 후 5테마 반복. `apply_workbook.ts` 자동화는 deferred.

## 구현 순서 (adventure 레퍼런스)

1. `SeedEpisode` v3 타입 델타 + `obstaclePlay` 추가 (타입만, 컴파일 유지).
2. `renderAuthoredTurn` 새 switch (Q5 놀이·Q7 단일위기·Q8 착지).
3. adventure `PALETTES_V2` 콘텐츠 이관(워크북 8경로) — goals/helpers/obstaclePlay/challengeSets/episodes.
4. `companionBook.ts` 20p 페이지맵 + 슬롯 재배선(1위기).
5. `companionBookProse.ts` adventure 8배열 새 맵 정렬(초기엔 beat 폴백 허용, 프로즈는 폴리싱 라운드).
6. 검증: typecheck + companion 테스트 + adventure 양경로 렌더 육안(`gen_companion_sheet.ts`/`gen_companion_book_sheet.ts`).
7. OK → magic/family/friendship/growth/nature 콘텐츠 이관(구조 재사용).

## 영향도 (공유 코드)

- `SeedEpisode`/`crisisPick` 변경 → 소비부: `renderAuthoredTurn`, `companionBook.ts`, `companionGameState.ts`, `companionSheet.ts`, 테스트. grep로 전수 갱신.
- `deriveGameStateV2`/`optionById` id 계약 유지(변경 시 책 전파 깨짐).
- 6테마 동시 존재 — adventure만 새 구조로 가면 5테마가 옛 필드 참조로 깨질 수 있음 → **타입 델타는 옵셔널/하위호환**으로, 5테마 이관 전까지 폴백 유지.

## 리스크

- 5테마 미이관 구간의 혼재(옛/새 필드) — 타입 하위호환 + 테마별 플래그로 관리, 한 번에 한 테마.
- 책 프로즈 재저작 분량(48배열) — 구조는 beat 폴백으로 먼저 서고, 프로즈는 별도 폴리싱.
