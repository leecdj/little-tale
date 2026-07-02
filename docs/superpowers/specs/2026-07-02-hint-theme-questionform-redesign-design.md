# 힌트 엔진 + 테마 정합 + 질문 형식 로테이션 재설계 (v2) — 설계 스펙

**작성일:** 2026-07-02 (design-reviewer 반영 개정)
**브랜치:** `feat/hint-theme-v2` (main 위)
**근거:** 대화 엔진 v1(T1-B+A, 라이브) + **힌트-클릭 실측** + 사용자 8-16 분석 + design-reviewer 검토

**우선순위:** 제품 본질(대화 몰입) · ⚠️ 결제 전 무료구간 = 전환 직결 → 안전(flag+검증) 최우선.

---

## 0. 북극성 (성공 기준)
> **아이가 힌트만 연속으로 눌러도 — 질문·답의 문법이 맞고, 테마가 유지되며, 한 편의 완성도 높은 동화가 만들어진다.**
힌트-클릭 프로브로 자동 검증 게이트.

## 0.5 design-reviewer 대응 (개정 반영)
- 실제 6테마 = `adventure, family, friendship, growth, magic, **nature**` (mystery 없음 — 코드 확인: `StoryDetailsCard.tsx`, `constants.ts THEME_DESCRIPTIONS`, `questions.ts PHASE_INTENT_BY_THEME`).
- 힌트 폴백은 binary `hintType`(direction/answer)가 5곳(폴백쌍·payload·프론트 `branchHintType`)에 박힘 → **classifyQuestionForm은 대체 아닌 추가**(프롬프트 형식 가이드), binary는 유지.
- 질문 형식 로테이션이 기존 `getQuestionPatternRules`(도입어 로테이션, C4 종결 로직)·`getPhaseResponseFormatGuide`·CROWD 슬롯과 겹침 → **흡수+phase 인지**로 재정의, C4 무회귀 실측 게이트.
- "꿈꾸는 야" = clipHint 아닌 `stripCharacterName` 부분문자열 제거 버그(확인됨).
- clipHint/maxChars 변경은 flag 밖 순수모듈 → **cap을 인자로** 받아 flag ON/OFF 분기(OFF byte-동일).

## 1. 목표
질문·힌트가 **같은 테마 세계**에 머물고, 힌트가 **질문 형식에 맞는 완결 문장**이며, 질문 **형식이 매 턴 다양**하도록 재설계. 핵심 = 공유 **WH-형식 taxonomy**가 (a)힌트 형식 가이드 (b)질문 형식 로테이션 (c)형식별 답 템플릿을 구동 + **테마 소재 팔레트**로 드리프트 차단.

