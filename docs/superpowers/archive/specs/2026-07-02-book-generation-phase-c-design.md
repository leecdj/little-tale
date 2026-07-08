# Phase C — 동화책 20페이지 생성 품질 개선 (Design Spec)

**작성**: 2026-07-02 · **상태**: 설계(구현 전) · **flag**: `STORY_GEN_V2` (OFF=현 파이프라인 byte-동일)

> 선행: Phase A(프롬프트 문체) + Phase B(스키마·검증기·pageRole·merge-gate) 배포 완료. 이 문서는 그 위에 얹는 품질 개선. 기존 Phase A/B spec = `2026-07-02-book-generation-redesign-design.md`.

---

## 1. 목표 + 현재 상태 (측정 기반)

**목표**: 질문 10개 + 아이 답으로 만드는 20페이지 책을 "AI 요약/나열"에서 **시중 베스트셀러 그림책에 근접한 한 편의 이야기**로. 판단 기준 = 4-8세 아동 + 부모 읽어주기 + 시중책 벤치마크(`judge-from-user-perspective`).

**현재 baseline = 4.2/10** (book-gen-judge 2권 실측, v2-ON). 근본 원인 3개(전부 실측 확증):
1. **storySpine orphan** — 이야기 뼈대(goal/conflict/climax/payoff)가 생성되지만 작가 프롬프트에 안 닿음(`summary.ts:307,460` 생성 ↔ `storybook/`·`pageWriter` 참조 0건). → 작가가 절정을 "작은 오해→화해" 템플릿으로 즉석 발명 → 절정이 빔 + 생성마다 다름.
2. **padding** — 아이 답 10개가 p1-10을 채우고 p11-20은 아이 입력 없는 순수 늘리기 → 같은 해소를 5-9p 반복. "20페이지 책"이 실질 "10p + 늘리기".
3. **대사 변동** — 대사 강제가 없어 생성마다 1~13페이지로 요동(13배). 결제 전환이 random seed에 좌우.

**측정 도구 전제**: probe의 regex 지표는 위 셋을 못 잡는다(두 책 지표 동일한데 품질 3.6 vs 4.9). → Phase C 검증은 **book-gen-judge(LLM 9차원 채점)** 로 한다. 지표는 보조.

## 2. 철학 (2026-07-02 확립, 사용자 승인)

- **계약(contract) = 존재 자체가 목표 → 결정론(코드) 강제.** (아이 요소 등장, climax 위치, 어체 일관, 갈등 회수) 게이밍 무의미.
- **품질프록시(proxy) = 존재≠품질 → 프롬프트+few-shot+judge로 위임.** (인과어 존재, 따옴표 존재, 길이) 결정론 강제 시 Goodhart(예: '그래서' 도배).
- **씨앗 기반 발명(Seeded Invention)**: 아이 답 = 하중받는 뼈대(anchor, 반드시 플롯을 끔), LLM = 테마에 맞는 드라마를 발명(flesh). 자유발명 아님(계약이 앵커 고정). "내 아이가 만든" 유지 + 재미 추가.
- **측정은 judge로.** regex 초록은 못 믿는다(실측 확증).

## 3. 아키텍처 (경량 장면-레이어, page-writer 1콜 유지)

```
chat-summary-titles: outline20 + storySpine + childElements (이미 생성됨)
  → groupIntoScenes() [결정론] — 페이지를 5장면으로 묶고 sceneId/sceneGoal/location 부여
  → page-writer 프롬프트 (buildStorybookSystemPrompt):
       [뼈대 브리핑] storySpine(목표→갈등→절정→해소) + childElements(씨앗) + personality  ← C1 배선
       [발명 브리핑] "씨앗으로 테마 드라마를 지어라" + 테마별 story-engine            ← C2
       [장면 브리핑] 5장면 그룹 + 장면 연속성(같은 장소 3-5p, 마지막 페이지만 전환)       ← C3
       [few-shot] "요약 ❌ / 장면 ✅" 예시 (밀도·대사·show-tell·리듬)                  ← C3
  → 검증(계약만) + repair(장면 컨텍스트 전달) + mergeByScore                          ← C4
book-gen-judge: 매 단계 후 9차원 채점 (baseline 4.2 대비 델타)
```

