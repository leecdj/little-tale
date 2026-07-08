# companion-native 질문 엔진 — "덧대기 → 교체"로 화자 패러다임을 system 권위에 못박기

**작성일:** 2026-07-04
**브랜치:** `feat/companion-native` (main 위)
**우선순위:** 제품 critical path(대화 몰입 = 전환). 결제 전 무료구간 직결 → flag + 단계배포 + OFF byte-동일 **안전 최우선**.

**빌드-온:** main에 companion 배선 이미 존재 — `companionChat.ts`(각도 deck·`buildCompanionGuide`·`stripCompanionAddress`), `childName` 8개 fetch 배선, `COMPANION_CHAT` flag, 스키마, 누수 가드. 이 스펙은 그 위에 **질문 생성 프롬프트를 companion-native로 재구성**한다.
**선행 스펙:** [`2026-07-04-choice-based-companion-chat-design.md`](2026-07-04-choice-based-companion-chat-design.md)(원 companion 설계·5각도·누수가드).

---

## 1. 진단 — 왜 "설계했는데 적용 안 됨"인가 (근본원인)

**실측 증거:** 같은 코드(iter 1-4 배포본)인데 결과가 갈림.
- 트럼프(friendship): 1인칭·행동 질문 대체로 성공.
- 별이(magic): **중반부터 3인칭 회귀**("별이는 꽃잎을 살펴보니까") + **발견형 질문**("무엇을 할까?").

**근본원인:** 현재 프롬프트는 **옛 패러다임(3인칭 발견형 인터뷰) 지침 덩어리** — `buildStaticQuestionSystemBase`(system) + `buildQuestionSystemPrompt`(dynamicGuidance) + `PHASE_INTENT_BY_THEME`(발견 intent) + `enrichmentBlock`(§8 3인칭 인과서술) + `buildCreativeQuestionGuide`(궁금·발견 유도) — **위에 companion 지침을 user 프롬프트 맨 뒤에 *덧댄* 구조**다. gpt-4o는 프롬프트 전체 무게중심을 따르므로, companion 지침이 옛 지침과 **싸워 확률적·비일관적으로 적용**된다. 위치를 끝으로 옮기면 부분 승리를 얻지만 근본 취약 → **일관성 붕괴(별이 vs 트럼프)가 그 증거.**

**결론:** 프롬프트 **위치 튜닝은 천장에 도달**. 근본 해결 = **구조적 — companion ON일 때 옛 패러다임 블록을 억제/교체해 프롬프트를 companion-native로 재구성.**

## 2. 문제 정의 (8개) + 레이어 분류

| # | 문제 | 진짜 레이어 |
|---|---|---|
| P1 | 화자 3인칭 붕괴("별이는 ~했어") | **구조**(프롬프트 재편) |
| P2 | 수동 발견형 질문("무엇이 있을까?") | **구조** |
| P3 | 힌트-질문 타입 불일치("주문?"→"되어 빛나는 주문이야") | **구조**(story-hints 별도) + 프롬프트 |
| P4 | 힌트 정체불명 명령형("용기 내봐") | 구조 + 프롬프트 |
| P5 | 5각도 약함/미발동 | 프롬프트(P1·P2 선결) |
| P6 | 선택→세계변화 인과 피드백 약함 | 프롬프트 |
| P7 | 메타/시스템 멘트 누수("이제 마지막 질문이야") | **구조/프론트**(하드코딩) |
| P8 | 자유입력 vs 힌트클릭 구분 없음 | **스키마/DB**(qaPair `source` 없음) |

## 3. 아키텍처 — companion-native 프롬프트 경로