## 2. 범위
**P0**: §A 테마 정합 · §B 힌트 형식 정합+완결 문장 · §C 질문 형식 로테이션(#1 완결) · stripCharacterName 버그 수정 · flag + 힌트-클릭 flow 검증 + 양 레벨.
**후속(P0 밖)**: **③ 서사 아크**(목표·갈등·감정선) = 별도 spec (BACKLOG 등록됨).

## 3. 근본원인 (힌트-클릭 실측 + 구조/프롬프트)
| 문제 | 실측 | 근본 |
|---|---|---|
| 테마 드리프트 | 가족→"마법의 문"→인어·바다보물 | 프롬프트(소재 미강제)+구조(팔레트 부재). 힌트가 off-theme 트리거 |
| 힌트-질문 형식 불일치 | 사건질문→"가까이 가봐"(행동) | 구조(질문 형식 분류 binary=coarse) |
| 힌트=명사 조각 | "노래하는 포도야" | 구조(maxChars 9/13 하드컷) |
| **"꿈꾸는 야" 깨짐** | "꿈꾸는 별이야"에서 이름 "별이" 부분제거 | **`stripCharacterName` 정규식이 단어 내부 이름도 제거**(clipHint 아님, 확인됨) |
| 질문 형식 반복(#1 잔여) | Q8=Q9 "무엇을 하게 될까" | 구조(intent만 로테이션·B 사후검출은 재수렴). 기존 도입어 로테이션도 표면 형식 미보장 |
| ✅ 인과·답활용 | 잘 됨 | v1 유지 |

## 4. 아키텍처 — 공유 taxonomy가 3역할 구동 (기존 축과 조화)
```
_shared/questionForms.ts (순수, 단일소스)
  ├─ QUESTION_FORMS: 11 WH-형식 {id, 분류패턴, 레벨허용, 답템플릿, 힌트어미, 폴백문장×레벨, binaryType}
  ├─ classifyQuestionForm(questionText) → formId   (결정론 WH 파싱; 기존 guessHintTypeFromTarget 대체 X, 병행)
  ├─ formToBinaryHintType(formId) → 'direction'|'answer'   (기존 폴백/payload 브릿지)
  └─ pickNextQuestionForm(phase, level, recentForms) → formId   (phase 적합 + 직전2 회피)

story-questions ← pickNextQuestionForm(형식 지정, §C) + buildThemeAnchorGuide(§A)
                   ⚠️ enrichment ON 시 기존 getQuestionPatternRules(도입어 로테이션) **흡수**(중복 제거)
story-hints     ← classifyQuestionForm(현재질문)→형식별 완결문장(§B) + buildThemeAnchorGuide(§A)
                   ⚠️ 기존 hintType(binary)·guessHintTypeFromTarget·fallbackPair **유지**(폴백·payload·프론트)
```
- story-questions 출력 계약 무변경(plain-text). 전부 프롬프트 동적부(user role) 주입 → 캐싱 보존.

## 5. §A — 테마 정합 (`_shared/themePalette.ts`)
`THEME_PALETTE` (실제 6테마, 판타지정책 none/light/full):
- **family**: [도시락·소풍, 연날리기, 숨바꼭질, 가족사진, 할머니 요리, 잃어버린 강아지 찾기, 생일]; `none`
- **friendship**: [새 친구 사귀기, 다툼과 화해, 나눠먹기, 비밀 지키기, 함께 놀기, 오해 풀기]; `none`
- **growth**: [첫 심부름, 무서움 극복, 새것 배우기, 실수 후 재도전, 혼자 해내기]; `light`(상상·꿈)
- **adventure**: [보물찾기, 미지 탐험, 길 떠나기, 지도, 도전]; `light`
- **magic**: [마법, 요정, 마법학교, 주문, 변신, 마법생물]; `full`
- **nature**: [동물 친구, 숲·바다·계절, 식물 기르기, 날씨, 곤충, 자연 탐험]; `light`(동물이 말하는 정도의 상상 OK)
- `buildThemeAnchorGuide(theme, level)`:
  - "이 이야기 세계=<테마>. 사건·소재는 [팔레트] 중심, 테마가 **이야기의 주인공**."
  - `none`: "❗마법·요정·인어·주문을 **새로 도입하지 마라**. 신기함은 현실 속 상상으로만."
  - `light`: "판타지는 살짝 양념만 — **장악하면 실패**."
  - `full`: 자유.
- ⚠️ **가드는 생성(질문·힌트)에만 적용** — **아이가 직접 판타지 답을 내면(예 family에서 "용을 만났어") 수용**(공동저자 원칙 #1). 즉 "off-theme를 **새로 introduce 하지 마라**"이지 "아이가 만든 걸 지워라"가 아님. 프로브 지표(off-theme 0)는 **생성된 힌트에만** 적용, 아이 직접입력 제외.
- 양쪽(질문·힌트) 프롬프트 동적부 주입.

## 6. §B — 힌트 형식 정합 + 완결 문장
- **`classifyQuestionForm(questionText)`**(questionForms.ts): WH·어미 결정론 파싱 → 11 formId. **`guessHintTypeFromTarget`(binary)은 대체하지 않고 유지** — form은 프롬프트의 "힌트를 이 형식으로" 가이드용, binary hintType은 폴백쌍·payload·프론트(`branchHintType`)용.
- **형식별 완결 문장 힌트**: 힌트 프롬프트가 `QUESTION_FORMS[formId].답템플릿`을 받아 "이 질문=<형식>. 힌트 2개를 **이 형식의 완결 문장**으로(명사조각 X), 서로 다른 방향, 온-테마".
  - 사건 "…한 일이 생겼어" · 발견 "…를 발견했어" · 말 "'…'라고 말했어" · 장소 "…였어/…로 갔어" · 행동 "…해봐"
- **명사조각 금지**: "노래하는 포도야"→"노래하는 포도가 나타났어".
- **폴백 안전(개정)**: 모델 파싱 실패·API 에러 시 기존 `fallbackPair`(binary) 유지 + **형식별 폴백 문장**을 `QUESTION_FORMS[formId].폴백×레벨`로 보강해 `parseHintsFromModelContent`가 formId 있으면 그 폴백, 없으면 binary 폴백. → 폴백 경로에서도 형식·완결성 유지(북극성이 폴백까지 커버).
- **stripCharacterName 버그 수정**(`hintSanitizer.ts`): 정규식이 이름을 **단어 경계에서만** 제거(단어 내부 "별이야"의 "별이" 미제거). "꿈꾸는 야" 방지.
- **maxChars 완화 + flag 분기**: `clipHint(hint, cap)`로 **cap을 인자화**. story-hints가 enrichment ON=`{sprout:22, strong:30}` / OFF=`{sprout:9, strong:13}` 전달. 프롬프트의 "최대 약 N자" 지시도 동일 값. → **OFF byte-동일**. 프롬프트 지시값=clip 상한 일치(완결 문장 재조각화 방지). `endsWithIncompleteFragment` 필터는 완화된 상한으로 완결 문장이 안 잘려 오탐 없음(프로브 확인).
- **UI**: 힌트 버튼 이미 `whitespace-normal h-auto min-h-14`(2줄 wrap 가능, 확인됨) — min-height만 필요시 조정. 토큰만.

## 7. §C — 질문 형식 로테이션 (#1 완결, 기존 축과 조화)
- **`pickNextQuestionForm(phase, level, recentForms)`**: 레벨 허용 형식 중 **직전 2턴 제외** + **phase 적합**(A/B=감각·장소·인물[CROWD 감각발견 존중], C=발견·사건, D=사건·선택·갈등, E/F=행동·선택·말[회고 금지 유지]). 결정론.
- **기존 축 재정의(중복·충돌 제거)**:
  - enrichment ON 시 `getQuestionPatternRules`(도입어 로테이션)를 **form 로테이션이 흡수**(도입어 다양화를 form 다양화가 포함) → 둘 다 주입하지 않음(프롬프트 비대·모순 방지).
  - `getPhaseResponseFormatGuide`(장면 N문장+질문 형식)와 `getCrowdSlotInstruction`(감각·발견)은 **유지**하되 form이 그 phase 제약 안에서만 형식 선택(예: A/B에서 form은 감각·발견 계열만) → 경합 대신 포섭.
- story-questions: 매 턴 "이번 질문 형식=<form> (예: …)" 주입. `recentForms`=최근 질문을 `classifyQuestionForm`으로 분류.
- **B(`detectFrameRepetition`) backstop 유지**. ⚠️ form 지정은 프롬프트 준수 전제 — "구조적 불가"는 과장, **강하게 감소하되 LLM 미준수 시 B가 잡음**. 최종 판정=힌트-클릭 프로브 실측.
- **C4 무회귀 게이트**: 기존 CROWD 감각발견·도입어 로테이션이 종결시킨 C4(표면질문 0)를 form 로테이션이 **유지 또는 개선**하는지 프로브로 필수 확인(회귀 시 롤백).

## 8. 안전
- **flag** `DIALOGUE_ENRICHMENT`: §A·§C 프롬프트 주입 + §B 힌트 형식/완화 cap 전부 flag 뒤(주입은 enrichmentBlock 패턴, cap은 인자로). OFF=v1과 byte-동일. 프로덕션 ON → 배포 시 활성.
- **stripCharacterName 수정은 flag 밖**(버그 수정, 항상). 단 "별이야"류 정상 케이스만 바뀌므로 회귀 아님(테스트로 고정).
- gpt-4o 캐싱: 주입 user role, 정적 base 무수정. 양 레벨·양쪽 배포.

## 9. Flow 무결성 검증 (사용자 최우선)
- **힌트-클릭 프로브**(`scripts/probe_hint_click.mjs` 확장): 6테마(실제 테마)×2레벨, 힌트만 클릭. 지표:
  1. 테마 유지(생성 힌트의 off-theme 소재 0 for `none`; 아이 직접입력 제외)
  2. 힌트 형식=질문 형식 매칭률
  3. 힌트 완결 문장(명사조각 0)
  4. 이름 부분제거 깨짐 0("꿈꾸는 야" 류)
  5. 질문 형식 연속 반복 0 + **C4 표면질문 0 유지**
- **하류**: 클릭 힌트-답→chat-summary-titles→generate-story-pages 책 20p 정상(문장형 답, schema max 1000 여유 확인됨).
- **OFF byte-동일 유닛**(질문·힌트 프롬프트 + clip cap).
- 순수 로직 node:test: questionForms(classify·rotation·formToBinary), themePalette(팔레트·anchor·정책), stripCharacterName(단어경계), clipHint(cap 인자).

## 10. 테스트
node:test(위) + flag OFF byte-동일 + 힌트-클릭 프로브(6×2, C4 무회귀 포함) + 하류 책생성 스모크 + `npm run typecheck`(UI) + `npm test` 그린.

## 11. 완료 정의
- 북극성: 힌트-클릭만으로 테마 유지·형식 매칭·완결 문장·형식 다양·책 생성 정상(6테마×2레벨 실측).
- "꿈꾸는 야"류 0, 명사조각 0, C4 표면질문 0 유지.
- 힌트 폴백 회귀 0(binary 유지+형식 폴백), form↔기존축 충돌 0(도입어 흡수).
- flag OFF byte-동일·캐싱 무영향·양쪽 배포.
- design-reviewer(개정 재확인) + reviewer(머지 전) + 실측 통과.

## 12. 리스크
- **form ↔ C4 라이브 로직**: 도입어 로테이션 흡수가 C4(표면질문 종결)를 깨면 회귀 → **실측 게이트 필수**(회귀 시 흡수 취소·공존으로 후퇴).
- **폴백 형식 문장 미완**: 11 form×2레벨 폴백 문장을 questionForms.ts에 둬야 폴백 경로 형식 유지.
- **팔레트 소재 과협소**→단조: `light` 완화 + 실측.
- **아이 판타지 입력**: 생성 가드가 아이 답을 지우지 않도록 프롬프트 문구 주의(공동저자).
