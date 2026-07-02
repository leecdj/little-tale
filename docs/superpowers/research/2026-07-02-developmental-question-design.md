# 발달심리 기반 나이별 질문 설계 (2026-07-02)

> 대화 엔진 재설계 리서치. **4-6세(Sprout, 전조작기, 10문항)** vs **6-8세(Strong, 구체적 조작기, 15문항)**의 질문·힌트 설계 원칙. 목표 = 학술 나열이 아니라 **바로 프롬프트에 넣을 수 있는 나이별 규칙(예·금지문 포함)**.
> 연계 문서: [`2026-07-02-dialogue-engine-audit.md`](2026-07-02-dialogue-engine-audit.md)(실측 7문제) · [`2026-07-02-dialogue-engine-redesign-design.md`](../specs/2026-07-02-dialogue-engine-redesign-design.md)(재설계 spec). 현재 프롬프트: `supabase/functions/_shared/prompts/questions.ts`.

---

## 0. TL;DR — 설계 결론 10줄

1. **나이 축이 CROWD 축보다 우선한다.** 같은 CROWD 유형이라도 4-6세는 "누가/무엇/어디"(who/what/where)만, 6-8세는 "왜/어떻게/만약"(why/how/what-if)까지.
2. **4-6세도 회상은 몰입에 좋다 — 단 형태가 다르다.** 4-6세는 "무-단서 회상(open recall)"이 아니라 **단서가 이미 주어진 상태에서 1개 요소를 앞으로 잇는 회상**만 가능(근거: cued recall에선 나이차가 거의 사라짐). "전체 소환·다중 요소·비교"는 금지.
3. **메타 회고 질문("가장 두근거렸던 순간은?", "뭐가 제일 좋았어?")은 전 연령 금지.** 이유는 나이가 아니라 **서사 정지**: 이야기 밖으로 나가 요약·평가하게 만들어 스토리를 앞으로 못 민다. + 4-6세엔 인지적으로도 불가.
4. **질문은 "다음에 일어나는 사건(narrative primitive)"을 묻는다.** "새 사건을 상상하라"는 프롬프트는 응답률 90%, "설명·정교화하라"는 37%(근거: Colin 논문). 표면 속성·기분 질문은 이야기를 못 민다.
5. **"왜?" 질문은 4-6세에게 "시험당하는 느낌"을 준다** → 4-6세는 "왜" 최소화(원인은 화자 서술이 대신). 6-8세는 "왜/어떻게"를 이야기 안 캐릭터에게(아이 자신 X) 물어야 자연스럽다.
6. **난이도 곡선은 두 축**: (a) 인지 부하(관찰→행동→가벼운 갈등/선택), (b) 회상 깊이(0개→1개→아크). Sprout는 완만, Strong은 후반 다중요소·선택·가벼운 성찰까지.
7. **개방형 vs 선택지**: 앱이 힌트 2개를 별도 제공하므로 질문 자체는 항상 개방형. 단 4-6세 개방형은 "정답이 그림 하나로 떠오르는" 좁은 개방형(뭐가 숨어 있었을까), 6-8세는 넓은 개방형(만약 ~라면).
8. **인과는 4-6세에게 화자가 대신 잇는다.** 4-6세는 초보적 인과("~하니까")를 이해하나 스스로 목표-계획-결과를 못 짠다 → edge가 "그러자/그 순간"으로 인과를 서술로 채우고, 아이에겐 "무슨 일이 벌어졌나"만 묻는다.
9. **동물·사물 의인화(animism)는 4-6세에게 자산.** "그 바람은 어디로 데려갔을까?"처럼 사물·자연을 살아있는 행위자로 묻는 게 오히려 자연스럽다(전조작기 특성). 6-8세엔 "왜 그랬을까"로 심화 가능.
10. **PEER는 Evaluate를 죽이고 Expand-Prompt만 남긴다**(칭찬 금지는 이미 라이브). CROWD는 나이·Phase로 게이팅: 4-6세 = Completion·Wh(감각/발견)·Open·짧은 Recall / 6-8세 = 전부 + Distancing(후반만).

---

## 1. 두 발달단계의 "할 수 있는 것 / 못 하는 것" (프롬프트 근거)