핵심: **작가에게 "뼈대 + 발명 허가 + 테마 엔진 + 장면 브리핑 + 예시"를 준다.** 지금은 20줄 outline 표만 받음.

## 4. 레버 (구현 순서 = 큰레버·저비용 먼저, 사이마다 judge 측정)

### C1 — 뼈대 배선 (최대 레버, orphan 수정)
- `_shared/prompts/storybook/outlineBlock.ts`의 `buildFactPackSection`(또는 신규 `buildStorySpineSection`)에 **storySpine·childElements·protagonistPersonality 렌더 추가**. flag ON에서만(`${v2 ? ... : ''}`).
- 렌더 내용: "이 이야기의 등뼈 — 목표: {goal} / 갈등: {conflict} / 절정: {climax} / 해소: {payoff}. 아이가 만든 씨앗(반드시 플롯을 끌 것): {childElements}. 주인공 성격: {personality}."
- **spine 슬롯 ↔ 페이지 앵커 매핑 (설계검토)**: storySpine.climax는 자유 텍스트("가족을 다시 모음")라 위치 정보가 없다. 결정론 앵커(`storyStructure`: inciting p4 / darkest p12 / climax p15 / circle-back p19)에 **묶어서** 렌더 — "절정(p15에서 일어남): {climax}" 식. 안 하면 작가가 절정을 p15 아닌 곳에 써 pageRole(p15 강제)과 어긋남. structureBlock v2·summary가 이미 p15를 분산 지시 중 → C1은 그 앵커를 **재사용**(새 위치 발명 X, 이중진술 방지).
- **계약형 위임** — 뼈대를 주되 문장은 작가가 씀.
- 검증: storySpine 소비부가 이제 존재하는지 grep(orphan 해소 확인). node:test로 렌더 유닛.
- **측정**: judge — 절정 채워짐 + 생성 편차 감소 기대.

### C2 — 씨앗발명 재정의 + 테마 story-engine (padding 수정)
- **생성 과제 재프레이밍**: 프롬프트를 "아이 답 배열/mustInclude 준수" → **"아이 답을 씨앗으로 테마에 맞는 풍부한 이야기를 지어라 — 씨앗 사이의 구체적 사건·장애물·감각 장면을 발명. generic 접착제('모험을 떠났어요') 금지."**
- **씨앗발명 canonical 예 (별이/가족, 아이 씨앗=노래하는 포도·요정·마법꽃·엄마·가족·용기)** — C3 few-shot 견본의 원천:
  - ❌ 배열: "포도가 노래했어요. 요정이 꽃을 줬어요. 가족과 모험을 떠났어요." (점 나열)
  - ✅ 발명: "포도의 노래는 **가족이 함께 부를 때만** 완성된다"(포도+노래+가족 연결 발명) → "마법꽃은 별이가 가족과 떨어지면 **시들고** 함께면 **핀다**"(마법꽃+가족 이해관계 발명) → "요정: '**해질 때까지** 꽃이 시들기 전에 가족을 모아야 해'"(데드라인=긴장 발명).
  - 씨앗은 전부 아이 것, **드라마(연결·이해관계·데드라인)는 지어냄.** 이게 "씨앗에 앵커된 테마 안의 발명".