### 3.1 system 프롬프트 교체 (핵심 — P1·P2 근본 해결)
```
systemPrompt = companionOn
  ? buildCompanionSystemBase(level)     // 신규 — companion 패러다임을 system 권위로
  : buildStaticQuestionSystemBase(level) // 기존 무손상
```
- **companion base가 패러다임을 system(최고 우선순위)에 못박음.** 옛 발견형 `dynamicGuidance`·`enrichmentBlock` 3인칭 인과서술·`buildCreativeQuestionGuide`는 **companion일 때 주입 안 함**(억제) — 덧대기가 아니라 교체.
- companion base도 level별 stable prefix → **OpenAI 캐싱 유지**(절대룰 #2). (별도 캐시 엔트리로 워밍.)
- **OFF 경로 완전 무손상**(companion base는 ON일 때만 생성/사용).

### 3.2 companion user content (lean)
companion ON일 때 user content = 옛 덩어리 대신 **필요 최소 + companion 지침**:
- `renderRecentAnswersForPrompt`(누적 답변 원문 — 이미 존재) — 인과·회수용.
- **이번 턴 beat**: 유형(무엇을 묻나) + 각도(게임 수) + 잭팟 여부 (§4).
- **응답 포맷**: 1인칭 리액션 + 상황 + "지은아, 나 뭐 할까?" (§4).

### 3.3 3자 관계 (buildCompanionSystemBase가 명시)
> **별이**(아이가 만든 캐릭터) = **1인칭 배우**(이야기 안에서 행동). **지은**(아이) = **감독·공동저자**, 별이 곁 보이지 않는 단짝. 별이는 **자기 행동을 지은에게 물음**: "지은아, 나 이제 뭐 할까?" → 지은의 선택으로 별이가 움직인다.

**하드룰(system):**
1. **1인칭만** ("나 ~이야/보여/무서워"). '별이는/별이가 ~' **3인칭 절대 금지**.
2. 별이가 **지은을 이름으로 호명**.
3. 별이가 **자기 행동을 물음** ("지은아, 나 ~ 어떻게 할까?"). "무엇이 있을까?/무슨 ~일까?" **발견형 금지**.
4. **메타/시스템 언어 금지** ("이제 마지막 질문이야", "이야기 계속 이어갈게", "천천히 마무리해보자").
5. 별이 **감정 표현** ("우와!·조금 무서워·고마워·네 덕분이야").
6. 직전 선택의 **결과를 1인칭으로 먼저** 보여줘 인과 가시화(P6).

## 4. 턴 구조 + variety (당신 설계가 얹힘)

### 4.1 응답 포맷 (제약2-A 채택 = Sprout 3문장)
매 턴 = **①직전 선택의 결과(1인칭 인과) 1문장 + ②새 상황 1문장 + ③"지은아, 나 [행동] 어떻게 할까?" 질문 1문장** (Sprout 총 3문장). Strong은 현행 유지(Sprout-first, §7).

### 4.2 variety = companion beat 테이블 (plan에서 확정)
턴별 맛 = **유형**(당신 10문항 맵: ①방향②방법③의견④발견⑤상상) × **각도**(기존 5각도 deck `getAngleForTurn`, 이미 구축·테스트됨) × **잭팟 플래그**. 
- **잭팟 턴(당신 맵: Q3/Q5/Q8 상상 + Q10 이름짓기)** = 자유입력 상상 초대형 + 별이가 더 놀라는 리액션.
- **Q3** 잭팟 = 미리보기 이미지 소재(코드 무변경, `generate-preview-pages` Q1~3 merge에 얹힘). **Q10** = 이름짓기 피날레(recall 금지, Q5 중심소재에 이름 + 다음 모험 한 줄).
- ⚠️ **상세 beat 테이블(유형+각도+잭팟 통합, Sprout 10턴)은 plan에서 확정** — 기존 5각도 deck과 당신 10문항 맵을 하나로 병합. (spec은 아키텍처, 테이블은 plan.)

### 4.3 Yes-And + 복선 회수 (프롬프트)
- **Yes-And**: 아이 답이 예상 밖이어도 거절/무시 금지, 세계의 사실로 승격 후 흡수.
- **복선 회수**: Q5 중심소재를 Q6에서 즉시, Q9에서 재회수 (누적 답변 원문이 매 턴 전달되므로 프롬프트 규칙만으로 성립).

## 5. story-hints companion-native (P3·P4)

- **힌트 = 지은이 별이에게 해주는 말** ("별이야, 돋보기로 꽃잎을 살펴봐!") — 화자 정합(누가 누구에게 하는 말인지 명확).
- **hint 타입 = question 타입 강제**: 질문이 "어떤 주문?"이면 힌트도 주문("반짝반짝!"), "어떻게 할까?"면 행동. 어긋난 힌트 금지.
- **캡 20/26 (제약1-A)**: Sprout 9→20, Strong 13→26 (`hintFormatting.ts` `MAX_HINT_LEN`, `story-hints` maxChars, enrichment cap 상향). ⚠️ 프론트 버튼 2줄 래핑 확인(plan 검증).
- companion base와 동일 3자 관계 공유. story-questions와 **동시 배포**(절대룰 #3).

## 6. 메타 제거(P7) + source 스키마(P8)

- **P7:** 하드코딩 wrap-up(`StoryStudio.tsx`) + "이제 마지막 질문이야"류 누수 → in-world로 교체(코드/프론트, 프롬프트 아님). ⚠️ 정확한 소스(하드코딩 vs 형식지침 누수)는 plan에서 grep 확정.
- **P8 (source-A 채택):** `qaPair` 스키마에 `source: 'hint' | 'free'` optional 추가 + 프론트 태깅(`buildStoryQuestionPairsForApi`/`handleSendMessage`) + companion 프롬프트가 자유입력에 더 놀람(잭팟 학습 루프). optional이라 하위호환·Strong 무영향.

## 7. 안전 (⚠️ 최우선 — "안전하게")

- **flag 격리:** 전부 `COMPANION_CHAT` 뒤. OFF = **buildCompanionSystemBase 미사용 + companion user content 미조립 + 힌트 companion 톤 미주입** → **현행 byte-동일**.
- **Strong·OFF·책 파이프라인·이미지 일관성 무손상.** Sprout-first(companion-native는 Sprout만; Strong은 기존 companion 로직 or OFF 유지, plan에서 확정).
- **buildStaticQuestionSystemBase·기존 검증기 무수정** — companion base는 **추가**(별도 함수). 검증기는 companion용 별도 룰셋(문장수·화자·발견금지)로 분기(기존 룰 무변경).
- **단계 배포:** ① flag OFF 배포(byte-동일 확인) → ② 내부 A/B(`probe_dialogue.mjs`) + `dialogue-immersion-judge` 채점 → ③ 만족 시 프론트+edge 동시 ON.
- **iter 1-4 흡수:** 현재 `fix/companion-prompt-dominance`(프로덕션 배포 중)의 1인칭/행동 규칙은 companion system base로 **승격·정제**. 이 브랜치가 성숙하면 그 배포를 대체.

## 8. 무변경 (보호)

- OFF 경로 전체(byte-동일). Strong(Sprout-first). 책 생성(chat-summary-titles·generate-story-pages·generate-preview-pages)·이미지 일관성·표지. `buildStaticQuestionSystemBase`·기존 검증기·`PHASE_INTENT_BY_THEME`(OFF/Strong용). 누수 가드(유지).

## 9. 수용 기준 (judge로 객관 측정)

- `dialogue-immersion-judge`: **1취조탈출·2in-world(1인칭)·4아이주도(행동선택)** 3핵심이 이전(3.0/10) 대비 유의미 상승 + **일관성**(6테마×여러 시나리오에서 3인칭 회귀 0).
- P1·P2: 3인칭 서술 0건, 발견형 질문 0건(6테마 실측).
- P3·P4: 힌트 타입 = 질문 타입 정합, 화자 명확.
- P7: 메타 멘트 0건. P8: 자유입력 시 강화 리액션 실동작.
- flag OFF = 프론트+edge byte-동일. `npm run typecheck` + `npm test` 그린. reviewer + design-reviewer 통과.

## 10. Blast radius

- `_shared/prompts/` — 신규 `buildCompanionSystemBase` + companion user 조립(story-questions).
- `story-questions/index.ts` — system 교체 분기 + lean companion content + beat 주입.
- `story-hints/index.ts` + `hintFormatting.ts` — companion 톤·타입정합·캡.
- `validateRequestBody.ts` — `source` optional.
- `src/pages/StoryStudio.tsx` — source 태깅 + 메타 하드코딩 제거 + 힌트 버튼 래핑.
- `storyQuestionValidation.ts` — companion 룰셋 분기(기존 무변경).
- 신규 순수 모듈 + 테이블은 plan에서.

## 11. 결정 완료 / 열린 질문

**결정(사용자):** 구조=companion-native 경로 · 제약1-A(캡 20/26) · 제약2-A(Sprout 3문장) · source-A(source 플래그).
**plan에서 확정:** ① 상세 beat 테이블(유형×각도×잭팟, Sprout 10턴) ② Strong 처리(기존 companion 유지 vs OFF) ③ P7 메타 소스 grep ④ 힌트 캡 20자 버튼 2줄 래핑 프론트 검증 ⑤ companion 검증 룰셋 상세.

## 12. Out of scope

- Strong companion-native (Sprout 베타 후). 책 파이프라인. 실물책·TTS·STT.
- 결제/미리보기 구조 변경(Q3 잭팟은 기존 merge에 얹기만).
