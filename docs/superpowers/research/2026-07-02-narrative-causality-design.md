# 서사 인과성 + 스토리 아크 설계 (2026-07-02)

> 담당: 대화 엔진 재설계 중 **서사 인과성 + 스토리 아크**.
> 문제 4(아이 답이 다음 질문에 안 쓰임)·문제 5(장면 인과 없이 점프: 골목→문→꽃밭→연못→숲→별)의 **프롬프트 계층 해법**.
> 근거: 감사(`2026-07-02-dialogue-engine-audit.md`)·설계 스펙(`2026-07-02-dialogue-engine-redesign-design.md`)의 (c) 메커니즘(edge가 아이 답 원문 + 결정론 intent + 누적 엔티티/약속을 **동적 user 프롬프트**에 주입, 출력 포맷 무변경) 위에 얹는 **프롬프트 룰**. 코드 무영향 계층이므로 gpt-4o 캐싱(절대룰 #2)·정적 base 무수정.
> 외부 근거는 각 절 말미 [n]로. 출처 목록은 문서 끝.

---

## 0. 핵심 진단 (왜 지금 점프하나)

현재 프롬프트는 **"이번 턴 장면 + 다음 질문"을 매번 새로 짓는데, 직전 장면과의 *인과 링크*를 강제하는 규칙이 없다.** `getStoryArcGuide`·`getPhaseTransitionGuide`는 "이 Phase는 아크의 어디"만 알려줄 뿐, "이번 장면은 **직전 답의 결과여야 한다**"를 요구하지 않는다. `buildQuestionUserSupplements`는 아이 답 키워드를 "Expand 첫 문장에 포함"까지만 강제 → 키워드는 재등장하지만 **인과적으로 이어지진 않는다**(키워드 삽입 ≠ 인과). 그래서 매 턴 새 장소가 "and then"으로 붙는다.

E.M. Forster의 고전 구분이 정확히 이 문제다: **"왕이 죽고 그다음 왕비가 죽었다"(단순 시퀀스, and then) vs "왕이 죽자 그 슬픔으로 왕비가 죽었다"(인과, because of that).** Pixar Story Spine의 핵심도 "Because of that가 And then으로 바뀌면 이야기는 추진력을 잃는다"이다. 우리 대화는 지금 전부 "and then"이다. [1][2][3]

→ **해법: 프롬프트가 매 턴 "직전 답 → 이번 장면"을 *because-of-that 링크*로 강제하고, 누적 상태(장소·엔티티·약속)를 인과 재료로 쓰게 한다.**

---

## 1. 아이 답을 다음 질문에 녹이는 인과 링크 규칙 (문제 4)

### 원칙: "키워드 재사용"이 아니라 "답을 원인으로 삼기"
아이 답은 **다음 장면의 *원인*이 되어야 한다.** 답을 첫 문장에 넣는 것(현재 규칙)만으로는 부족 — 답이 *일으킨 결과*가 이번 장면이어야 한다. 이것이 dialogic reading의 **Expand(아이 발화를 받아 확장)**를 인과적으로 강화한 형태다. [7]

### 프롬프트에 박을 룰 (edge가 주입하는 「직전 답 원문」과 함께)
```
**[인과 링크 — 이번 장면은 아이 답의 *결과*다]**
- 아이가 방금 답한 것을 이번 장면의 *원인*으로 삼아라. "그래서 / ~하니까 / 그러자 / 그 순간" 중 하나로 답과 장면을 잇는다.
- ❌ 나쁨(and then, 답이 사라짐): 답 "속삭이는 바람" → "루비는 숲길을 걸었어. 꽃밭이 나타났어." (바람 실종, 새 장소 뜬금)
- ✅ 좋음(because of that, 답이 원인): 답 "속삭이는 바람" → "그 속삭이는 바람이 루비의 등을 살짝 밀었어. 바람을 따라가니 앞이 환해졌어."
- 이번 장면이 "직전 답이 없었어도 똑같이 벌어질 장면"이면 실패다. 답이 이 장면을 *일으켰어야* 한다.
```

### 금지문 (validate 후속에서 검사 가능한 형태로)
- ❌ 아이 답의 명사/핵심어가 이번 장면에서 **소품처럼 스쳐만 가고 다음 전개를 안 만듦**.
- ❌ 답과 장면 사이 인과 신호어(그래서·~하니까·그러자·그 순간) **0개** (`getCrowdSlotInstruction`의 인과 신호어 권장을 여기선 *강제*로).
- ✅ 답의 핵심 요소가 이번 장면의 **동력**(움직임·발견·변화의 방아쇠).

> 이미 있는 `getPeerCrowdResearchRules`의 "Expand: 핵심 단어 1-2개 첫 문장 반영"을 **"핵심 요소를 이번 장면의 원인으로"**로 승격. 정적 base 무수정 → `buildCreativeQuestionGuide` 옆 동적 가이드로.

---

## 2. 장소/요소 연속성 — 누적 목록을 인과 재료로 (문제 5)

### 원칙: 기본은 "머무르며 전개", 전환은 "다리를 놓고"
새 장소 남발이 점프의 정체다. **한 장소에서 여러 턴 전개**(그 장소에서 무엇을 발견·누구를 만남)를 기본으로 하고, 장소를 바꿀 땐 **직전 장소에서 *출발하는 이동*으로만** 바꾼다(순간이동 금지). 인과 사슬은 "이전 장면이 다음을 가능케 하는 지식·물건·이동을 남긴다"로 연결된다. [4][5]

### 결정론 주입 "누적 장소 목록"을 프롬프트에서 쓰는 법
스펙의 `StoryMemory.locations`(누적)를 `renderStoryMemoryForPrompt`가 동적부에 주입하면, 다음 룰을 붙인다:
```
**[장소 연속성 — 순간이동 금지]**
- 지금 있는 곳: {locations의 마지막 항목}. 이미 지나온 곳: {locations 전체}.
- 기본: **현재 장소에서 더 전개**하라(그곳의 새 구석·소리·인물). 새 장소를 매 턴 만들지 마라.
- 장소를 바꾸려면 반드시 **현재 장소에서 출발하는 이동**으로 이어라("문을 열고 나가니…", "언덕을 넘으니…"). 아무 연결 없이 새 배경으로 점프 금지.
- 아이 답이 "다른 데 가고 싶어"를 담으면, 그 이동을 *현재 장소로부터의 경로*로 서술(다리·문·길·탈것). 목적지를 뜬금없이 소환하지 마라.
```

### 아이 주도 전환과의 균형 (공동저자 원칙 존중)
아이가 명시적으로 새 방향을 원하면 **막지 말고**, 대신 *경로를 만들어* 인과를 유지한다. 이것이 "child retains primary control over narrative decisions"와 "continuity across branches" 사이의 균형이다. [7][8]
- 규칙: **아이 의도 = 목적지, 프롬프트 = 그 목적지까지의 다리.** ("숲 가고 싶어" → "루비는 골목 끝 낡은 문을 밀었어. 문 너머로 숲 냄새가 흘러나왔지." — 골목(현재)→문(다리)→숲(아이 목적지)).

### 연령 차등
- **Sprout(4-6)**: 장소는 **1~2개로 최소화**. 한 곳에서 깊이. 새 장소는 이야기 절반 이후 딱 한 번 정도. (인지: 장소 많으면 추적 못 함)
- **Strong(6-8)**: 장소 이동 허용하되 **경로 서술 필수**. 되돌아오기(돌아온 장소가 달라짐)도 가능.

---

## 3. 복선·약속(체호프의 총)을 라이브 대화에서 심고 회수 (문제 5 심화)

### 문제
`commitmentRegistry.ts`는 **책 생성 후 quality gate**(`checkCommitments`가 전체 페이지 텍스트에서 mustInclude·conflictSeed 회수 검사)로만 돈다 → 라이브 질문 흐름엔 미반영. 라이브에서 **미리 씨앗-회수 루프**를 만들면 절정/해결이 자연히 인과적으로 닫힌다.

### 원칙: 심기(setup)와 회수(payoff)를 Phase에 결정론적으로 매핑
체호프의 총 = **초반에 심은 요소(물건·인물 특징·정보)를 반드시 나중에 쓴다.** 아동 문학에선 실제 총 대신 **물건·성격·정보**(예: 패딩턴의 마멀레이드 샌드위치)를 심고, payoff는 "놀랍지만 필연적"이어야 한다. [6][A]

`StoryMemory.openCommitments`(스펙: 아이가 도입한 미회수 요소)를 활용:
```
**[약속 회수 — 심은 건 반드시 쓴다]**
아직 안 풀린 약속(회수 필요): {openCommitments}
- Phase A~C(심기): 아이가 만든 특별한 요소(신비한 물건·인물의 비밀·이상한 소리)를 장면에 **심어라**. 지금 다 설명하지 말고 *나중에 쓸 씨앗*으로 남겨라.
- Phase D(절정): 위 미회수 약속 중 **하나가 문제 해결의 열쇠**가 되게 질문을 유도하라. ("아까 주운 그 반짝이는 돌, 지금 어떻게 쓸 수 있을까?")
- Phase E(해결): 남은 약속을 따뜻하게 닫아라. 새 약속(새 물건·새 인물) 금지.
- ❌ 심은 요소를 끝까지 안 쓰고 방치. ❌ 절정에서 전혀 새로운(안 심은) 요소로 문제 해결(deus ex machina).
```

### 라이브 vs 책-생성 게이트의 역할 분담
- **라이브(질문)**: 씨앗을 *심고*, 절정에서 *회수를 유도*(질문이 아이에게 "그 요소를 지금 써봐"를 던짐). = 인과 사슬을 대화 중 만든다.
- **책-생성 후(`commitmentRegistry`)**: 최종 안전망(회수 누락 시 repair). **둘 다 유지** — 라이브는 예방, 게이트는 보정.

---

## 4. Pixar Story Spine / 5막을 10·15문항에 매핑 (인과 셋업)

Story Spine 8문장: Once upon a time / Every day / **But one day** / **Because of that** ×N / **Until finally** / And ever since then. 핵심은 "Because of that" 연쇄 = 인과 사슬. [1][2][3]

이미 `CHAT_PHASE_INFO`(types.ts)에 spine이 매핑돼 있음(A=Once/B=Every day/C=But one day/D=Because of that/E=climax/F=Until finally). **부족한 건 각 Phase 질문이 *다음 Phase를 셋업*하도록 하는 인과 지시.** 아래는 "이 Phase 질문은 다음의 무엇을 셋업하나"를 명시한 매핑 (프롬프트 `getStoryArcGuide`에 인과 셋업 문구 추가용).

| Phase | Spine | 이 Phase 질문의 인과 기능 (다음을 셋업) | Sprout(10) | Strong(15) |
|---|---|---|---|---|
| **A** Setup | Once upon a time | 주인공·장소·**평범한 일상의 균형**을 세운다 → B의 "깨질 것"을 셋업 | Q1 | Q1-2 |
| **B** Discovery | Every day → But one day | **균형을 깰 첫 변화/발견**을 심는다 → 이게 C의 여정 동기 | Q2 | Q3-4 |
| **C** Rising | Because of that | B의 발견 **때문에** 벌어지는 시도·탐색. 여기서 **약속(씨앗)을 심는다** → D에서 회수 | Q3-4 | Q5-7 |
| **D** Climax | Because of that (climax) | C에서 심은 것 **때문에** 닥친 큰 선택/시련. **씨앗 회수 시작** | Q5-7 | Q8-10 |
| **E** Resolution | | D의 선택 **결과**. 약속들이 풀린다 | Q8-9 | Q11-13 |
| **F** Coda | Until finally | 새 사건 0. **인과 사슬의 귀결**만 (마지막 행동) | Q10 | Q14-15 |

**프롬프트에 박을 셋업 지시 (Phase별 1줄):**
- A: "이 장면의 평범한 균형을 세워라 — 곧 무언가가 이걸 깨뜨릴 것이다."
- B: "일상을 깨는 *첫 변화*를 심어라. 이 변화가 앞으로의 모든 사건의 원인이 된다."
- C: "B의 변화 *때문에* 벌어지는 일로 이어가라. 나중에 쓸 요소(물건·단서)를 하나 심어라."
- D: "지금까지 쌓인 것 *때문에* 닥친 큰 순간이다. C에서 심은 요소를 여기서 써라."
- E: "D의 선택이 *낳은 결과*를 보여라. 열어둔 약속을 닫아라."
- F: "새 사건 없이, 인과 사슬의 마지막 귀결(마지막 행동)만."

> ⚠️ `getStoryArcGuide`에 이미 "앞 단계 건너뛰기·결말 앞당기기 금지"가 있음. 여기에 **"이번 Phase는 다음 Phase의 원인을 만든다"** 인과 방향성만 추가하면 됨(파괴적 변경 아님).

---

## 5. "선택자"가 아니라 "공동 저자" — 질문 전환

CLAUDE.md 원칙 + 리서치3(창작형 질문) + 외부 근거의 합류점: 아이가 **agency(주인의식)**를 느끼려면 자기 답이 이야기를 *실제로 바꾸는 게 보여야* 한다. Tinker Tales 연구: 아이들이 "함께 만들었다"·"결과에 대한 주인의식"을 느낀 건 AI가 *가르치거나 지시*할 때가 아니라 **아이 기여를 받아 확장**할 때. 즉흥극의 **"Yes, and…"**(상대 제안을 받아들이고 확장) 그대로다. [7][8]

### 프롬프트 원칙 (창작형 질문 가이드와 통합, 인과 관점 추가)
- **되살림(callback) = 공동저자 신호:** 이번 장면이 아이 답을 *원인으로 썼음*을 아이가 알아보게. (§1) → "내가 말한 게 진짜 일어났다"는 agency.
- **"Yes, and" 확장:** 아이 답을 부정·교정·무시하지 말고(Evaluate 금지는 이미 있음), 받아서 *한 걸음 더*. 그리고 다음 질문은 그 걸음의 **다음 인과 마디**를 아이에게 넘긴다.
- **질문 = 인과의 다음 칸을 아이에게:** "어디로 갈까?"(수렴·아이가 고름)가 아니라 "그래서 그다음, 아무도 예상 못 한 일이 벌어졌어 — 뭐였을까?"(발산·아이가 인과의 다음 결과를 발명). 아이가 *인과 사슬의 다음 마디의 저자*가 된다.
- ❌ 회고 질문("가장 두근거렸던 순간은?") = 이야기를 안 밀어냄 + 아이를 저자에서 평가자로 강등. 나이 무관 금지(스펙 §9 재확인).

---

## 6. 종합 — 프롬프트에 즉시 넣을 인과 룰 블록 (동적부, 캐시 무관)

edge가 주입하는 `renderStoryMemoryForPrompt`(직전 답 원문 + 누적 장소·엔티티·openCommitments + 결정론 intent) 바로 아래에 붙일 신규 동적 가이드 `buildNarrativeCausalityGuide(level, phase)`:

```
**[서사 인과 — 이번 턴의 가장 중요한 규칙]**
1. 이번 장면은 아이 직전 답의 *결과*다("그래서/~하니까/그러자"로 이어라). 답이 이 장면을 일으켰어야 한다. (and then 금지)
2. 순간이동 금지 — 현재 장소에서 전개하거나, 현재 장소에서 *출발하는 이동*으로만 장소 전환.
3. [Phase C] 나중에 쓸 씨앗(물건·단서·비밀)을 하나 심어라. [Phase D] 심은 씨앗을 여기서 써라. [Phase E-F] 열어둔 약속을 닫고 새 사건 0.
4. 다음 질문은 아이에게 *인과의 다음 마디*를 넘겨라(고르기 X, 발명 O). 아이 답이 이야기를 실제로 바꾸는 게 보이게.
```

+ node:test로 검증 가능한 결정론 룰(P1 validate 후속 연계):
- 인과 신호어(그래서/~하니까/그러자/그 순간) ≥1 존재.
- 직전 답 핵심어가 장면에 등장 + 새 장소면 이동 신호어 동반.
- Phase F에서 새 고유명(새 장소·새 인물) 0.

---

## 참고 문헌

- [1] Kindlepreneur — Story Spine: 7 Steps to Pixar's Storytelling Structure. https://kindlepreneur.com/story-spine/
- [2] No Film School — What is Pixar's Story Structure Formula? https://nofilmschool.com/pixar-story-structure
- [3] StoryPrompt — The Story Spine (Pixar's Story Structure). https://www.storyprompt.com/blog/the-story-spine-also-known-as-pixars-story-structure
- [4] Patricia C. Wrede — Plots and Causal Chains ("because" vs "and then", 인과 사슬 검증법). https://pcwrede.com/pcw-wp/plots-and-causal-chains/
- [5] Mark O. Riedl — From Linear Story Generation to Branching Story Graphs (인과·시간 일관성). https://faculty.cc.gatech.edu/~riedl/pubs/riedl-aiide05.pdf
- [6] Slap Happy Larry — Chekhov's Toy Gun in Children's Literature (심기-회수, 아동판). https://www.slaphappylarry.com/chekhovs-gun-childrens-literature/
- [A] The Write Practice — Chekhov's Gun and the Art of Foreshadowing ("surprising and inevitable" payoff). https://thewritepractice.com/checkovs-gun/
- [7] STEMIE / Dialogic Reading — PEER의 Expand = 아이 발화 위에 contingent하게 쌓기. https://stemie.fpg.unc.edu/blog/helping-young-children-engage-with-storybooks-with-dialogic-reading-and-adaptations/
- [8] Tinker Tales — Child–AI Co-Creative Storytelling (agency, "yes and", child retains control). https://arxiv.org/html/2602.04109
- [9] StoryEcho — 연속 그림책 시리즈의 continuity summarization·scene continuity. https://arxiv.org/pdf/2604.08114