### 1.1 4-6세 = 전조작기·직관적 사고 하위단계 (Piaget)
근거: [Simply Psychology — Preoperational](https://www.simplypsychology.org/preoperational.html), [Lumen — Preoperational Stage](https://courses.lumenlearning.com/suny-lifespandevelopment/chapter/piagets-preoperational-stage-of-cognitive-development/)

| 능력 | 함의 (질문 설계) |
|---|---|
| **상징·언어는 폭발적으로 성장하나 논리적 조작(operation) 불가** | 질문은 "구체 사물·행동·장면" 단위. 추상 개념(교훈·의미·비교)을 묻지 말 것 |
| **탈중심화(decentration) 아직 안 됨 → 한 번에 한 차원만** | 질문은 **한 턴에 한 축(사물 OR 행동 OR 인물)**. "누가 있었고 뭘 했을까?" 같은 이중 질문 금지 |
| **transductive reasoning (특정→특정, 잘못된 인과 연결)** | 아이에게 목표-계획-결과 인과를 스스로 짜라고 하지 말 것. 인과는 화자가 서술로 잇는다 |
| **animism(무생물이 살아있다고 봄) + artificialism** | 사물·자연·동물을 **행위자로 의인화한 질문이 오히려 자연스럽다**. "그 구름은 뭘 하고 싶었을까?" ✓ |
| **"왜?/어떻게?"를 스스로 던지며 배우지만, 남이 "왜?"라고 물으면 답을 못 하거나 시험당하는 느낌** ([PMC — Why/How Come accuracy](https://pmc.ncbi.nlm.nih.gov/articles/PMC9387754/)) | 4-6세에게 "왜 그랬을까?" 최소화. 대신 "무슨 일이 벌어졌을까?"(what) |

**wh-질문 습득 순서** (근거: [CST Academy — WH questions](https://cstacademy.com/resources/articles/the-power-of-wh-questions-building-essential-communication-skills-in-preschoolers/), [PMC 9387754](https://pmc.ncbi.nlm.nih.gov/articles/PMC9387754/)):
`무엇/누구/어디 (먼저 습득)` → `왜/어떻게/언제 (나중, 4세+부터 초보)`.
→ **4-6세 질문 어휘 = 무엇·누구·어디 중심. 왜·어떻게는 6-8세로.**

### 1.2 6-8세 = 구체적 조작기 진입 (7세 전후)
근거: [Simply Psychology — Concrete Operational](https://www.simplypsychology.org/concrete-operational.html), [Lumen — Concrete/Formal](https://content.one.lumenlearning.com/introductiontopsychology/chapter/9-2-3-learn-it-concrete-operational-stage/)

| 능력 | 함의 (질문 설계) |
|---|---|
| **탈중심화 → 두 차원 동시 처리 가능** | "여러 요소·아크 수준 콜백" 가능. 단서 2개를 엮는 질문 OK |
| **논리적 추론(구체 대상 한정) + 가역성·분류·서열화** | "왜 그랬을까?", 순서·원인 질문 가능 |
| **자기중심성 극복 → 자기 사고 성찰 시작(초기 메타인지)** | **가벼운 성찰**("주인공은 속으로 무슨 생각을 했을까?") 가능. 단 이야기 안 캐릭터 기준 |
| **여전히 추상·가정("what if")은 약함** | "만약 ~라면"은 **구체적 상황에 묶인** 가정만("만약 문이 안 열렸다면 ~는 어떻게 했을까?"). 순수 추상 금지 |

---

## 2. 회상·콜백: 나이별 경계 (사용자 문제제기 정면 답변)

> **사용자 질문:** "4-6세도 회상하면 더 몰입 아니냐?" → **맞다. 단 '회상의 형태'가 다르다. 무-단서 회상은 못 하지만, 단서가 이미 깔린 짧은 콜백은 오히려 몰입을 높인다.**

### 2.1 핵심 근거 — cued vs open recall
- 8세는 4·6세보다 자전적 사건을 더 잘 회상하고, 4·6세는 망각이 빠르다. 어린 아이의 회상은 **파편적**이다. ([PMC — Long-term autobiographical memory](https://pmc.ncbi.nlm.nih.gov/articles/PMC6697614/))
- **결정적:** 나이차는 **open-ended recall(스스로 떠올리기)**에서 크고, **단서·프롬프트로 지지된 recall에선 거의 사라진다.** ([PMC 6697614](https://pmc.ncbi.nlm.nih.gov/articles/PMC6697614/))
- 작업기억 용량: 2세 2-3개 → 6세 5-6개 아이템. ([Early Years TV — Memory Development](https://www.earlyyears.tv/memory-development-in-early-childhood/))

→ **설계 원칙: 4-6세에게 회상을 시키려면 edge가 단서를 먼저 깔아라(cue-first). 아이에게 "기억나?"라고 open으로 묻지 마라.**

### 2.2 나이별 회상 스펙트럼 (프롬프트에 그대로 넣을 표)

| | 허용 회상 | 방식 | 금지 |
|---|---|---|---|
| **4-6세 (Sprout)** | **직전~최근 구체 요소 1개**를 앞으로 잇기 | **cue-first**: 화자가 그 요소를 먼저 문장에 다시 등장시킨 뒤 → "그 ○○는 이제 어떻게 됐을까?" | ① 무-단서 회상("아까 뭐였지?") ② 여러 요소 동시 ③ 요소 간 비교 ④ 전체 흐름 소환 |
| **6-8세 (Strong)** | 여러 요소·**아크 수준 콜백**(초반 씨앗을 후반에 회수) + **가벼운 성찰** | open recall 가능("아까 만난 ○○ 기억나? 걔가 지금 왜 필요할까?") | 순수 추상 반추·현실 총정리 |
| **공통 (전 연령)** | — | — | **메타 회고 질문**("가장 ~했던 순간은?", "뭐가 제일 좋았어?") — §3 참조 |

**4-6세 cue-first 회상 예 (✓):**
- (앞서 아이가 "반짝이는 나비"를 말함) → "그 반짝이는 나비가 포포 앞에서 팔랑팔랑 날아올랐어. 나비는 포포를 어디로 데려갔을까?"
- (앞서 "노란 열쇠") → "포포 손엔 아까 그 노란 열쇠가 아직 쥐어져 있었어. 그 열쇠로 이번엔 뭘 열 수 있을까?"

**4-6세 금지 회상 (✗):**
- "아까 뭘 봤는지 기억나?" (무-단서 open recall — 파편적, 답 못 함)
- "지금까지 만난 친구들 중에 누가 제일 좋았어?" (다중 요소 + 비교 + 메타)

**6-8세 아크 콜백 예 (✓):**
- "처음에 숲에서 주운 은빛 씨앗, 기억나? 지금 이 순간에 그 씨앗이 왜 중요해졌을까?" (초반 씨앗 → 후반 회수, 체호프의 총)

---

## 3. 메타 회고 질문이 왜 이야기를 막는가 (발달 + 서사 두 관점)

> 대상: "가장 두근거렸던 순간은?", "오늘 뭐가 제일 좋았어?", "무엇을 배웠어?", "어떤 기분이었어?"

### 3.1 서사 관점 — **스토리를 앞으로 못 민다 (핵심)**
- 이 질문들은 아이를 **이야기 밖(현실·평가자 위치)으로 끌어낸다.** 답이 "요약·평가"라서 **다음 사건이 생성되지 않는다** → 20페이지 공동창작의 엔진이 멈춘다.
- 대조: narrative-primitive 질문("그 다음 무슨 일이 벌어졌을까?")은 새 사건을 만들어 스토리를 민다. 실측: **primitive 스캐폴드 응답률 90% vs 일반 정교화 질문 37%.** ([Colin, arXiv 2405.06495](https://arxiv.org/pdf/2405.06495); [Six Scaffolds, arXiv 2504.08670](https://arxiv.org/pdf/2504.08670))
- 감사에서 실측된 문제 6과 정확히 일치: `questions.ts:1132` Phase E가 "가장 두근거렸던 순간" Recall을 시켜 스토리를 못 밀었음.

### 3.2 발달 관점 — 4-6세엔 인지적으로도 불가
- "가장 ~한"은 **비교·서열화(seriation) + 다중 요소 동시 보유**를 요구 → 전조작기(탈중심화 전) 능력 밖. ([Concrete Operational](https://www.simplypsychology.org/concrete-operational.html): 서열화는 구체적 조작기 능력)
- "무엇을 배웠어?"는 **추상적 교훈 추출** → 전조작기·구체적 조작기 모두 약함(6-8세도 추상은 formal operational 이후).
- "왜/어떤 기분"의 메타 질문은 4-6세에게 **시험당하는 느낌**. ([Happily Family](https://www.happilyfamily.com/ask-your-child-questions-to-increase-connection-build-critical-thinking-skills-and-cope-with-feelings/): "why" 질문이 판단·시험처럼 느껴짐)

### 3.3 프롬프트 규칙 (전 연령 · Phase F 포함)
```
[전 연령 절대 금지 — 메타 회고]
❌ "가장 두근거렸던 순간은?" "제일 좋았던 게 뭐야?" "무엇을 배웠어?" "어떤 기분이었어?" "오늘 어땠어?"
   (이유: 이야기 밖으로 나가 요약·평가하게 함 → 스토리가 안 밀림)
✅ 대신 = 마지막 "행동/장면"을 묻기:
   Sprout: "마지막으로 ○○는 무엇을 했을까?" "집에 가는 길에 뭘 발견했을까?"
   Strong: "○○는 마지막으로 친구에게 무엇을 건넸을까?" "돌아가는 길, ○○의 손엔 무엇이 들려 있었을까?"
```
(이미 `getLastQuestionRules`·정적base에 유사 룰 존재 — 이 리서치가 발달 근거로 확정.)

---

## 4. 난이도·복잡도 진행 곡선 (Q1 → 마지막)

> 두 축을 동시에 진행: **(A) 인지 부하** (관찰→행동→선택/갈등), **(B) 회상 깊이** (0→1→아크).
> 근거: 서사 발달 단계 progression ([HandyHandouts — Narrative Stages](https://www.handyhandouts.com/Handout/350/narrative-stages), [JSLHR — Story Structure](https://files.eric.ed.gov/fulltext/ED613909.pdf)).

### 4.1 서사 산출 능력 (아이가 만들 수 있는 이야기 수준)
- **~4세**: descriptive/action sequence (장면·행동 나열, 인과 없음)
- **4-5세**: reactive sequence — "때문에/그래서" 초보 인과. 목표는 넣지만 **전체 목표를 명료화 못 함**
- **6-7세**: abbreviated episode — 주인공 목표는 언급하나 계획·달성 방법은 아직. **"진짜 내러티브"는 6-7세부터**
- **8-9세**: complete episode — 발단·목표·시도·결과 전부

→ **함의:** 아이에게 "목표·계획"을 스스로 짜라고 요구하지 말 것. 4-6세는 "장면·행동" 단위, 6-8세는 "목표·선택" 단위까지만. 계획/구조는 edge(화자)가 채운다.

### 4.2 Sprout (10문항) 난이도 곡선

| 구간 (비율) | Phase | 인지 부하 | 회상 깊이 | 질문 유형 |
|---|---|---|---|---|
| Q1-3 (도입 ~0.3) | A-B | **관찰·감각** (눈에 보이는 것) | 0 (회상 없음) | Wh-감각·발견("어떤 소리?"), Completion. 원인·이유 질문 금지 |
| Q4-6 (전개 ~0.6) | C | **행동** (직전 요소를 행동으로 잇기) | **1개 cue-first** | Open(좁은) + 짧은 Recall(직전 1개) |
| Q7-9 (갈등·해결 ~0.85) | D-E | **작은 곤란→즉시 해결 암시** | 1개 | Open. 무서운 분위기 금지. 선택은 아주 단순(A냐 B냐 수준, 힌트로) |
| Q10 (마무리) | F | **마지막 행동** | (화자 정리) | 마지막 행동 질문. 새 사건·메타 회고 금지 |

### 4.3 Strong (15문항) 난이도 곡선

| 구간 (비율) | Phase | 인지 부하 | 회상 깊이 | 질문 유형 |
|---|---|---|---|---|
| Q1-4 (도입 ~0.3) | A-B | 관찰 + 분위기 | 0 | Wh-감각, Open. 원인 질문 아직 이르게 |
| Q5-9 (전개 ~0.6) | C | 행동 + **가벼운 선택·감정 탐색** | **단서 1개 되살리기** | Open + Recall. "왜"·"어떻게" 도입 가능 |
| Q10-13 (갈등·절정 ~0.85) | D-E | **선택의 이유·결과** + 다중 단서 | **다중 요소·아크 콜백** | Open + 갈등 씨앗 + (후반) Distancing 1문장 |
| Q14-15 (마무리) | F | 마지막 행동/변화 + **가벼운 성찰** | 아크 정리 | 마지막 행동. Distancing 가능. 현실 총정리 금지 |

(4.2·4.3은 이미 `getSproutQuestionCadence`·`getStrongQuestionCadence`의 0.3/0.6/0.85 구간과 정합 — 이 리서치가 근거 + 회상 깊이 축을 추가.)

---

## 5. PEER + CROWD를 이 나이대에 적용하는 규칙

### 5.1 PEER (매 턴 구조)
근거: [Reading Rockets — Dialogic Reading](https://www.readingrockets.org/topics/early-literacy-development/articles/dialogic-reading-effective-way-read-aloud-young-children), [PEER/CROWD handout](https://connectmodules.dec-sped.org/wp-content/uploads/2019/04/DECHandout-6-4.pdf)

| P | 이 서비스 적용 |
|---|---|
| **Prompt** | 아이에게 던지는 질문 1개 (다음 사건 상상) |
| **Evaluate** | ⛔ **삭제** — 칭찬("멋져!")은 이미 라이브에서 제거됨(`showPraise` 삭제). 평가는 스토리를 끊음 |
| **Expand** | 아이 답을 그림책 산문으로 rewrite + 인과 신호어로 다음 장면 연결(edge 담당) |
| **Repeat** | 아이가 만든 핵심 단어를 다음 턴 첫머리에 자연스럽게 재등장(복붙 X, 재표현) = StoryMemory 콜백 |

→ **우리 서비스의 PEER = "Expand → Prompt" 2박자.** (E 삭제, R은 콜백으로 흡수.)

### 5.2 CROWD 유형별 난이도 순위 (결정적)
근거: [Reading Rockets](https://www.readingrockets.org/topics/early-literacy-development/articles/dialogic-reading-effective-way-read-aloud-young-children) — "Distancing·Recall은 Completion·Open·Wh보다 어렵다. distancing·recall 잦은 사용은 4-5세에 제한."

**쉬움 → 어려움: Completion · Wh(감각/발견) · Open < Recall < Distancing**

### 5.3 나이·Phase별 CROWD 게이팅 (프롬프트 매트릭스)

| CROWD | 4-6세 (Sprout) | 6-8세 (Strong) |
|---|---|---|
| **Completion** ("그래서 ○○했어. 그 다음엔?") | ✓ Phase A-B 주력 | ✓ 도입 |
| **Wh- 감각·발견** ("어떤 소리?/뭐가 숨어 있었을까?") | ✓ 전 구간 (표면 속성 색·모양·크기는 질문 X, 서술로만) | ✓ 전 구간 |
| **Open** ("무슨 일이 벌어졌을까?") | ✓ Phase C+ (좁은 개방형) | ✓ 전 구간 (넓은 개방형·만약에) |
| **Recall** | △ **cue-first 1개만**, Phase C+ | ✓ Phase C+ (아크 콜백) |
| **Distancing** ("너도 그런 적 있어?") | ⛔ **금지** (자기-이야기 연결은 탈중심화 필요) | △ Phase D/E/F 후반 **1문장만**, 연속 금지 |

(현재 `getCrowdSlotInstruction`·`getPeerCrowdResearchRules`와 정합. ⚠️ **정정 필요 지점 = §6.**)

### 5.4 "감각·발견" Wh를 표면 속성과 구분 (라이브 핵심 수정 반영)
- ✅ 감각·발견 Wh = "어떤 소리/냄새가 났을까?", "뭐가 숨어 있었을까?" → 이야기를 민다.
- ❌ 표면 속성 Wh = "무슨 색이야?", "얼마나 커?" → 답이 단답이고 스토리를 못 민다. **질문 X, 장면 서술로만.**
- (이미 라이브에서 "Wh-"를 "감각·발견"으로 재정의해 표면질문 22/24→0/24 실측 — 이 리서치가 그 결정을 발달 근거로 확정.)

---

## 6. 현재 프롬프트에서 **정정·강화**할 지점 (실행 항목)

발달 근거로 본 `questions.ts`의 조정 포인트:

1. **`getCrowdSlotInstruction` Phase E (`:1131-1132`)** — `"Recall — 지금까지 가장 두근거렸던 순간이나 선택"` → **메타 회고라 §3 위반.** 변경: `"Recall(cue-first) — 아이가 만든 요소 1개를 화자가 다시 등장시킨 뒤 그 요소의 다음을 묻기 (Sprout) / 아크 콜백 (Strong). '가장 ~한 순간' 금지."`
2. **`getPeerCrowdResearchRules` Phase E/F (`:245-250`)** — `"마무리 감정 정리"·"마무리 의미 반추"`가 메타 회고로 흐를 위험 → "마지막 **행동·장면**"으로 명확화. (`getLastQuestionRules`는 이미 잘 되어 있음 — E/F 슬롯도 맞출 것.)
3. **Sprout Recall (`:1116` "과거 전체 흐름 참조 금지")** — 방향은 맞으나 **"전체 금지"만 유지, "최근 1개 cue-first 콜백은 허용"을 명시적으로 추가** (spec §9와 동일). 현재는 "직전 1개"만 있고 cue-first(화자가 먼저 재등장) 지시가 없음 → §2.2 예시로 강화.
4. **"왜?" 질문 나이 게이팅** — 4-6세 `getQuestionPatternRules`(`:363` "왜 그럴까?" 권장 도입어에 포함) → **4-6세는 "왜"를 권장에서 빼거나 최소화**(§1.1 근거: 시험당하는 느낌·습득 늦음). 6-8세는 유지.
5. **난이도 회상 깊이 축 추가** — `getSproutQuestionCadence`/`getStrongQuestionCadence`는 인지 부하만 다룸. **회상 깊이(0→1→아크)를 cadence에 병기**(§4.2/4.3 표).
6. **Distancing Sprout 금지 재확인** — 이미 `:244` `"sprout은 Distancing 금지"` 정합. 유지.

> ⚠️ 이 6개는 **프롬프트 텍스트 변경**이라 gpt-4o caching 절대룰(#2) 확인 필요: 정적 base(`buildStaticQuestionSystemBase`) 수정 = 캐시 무효화. 회상/메타 규칙은 가급적 **동적부(`buildQuestionUserSupplements`·`getCrowdSlotInstruction`)** 에 넣어 캐시 보존(spec §4 방침과 동일).

---

## 7. 프롬프트에 바로 넣을 나이별 규칙 블록 (복붙용)

### 7.1 Sprout (4-6세) 질문 규칙
```
[4-6세 질문 원칙 — 발달 기반]
- 한 턴에 한 축만: 사물 OR 행동 OR 인물 중 하나. 이중 질문 금지("누가 있고 뭘 했을까?" ✗).
- 어휘: 무엇·누구·어디 중심. "왜?"·"어떻게?"는 쓰지 말 것(아이가 시험당한다고 느낌).
- 개방형은 "좁게": 답이 그림 한 장으로 떠오르는 것("뭐가 숨어 있었을까?" ✓ / "이 이야기의 의미는?" ✗).
- 감각·발견 Wh만: "어떤 소리/냄새가 났을까?" ✓. 표면 속성("무슨 색/얼마나 커?")은 질문 말고 장면 서술로.
- 회상은 cue-first 1개만: 화자가 아이가 만든 요소를 문장에 먼저 다시 등장시킨 뒤 → "그 ○○는 이제 어떻게 됐을까?". "아까 뭐였지?"식 무-단서 회상 금지. 여러 요소·비교 금지.
- 인과는 화자가 서술로 잇는다("~하니까/그러자/그 순간"). 아이에게 목표·계획을 짜라고 요구하지 말 것.
- 사물·자연·동물을 살아있는 행위자로 물어도 좋다("그 바람은 어디로 데려갔을까?").
- 금지(전 연령): 메타 회고("가장 ~한 순간/제일 좋았던 것/무엇을 배웠어/어떤 기분").
```

### 7.2 Strong (6-8세) 질문 규칙
```
[6-8세 질문 원칙 — 발달 기반]
- 한 턴에 두 축까지 엮어도 됨(단서 2개 연결 가능). 단 문장은 3개 이내.
- "왜?"·"어떻게?"·"만약 ~라면?" 가능 — 단 이야기 안 캐릭터 기준(아이 자신의 기분·현실 X), 그리고 "만약에"는 구체 상황에 묶기(순수 추상 ✗).
- 가벼운 성찰 가능: "주인공은 속으로 무슨 생각을 했을까?"(캐릭터 내면. 아이에게 "네 생각은?" ✗).
- 회상: 아크 콜백 가능 — 초반 요소(씨앗)를 후반에 회수해서 묻기(체호프의 총). open recall도 가능.
- Distancing("너도 그런 적 있어?")은 Phase D/E/F 후반에만, 한 턴 1문장, 연속 금지.
- 금지(전 연령): 메타 회고("가장 ~한 순간/제일 좋았던 것/무엇을 배웠어"). 마무리도 "마지막 행동/변화"로.
```

---

## 8. 근거 출처

**Dialogic Reading / PEER·CROWD**
- [Reading Rockets — Dialogic Reading](https://www.readingrockets.org/topics/early-literacy-development/articles/dialogic-reading-effective-way-read-aloud-young-children) (CROWD 난이도 순위, distancing/recall 4-5세 제한)
- [PEER Sequence & CROWD Prompts — DEC handout](https://connectmodules.dec-sped.org/wp-content/uploads/2019/04/DECHandout-6-4.pdf)
- [Iowa Reading Research Center — Dialogic Reading](https://irrc.education.uiowa.edu/blog/2017/01/dialogic-reading-having-conversation-about-books)

**Piaget 전조작기 / 구체적 조작기**
- [Simply Psychology — Preoperational](https://www.simplypsychology.org/preoperational.html) (animism, transductive, 탈중심화 결여)
- [Simply Psychology — Concrete Operational](https://www.simplypsychology.org/concrete-operational.html) (탈중심화, 서열화, 초기 메타인지)
- [Lumen — Preoperational Stage](https://courses.lumenlearning.com/suny-lifespandevelopment/chapter/piagets-preoperational-stage-of-cognitive-development/) (직관적 사고 4-7세, "왜/어떻게" 질문)

**기억·회상 (사용자 문제제기 근거)**
- [PMC — Long-term autobiographical memory across middle childhood](https://pmc.ncbi.nlm.nih.gov/articles/PMC6697614/) (8세 > 4·6세, cued recall에서 나이차 소멸)
- [Early Years TV — Memory Development](https://www.earlyyears.tv/memory-development-in-early-childhood/) (작업기억 6세 5-6 아이템)

**서사 발달 단계**
- [HandyHandouts — Narrative Stages](https://www.handyhandouts.com/Handout/350/narrative-stages) (descriptive→reactive→episode)
- [JSLHR — Age-Related Progressions in Story Structure](https://files.eric.ed.gov/fulltext/ED613909.pdf) (진짜 내러티브 6-7세부터)

**"왜" 질문·시험감 / 아동-AI 스캐폴딩**
- [PMC — Children's accuracy answering Why/How Come](https://pmc.ncbi.nlm.nih.gov/articles/PMC9387754/)
- [CST Academy — WH questions](https://cstacademy.com/resources/articles/the-power-of-wh-questions-building-essential-communication-skills-in-preschoolers/) (who/what/where → why/how/when 순서)
- [Happily Family — Questions to ask kids](https://www.happilyfamily.com/ask-your-child-questions-to-increase-connection-build-critical-thinking-skills-and-cope-with-feelings/) ("why"가 시험처럼 느껴짐)
- [Colin — Human-AI Co-Creation Storytelling (arXiv 2405.06495)](https://arxiv.org/pdf/2405.06495) (narrative-primitive 90% vs 일반 정교화 37%; 스캐폴딩 가볍게 = 아이 agency)
- [Six Scaffolds for Child-AI Interaction (arXiv 2504.08670)](https://arxiv.org/pdf/2504.08670) (preoperational=짧은 문장·리터럴 / concrete=복잡 서사·마일드 서스펜스)

**기존 repo 근거**
- `supabase/functions/_shared/prompts/questions.ts` (PHASE_INTENT 매트릭스, `getCrowdSlotInstruction`, `getSprout/StrongQuestionCadence`, `getLastQuestionRules`, `buildCreativeQuestionGuide`)
- `docs/superpowers/research/2026-07-02-dialogue-engine-audit.md` (실측 7문제, 특히 문제 6 회상질문·문제 7 난이도)
