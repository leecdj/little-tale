# 그림책 서사 크래프트: 20페이지 아크·페이지역할·페이싱 (2026-07-02)

> book-gen 재설계용 리서치. 담당 = **그림책 서사 크래프트**(아크·페이지역할·페이싱·클라이맥스). 감사(`2026-07-02-book-generation-audit.md`)의 구조필수 5문제(4 인과·9 페이지독립·10 복선·11 클라이맥스·15 페이지역할)를 **바로 outline 스키마·프롬프트에 넣을 원칙**으로 변환. 학술 나열 X, 실전 설계 O.
>
> **현행 대비 핵심 변화**: 기존 `arc5`는 막+beat+tension만 인코딩(pp.1-3/4-7/8-13/14-17/18-20). 이 리서치는 여기에 **20페이지 각각의 dramatic role + 인과링크 + hook + setup/payoff + 결말 3-4p 설계**를 얹어 outline이 아크를 *강제*하게 만든다.

---

## 0. 핵심 원칙 12줄 (요약)

1. **그림책 = 3막 = 도입 8p / 상승 8-12p / 해결 4-6p.** 20p는 표준 32p(≈14 usable spread) 축소판 — 비율 유지가 관건. [1][3][5]
2. **인사이팅 인시던트는 초반(≈p3-5)에.** "클라이맥스의 씨앗은 첫 페이지에 심는다" — 목표/문제는 늦어도 1막 안에 확정. [3][11]
3. **클라이맥스는 뒤쪽 75% 지점 = 20p 기준 p15-17.** 그 직전 "가장 어두운 순간(darkest-before-dawn)"에서 긴장 최대치. [5][11]
4. **"and then"이 아니라 "because of that".** Pixar Story Spine의 인과 체인 — 각 페이지는 앞 페이지의 *결과*여야 한다. [2]
5. **Rule of Three: 두 번 실패 → 세 번째 성공.** 상승부(2막)에 시도 3회를 배치, 매 시도마다 stakes↑. [4]
6. **페이지 넘김(page turn)은 무기.** 오른쪽 페이지(홀수, 넘기기 직전) 끝을 미완성 문장·질문·"그런데/그때"로 끊어 다음 장을 궁금하게. [3][5]
7. **긴장 곡선은 톱니가 아니라 상승 계단 + 급강하.** 상승부는 오르락내리락(작은 안도→더 큰 위기)하며 전체는 우상향, 클라이맥스 후 급격히 하강해 안정. [1][4][5]
8. **복선(Chekhov's Gun): 초반에 보인 것은 후반에 회수한다.** 아이가 만든 요소(mustInclude·signatureItem)를 1막에 심고 클라이맥스에서 해결의 열쇠로. [8][11]
9. **결말 = 교훈 진술 X, 감정 payoff O.** 인사이팅 인시던트가 던진 질문에 답하고, 주인공의 변화를 *행동*으로 보여준다. [7][12][13]
10. **Circle-back 결말: 첫 페이지 언어/장면을 되울리되 의미가 바뀌게.** 마지막 3-4p는 여운 — 새 일상 + 살짝 열린 미래. [13]
11. **감정선은 끊기면 안 된다.** 인접 페이지 감정은 연속·전환 근거가 있어야 (급전환 금지). tension은 계산값이 아니라 아크에 종속. [8][14]
12. **주인공 목표·성격이 전 페이지 관통.** "기억에 남는 캐릭터가 갈등을 만나 극복하고 변한다"가 story의 최소 정의 — 목표 없는 사건 나열은 story가 아니다. [7]

---

## 1. 20페이지 dramatic role 표 (4-6세 Sprout / 6-8세 Strong)

> 원리: 32p 그림책 3막 비율(setup 25% / rising 50% / resolution 25%)[1][5]을 20p에 매핑. 기존 `arc5`(1-3/4-7/8-13/14-17/18-20)와 정합 — **막은 유지하되 각 페이지에 명시적 role을 부여**. Sprout는 climax를 강조(더 짧은 setup, 더 명확한 단일 문제), Strong은 rising의 시도·감정 레이어를 늘림.

### 공통 골격 (both levels) — 페이지별 dramatic role

| p | role (dramatic function) | 아크 위치 | tension(목표) | 인과·hook 규칙 |
|---|---|---|---|---|
| 1 | **Opening / 일상 세계** (character+setting intro, "every day") | Act1 도입 | 2 | 세계관·주인공 성격 즉시. |
| 2 | **일상 + 결핍/욕구 씨앗** (want의 힌트 = climax 씨앗) | Act1 | 2-3 | p3 사건의 *동기*를 심는다. |
| 3 | **Inciting incident / 사건 발생** ("but one day") | Act1→2 경계 | 4 | 일상이 깨진다. p4 hook: "그런데…" |
| 4 | **Reaction + 목표 확정** (주인공이 뭘 원하는지 선언/결심) | Act2 진입 | 4-5 | *because* p3사건 → p4결심. |
| 5 | **첫 시도 / 첫 발걸음** (attempt 1) | Act2 상승 | 5 | 목표 향한 행동. hook. |
| 6 | **첫 장애물 / 작은 실패** (setback 1, "because of that") | Act2 | 5-6 | attempt1의 *결과*로 문제. |
| 7 | **동반자·조력자 or 새 정보** (변화·재정비) | Act2 | 6 | 실패를 딛고 방법 갱신. |
| 8 | **둘째 시도 (attempt 2, stakes↑)** | Act2 중반 | 6-7 | *because* p7 → 새 시도. hook. |
| 9 | **더 큰 장애물 / 실패 2** (복선 회수 준비) | Act2 | 7 | 실패가 더 아프다. |
| 10 | **딜레마·감정 저점 진입** (의심·두려움) | Act2 | 7-8 | 내면 흔들림, 성격 드러남. hook. |
| 11 | **결정적 시련 준비 / 마지막 재정비** | Act2→3 | 8 | 목표 재확인, 각오. |
| 12 | **가장 어두운 순간 (darkest-before-dawn)** | Act2 끝(≈60-65%) | 8-9 | 최대 위기·상실감. 강한 hook. |
| 13 | **전환점 / 깨달음의 실마리** (복선이 열쇠로 보임) | Act3 진입 | 9 | *because* p12 → 돌파구. |
| 14 | **클라이맥스 빌드업** (최후 시도 직전, 숨죽임) | Act3 | 9 | 미완성 문장 hook. |
| 15 | **CLIMAX — 결정적 행동/선택** (attempt 3 = 성공의 순간) | Act3 절정(≈75%) | **10** | 목표·문제·복선 전부 여기서 충돌. |
| 16 | **클라이맥스 여파 / 즉각 결과** | Act3 하강 | 7 | *because* p15 → 세계가 바뀜. |
| 17 | **문제 해결 확정 / 안도** | Act3 | 5 | 인사이팅 인시던트 질문에 답. |
| 18 | **변화한 주인공 (성장을 행동으로)** | Act5 해결 | 4 | 교훈 진술 금지, 행동으로 show. |
| 19 | **새 일상 (circle-back — p1을 되울림)** | 해결 | 3 | 첫 페이지 언어·장면 에코+새 의미. |
| 20 | **여운 / 살짝 열린 미래** ("and ever since then") | 코다 | 2 | 감정 payoff, 따뜻한 닫힘. |

### Sprout (4-6세, 10문항) — 조정

- **Climax 강조 + 단일 문제**: 시도는 **2회**(attempt 1·2)로 축소, 시련 겹겹이 쌓지 말고 하나의 명확한 곤란(분실·오해·길 잃음). 무서움/폭력 0.
- 저점(darkest)은 p12지만 **덜 어둡게**(잠깐 못 찾음/외로움 수준). 인과는 단순 1-step("because").
- role 매핑 요약: p1-3 도입 / p4-5 목표+시도1 / p6-8 실패→시도2 / p9-13 작은 저점→돌파 / **p14-16 climax(길게, 아이가 절정을 충분히 음미)** / p17-20 해결·성장·여운.
- 매 페이지 의성어 1+(기존 룰 유지). 문장 2-6문장.

### Strong (6-8세, 15문항) — 조정

- **시도 3회 풀(rule of three)** + 내적 갈등 레이어. 도덕/감정 딜레마 허용.
- rising부(p5-12)에 감정 전환 2-3회(자신감→좌절→각오). darkest(p12) 진짜 저점.
- role 매핑 요약: p1-3 도입 / p4-6 목표+시도1+실패 / p7-11 시도2·3+감정저하 / p12-13 darkest→전환 / **p14-16 climax** / p17-20 해결(도덕적 성찰을 행동으로)·성장·여운.
- 문장 3-7문장, 비유+의성어 조화.

> **구현 노트**: 위 role을 `PageOutline.pageRole` enum으로 인코딩(`opening|want_seed|inciting|goal|attempt1|setback1|ally|attempt2|setback2|dilemma|prep|darkest|turn|buildup|climax|aftermath|resolve|growth|circle_back|coda`). 검증 = climax role이 정확히 1개·p15±1에 있는지, inciting이 Act1 안에 있는지, attempt→setback 쌍이 존재하는지.

---

## 2. 아크 배치: Pixar Story Spine × 기승전결 × 3막 → 20p

세 프레임은 **같은 아크의 다른 라벨**. 20p 배치 정합:

| Story Spine [2] | 기승전결 | 3막 [1][5] | 20p 페이지 |
|---|---|---|---|
| Once upon a time / Every day | 기(起) | Act1 Setup | p1-2 |
| But one day (inciting) | 승(承) 시작 | Act1→2 | p3-4 |
| Because of that ×N (attempts) | 승(承) | Act2 Rising | p5-12 |
| Until finally (climax) | 전(轉) | Act3 climax | p13-16 |
| And ever since then (new normal) | 결(結) | Act3 Resolution | p17-20 |

- **"Every day"(p1-2)는 대비의 기준선** — 여기서 세운 일상이 있어야 p3 변화가 사건으로 느껴진다. [2]
- **"Because of that"가 핵심**: 각 상승 페이지는 접속이 "그리고(and then)"가 아니라 "그래서(because of that)"로 이어져야 인과 아크가 산다. → 감사 #4(사건 우연) 직접 해결. [2]
- **클라이맥스 위치 = 60-75% 이후**: 32p에서 climax는 pp.26-31, 즉 뒤 20-25%에 배치. 20p 환산 = **p15-16(±1)**. 너무 이르면 뒤가 늘어지고, 너무 늦으면 해결이 급하다. [5][11]
- **darkest-before-dawn(≈75% 지점, 여기선 climax 직전 p12)**: 시각적으로도 가장 어둡게, stakes 최대. 여기서 튀어올라 climax로. [5]

---

## 3. 페이지 간 인과·전환 규칙 (감사 #4·#9)

**규칙 A — 인과 링크(causalLink) 필수**: 모든 p(≥4)는 직전 사건의 결과·반응이어야 한다. outline 각 페이지에 `causalLink: "p{n-1}의 X 때문에 → 이 페이지의 Y"` 필드. 검증: 접속 논리가 "그래서/그 때문에/그러자"로 성립하는지. "그리고 다음 날…" 식 병렬은 fail.

**규칙 B — page-turn hook(홀수 페이지 끝)**: 오른쪽 페이지 = 넘기기 직전 = 서스펜스 지점. hook 페이지 끝 문장은 [3][5]:
- 미완성 문장/생략(…): "루비는 문을 조심조심 열었어요…"
- 질문: "그건 무엇이었을까요?"
- 전환 접속: "그런데", "그때", "하지만", "바로 그 순간"
- ❌ 완결된 정보로 끝내 궁금증 소멸시키면 fail.
- (기존 `nextPageHook`/`hookPatterns` 재사용 — 단 **짝수→홀수 페이지 재정의** 검토: 물리 페이지 배치상 넘김 유발은 홀수 페이지 끝. 현행 "짝수 페이지 권장"은 spread 기준 논리이므로 배치 규약을 하나로 통일할 것.)

**규칙 C — 감정 연속성(감사 #8)**: 인접 페이지 감정이 급변하면(예: 공포→환희) 중간 전환 근거가 있어야. `enrichOutline`의 감정→tension 자동계산을 **아크에 종속**시키고(role별 tension 목표 = 위 표), 위반 시 validateEmotionContinuity가 flag.

---

## 4. 페이싱·긴장 곡선 (감사 검증 부재)

목표 곡선(위 표 tension 열) = **계단식 우상향 + 클라이맥스 스파이크 + 급강하**:

```
tension 10 |                              ●(p15 CLIMAX)
         8 |                    ●(p12)  ●(p13,14)
         6 |          ●   ●(p8)      ●(p16)
         4 |    ●(p3)  (p6)              ●(p17)
         2 | ●●(p1,2)                        ●(p18)
           |                                    ●●(p19,20)
           +--------------------------------------------
             1  3  5  7  9  11 13 15 17 19  (page)
```

- **상승부는 단조 상승이 아니다**: 작은 성공(안도, tension↓) 뒤 더 큰 실패(tension↑↑)로 톱니를 그리되 **평균은 우상향**. 각 시도는 "조금 나아지거나 조금 나빠지거나" — 어느 쪽이든 전진. [1][5]
- **Rule of Three가 곡선을 만든다**: attempt1 실패(p6, t6) → attempt2 실패(p8-9, t7) → darkest(p12, t9) → attempt3 성공=climax(p15, t10). 매 실패마다 stakes 한 칸↑. [4]
- **클라이맥스 후 급강하**: p15(10)→p16(7)→p17(5)→p18(4) — 안도의 하강이 길면 늘어짐, 너무 급하면 카타르시스 부족. 3-4p로 착지. [5]
- **검증(validatePacing)**: (a) 최고점이 정확히 climax role(p15±1)인지, (b) climax 전 최소 1회 저점(darkest, t≥8), (c) climax 후 단조 감소, (d) p1-2가 낮은 baseline(t≤3). 위반 시 repair.

---

## 5. 복선(setup) ↔ 회수(payoff) (감사 #10)

- **원칙(Chekhov's Gun)**: 초반에 눈에 띄게 보여준 요소는 반드시 후반에 쓰인다. 안 쓸 거면 안 보여준다. [8][11]
- **아이 입력을 복선으로**: `mustInclude`·`signatureItem`·아이가 만든 object/장소를 **1막(p1-3)에 심고**, 그중 최소 1개를 **클라이맥스(p13-16)에서 해결의 열쇠로 회수**. → 감사 #5(아이입력=뼈대)+#10 동시 해결.
  - 예: p2에 "빨간 목도리"(signatureItem) 도입 → p15 절벽에서 목도리를 밧줄처럼 던져 친구를 구함.
- **스키마**: `PageOutline.foreshadowing?: { setupPage, payoffPage, element }`. 검증(validateForeshadowing): setup이 있으면 payoff가 존재하고 payoffPage > setupPage이며 payoff가 climax±2 안에 있는지. 고립된 setup(회수 없음) = flag.
- **conflictSeed 회수 정교화(감사 #4)**: 현행 "마지막 1/3에 토큰 등장" crude 매치 → "conflictSeed가 climax role 페이지에서 *해결*되는가"로 강화(존재가 아니라 resolution 확인).

---

## 6. 결말 설계 (마지막 3-4p, p17-20) (감사 #12)

**금지**: "용기가 중요하다는 걸 배웠어요" 류 교훈 진술·설교. [7][12][13]

**p17 — 문제 해결 확정**: 인사이팅 인시던트(p3)가 던진 질문에 답한다. climax의 결과로 세계가 안정. "because of that" 마지막 고리.

**p18 — 변화를 행동으로(show, don't tell)**: 주인공이 *달라진 행동*을 한다. "김이 이제 나눔이 소중함을 깨달았어요"(X) → "김이 동생에게 먼저 빵을 반으로 갈라 건넸어요"(O). 성장은 진술이 아니라 장면. [7][13]

**p19 — Circle-back**: 첫 페이지의 언어·장면·장소로 돌아오되 **의미가 바뀐다**. p1이 "매일 같은 길을 혼자 걸었어요"였다면 p19는 "매일 같은 길을, 이제는 친구와 나란히 걸었어요". 아이가 "연결"을 스스로 발견 → 독자 정체성 강화. [13]

**p20 — 여운 + 살짝 열린 미래**: "and ever since then". 완전히 닫지 말고 상상 여지 한 방울("그리고 내일은 또 어떤 길이 기다릴까요?"). 감정 payoff로 닫는다. [2][13]

> Sprout는 circle-back을 더 구체적·시각적으로(같은 사물이 다시 등장). Strong은 의미 전복을 조금 더 미묘하게 허용.

---

## 7. 시중 명작 구조 참고 (한국)

- **《구름빵》(백희나)**: 결핍/욕구(엄마가 아빠 걱정) → 상상적 해결(구름빵으로 날아 아빠에게 전달)의 **욕망 형성→충족** 아크. 아이의 상상이 현실 문제(아빠 아침 못 먹음)를 푸는 payoff 구조. 초반 "구름을 손에 넣음"이 climax(하늘을 날아 전달)의 씨앗. → **초반 획득물이 후반 해결의 열쇠**(§5 복선) 사례. [KCI 욕망형성 분석][나무위키]
- **《강아지똥》(권정생)**: "나는 쓸모없다"는 자기부정(결핍) → 민들레를 만나 거름이 됨(성장) → **자기 존재 가치를 행동(희생)으로 증명**하는 결말. 교훈 진술 없이 *행동*으로 주제 전달 = §6 원칙의 교과서. climax=비 오는 밤 스스로 녹아 민들레 뿌리로. [나무위키][위키백과]
- 공통: 둘 다 **주인공의 want/lack이 초반에 서고**, 그것이 climax에서 *행동으로* 해소되며, 결말이 설교가 아니라 감정·이미지로 닫힌다. (《달님 안녕》은 반복·리듬형 유아 그림책 — 아크보다 패턴/부름-응답 구조라 Sprout 리듬 참고용.)

---

## 8. outline 스키마·프롬프트 반영 요약 (바로 쓰는 형태)

**PageOutline 신규/강화 필드** (감사 §4와 정합):
- `pageRole`: §1 enum 20종 — 검증으로 climax 위치·attempt/setback 쌍·inciting 위치 강제.
- `causalLink`: "p{n-1} X 때문에 → Y" (§3-A). 검증 validateCausality.
- `hook`(홀수 페이지 끝): §3-B 4유형. `nextPageHook` 재정의.
- `foreshadowing{setupPage,payoffPage,element}`: §5. validateForeshadowing.
- `tensionTarget`: §4 곡선값(role에서 파생). validatePacing이 실제 곡선 대조.
- `thematicElement`·theme 관통(감사 #6와 함께).

**프롬프트(summary.ts / structureBlock.ts) 반영**:
- Act1 안에 protagonistGoal 명시 강제(감사 #2).
- "because of that ≠ and then" 인과 룰 명시(§2·§3).
- Rule of Three 시도 배치 지시(Strong 3회 / Sprout 2회, §1·§4).
- 클라이맥스 = p15±1, darkest 직전 배치 지시(§2·§4).
- 결말 p17-20 = 교훈 진술 금지 + circle-back + 행동으로 show(§6).
- 복선: 아이 입력(mustInclude·signatureItem) 1막에 심고 climax에서 회수(§5).

---

## 근거 (출처)

- [1] Katie Davis, *Three-Act Structure for Picture Books* — setup/rising/resolution 비율, Act2 escalation. https://katiedavis.com/blog/craft-and-writing/three-act-structure-for-picture-books-yes-it-exists/
- [2] Kenn Adams / Pixar **Story Spine** (Once upon a time…because of that…until finally) — StoryPrompt/Aerogramme. https://www.storyprompt.com/blog/the-story-spine-also-known-as-pixars-story-structure , https://www.aerogrammestudio.com/2013/03/22/the-story-spine-pixars-4th-rule-of-storytelling/
- [3] Children's Publishing Academy, *Mastering the 32-Page Format* — front matter 차감, 페이지 넘김 서스펜스. https://childrenspublishingacademy.com/mastering-the-32-page-format-you-need-to-get-your-childrens-picture-book-published/
- [4] Emma Walton Hamilton / Tara Lazar, **Rule of Three** — 두 번 실패→세 번째 성공, stakes escalation. https://emmawaltonhamilton.com/blog/the-rule-of-3-in-picture-books-when-why-how-to-use-it/ , https://taralazar.com/2014/01/09/the-rule-of-threes-in-picture-books/
- [5] Rebecca Grabill, *Construct a Picture Book in Three Acts* — 16-spread 그리드, darkest-before-dawn ≈75%. https://www.rebeccagrabill.com/blog/2016/12/26/how-to-construct-a-picture-book-in-three-acts
- [7] Katie Davis, *Teach a Lesson Without Lecturing* + Darcy Pattison, *Messages/Morals* — story>lesson, 캐릭터 변화. https://katiedavis.com/blog/writing-craft/how-to-write-picture-books-that-teach-a-lesson-without-lecturing/
- [8] David Farland, *Foreshadowing in Writing* — Chekhov's Gun, setup↔payoff. https://mystorydoctor.com/foreshadowing_in_writing/
- [11] Darcy Pattison, *Check Your Picture Book's Story Arc* + StoryFlint climax — inciting≤p9, climax가 inciting을 payoff. https://www.darcypattison.com/writing/picture-books/check-your-picture-books-story-arc/ , https://www.storyflint.com/blog/climax
- [12] Words&Pictures / [13] KidLit Craft, *Endings that Circle Back* — 감정>교훈, circle-back·bookend, 첫 페이지 에코+새 의미. https://www.kidlitcraft.com/craft-articles/picture-book-endings-that-circle-back
- [14] Book-Editing Associates, *Narrative Structure in Children's Books* — 감정선·연속성. https://www.book-editing.com/narrative-structure-childrens-books-parts-narrative/
- 명작: 구름빵 KCI 욕망형성 분석(ART001801764)·나무위키 / 강아지똥 나무위키·위키백과.

*방법: WebSearch 6건 + WebFetch 2건(Grabill 페이지 그리드·KidLit 결말). 기존 코드 대조: `constants.ts` arc5·hookPatterns·twistPatterns, `pipelineTypes.ts` PageContext, `outlineComposer.ts` emotionToTension/enrichOutline20.*
