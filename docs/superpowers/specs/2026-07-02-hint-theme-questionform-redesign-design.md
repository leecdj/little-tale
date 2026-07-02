# 힌트 엔진 + 테마 정합 + 질문 형식 로테이션 재설계 (v2) — 설계 스펙

**작성일:** 2026-07-02
**브랜치:** (신규) `feat/hint-theme-v2` (main 위)
**근거:**
- 대화 엔진 v1: `2026-07-02-dialogue-engine-redesign-design.md` (T1-B + A/B, 라이브)
- **힌트-클릭 실측**(북극성 테스트): 사용자 라이브 테스트 + 프로브 재현 (가족/우정 sprout)
- 대화 엔진 v1의 P1 잔여(#1 질문 반복) + 사용자 8-16 분석

**우선순위:** 제품 본질(대화 몰입) · ⚠️ 결제 전 무료구간 = 전환 직결 → 안전(flag+검증) 최우선.

---

## 0. 북극성 (성공 기준)
> **아이가 힌트만 연속으로 눌러도 — 질문·답의 문법이 맞고, 테마가 유지되며, 한 편의 완성도 높은 동화가 만들어진다.**

이 기준을 자동 검증(힌트-클릭 프로브)으로 게이트한다.

## 1. 목표
질문·힌트가 **같은 테마 세계**에 머물고, 힌트가 **질문 형식에 맞는 완결 문장**이며, 질문 **형식이 매 턴 다양**하도록 재설계. 핵심 = **공유 WH-형식 taxonomy 하나가 (a)힌트 형식 매칭 (b)질문 형식 로테이션 (c)형식별 답 템플릿을 모두 구동** + **테마 소재 팔레트**로 드리프트 차단.

## 2. 범위
**P0 (이 스펙)**:
- **§A 테마 정합**: 6테마 소재 팔레트 + 앵커 가이드, 질문·힌트 양쪽 주입, 현실형 판타지 장악 금지.
- **§B 힌트 형식 정합 + 완결 문장**: WH-형식 분류 → 형식별 완결 문장 힌트, clipHint 어절경계 수정, maxChars 완화 + 버튼 2줄 wrap.
- **§C 질문 형식 로테이션 (#1 완결)**: 매 턴 직전 2턴과 다른 형식을 결정론 지정. B(사후검출)는 backstop 유지.
- flag(`DIALOGUE_ENRICHMENT`) + 힌트-클릭 flow 검증 + 양 레벨.

**후속(P0 밖)**: **③ 서사 아크** — 이야기 목표(premise)·갈등/위기·감정선 연결(사용자 8-16 #6·#7·#8·#12). 성격이 서사 아키텍처라 별도 spec.

## 3. 근본원인 (힌트-클릭 실측 + 구조 vs 프롬프트)
| 문제 | 실측 증거 | 근본 (구조/프롬프트) |
|---|---|---|
| **테마 드리프트** | 가족→Q2 "마법의 문"→인어·바다보물·진주 (가족은 배경뿐) | **프롬프트 우선**(테마 소재 미강제)+구조(소재 라이브러리 부재). 힌트가 off-theme 선택지 제공이 트리거 |
| **힌트-질문 형식 불일치** | 친구 Q2 "무슨 일이 벌어졌을까"(사건)→힌트 "가까이 가봐"(행동) | **구조**(질문 형식 분류가 binary=direction/answer, 너무 coarse) |
| **힌트=명사 조각** | "노래하는 포도야", "작은 새야" | **구조/UX**(maxChars 9/13 하드컷) |
| **clipHint 깨짐** | 가족 Q9 "꿈꾸는 야"(단어 중간 절단) | 버그 |
| **질문 형식 반복(#1 잔여)** | Sprout Q8=Q9 "무엇을 하게 될까", Strong Q2=Q3 "일이 일어났을까", Q8=Q9 "만약~" | **구조**(intent만 로테이션, 표면 형식 축 없음 → LLM 수렴. B 사후검출은 재생성이 같은 프레임으로 수렴해 부족) |
| ✅ 인과·답활용 | 잘 됨("작은 새가 어깨에 앉아") | v1에서 해결됨 — 유지 |

## 4. 아키텍처 — 공유 taxonomy가 3가지를 구동
```
_shared/questionForms.ts (순수)
  ├─ QUESTION_FORMS: 11개 형식 (장소/인물/사물·발견/사건/감각/말/행동/선택/마음/이유·방법/상상)
  │    각 형식: {id, 질문 예시패턴, 레벨허용, 답 템플릿, 힌트 어미}
  ├─ classifyQuestionForm(questionText) → formId  (결정론 WH 파싱, guessHintTypeFromTarget 확장/대체)
  └─ pickNextQuestionForm(phase, level, recentForms) → formId  (직전 2턴 회피 + phase 적합)

_shared/themePalette.ts (순수)
  └─ THEME_PALETTE[theme] = {소재[], 세계톤, 판타지정책: 'none'|'light'|'full'}
     buildThemeAnchorGuide(theme, level) → 프롬프트 블록

story-questions ← pickNextQuestionForm (형식 지정, §C) + buildThemeAnchorGuide (§A)
story-hints     ← classifyQuestionForm(현재질문) → 형식별 완결문장 (§B) + buildThemeAnchorGuide (§A)
```
- **story-questions 출력 계약 무변경**(plain-text 유지, json 회피 — v1 design-reviewer 교훈). 형식 지정은 프롬프트 동적부 주입.
- **양쪽이 같은 taxonomy**로 정렬: 질문은 형식을 지정받고, 힌트는 실제 질문을 재분류해 형식 매칭 → 드리프트 없음.

## 5. §A — 테마 정합 (`_shared/themePalette.ts`)
- `THEME_PALETTE` (6테마, 코드의 `THEME_DESCRIPTIONS` 키와 정합 — 구현 시 grep 확인):
  - **family(가족)**: 소재=[도시락·소풍, 연날리기, 숨바꼭질, 가족사진, 할머니 요리, 잃어버린 강아지 찾기, 생일]; 톤=따뜻한 일상; 판타지=`none`
  - **friendship(우정)**: 소재=[새 친구 사귀기, 다툼과 화해, 나눠먹기, 비밀 지키기, 함께 놀기, 오해 풀기]; 판타지=`none`
  - **growth(성장)**: 소재=[첫 심부름, 무서움 극복, 새것 배우기, 실수 후 재도전, 혼자 해내기]; 판타지=`light`(상상·꿈 정도)
  - **adventure(모험)**: 소재=[보물찾기, 미지 탐험, 길 떠나기, 지도, 도전]; 판타지=`light`
  - **magic(마법)**: 소재=[마법, 요정, 마법학교, 주문, 변신, 마법생물]; 판타지=`full`
  - **mystery(미스터리)**: 소재=[수수께끼, 단서, 사라진 것, 비밀, 정체 밝히기, 추적]; 판타지=`light`(신비)
- `buildThemeAnchorGuide(theme, level)`:
  - "이 이야기의 세계 = **<테마 한글명>**. 사건·소재는 [소재 팔레트]에서 나오고, 이 테마가 **이야기의 중심**이다."
  - 판타지 정책 `none`: "❗마법·요정·인어·주문 같은 판타지 요소를 **도입하지 마라**. 신기함은 현실 속 상상(예: 강아지가 웃는 것 같았어)으로만."
  - 정책 `light`: "판타지 요소는 살짝 양념만 — 이야기를 **장악하면 실패**. 테마 소재가 주인공."
  - 정책 `full`: 판타지 자유.
- 질문·힌트 **양쪽** 프롬프트 동적부에 주입.

## 6. §B — 힌트 형식 정합 + 완결 문장
- **`classifyQuestionForm(questionText)`** (questionForms.ts): 질문 문장의 WH·어미를 결정론 파싱해 formId 반환. 기존 `guessHintTypeFromTarget`(binary)을 이걸로 확장/대체(호출부: `story-hints/index.ts:525` 부근).
- **형식별 완결 문장 힌트**: 힌트 프롬프트가 `QUESTION_FORMS[formId].답템플릿`을 받아 "이 질문은 <형식>. 힌트 2개를 **이 형식의 완결 문장**으로, 서로 다른 방향, 온-테마"로 생성.
  - 사건형 → "…한 일이 생겼어/일어났어", 발견형 → "…를 발견했어", 말형 → "'…'라고 말했어", 장소형 → "…였어/…로 갔어", 행동형 → "…해봐/…했어"
- **명사 조각 금지**: "노래하는 포도야"(X) → "노래하는 포도가 나타났어"(O).
- **clipHint 수정**(`_shared/hintFormatting.ts`): 하드컷 → **어절 경계 보존**("꿈꾸는 야" 방지). maxChars 상한 완화(새싹 ~22 / 튼튼 ~30, 어절 경계 우선).
- **UI**(`src/pages/StoryStudio.tsx` 힌트 버튼 ~:1766-1785): 버튼이 완결 문장을 담도록 **2줄 wrap 허용**(`whitespace-normal` 확인/보강, 높이 자동, min-height 조정). 하드코딩 색·폰트 금지(토큰).

## 7. §C — 질문 형식 로테이션 (#1 완결)
- **`pickNextQuestionForm(phase, level, recentForms)`** (questionForms.ts): 레벨 허용 형식 중 **직전 2턴 formId를 제외**하고, phase 적합 형식을 결정론 선택(초반=감각·장소·인물, 중반=사건·선택·발견, 후반=행동·선택·말). 연속 같은 형식 **구조적 불가**.
- story-questions: 매 턴 `pickNextQuestionForm(...)` → "이번 질문은 **<형식>** 형식으로 물어라 (예: <형식 예시>)"를 프롬프트 동적부에 주입. `recentForms` = 최근 질문들을 `classifyQuestionForm`으로 분류해 산출(previousAnswers[].question 재분류).
- **B(기존 detectFrameRepetition)는 backstop 유지** — 형식은 달라도 표면 문구가 우연히 겹치면 retry.
- 기존 intent 로테이션·CROWD 슬롯과 **역할 분리**: intent=무엇을 묻나(주제축), form=어떤 문장 형식으로 묻나(표면축). 충돌 시 form이 문장 형식, intent가 내용.

## 8. 안전
- **flag** `DIALOGUE_ENRICHMENT`: §A·§B·§C 신규 주입/로직 전부 flag 뒤. OFF=현 라이브(v1)와 byte-동일. 프로덕션 이미 ON → 배포 시 활성.
- **gpt-4o 캐싱(절대룰#2)**: 주입 전부 user role. 정적 base 무수정.
- **출력 계약 무변경**: story-questions plain-text, story-hints json_object 유지.
- **양 레벨(#5)** · **양쪽 배포(#3)**: story-questions·story-hints 둘 다.
- clipHint·UI 변경도 flag ON 경로에서만 문장형 힌트가 나오므로 정합(OFF=기존 짧은 힌트).

## 9. Flow 무결성 검증 (사용자 최우선)
- **힌트-클릭 프로브**(북극성): `scripts/probe_hint_click.mjs`(이미 있음) 확장 — 6테마×2레벨, 힌트만 클릭. 검증 지표:
  1. 테마 유지(off-theme 소재 0 for `none` 테마)
  2. 힌트 형식 = 질문 형식 매칭률
  3. 힌트 완결 문장 비율(명사조각 0)
  4. clip 깨짐 0
  5. 질문 형식 연속 반복 0 (직전과 다른 form)
- **하류 flow**: 클릭한 힌트-답 시퀀스를 chat-summary-titles→generate-story-pages에 넣어 **책 20p 정상 생성** 확인(문장형 답 OK, 깨짐 없음).
- **OFF byte-동일 유닛**: flag OFF 시 질문·힌트 프롬프트가 v1과 문자열 동일.
- **순수 로직 node:test**: themePalette, classifyQuestionForm(각 형식), pickNextQuestionForm(직전2 회피·phase적합), clipHint 어절경계.

## 10. 테스트
- node:test: questionForms(classify 11형식·rotation), themePalette(팔레트·anchor guide·판타지정책), hintFormatting(어절경계).
- flag OFF byte-동일 유닛.
- 힌트-클릭 프로브(양 레벨×6테마) = 실측 게이트.
- 하류 책 생성 스모크.
- `npm run typecheck`(tsconfig.app.json, UI 변경) + `npm test` 그린.

## 11. 완료 정의
- 북극성 충족: 힌트-클릭만으로 테마 유지·형식 매칭·완결 문장·형식 다양·책 생성 정상 (6테마×2레벨 실측).
- clipHint 깨짐 0, 힌트 명사조각 0.
- flag OFF byte-동일·캐싱 무영향·양쪽 배포.
- design-reviewer(구현 전) + reviewer(머지 전) + 실측 통과.

## 12. 리스크 / design-reviewer 대상
- **one-way door 아님**(flag+주입, 롤백 저렴) — 단 classifyQuestionForm이 guessHintTypeFromTarget을 대체하면 힌트 폴백 경로 회귀 위험 → design-reviewer 확인.
- **관통**: questionForms taxonomy가 질문·힌트 양쪽 + 형식 로테이션 구동 → 한 곳 틀리면 양쪽 영향. blast radius 검토.
- **form 로테이션 ↔ 기존 intent/CROWD/phase 지시 충돌** 가능 → 역할 분리 명확화 필요(design-reviewer).
- 팔레트 소재가 너무 좁으면 이야기 단조 → `light` 정책으로 완화, 실측 확인.
