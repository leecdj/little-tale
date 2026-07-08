# Companion 단일 structured 콜 (커밋 B / Alt 3) — Design

**Goal:** companion 대화(Sprout)를 judge 3.6 → ~5+ 로. 근본원인(이진 메뉴화·choice→consequence 없음·질문↔힌트 미스매치·상태혼선)을 **단일 structured 콜 + 목표구동 루비**로 구조 해결.

**결정 근거:** ADR-0001(accepted). judge 3.6 실측 + 자기반박 3라운드. 커밋 A(70/30 두 갈림길)=메뉴화 실패.

**Scope:** Sprout only, flag-gated(`COMPANION_CHAT`). OFF/Strong byte-동일.

---

## 핵심 아키텍처

companion(Sprout) 턴에서 `story-questions`가 gpt-4o **단일 structured(JSON) 콜**로 `{say, hints, hintType}`를 함께 저작해 반환한다.

- **선택은 힌트 버튼(제자리), 질문(say)은 몰입/열림.** 이진 선택을 질문 텍스트에서 제거 → judge "메뉴화" 해소.
- **같은 콜이 say·hints 저작 → 100% 싱크(#6 소멸).**
- **story-hints는 삭제 아니라 우회:** companionNative면 인라인 hints 반환, 프론트가 있으면 사용·없으면(OFF/Strong) 기존 story-hints 호출. → OFF byte-동일, 블라스트 반경 최소.

## 계약 (say / hints / consequence)

**say** (Sprout 2-3문장, 1인칭, 아이 이름 1회, 물음표 1개):
1. **consequence** — 직전 고른 힌트가 세계에 남긴 **감각적 결과** 1문장. (고른 답 없어도 똑같을 문장이면 실패.)
2. **will** — 루비의 반응/욕구 1문장, **자기 목표(dream)를 향해**. "나 저기 가보고 싶어!"
3. **grounded-open** — 뿌리박힌 열린 질문 1문장. **선택지 나열 금지**("A할까 B할까" 금지). 빈 위임("나 뭐 할까?")도 금지 — 상황에 뿌리.

**hints** (정확히 2개 = 아이가 클릭할 버튼):
- 그 상황에서 루비가 할 **구체 행동 2개**, 서로 다른 방향, 구어체(`~하자!`/`~해봐!`), **현재형**(과거형·결과 금지=반스포일러).

**consequence 룰**: 다음 턴 say의 첫 문장이 이번 고른 힌트의 물성 결과를 회수. (choice→consequence 강제.)

## 루비 will = character.dream (목표구동)

- 캐릭터 생성 시 이미 받는 `character.dream`(예: "친구를 많이 만들기")을 **루비의 구동 목표**로 system/turn에 주입.
- 루비는 매 턴 그 꿈을 향해 **끌고 가고**, 아이는 힌트로 **조종**. will 공백을 목표가 채워 "나 뭐 할까?" 진자 회귀 방지.
- 새 저장 상태 0(기존 데이터). dream 없으면 "즐거운 모험" 폴백.

## 배경 앵커 = THEME_BACKGROUNDS (배경만, 6×6)

**원칙: 세계(배경)는 앵커, 이야기(경험·인물)는 아이가 몬다.** 배경은 유일하게 아이 주도권을 안 건드리는 차원 → 사전정의. 경험(사건)·인물(만남)은 **아이 답이 구동**(공동저자 보호), 사전정의 X(그건 v2 beat 아크).

judge가 깐 "테마 수렴(adventure·nature·friendship→숲/들판) + 루비 순간이동(ad-hoc 배경 남발)"을 직접 고침. 현 `themeAnchor`(한 줄)를 **테마별 배경 팔레트 6개**로 확장.

`THEME_BACKGROUNDS: Record<StoryTheme, string[]>` — 순수 const(themeAnchor 옆), 결정론·유닛테스트·멱등:
- **adventure**: 안개 낀 숲 오솔길 / 반짝이는 조약돌 시냇가 / 낡은 나무다리 골짜기 / 이끼 덮인 동굴 입구 / 언덕 위 오래된 등대 / 지도에 없는 무인도 모래해변
- **magic**: 별빛 쏟아지는 마법의 숲 / 나선계단 끝없는 마법사의 탑 / 소원 비추는 반짝이는 연못 / 책이 날아다니는 마법 도서관 / 구름 위 사탕 성 / 시간이 거꾸로 흐르는 거울 방
- **family**: 담요 폭신한 거실 소파 / 김 모락모락 부엌 식탁 / 그네 있는 뒷마당 / 옛 사진 가득한 다락방 / 이불로 만든 거실 텐트 / 별 보는 옥상 평상
- **friendship**: 미끄럼틀 있는 동네 놀이터 / 나무 위 비밀 아지트 / 공 차는 학교 운동장 / 다 같이 앉는 간식 테이블 / 자전거 타는 골목길 / 소풍 온 잔디 언덕
- **growth**: 알록달록 책 가득한 도서관 / 처음 서 보는 작은 무대 / 물감 널린 미술 교실 / 페달 밟는 자전거 연습장 / 씨앗 심는 텃밭 / 블록으로 탑 쌓는 놀이방
- **nature**: 물고기 노는 맑은 시냇가 / 꽃과 나비 가득한 들판 / 다람쥐 사는 큰 나무 위 / 파도 밀려오는 바닷가 모래밭 / 눈 소복이 쌓인 겨울 언덕 / 반딧불 나는 여름밤 풀숲

주입: "이 테마 세계는 **이 장소들로** 이뤄져 있어. 배경은 여기서 정하고 **딴 세계로 순간이동 금지**. 한 장소에서 충분히 놀고 자연스럽게 이웃 장소로." → 루비가 팔레트 안에 머묾. 아이 자유입력은 그대로 반영. 폴백=unknown theme면 adventure 팔레트.

## angle = v1 드롭

5각도 로테이션 **제거**(judge: 각도가 메뉴 위 겹쳐 busy·cap위반). v1 핵심(목표구동 열린질문 + 버튼선택 + consequence)만. **핵심이 재judge ~5 넘으면** 각도 재설계 별도(변수 격리 — judge가 핵심을 귀속 가능).

## deriveCompanionState = 제거

judge: 상태 원장이 직전 답을 이기고 stale 항목 끌어와 혼선(순net 해로움). **제거.** ③⑤ 기억은 consequence 룰(직전 답 회수) + 최근 답 렌더로 대체. (커밋 A의 companionState.ts는 companion 미사용 처리 또는 삭제.)

## 멱등 / 결정론

- 새 저장·누적 상태 0. say/hints는 요청 입력(character·dream·answers)의 **순수 함수로 구성** → 같은 입력=같은 프롬프트. 재실행·더블탭 무해.
- 비결정=gpt 샘플링(temp)뿐, 상태오염 아님. "항상 같은 결과"는 LLM 불가 — 보장=프롬프트 구성 결정성 + cross-run 무누적.
- deriveCompanionState 제거로 멱등성 더 단순.

## 캐싱 (절대룰 #2)

- system base는 level별 static 유지. **JSON 스키마는 짧고 안정적으로** system에(변경 시만 캐시 무효). dream·이름·answers는 user role.

## 파일 / 블라스트 반경 (one-way door) + design-reviewer 7 리스크 반영

- **수정** `story-questions/index.ts:103·126·196-212·220-309·321` — companionNative 분기: `response_format: json_object` + say/hints/hintType 저작 + 응답 `{question: say, hints, hintType}`. **[SR-3 OFF안전] response_format·say/hints 프롬프트는 companionNative 조건 안에만**(밖으로 새면 OFF 오염). best-of는 스키마 자기순응으로 2 attempt.
- **수정** `_shared/prompts/companionQuestion.ts:9-40(base)·74-99(turnGuide)` — 목표구동+열린질문+consequence 재작성, angle 제거, dream·themeBackgrounds 주입. **[SR-4 캐싱] JSON 스키마 지시문은 static base(9-40) 안에, turnGuide(dynamic) 밖에**(dream·이름·answers만 dynamic). `THEME_BACKGROUNDS`도 여기.
- **수정** `_shared/storyQuestionValidation.ts:304-326` — **[SR-3] companion early-return 블록 안에서만** say 형식 조정(consequence+will+open, 선택지 나열 금지) + **[SR-5] hints "정확히 2개 존재"만 계약 검증**(구어체·반스포일러는 프롬프트/judge=프록시 Goodhart 회피).
- **수정** `src/pages/StoryStudio.tsx` — 4개 호출부(703·902·1017·1267)는 데이터만 넘기고, **[SR-2] `prefetchBranchHints(text, ctx, inlineHints?)` 한 파라미터로 통합**(분기 1곳, 누락 표면 4→1). **[SR-1] 인라인 분기 트리거 = `Array.isArray(data.hints) && data.hints.length===2` 엄격 가드**(프론트 flag 아님 — `VITE_COMPANION_CHAT`≠backend `COMPANION_CHAT`). **[SR-5] 인라인 hints도 `isBadHintChoiceString` 필터 + 2개 미달 시 `DEFAULT_BRANCH_CHOICES` 폴백**(정제 파이프라인 우회 방지). **[SR-6] `hintType` 세팅, 없으면 "direction" 폴백.**
- **[SR-7] `src/pages/HomePage.tsx:43` (5번째 story-questions 호출=캐시 warmup)** — companion base 변경 시 어느 base를 warm하나 확인. warmup에 childName 없음 → non-companion base warm → 실사용 companion Q1 cold 가능(의도 확인 or 허용).
- **제거** `_shared/companionState.ts`(deriveCompanionState) — 소비처 `story-questions:28,204` **동시 정리**(import + `renderCompanionState(deriveCompanionState(...))` 호출, orphan/컴파일 에러 방지).
- story-hints: **무변경**(OFF/Strong 계속 사용). angle SCHEDULE(`companionChat.ts:46-70`)·`buildCompanionHintGuide` → companion 미사용 시 dead-code(정리 or 유지).
- **[롤백] SR-1 엄격 가드면 backend flag OFF → 응답에 hints 없음 → 자동 기존경로 = 완전 롤백**(프론트 이원 롤백 불필요).
- **누수가드** `storyAnalyzer.ts:121,145` — say가 question 필드로 흘러 그대로 유효(will=dream로 아이이름 빈도↑=strip 부하↑, 기능 동일).

## 검증 (Non-Goal: 완벽)

- 유닛: 프롬프트 구성 순수·멱등, 검증기 조정, OFF byte-동일.
- **실측 게이트: on-fork 답변으로 N≥3 재judge** (프로브가 매 턴 hints 중 1개를 골라 답 = 실제 UI 모사). ~5 넘어야 flag ON 후보. 못 넘으면 프레이밍 재검토(ADR supersede).

## 정직한 천장 (Alt 3도 못 고침)

- **캐릭터 will**: 목표(dream)로 완화하나 프롬프트-craft라 진자 리스크 잔존.
- **"아이가 발명"**: 힌트 2택 UI 구조상 불가(자유입력 채택=v2 STT). v1 목표는 "발명"이 아니라 **몰입형 질문 + 실감나는 선택결과**.