- **테마별 story-engine 가이드** (신규, `_shared/prompts/storybook/` 또는 `themePalette` 확장): 6테마 각각 "어떤 드라마가 맞나" (family=오해·거리감→재연결, friendship=갈등·화해, adventure=미지·시련·용기, growth=실패·재도전, magic=규칙·대가, nature=발견·돌봄). → generic 대신 테마-특화 발명.
- **입력 재배치**: 아이 답을 "mustInclude 체크리스트(제약)"에서 "story seeds(생성 재료)"로 프레이밍 이동. 위치를 브리핑 중심으로.
- **checkUtilization(70%) ↔ 발명 정합 (설계검토)**: "씨앗발명"은 씨앗을 **밀어내는 게 아니라** 남기고(anchor) 사이를 발명 → utilization 계약과 원칙상 충돌 아님. **단** childElements가 `chat-summary-titles:168`에서 4소스(locations+objects+actions+sideCharacters) 취합이라 집합이 크면 70% 강제가 발명 여지를 압박. **결정**: utilization을 **핵심 씨앗(mustInclude 5개)** 기준으로 재타겟(전체 취합 아님) 또는 임계 완화. 정합은 judge before/after로 확인(발명↑인데 "아이 뼈대" 차원 유지되나). ← C2 구현 시 확정할 열린 값.
- **retire**: `checkCausality`+`causalityMonotone`(v2Validators) — 인과는 이제 프롬프트+뼈대가 담당, judge가 측정. (retire = flag ON에서 미적용. OFF 무관.)
- **측정**: judge — 인과·아크·테마관통 + padding 감소.

### C3 — 장면 레이어 + few-shot + 대사 floor
- `groupIntoScenes(outline20, storySpine)` [신규, 순수] — 5장면 배정(sceneId/sceneGoal/location/isSceneStart/End), pageRole 앵커 정합(inciting/darkest/climax/circle-back). **generate-story-pages 프롬프트 빌드 시점에 edge에서 계산**(outline20·storySpine 이미 전달됨) → **새 client 라운드트립 필드 불요**(배관 안 건드림, C1 orphan 재현 방지).
- outline 렌더를 **장면별 그룹**으로 + "이 N페이지는 한 장면(장소=X, 목표=Y). 같은 장소·연속 감정. 마지막 페이지만 다음 장면 예고."
- **few-shot 견본** (신규 `_shared/prompts/storybook/sceneExamplesBlock.ts`): "요약 페이지 ❌ / 장면 페이지 ✅" 3-5쌍 — 밀도(행동+감각+대사+감정)·show-don't-tell·문체 리듬을 **예시로** 가르침.
- **대사 안정화 (설계검토 정정 — 계약 아님, anti-zero floor)**: 대사는 "존재≠자연스러움"이라 순수 계약 아님. "40% 목표"를 repair 게이트에 넣으면 repair가 억지 대사("…라고 말했어요") 삽입 = '그래서' 도배와 동형 Goodhart. **결정**: (a) 자연스러움·분량은 **few-shot+프롬프트+judge**가 담당(주). (b) repair 게이트엔 **"거의 0(예: <10% 페이지)"인 명백 파손만** 잡는 anti-zero floor (baseline Book A=대사 1개 케이스 방어). 40% 같은 목표치 강제 X. judge "대사 자연스러움" 차원으로 감시.
- **retire/demote**: R2 길이 휴리스틱(`pageWriter.ts:118-121`) **retire**(길이≠밀도, few-shot이 밀도 담당). `hookGenerator`·`sensoryEnricher`·`quoteInjector` **demote**(few-shot 이관, 감점 완화/제거). ⚠️ 이들은 flag-무관 always-on → **flag 게이팅 or 신중한 제거** (§7).
- **측정**: judge — 장면성·밀도·대사·hook·문체.

### C4 — repair 컨텍스트 보강 + 계약 유지 + 정리
- repair 프롬프트(`generate-story-pages:267-280`)에 **해당 페이지의 pageRole·sceneGoal·인접 페이지 요약** 전달 (현재 "역할 모른 채" 재작성 → 품질 상한 낮음).
- **계약 유지(무변경)**: registerChecker · copyPasteChecker · commitment(등장) · checkUtilization · checkThematicDrift · checkPageRole.
- **climax 범위 단일소스화 (설계검토)**: repair의 `climaxTargets`(`generate-story-pages:264`, p15-17 하드코딩)가 `storyStructure.climaxRange`(sprout 14-16 / strong 15-15)와 불일치 → sprout에서 절정 절제 규칙이 p14에 안 걸림. C4에서 `climaxRange` 단일 참조로 통일.
- 정리: probe↔validator 정규식 불일치는 causality retire로 해소. FANTASY 토큰 단일 소스화. `pageContexts` dead 파라미터.
- **측정**: 최종 judge + 사용자 리뷰.

