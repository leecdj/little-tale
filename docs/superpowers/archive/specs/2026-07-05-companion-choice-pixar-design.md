# Companion 선택-기반 Pixar 게임 (커밋 C) — Design

**Goal:** companion 대화(Sprout)를 자유입력 없는 **선택-only Pixar 게임**으로 재설계 — 레일로드·부정무시·반복·평평한 아크·힌트 부실을 **구조**로 원천 차단하고, 아이가 게임처럼 몰입하게 한다.

**결정 근거:** ADR-0002(proposed, supersedes 0001). 3회 실측 실패(트럼프·코코·별이) + product-strategist + design-reviewer 수렴 = **자유입력이 4-6세 companion의 천장.**

**Scope:** Sprout only, flag-gated(`COMPANION_CHAT`). OFF **byte-동일**(Strong은 D4 참조 — flag ON은 companionChat.ts 경유). gpt-4o 유지(캐싱, 절대룰 #2). Strong 3선택은 후속 spec.

---

## design-reviewer 반영 (v1.1) — 확정 계약·리스크 해소

design-reviewer(2026-07-05)가 검증한 위험을 반영해 아래를 **확정**한다. 아래와 본문이 충돌하면 **이 절이 우선.**

**D1 [Blocker→해소] 응답 계약 = 배열을 별 필드로.** story-questions가 프론트에 반환:
```jsonc
{
  "question": "문장1 문장2 질문",           // join — book-gen·legacy·stripChoiceLines용
  "sayBubbles": ["문장1","문장2","질문"],    // 배열 — TTS 버블별·reveal용 (companionNative만)
  "hints": [{ "display":"🪢 밧줄 던져 끌기", "value":"밧줄을 던져 끌어당기기" }, {…}],
  "hintType": "direction"
}
```
- LLM 출력 = `{say:string[], choices:[{display,value}], hintType}`. story-questions가 `question=say.join(" ")`, `sayBubbles=say`로 변환.
- `sayBubbles`·`hints`는 **companionNative에서만 채워지는 additive 필드** → flag OFF/비-companion이면 부재 → 프론트 SR-1 가드가 기존 경로 폴백(= 롤백 자동, D6·D9).

**D2 [Blocker→해소] display/value 프론트 배선 = 신규 작업("book-gen 무변경"은 backend 한정).** `StoryStudio.tsx:399 branchHintOptions: string[]` → **`{display,value}[]`로 타입 변경**, 렌더(1837·1847)=`display`, 클릭(1831·1841)=`handleSendMessage(value)`. 이 배선이 있어야 이모지 없는 `value`가 answers→book-gen에 흐른다. **backend book-gen 로직 무변경은 맞으나 frontend value 배선은 필수 신규.**

**D3 [High→해소] 검증 계약.** content 검증(3인칭·메타·문장수)은 `question`(join)에 **현행 그대로 적용**(isThirdPersonSubject·countOutputSentences 재사용 — 3인칭 회귀 방지 유지) + **배열 shape 검증 추가**(마지막 원소=물음표 질문, 원소 2-3). 프록시 회피 명분으로 3인칭 검증 삭제 금지.

**D4 [High→해소] companionQuestion.ts 제거 = 테스트 동시 수정 + Strong 무영향 명시.** 제거 심볼(themeBackgrounds·companionQuestionShape·honor-override·anti-repetition 등)은 **companion-native(Sprout) 전용**(story-questions:197, companion 밖 소비처 0 확인). `companionQuestion.test.ts` 해당 테스트도 **동시 삭제/이관**(안 하면 npm test CI 블록). **Strong+flag ON 경로 = `companionChat.ts`(buildCompanionGuide/companionBlock, story-questions:188), 이번 변경 대상 아님 = 무변경.** byte-동일 판정: OFF 확실 / Strong+flagON은 companionChat.ts 미변경으로 유지. **가드 테스트: `COMPANION_CHAT=on`+`strong` 프롬프트 문자열 변경 전후 diff.**

**D5 [Med→해소] 캐싱 하한.** 재작성된 `buildCompanionSystemBase("sprout")` **토큰 수 측정** → OpenAI 캐싱 임계(≥1024토큰 프리픽스, 절대룰 #2) 유지. 룰이 줄어도 **정체성·1인칭·say/choices JSON 계약·톤·안전 하드룰을 static base에 유지**해 임계 확보. 미만이면 캐싱 무효(성능 회귀). 팔레트는 **이번 턴 관련 세트만** dynamic 주입(전체 dump 금지).

**D6 [Med→해소] deriveGameState = 비트 q번호 기준 lookup.** 배열 위치가 아니라 **어느 비트(q)의 답인지**로 goal(Q3)·helper(Q4)를 찾는다(resume/이어하기 재구성서 정렬 흔들려도 멱등). preview-offer는 buildStoryQuestionPairsForApi:76이 스킵 → 무영향. **유닛 테스트: preview-offer 삽입·resume 재구성 후 멱등.**

**D7 [Med→해소] 버블별 TTS 견고화.** `TTS_Q_STORY_MAX`를 **최악 완주(~30콜)+resume/재생 여유** 기준 상향. **폴백 타이머는 버블마다**(체인 끊겨도 다음 버블 진행). 429/모바일(isAudioUnlocked=false) 시 audio-end 대신 타이머 완주. 병렬 prefetch 실패분=타이머 폴백.

**D8 [High→해소] R1 게이트 확대.** 1세트가 아니라 **가장 추상적 value의 challengeSet + 2-3테마**로 end-to-end, `checkEnrichSanity` coverage reason 로깅. 재플레이 변주(g%4)로 조합별 coverage 상이 → 최악 케이스 확인.

**D10 [R1 실측 발견→해소] mustInclude를 선택된 팔레트 요소에서 결정론 주입.** R1 게이트 실측(2026-07-05, chat-summary-titles): **adventure coverage 0.8 통과 / family 0.4 실패.** 근본 = family Q1·Q2 답이 일반 동사구("거실을 둘러보자"·"깜짝 준비를 하자")→analyzer가 그걸 mustInclude로 추출→coverage 토큰매칭 실패(책 자체는 coherent, 게이트 매칭 문제). **선택 모델은 salient 요소를 이미 안다**(배경·goal·helper·challengeSet.item 2개) → 자유입력식 LLM 추출 대신, **chat-summary-titles에 선택된 팔레트 명사 5개를 explicit `mustInclude` override로 주입**해 coverage 결정론 보장 + 명사 앵커. **[정직한 정정] 이 한 곳은 "book-gen backend 무변경"의 예외** — `chat-summary-titles`/`storyAnalyzer.analyzeStoryAnswers`가 optional `mustInclude` override(있으면 추출 대체/병합)를 받도록 소규모 backend 변경. 대안(값 명사-forward 재작성만)은 Q1·Q2 일반 액션 비트가 여전히 약한 답을 내 불충분 — 주입이 robust. **R1 선-검증(코드 없이 실측 outline에 팔레트 명사 매칭, coreStems 정확 복제): family 0.4→1.00, adventure 0.8 유지 = 주입이 coverage를 결정론 보장.** 단 **주입 명사는 ≥2자 stem 확보**(coreStems가 조사 제거 후 2자 미만 토큰을 버림 → "깊은 숲"은 stem 빈=미커버; "보물 지도"·"거실 소파"처럼 2자+ 명사 사용). **본검증: 주입 구현 후 6테마 재실행해 전부 coverage≥0.6.**

**D9 [Low→해소] SR-1 폴백 정의.** companion이 choices 2개 생성 실패(파싱/best-of miss) 시 프론트가 story-hints 폴백(prefetchBranchHints:468). 입력창 없음(D2) → **폴백이 유일 진행 수단** → 비트별 안전 기본 choices(`DEFAULT_BRANCH_CHOICES` 계열) 정의(자유입력용 힌트 노출 방지).

---

## 4층 아키텍처

```
① 구조층(결정론)   Pixar 비트 스케줄 → 무엇이 언제 (만남·위기·절정·마무리) = 아크 보장
② 데이터층(고정)   팔레트 2 (backgrounds · challengeSets) + 힌트 2 (goals · helpers)
③ 상태층(파생·멱등) deriveGameState(previousAnswers) → 선택된 goal·helper·배경·지나온 위기 (저장 X)
④ 생성층(LLM)      단일 콜 { say: string[], choices } — 힌트=choices, 같은 콜=싱크
```
**원칙:** 구조가 *발생*을 보장 · 데이터는 *LLM 약점(순간이동·무서운 위기)만* 앵커 · 상태는 *아이 선택* 순수 파생 · LLM은 *목소리·문구*만.

---

## ① 비트 스케줄 (Sprout 10)

```ts
// _shared/prompts/companionBeats.ts (신규)
type BeatSrc = "action" | "goal" | "helper" | "challenge" | "climax" | "close";
const BEATS_SPROUT: Array<{ q: number; beat: string; src: BeatSrc }> = [
  { q: 1,  beat: "도입",   src: "action"    }, // 인사 + 배경 등장
  { q: 2,  beat: "일상",   src: "action"    }, // 탐색
  { q: 3,  beat: "계기",   src: "goal"      }, // 목표 등장 → 아이가 quest 선택
  { q: 4,  beat: "조력자", src: "helper"    }, // 만남
  { q: 5,  beat: "위기1",  src: "challenge" }, // challengeSet → 해결 선택
  { q: 6,  beat: "상승",   src: "action"    },
  { q: 7,  beat: "위기2",  src: "challenge" },
  { q: 8,  beat: "절정",   src: "climax"    }, // 목표 달성
  { q: 9,  beat: "해소",   src: "action"    },
  { q: 10, beat: "마무리", src: "close"     }, // 따뜻하게 닫기
];
function beatFor(questionNumber: number) { return BEATS_SPROUT[questionNumber - 1] ?? BEATS_SPROUT[0]; }
```
→ arc가 결정론 → 절정·마무리 보장(뜬금없는 끝 불가), 매 턴 다른 비트 → 반복 불가.

---

## ② 데이터 — 팔레트 2 + 힌트 2

```ts
// _shared/prompts/companionPalette.ts (신규)
type ChallengeSet = { crisis: string; solution: string; item: string }; // 위기·해결·소품 커플링
type ThemePalette = { backgrounds: string[]; challengeSets: ChallengeSet[] };
const PALETTES: Record<StoryTheme, ThemePalette> = { /* 아래 6테마 */ };
const GOAL_HINT:   Record<StoryTheme, string> = { /* 한 줄, LLM이 2개 골라 voicing */ };
const HELPER_HINT: Record<StoryTheme, string> = { /* 한 줄 */ };
function paletteFor(theme: string) { return PALETTES[theme as StoryTheme] ?? PALETTES.adventure; } // 폴백
```

**challengeSet 선택(결정론):** 위기 비트에서 어떤 세트를 쓸지 = `goal 선택 인덱스`로 시드(재플레이 변주). 위기1=`sets[g % 4]`, 위기2=`sets[(g+1) % 4]`. (g=선택된 goal의 인덱스.)

**choices 규칙(비트별):**
| src | choices 출처 |
|---|---|
| `goal` | `GOAL_HINT[theme]`에서 LLM이 **2개** 골라 구어체(아이가 quest 선택) |
| `helper` | `HELPER_HINT[theme]`에서 LLM이 **2개** |
| `challenge` | `challengeSet.solution`(+item) **+ 대안 1개**(LLM) |
| `action` | 장면 행동 2개(LLM, 가벼운 가이드) |
| `climax` | 축하/달성 방식 2개(LLM) |
| `close` | 따뜻한 닫기 2개(near-fixed: "또 오자!" / "안녕!") |

### 6테마 팔레트 전문 (아이 그림책 기반, 위기·해결·소품 커플링)

**🗺️ adventure**
- backgrounds: 깊은 숲 · 시냇가 · 초록 언덕 · 깜깜 동굴
- GOAL_HINT: 보물 찾기 · 아기 동물 구출 · 언덕 정복 · 비밀 지도 완성
- HELPER_HINT: 강아지 · 파랑새 · 다람쥐 · 모험가 친구
- challengeSets:
  1. { 진흙 구덩이에 발이 빠짐 → 밧줄을 던져 끌어당기기 · 밧줄 }
  2. { 거대한 곰이 길을 막음 → 손전등 불빛으로 놀래키기 · 손전등 }
  3. { 가시나무가 앞을 막음 → 돋보기로 가시 없는 틈 찾기 · 돋보기 }
  4. { 험한 절벽이 나타남 → 보물 지도를 보고 안전한 길 찾기 · 보물 지도 }

**✨ magic**
- backgrounds: 마법 숲 · 마법사 탑 · 반짝 연못 · 하늘 사탕성
- GOAL_HINT: 별빛 켜기 · 요정 화해 · 소원 꽃 피우기 · 성문 열기
- HELPER_HINT: 꼬마 요정 · 부엉이 · 별 정령 · 마법사 할머니
- challengeSets:
  1. { 바닥이 끈적한 젤리로 변함 → 비눗방울을 쏴서 미끄러져 통과 · 비눗방울 총 }
  2. { 마법 열쇠가 하늘로 날아감 → 별가루를 뿌려 열쇠를 멈추기 · 별가루 }
  3. { 물건들이 거대하게 커짐 → 요술 거울로 비춰 작게 줄이기 · 요술 거울 }
  4. { 지팡이 마법이 멈춤 → 주문을 외워 지팡이 다시 켜기 · 마법 지팡이 }

**🏠 family**
- backgrounds: 거실 소파 · 고소한 부엌 · 마당 그네 · 포근한 침대
- GOAL_HINT: 깜짝 파티 · 옛날 장난감 찾기 · 호랑이 인형 구출 · 간식 배달
- HELPER_HINT: 강아지 · 할머니 · 동생 · 사촌 형
- challengeSets:
  1. { 부모님이 일찍 들어오심 → 하트 편지로 얼굴 가리고 딴청 · 하트 편지 }
  2. { 장난감 탑이 쓰러짐 → 포근한 담요로 덮어 소리 안 나게 받기 · 포근한 담요 }
  3. { 동생이 울음을 터트림 → 사자 가면을 쓰고 재미있는 표정 · 사자 가면 }
  4. { 거실 불이 갑자기 꺼짐 → 딸기 케이크 초를 켜서 불 밝히기 · 딸기 케이크 }

**🤝 friendship**
- backgrounds: 놀이터 · 나무 아지트 · 잔디 운동장 · 소풍 언덕
- GOAL_HINT: 새 친구 사귀기 · 화해하기 · 모래성 쌓기 · 간식 나누기
- HELPER_HINT: 옆집 친구 · 강아지 · 새로 온 친구 · 동네 형
- challengeSets:
  1. { 친구가 토라져 고개를 돌림 → 하트 팔찌를 살짝 건네주기 · 하트 팔찌 }
  2. { 모래성이 무너짐 → 친구랑 같이 흙을 다져 다시 쌓기 · 모래 삽 }
  3. { 장난감 하나로 다툼 → 장난감 자동차를 번갈아 나눠 타기 · 장난감 자동차 }
  4. { 까마귀가 간식을 낚아챔 → 솜사탕을 나눠주며 친구 되기 · 솜사탕 }

**🌱 growth**
- backgrounds: 도서관 · 작은 무대 · 미술 교실 · 자전거 동산
- GOAL_HINT: 자전거 타기 · 노래하기 · 씨앗 틔우기 · 찰흙 인형 완성
- HELPER_HINT: 친구 · 선생님 · 단짝 짝꿍 · 든든한 형
- challengeSets:
  1. { 자전거 중심을 잃고 비틀거림 → 금메달을 걸고 용기 내어 다시 타기 · 금메달 }
  2. { 무대에서 목소리가 안 나옴 → 마이크를 잡고 큰 소리로 노래 · 마이크 }
  3. { 씨앗에 물 주는 걸 깜빡함 → 코끼리 물뿌리개로 물을 듬뿍 · 코끼리 물뿌리개 }
  4. { 찰흙 인형이 부서짐 → 스케치북에 그림을 그려 계획 짜기 · 스케치북 }

**🍃 nature**
- backgrounds: 시냇가 · 꽃밭 · 큰 나무 · 눈 언덕
- GOAL_HINT: 아기 새 돕기 · 눈사람 만들기 · 반딧불이 모으기 · 조개 줍기
- HELPER_HINT: 다람쥐 · 호랑나비 · 아기 새 · 토끼
- challengeSets:
  1. { 갑자기 소나기가 쏟아짐 → 나뭇잎 배를 타고 안전한 곳으로 대피 · 나뭇잎 배 }
  2. { 눈이 자꾸 부서짐 → 눈집게로 꾹꾹 뭉쳐 튼튼하게 만들기 · 눈집게 }
  3. { 반딧불이가 어둠 속에 숨음 → 유리병을 비춰 빛을 모으기 · 곤충 유리병 }
  4. { 파도에 조개가 쓸려감 → 조개껍데기를 귀에 대고 소리 내어 부르기 · 조개껍데기 }

---

## ③ deriveGameState (파생·멱등)

```ts
// _shared/prompts/companionGameState.ts (신규)
type GameState = { background: string; goal?: string; helper?: string;
                   facedChallenges: number[]; lastChoice?: string };
function deriveGameState(previousAnswers: Array<{question:string;answer:string}>, theme:string): GameState;
// 아이 선택(=answers)의 순수 함수. 저장 X. 재실행 무해.
// goal = Q3 답, helper = Q4 답, background = Q1에서 정해진 것, lastChoice = 직전 답.
```
deriveCompanionState(제거됨)와 다름: stale 키워드 누적이 아니라 **구조적 선택(goal·helper)** 추적 → 이야기 backbone 유지(이롭다).

---

## ④ 단일 콜 계약 (say[] + choices)

story-questions(companionNative Sprout)가 gpt-4o **단일 structured(JSON) 콜**:

```jsonc
// 입력(엔진 조립): { beat, src, background, goal?, helper?, lastChoice?,
//                    challengeSet?(위기 비트), goalHint?/helperHint?(해당 비트) }
// 출력 스키마:
{
  "say": ["문장1(직전 선택의 감각적 결과)", "문장2(캐릭터 반응/현재 장면)", "질문(마지막 = 열린 물음)"],
  "choices": [ { "display": "🪢 밧줄 던져 끌기", "value": "밧줄을 던져 끌어당기기" }, { ... } ],
  "hintType": "direction"
}
```
- **say = 버블 배열**(2-3). 마지막 원소 = 실제 질문. LLM이 버블 경계·페이싱 제어.
- **choices** = 비트별 규칙(②)대로. `display`(이모지 포함, UI용) / `value`(순수 텍스트, book-gen·상태용) **분리** — 이모지 노이즈 차단.
- **불변식:** 선택된 goal·helper 이야기 내내 유지 · 위기 비트는 challengeSet 사용 · 마지막 턴은 목표 달성 후 닫기 · 1인칭 · 공포 0.
- **캐싱:** JSON 스키마 + 하드룰 = **static base**(변경 시만 무효). 비트·팔레트·상태 = **dynamic turn**(팔레트 큰 const는 키 참조로 주입, static base에 통째로 X).
- **best-of:** 스키마 자기순응 2 attempt, say·choices atomic 페어(교차 미스매치 차단 — 커밋 B 패턴 유지).

---

## UI 재설계

- **입력창 제거:** `<Input>`(StoryStudio.tsx:1892) + `handleSendMessage(undefined,{source:"free"})` 경로(1895·1903) 삭제. `userInput`/`setUserInput`(313) 제거.
- **choices 인라인 카드:** 클릭-노출(전구) X. 채팅 하단에 **탭 가능한 카드**로 직접 노출(`display` 텍스트+이모지).
- **문장별 버블 reveal:** 단일 콜 응답 도착 → `say[]` 버블 순차 등장(typing dots → bubble).
- **버블별 TTS:** 응답 도착 즉시 **N개 generate-tts 병렬 prefetch**(문장당 1콜, `kind:question`) → `onended` 체이닝 순차 재생 → **버블 reveal은 audio end에 동기**(음성 실패/꺼짐 시 타이머 ~1.5s 폴백). 재사용=generate-tts 무변경. 신규=버블 시퀀서 훅(useQuestionAudio 패턴 확장).
- **choices pop:** 마지막 버블(질문) 끝난 후 카드 애니메이션 등장.
- 응답 계약 = **D1**(question=join / sayBubbles=배열 / hints=choices display·value / hintType). 배열은 `sayBubbles` **별 필드**로 실어 TTS 버블 소비와 book-gen join을 공존. 프론트 소비처(784·795·984·1095·1097·1347·1362·prefetchBranchHints)는 `sayBubbles`(버블 reveal) + `question`(기존 stripChoiceLines 경로) 병행.

---

## 배선 / 블라스트 반경 (스캔 근거)

- **수정** `story-questions/index.ts` — companionNative 분기: 비트 스케줄 + 팔레트 + deriveGameState 조립 → 단일 콜 → `{question, hints, hintType}` 반환. **companionNative 조건 안에서만**(OFF 오염 방지). 비-companion 경로 byte-동일.
- **수정** `_shared/prompts/companionQuestion.ts` — base(하드룰+JSON 스키마 static) + turnGuide(비트·팔레트·상태 dynamic) 재작성. **제거:** honor-override · anti-repetition · dilemma/shape(companionQuestionShape) · dream/will · grounded-open/빈위임/선택지나열 룰(선택 기반이라 불필요) · `THEME_BACKGROUNDS`(→ companionPalette.ts로 이관·단순화).
- **신규** `_shared/prompts/companionBeats.ts` · `companionPalette.ts` · `companionGameState.ts`.
- **수정** `_shared/storyQuestionValidation.ts` — companion early-return 블록: say[] 형식(배열·마지막 질문) + choices "정확히 2개 존재"만 **계약 검증**(구어체·반스포일러는 프롬프트/judge=프록시 Goodhart 회피).
- **수정** `src/pages/StoryStudio.tsx` — 입력창 제거 + choices 인라인 카드 + 버블 시퀀서 + TTS 훅.
- **book-gen backend 무변경 (frontend value 배선은 신규 — D2):** book-gen 로직은 이미 버튼 라벨을 답으로 소비(`1139·80` → `buildStoryQuestionPairsForApi`)라 무변경. 단 이모지 없는 `value`가 흐르게 하려면 `branchHintOptions`를 `{display,value}[]`로 바꾸는 **frontend 신규 배선 필수**(D2). say 배열 → book-gen `question`은 join(D1).
- **불변:** story-hints(OFF/Strong 계속), 이미지 파이프라인, characterLock(절대룰 #8), dream in book-gen(`storyAnalyzer:222` 자체 파생).
- **companionQuestion.ts 소비처 = prompts/index.ts + story-questions만**(스캔 확인, 소반경).
- **env:** `TTS_Q_STORY_MAX` 40→60+ 상향(버블별 2-3×콜, 질문 캐시가 반복 흡수).
- **롤백:** SR-1 엄격 가드(`Array.isArray(hints)&&len===2`) → backend flag OFF면 hints 없음 → 자동 기존 경로.

---

## R1 게이트 (선결 — 이게 통과해야 나머지 착수)

**선택-only 답이 좋은 20p 책을 만드나?** book-gen은 `mustInclude` 정확히 5개 + coverage ≥ 0.6 강제(`beatEnricher:199`, validateOutline20 동일).

**Task 0:** 선택-only 답 1세트(6테마 중 1)로 **책 1권 end-to-end** → `outlineValidation` 통과 + `book-gen-judge` 채점 확인.
- 통과 → "선택→책" seam 증명, 나머지 저위험.
- 미달 → 팔레트 `value` 명사 밀도 보강(challengeSet item·solution이 mustInclude에 잡히게) 후 재검.

---

## 검증 (Non-Goal: 완벽)

- **유닛:** 비트/팔레트/deriveGameState 순수·멱등, 검증기 계약, OFF byte-동일, choices display/value 분리.
- **실측 게이트:** on-fork(프로브가 매 턴 choices 중 1개 클릭) N≥3 `dialogue-immersion-judge` → ~5+.

## 정직한 천장 / Non-goals

- "아이가 발명" = 선택 UI 구조상 불가(v2 STT). v1 목표 = **몰입형 게임 진행 + 실감나는 선택결과**.
- challengeSet 4개/테마 → 재플레이 반복(런칭 OK, 나중 확장).
- Strong 3선택 = 후속(튜플 확장).
