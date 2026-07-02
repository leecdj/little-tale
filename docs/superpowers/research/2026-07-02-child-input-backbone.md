# 아이 입력 = 이야기 뼈대 (AI=편집자 모델) + 테마 관통 — 재설계 리서치 (2026-07-02)

> 담당: 아이 답 10-15개가 **이야기의 뼈대**가 되게 하는 구조 + 6테마가 20페이지를 관통하게. 감사(`2026-07-02-book-generation-audit.md`)의 #5(아이입력 중심 아님)·#16(활용률 낮음)·#17(아이 만든 느낌 없음)·#6(테마 미관통)·#18(중심축 없음) 근본 처방. book-gen 재설계 spec 토대.

## 0. 코어 프레임 — "빈칸 메우는 작가"가 아니라 "재료 잇는 편집자"

발달심리(Vygotsky 사회구성주의)에서 성인의 역할은 **비계(scaffolding)** — 아이 혼자 못 만드는 구조를 대신 세워주되 **의미·재료는 아이 것**. dialogic reading이 정확히 이 모델: 어른은 열린 질문·구조로 유도하고 아이가 의미를 구성한다 [Reading Rockets, Wiley BJET 2025]. 개인화 그림책이 실패하는 지점은 "**generic 템플릿에 이름만 붙인 것**" — 아이가 자기 이야기의 주인공이 아니라 "남의 이야기에 들른 손님"처럼 느낀다 [Magical Children's Book]. Little Tale의 차별점(공동저자 경험)이 성립하려면 **아이 재료가 플롯을 결정**해야지, LLM 상상이 플롯을 결정하고 아이 재료가 장식으로 얹혀선 안 된다.

→ 설계 원칙: **아이 답 = 뼈대(구조를 결정), LLM = 관절(그 뼈대를 문장·인과·페이싱으로 잇는 편집자).** 현 파이프라인은 반대에 가깝다(LLM이 outline 결정, mustInclude만 존재검사).

## 1. 아이 답 → 스토리 뼈대 매핑 (추출 규칙)

Kenn Adams/Pixar **Story Spine**의 핵심은 3요소를 명시로 뽑는 것: **Desire(주인공이 원하는 것)·Disruption(일상을 깨는 사건)·Change(배운 것/된 것)** [storyprompt.com, Khan Academy Pixar-in-a-Box]. 이게 그대로 매핑 규칙이 된다. 아이 답 10-15개를 **역할(role)로 태깅**해 뼈대 슬롯에 배정한다(현재는 없음 — analyze가 요소를 flat 리스트로만 추출):

| 뼈대 슬롯 | 어느 답에서 오나 (추출 규칙) | Story Spine |
|---|---|---|
| **GOAL(원함)** | 주인공이 "하고 싶다/가고 싶다/찾고 싶다"류 답 = `dream`/`protagonistGoal`. Phase A-B 답 우선 | Desire |
| **SETUP(일상·세계)** | 첫 장소·동행 인물·주인공 성격 = Phase A `locations[0]`+`sideCharacters` | "Every day" |
| **INCITING(발단)** | 새 발견·처음 만난 것 = Phase B 답(`objects`·새 인물) | "Until one day" |
| **CONFLICT(갈등)** | 문제·곤란·오해·부족 = `conflictSeed`. Phase C-D 답 | "Because of that" 체인의 압력 |
| **ATTEMPTS(시도 3회)** | Phase C-D의 행동 답들(`actions`) = 시도/실패/재시도. 그림책 **Rule of 3**(3번 시도 후 해결) [Journey to Kidlit] | "Because of that" ×3 |
| **CLIMAX(절정)** | 가장 큰 결정·대결 = Phase D 마지막 | "Until finally" |
| **PAYOFF/RESOLUTION** | 갈등이 풀린 방식 = 주인공 **본인이** 해결(교육적 원칙: 남이 대신 X) [Journey to Kidlit] | "And ever since then" |
| **CODA(여운)** | 마지막 행동·장면 = Phase F 답 | 결말 이미지 |

**핵심 규칙**: (a) GOAL은 반드시 Act1(p1-4)에 **명시 선언**되고, (b) 모든 사건은 앞 사건의 **결과("because of that")**여야 하며 단순 나열("and then")이면 실패 — 이게 감사 #4(우연·인과 없음)의 정확한 처방이다 [aerogrammestudio, storytellingdb]. (c) GOAL↔PAYOFF는 한 쌍(원한 것이 climax에서 회수). 이 매핑을 **factPack에 인코딩**(현재 protagonistGoal/conflictSeed는 있으나 SETUP/INCITING/ATTEMPTS/PAYOFF 슬롯이 없음)하고, **outline20 각 페이지에 `pageRole`(위 슬롯) + `causalLink`(앞 페이지 대비 왜) 필드를 강제**해야 한다.

## 2. 활용률 극대화 (아이 요소 전부 등장 + 측정·강제)

현재: `mustInclude[5]`만 commitment로 존재검사, `objects/locations/sideChar특성/personality`는 프롬프트에 흘려보내고 검증 0 → 실측 ~30% 활용. 개인화 실패의 정확한 형태다.

- **재료 인벤토리 화** — analyze가 뽑은 모든 요소(locations·objects·actions·sideChars·personality)를 flat 리스트가 아니라 **각각 "어느 페이지에 등장(assigned pages)"이 배정된 대장(registry)**으로 만든다. commitmentRegistry를 mustInclude 5개→**전체 아이 원본 요소**로 확장.
- **활용률 측정** — `measureDetailUtilization(childElements, pages)` = 등장한 요소 / 전체 요소. 임계값(예: 핵심 80%+, 전체 60%+) 미달 시 repair 게이트 합류(현 mergeByScore 인프라 재사용). 감사 #16의 "미측정" 해소.
- **아이 어휘 보존** — 존재검사를 정규화 토큰매치(현 `commitmentRegistry.normalize`)로만 하면 LLM이 동의어로 바꿔치기해도 통과 → **아이가 쓴 원어(raw span)** 를 최소 1회 그대로/근접 보존하는지 별도 체크(소유감의 실체). 단 4-6세 답은 문장이 안 되므로 rewrite는 허용하되 **명사·고유 아이디어는 보존**.
- **YAGNI 주의** — 20p에 요소 과밀 금지. 요소가 많으면 우선순위(mustInclude>기타)로 배정, 남는 건 버려도 됨(모두 넣기 > 억지로 다 넣기 아님).

## 3. "우리 아이가 만들었다" 소유감 (공동저작 심리)

- 소유감의 심리 = 아이가 "자기 이야기의 **주인공(hero)**, 손님이 아님"을 느낄 때 책이 "외부 물건→개인 보물"이 된다 [Magical Children's Book]. authorial agency 연구: 아이 **자기 어휘**를 많이 쓸수록 아이가 자신을 창의적 작가로 인식 [Bing Nursery/Stanford, tandfonline authorial agency].
- 설계 레버 3개: (1) **아이 아이디어 = 플롯의 인과 동력**(장식 아님 — §1의 GOAL/CONFLICT가 아이 답에서 옴), (2) **아이 원어 보존**(§2), (3) **아이 선택의 가시적 결과** — 아이가 고른 사물/인물이 climax에서 **결정적 역할**을 하면(체호프의 총 회수) "내가 정한 게 이야기를 바꿨다"는 소유감이 극대화. commitmentRegistry의 conflictSeed 회수를 **아이 요소 회수**로 일반화.
- 부모 관점 벤치마크(메모리 `judge-from-user-perspective`): 부모가 완성본 읽고 "우리 애가 말한 그 [파란 꽃/여우친구]이 진짜 이야기 흐름을 만들었네"를 짚을 수 있어야 한다 = 활용률·회수·원어보존이 함께 만족될 때만.

## 4. 테마 관통 (배경 아닌 관통)

theme의 실체 = **주인공이 믿는 거짓(Lie)을 이야기가 반박하며 도달하는 진실** = theme은 사건마다 재확인되어야지 배경이 아니다 [helpingwritersbecomeauthors, thelittlebookish want/need]. 현 문제(#6): theme이 프롬프트에만·PageOutline에 필드 없음 → 재사용/드리프트.

- **`themePalette.ts` 재사용** — 이미 6테마 소재+판타지정책이 있다. 이걸 **페이지별 앵커**로: 각 페이지 outline에 `thematicElement`(그 페이지가 테마를 어떻게 발현하는지, 팔레트 소재 기반) 필드 추가. family면 "마법의 문"으로 드리프트 금지(fantasy:"none") — 팔레트가 이미 강제.
- **테마 = want/need 축** — 6테마를 단순 소재가 아니라 **아이 성장 곡선**으로 인코딩(예: growth=혼자 못하던 걸 해냄, friendship=오해→화해). GOAL(want)과 theme(need)을 factPack에서 연결하고 climax에서 need가 want를 이긴다.
- **페이지별 테마 발현 검증** — `validateThematicCoherence`: 각 Act가 테마 소재/성장축과 정합한지. 배경만 테마이고 사건은 딴 세계면 fail.

## 5. 캐릭터 성격 arc (personality 일관 + 성장)

- 현재 `personality`는 sideCharacter에만 optional 필드로 있고 **주인공 personality가 outline·검증에 안 쓰임**(#7·#17). factPack에 **protagonist personality** 명시 추가 + 각 페이지에서 그 성격이 **행동으로** 드러나게(show-don't-tell, 기존 lessonValidator와 정합).
- **성격 → arc**: 아이가 정한 성격이 **출발점**이고, 갈등을 겪으며 **want→need로 변화**(positive change arc: 거짓 믿음→진실) [nancycwalker, dabblewriter]. 단 4-6세(Sprout)는 미묘한 내적변화보다 **작은 행동 변화**로, 6-8세(Strong)는 감정/도덕적 성장으로 차등(CLAUDE.md 인지단계 분기 존중).
- **abilityArc 재활용** — storyBible에 이미 `abilityArc{discovery/practice/mastery}`가 정의만 됨(감사 유실#5, outline 미강제). 성격 arc와 통합해 3단계를 outline 페이지에 **강제 배치**(Act2 discovery / Act3 practice / Act4 mastery)하면 성장이 페이지로 드러남.

---

## 핵심 원칙 (12줄 이내)

1. **뼈대는 아이·관절은 LLM** — 아이 답이 GOAL/CONFLICT/PAYOFF를 결정, LLM은 잇기만(편집자). 반대면 "generic+이름" 실패.
2. **Story Spine 3요소 강제 추출** — Desire/Disruption/Change를 아이 답에서 명시 슬롯으로 뽑아 factPack에 인코딩.
3. **역할 태깅** — 답을 GOAL/SETUP/INCITING/CONFLICT/ATTEMPTS/CLIMAX/PAYOFF/CODA 슬롯에 배정(현 flat 리스트→구조).
4. **인과("because of that")** — 모든 사건은 앞 사건의 결과. `pageRole`+`causalLink` 필드로 강제, 단순 나열이면 fail(#4 처방).
5. **GOAL은 Act1 명시 선언, PAYOFF와 한 쌍** — 원한 것이 climax에서 회수(주인공 본인이 해결).
6. **활용률 측정·강제** — mustInclude 5개→전체 아이 요소 registry로 확장, `measureDetailUtilization` 임계값 미달 시 repair.
7. **아이 원어 보존** — 동의어 바꿔치기 통과 방지, 명사·아이디어 원본 최소1회 보존(소유감 실체).
8. **아이 선택의 결정적 결과** — 아이가 고른 요소가 climax에서 역할(체호프의 총) → "내가 이야기를 바꿨다".
9. **theme = want vs need 축** — 배경 아닌 성장곡선, GOAL(want)↔theme(need) 연결, climax에서 need 승.
10. **페이지별 테마 발현** — `thematicElement` 필드 + themePalette 앵커 재사용, `validateThematicCoherence`로 드리프트 차단.
11. **주인공 personality를 factPack에 + 행동으로** — 성격 일관 + abilityArc(discovery/practice/mastery) 페이지 강제 배치로 성장.
12. **연령 차등** — Sprout=작은 행동변화·단순 인과, Strong=감정/도덕 성장(인지단계 분기 존중, 검증도 양쪽).

> 구조 변경 blast radius: PageOutline/factPack 스키마 확장은 storyAnalyzer→summary.ts(생성)→outlineComposer(enrich/validate)→commitmentRegistry→generate-story-pages를 관통(one-way door). spec 단계에서 design-reviewer 필수(감사 §6 권고와 정합).

## 근거 (출처)
- 공동저작/아이 어휘 보존: [Two Writing Teachers](https://twowritingteachers.org/2021/05/14/rothman/), [Bing Nursery School/Stanford](https://bingschool.stanford.edu/news/collaborative-storytelling-children-honoring-voice-child), [authorial agency (tandfonline)](https://www.tandfonline.com/doi/full/10.1080/19463014.2024.2360417)
- 개인화 그림책 소유감/실패: [Magical Children's Book — personalized vs standard](https://magicalchildrensbook.com/blog/personalized-vs-standard-childrens-book), [Scientific American — power & limits](https://www.scientificamerican.com/article/the-educational-power-mdash-and-the-limits-mdash-of-personalized-children-rsquo-s-books/)
- Story Spine/인과/Rule of 3: [Story Spine (storyprompt)](https://www.storyprompt.com/blog/the-story-spine-also-known-as-pixars-story-structure), [Khan Academy Pixar-in-a-Box beats](https://www.khanacademy.org/humanities/hass-storytelling/storytelling-pixar-in-a-box/ah-piab-story-structure/a/activity-1-struc), [because-of-that 인과 (aerogrammestudio)](https://www.aerogrammestudio.com/2013/06/05/back-to-the-story-spine/), [storytellingdb Story Spine](https://storytellingdb.com/story-spine/), [picture book plot / child solves problem (Journey to Kidlit)](https://journeytokidlit.com/picture-book-plot-structure-step-by-step-breakdown/)
- 캐릭터 arc/want vs need/theme=Lie: [Helping Writers — want vs need](https://www.helpingwritersbecomeauthors.com/your-characters-inner-conflict-want-vs-want/), [The Lie your character believes](https://alamrafiul.com/blogs/lie-your-character-believes/), [Nancy C Walker — positive change arc](https://nancycwalker.com/positive-change-character-arcs-and-how-to-use-one/)
- 비계/dialogic reading(어른=조력자): [Reading Rockets](https://www.readingrockets.org/topics/early-literacy-development/articles/dialogic-reading-effective-way-read-aloud-young-children), [Wiley BJET 2025 parent vs AI dialogic](https://bera-journals.onlinelibrary.wiley.com/doi/10.1111/bjet.13615)
- 코드 근거: storyAnalyzer.ts(StoryAnalysis 12필드), summary.ts:146-384(factPack: protagonistGoal/keyCharacters[role/trait]/conflictSeed/mustInclude/childPreferences, outline20에 pageRole/theme/causal 필드 없음), outlineComposer.ts:151-243(beat/act/hook만 enrich), commitmentRegistry.ts(mustInclude+conflictSeed 토큰매치만), themePalette.ts(6테마 소재+판타지정책), pipelineTypes.ts:110-151(PageContext/StoryAnalysis).