## 5. 계약 유지 vs 프록시 처리 (감사 결과)

| 유지 (계약, 6) | retire/demote (프록시) |
|---|---|
| registerChecker · copyPasteChecker · commitment(등장) · checkUtilization · checkThematicDrift · checkPageRole | R2 길이(retire) · causality/monotone(retire) · hookGenerator(demote) · sensoryEnricher(demote) · quoteInjector(demote) · checkOverRepetition/EndingDiversity(약화) |

## 6. 측정 (judge 중심, baseline 4.2)

- 매 레버(C1→C2→C3→C4) 후 `book-gen-judge` 실행 → 9차원 델타. "종합만 오름" 불충분 — 어느 차원이 왜.
- 안정성(2-3권 편차)을 매번 측정 — 대사·품질 변동이 핵심 문제.
- 목표: baseline 4.2 → C1 후 절정·안정성↑, C2 후 인과·아크↑, C3 후 장면성·밀도·대사↑. 종합 7+ 지향(시중 근접).

## 7. flag 전략 + 안전성

- **모든 추가 레버(C1~C4 프롬프트/장면)는 `STORY_GEN_V2` 뒤.** OFF = 현 파이프라인 byte-동일(테스트로 보장).
- **프록시 retire의 flag 안전성 (설계검토 정정)**:
  - `checkCausality`는 **이미 flag-게이티드**(`validatePagesV2` → `generate-story-pages` `if(storyGenV2)` 안). retire = flag ON에서만 미적용 → OFF 자동 안전.
  - **R2 길이 휴리스틱만 always-on** (`pageWriter.ts:118-121`, `validatePages`가 `generate-story-pages:186`에서 flag 무관 호출). 단순 삭제 시 **OFF도 채점 변동 + 재배포 필요**(롤백 주장 깨짐). hook/sensory/quote도 `validatePages` 안이라 always-on.
  - **결정**: R2 retire(+hook/sensory demote)는 `validatePages`/`pageWriter` 내부에서 **v2 파라미터로 게이팅**(OFF=기존 채점 유지, ON=미적용). `validatePages` 시그니처에 flag 추가 시 **호출부 3곳 전부 갱신** — 최초검증 `:186` · repair 재검증 `:310` · 최종 `:337`. 안 그러면 재검증과 채점 룰이 어긋나 merge-gate가 잘못된 점수로 교체.
- 롤백: 문제 시 `STORY_GEN_V2` OFF → 즉시 현 상태(재배포 불요, 위 파라미터 게이팅 전제).

## 8. 테스트

- **순수 로직**(groupIntoScenes, 렌더 함수, 대사 floor 계산): `node --test` 유닛. flag OFF byte-동일 테스트.
- **품질**: book-gen-judge (레버별 before/after). probe는 보조.
- **배선**: 각 새 필드/블록의 소비부 grep(orphan 방지, reviewer 루브릭 #2).

## 9. 위험 + 되돌리기

- **씨앗발명이 아이 요소를 밀어낼 위험** → 계약(checkUtilization·thematicDrift)이 앵커 고정. judge로 "아이 뼈대" 차원 감시.
- **few-shot이 특정 플롯으로 수렴** → 견본을 기법별·다른 소재로(Phase B ②-prompt 교훈). "플롯 베끼지 마라" 명시.
- **retire가 OFF 동작 변경** → flag 게이팅으로 방어(§7).
- **대사 floor가 또 프록시화** → floor는 "존재"만(계약), naturalness는 few-shot+judge. floor는 낮게(변동성 방지용, 품질 강제 아님).

## 10. 구현 순서 (writing-plans로 전개)

Phase 0(프로세스·judge·baseline) **완료**. → C1(뼈대 배선) → C2(씨앗발명+테마엔진, +causality retire) → C3(장면+few-shot+대사floor, +R2길이 retire) → C4(repair 컨텍스트+정리). 각 단계: 구현 → reviewer(강화 루브릭) → 배포 → book-gen-judge 측정 → 다음.
