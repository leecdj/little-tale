# companion 골든템플릿 v2 마이그레이션 — 설계 (2026-07-13)

## 목표 · 성공기준 (0단계)

**목표:** 최종 워크북(`companion-edit-workbook-v1.6-final.xlsx`)의 **새 골든템플릿**을
`companionPalette.ts`(챗) + `companionBook.ts`/`companionBookProse.ts`(결정론 20p 책)에 반영한다.
매 턴 선택(목표·동료·해결=착지)이 20p 책까지 결정론으로 전파되게 한다.

**성공기준 (측정 가능) — 전체 DoD:**
1. **구조 일치** — adventure 8경로(4시드×2목표) 챗이 워크북 골든템플릿(Q1~Q10)대로 렌더. `renderAuthoredTurn` 출력 = 워크북 셀.
2. **선택 전파** — adventure 완주 20p 책이 **1위기 구조**(놀이→복선→위기→착지→절정→회수)로 조립, 목표 A/B·동료 A/B·해결(착지) A/B가 책에 반영.
3. **끊김 없음(연결성)** — 어떤 카드를 골라도 다음 버블이 그 선택을 받고 공용 보틀넥에서 합류(branch-and-bottleneck). 책은 페이지 간 인과(CAUSAL)·감정/긴장 곡선 연속. **고른 목표를 끝까지** + 회수(반대목표 되갚음).
4. **20p 프로즈 퀄리티** — adventure 프로즈가 **사전 정의 루브릭 통과**: `docs/content/voice-bible.md` 시트 검수 체크리스트(13항) + `companionBookProse.ts` R1~R7(편집장 확정) + `companion-authoring-playbook.md` 5대 안티패턴 0건 + 대원칙 **상황가시성**.
5. **게이트** — `npm run typecheck` 클린 + `companion*.test.ts` 통과 + adventure 양경로 렌더 육안.
6. **확장성** — 나머지 5테마 동일 구조 재사용(구조 재작업 0), 콘텐츠만 이관.

**비목표(deferred):** 5테마 프로즈 재저작(adventure로 파이프라인·퀄리티 증명 후), `apply_workbook.ts` 자동 스크립트.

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
- **추가** `obstaclePlay: { bubble; question; options: [SeedApproach, SeedApproach]; echoes?: [[a,b],[a,b]] }`
  — Q5 걸림돌·놀이. **시드당 1개(경로 공유)** — README 레버3. 도구/아이템 없음.
  `echoes[branch][card]` = Q6 say[0] 경로별 에코 — 공유 놀이 카드라도 목표 분기별 에코가 다를 때(예: B경로 토끼 반응).
  공유 카드 유지(에셋 절약) + 경로별 완전 연결성. 없으면 `options[].result` 폴백. **경로 특정성은 이걸로 손실 0.**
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

## 구현 순서 (adventure 레퍼런스) — 스텝별 목표·성공기준

각 스텝은 착수 전 목표·성공기준을 못박고, 성공기준 대비로만 완료 처리한다(증거 없이 "완료" 금지).

**Step 1 — `SeedEpisode` v3 타입 델타** ✅ 완료(`613c273`)
- 목표: 새 필드(`obstaclePlay`·`crisisSingle`)를 옵셔널로 추가, 6테마 하위호환.
- 성공기준: 타입만 추가·기존 필드 무변경 · `companion*.test.ts` 통과(60/60) · 5테마 무손상.

**Step 2 — `renderAuthoredTurn` 새 switch** ✅ 완료
- 목표: `ep.obstaclePlay` 존재 시 새 템플릿 분기(Q5 놀이·Q7 단일위기), 없으면 옛 경로.
- 성공기준: Q5·Q7만 변경 · 옛 5테마 렌더 불변 · companion 테스트 통과(25/25).

**⚠️ Step 3·4 커플링 (2026-07-13 렌더 검증에서 발견):** 챗↔북 패리티 테스트(`챗-북 위기 패리티 48경로`)가
챗을 새 위기(crisisSingle)로 바꾸고 책을 안 바꾸면 실패 → **테마별로 챗+책을 함께 이관**해야 커밋 가능(green).
챗 s0 렌더는 검증 완료(양경로·에코 수정 작동, 워킹트리 WIP). 아래 3·4는 한 웨이브로 처리.

**Step 3 — adventure `PALETTES_V2` 콘텐츠 이관 (s0 샘플 렌더 ✅ 검증)**
- 목표: 워크북 adventure 8경로 → palette(goals/helpers/obstaclePlay/challengeSets/episodes). **s0 렌더 확인 후 7경로 일괄.**
- 성공기준: `renderAuthoredTurn(adventure, s0, Q1~Q10)` 출력 = 워크북 셀 일치(✅) · 에코 경로별 연결(✅) · voice-bible 위반 0.
- 잔여: goalPairs(정확한 목표 카드 문안)·Q8 celebrate 경로별(천만에요) — s1~3 이관과 함께.

**Step 4 — `companionBook.ts` 20p 페이지맵 + 슬롯 재배선(1위기) [step 3과 커플링]**
- 목표: 책 위기 로직을 `crisisSingle` 우선으로(챗과 동일 위기), 페이지맵 v2 1위기(놀이→복선→위기→착지→절정→회수), 슬롯(`%SOL_ACT%`=착지, 회수)을 `pickedResult`/`solutionIds`로.
- 성공기준: `챗-북 위기 패리티`·`mustInclude 커버리지`·`sets 계약`(신 구조 반영) 통과 · adventure 완주 20p 조립 에러 0 · 목표/동료/착지 A/B 페이지 반영.

**Step 5 — `companionBookProse.ts` adventure 8배열 새 맵 저작 (퀄리티 게이트)**
- 목표: adventure 8배열을 v2 20p 맵으로 **저작**, 완전 결정론 + 사전 정의 퀄리티.
- 성공기준(DoD §4): voice-bible 13항 + R1~R7 + 5안티패턴 0 + 상황가시성 · 페이지 간 인과 연속(끊김 없음) · 렌더 육안 편집장(사용자) 승인.

**Step 6 — 검증**
- 목표: adventure 양경로(A/B) 챗+책 end-to-end.
- 성공기준: typecheck 클린 · 전체 test pass · `gen_companion_sheet.ts`/`gen_companion_book_sheet.ts` 시트 육안 = DoD §1~4 충족.

**Step 7 — 5테마 확장**
- 목표: magic/family/friendship/growth/nature 콘텐츠 이관(구조 재사용).
- 성공기준: 테마별 Step 3~6 반복, 구조 코드 변경 0.

## 영향도 (공유 코드)

- `SeedEpisode`/`crisisPick` 변경 → 소비부: `renderAuthoredTurn`, `companionBook.ts`, `companionGameState.ts`, `companionSheet.ts`, 테스트. grep로 전수 갱신.
- `deriveGameStateV2`/`optionById` id 계약 유지(변경 시 책 전파 깨짐).
- 6테마 동시 존재 — adventure만 새 구조로 가면 5테마가 옛 필드 참조로 깨질 수 있음 → **타입 델타는 옵셔널/하위호환**으로, 5테마 이관 전까지 폴백 유지.

## 리스크

- 5테마 미이관 구간의 혼재(옛/새 필드) — 타입 하위호환 + 테마별 플래그로 관리, 한 번에 한 테마.
- 책 프로즈 재저작 분량(48배열) — 구조는 beat 폴백으로 먼저 서고, 프로즈는 별도 폴리싱.
