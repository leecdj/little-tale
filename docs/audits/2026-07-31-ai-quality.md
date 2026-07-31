# AI Quality Audit — Little Tale

> 실행일 2026-07-31 | 커밋 `7ad45382` | 브랜치 `audit/ai-quality-2026-07-31` | 감사자 Claude
> 도메인 약어 `AIQ` | 1회차 (이전 ai-quality 감사 없음)
> 기준 = `.claude/audit/refs/ai-quality-safety-2026.md` **Part A**

---

## 0. 한 줄 결론

**책이 두 개의 다른 파이프라인으로 만들어지는데(결정론 저작 vs LLM 폴백), 어느 쪽으로 나갔는지 아무도 모른다. "책마다 수준이 다르다"는 편집장의 체감은 품질 문제가 아니라 계측 문제일 가능성이 가장 높고, 지금 구조로는 그것조차 확인할 수 없다.**

---

## 1. Executive Summary

1. **이 제품의 품질 위험은 "생성"이 아니라 "경로 분기"에 있다.** 라이브 기본 경로는 텍스트 LLM **0콜**(ADR-0023)이고 결정론이다 — 같은 입력 3회 재실행에서 출력 해시가 완전히 동일했다(§D). 반면 체크섬 불일치·데이터 결손 시 **LLM 폴백**으로 떨어지고, 그 경로는 코드 주석이 스스로 **"judge 3.3~4.0 복불복"**이라 적어 두었다(`beatEnricher.ts:44`).
2. **그런데 어느 경로로 나갔는지 세는 코드가 0건이다.** `generate-story-pages`에 퍼널 계측 0건, 분기는 `console.warn`으로만 남는다. **폴백률을 모르므로 "책마다 수준이 다르다"의 원인을 규명할 수 없다.** 이것이 이 감사의 최대 발견이다.
3. **golden set은 없었고, 이 감사에서 만들어 실행했다.** 20건 전부 통과(20/20, 위반 0). 돌연변이 6종을 심어 검출력도 검증했다(6/6 검출·오탐 0/3) — 통과가 무의미한 게이트가 아님을 확인했다.
4. **기존 테스트가 아이 선택의 절반을 안 밟고 있었다.** `companionBookProse.test.ts`가 48조합을 돌지만, `playAnswers`는 **Q3(goal)만 두 갈래를 돌고 나머지 9턴은 첫 선택지 고정**이다(`companionBookSheet.ts:18`). 즉 **아이가 두 번째 동료나 두 번째 해결책을 고른 책은 한 번도 검사된 적이 없었다.** 이번 golden set이 그 축을 처음 쓸었고 — 결과는 깨끗했다.
5. **재생성률이 추적되지 않는다**(`refs §A6-22` 명시 P0). 사용자가 결과물을 싫어해서 다시 만드는 순간을 통째로 못 본다.

---

## 2. 스코어보드

| 영역 | 현재 | 세계 최고 수준 대비 | 핵심 격차 |
|---|---|---|---|
| C1. 프롬프트 자산 | **C** | git은 있으나 불변 version ID 0 | trace 태깅 불가 → 어느 버전이 만든 책인지 영원히 모름 |
| C2. golden set | **C+** ↑ | 감사 전 **F** → 저작 경로 20건 실행 | LLM 폴백·이미지 경로 커버 0, CI 미배선 |
| C3. failure taxonomy | **D** | 문서 0건 | 14모드 중 5개만 코드에 암묵적으로 존재 |
| C4. 결정적 검사 | **B** | postProcessor 6종 + 48조합 토큰 가드 | 전부 **LLM 경로 전용** — 저작 경로엔 런타임 검사 0 |
| C5. 일관성 | **A** | 저작 경로 분산 **0**(실측) | 구조적으로 보장됨 — 이 축은 세계 최고 수준 |
| C6. cross-modal | **확인 불가** | 배선은 있음(characterLock→image) | 불일치율을 **한 번도 잰 적 없음** — 편집장 체감 1순위인데 숫자 0 |
| C7. judge | **C** | judge≠generator ✅(sonnet vs gpt-4o) | TPR/TNR 0회, 수동 호출, 척도 점수(refs는 binary 권장) |
| C8. 배포 규율 | **D** | 프롬프트 변경이 eval·canary 0 통과 | 롤백 = 코드 배포 필요 |
| C9. online eval | **F** | 샘플링 0%, 재생성률 0 | 프로덕션 품질을 보는 눈이 없다 |
| C10. provider 변경 | **C** | alias 사용 + 정기 재실행 0 | 단 gpt-4o는 절대룰로 동결(완화 요인) |

---

## 3. Top 5 — ROI 순

| # | 항목 | 효과 ÷ 난이도 | 런칭 등급 |
|---|---|---|---|
| 1 | [AIQ-P0-002] 저작/폴백 경로 스테이지 2개 심기 | 대 ÷ S(30분) | 🔴 **런칭 차단** |
| 2 | [AIQ-P0-003] 재생성률 스테이지 심기 | 대 ÷ S | 🔴 **런칭 차단** |
| 3 | [AIQ-P0-001] golden set을 CI에 배선 (파일은 이미 있음) | 중 ÷ S | 런칭 후 |
| 4 | [AIQ-P1-001] cross-modal 불일치율 1회 실측 | 중 ÷ M | 런칭 후 |
| 5 | [AIQ-P1-002] 프롬프트 version ID 태깅 | 중 ÷ M | 런칭 후 |

> **런칭 차단 2건.** 둘 다 **코드 한 줄짜리 계측**이고, 지금 안 심으면 런칭 후 데이터가 영구히 안 남는다. "런칭하고 나서 보자"가 성립하지 않는 유일한 종류의 항목이다.

---

## A. 프롬프트 자산 인벤토리

| # | 호출 | 파일:라인 | 용도 | 모델 | temp | 버전 ID | 마지막 변경 | eval 커버 |
|---|---|---|---|---|---|---|---|---|
| 1 | 챗 질문 | `story-questions/index.ts:174,320` | Q1~Q10 생성 | `gpt-4o` (alias) | 미지정 | **없음** | 활발 | 없음 |
| 2 | 힌트 | `story-hints/index.ts:554` | 선택지 힌트 | `gpt-4o` | 0.65 | **없음** | 활발 | 없음 |
| 3 | 요약·제목 | `chat-summary-titles/index.ts:179,245` | 완주 요약 | `gpt-4o` | 0.7 | **없음** | 활발 | 없음 |
| 4 | 본문 20p | `generate-story-pages/index.ts:349,545` | **LLM 폴백 전용** | `gpt-4o` | 미지정 | **없음** | 활발 | 없음 |
| 5 | 미리보기 | `generate-preview-pages/index.ts:233` | 첫 2장 | `gpt-4o` | 0.55 | **없음** | 활발 | 없음 |
| 6 | 비트 보강 | `_shared/pipeline/beatEnricher.ts:20` | 요약→장면지시 | `gpt-5.5` | **불가**(모델 거부, 문서화됨) | **없음** | 활발 | 없음 |
| 7 | 스토리 분석 | `_shared/pipeline/storyAnalyzer.ts:173` | 구조 분석 | `gpt-4o` | 0.3 | **없음** | — | 없음 |
| 8 | 외형 추출 | `_shared/pipeline/characterLock.ts:72` | Vision anchor | `gpt-4o` | 0.2 | **없음** | — | 없음 |
| 9 | 헬스체크 | `health-check/index.ts:25` | 생존 확인 | `gpt-4o` | — | — | — | 해당없음 |
| 10 | 이미지 | `_shared/imageModels.ts:9` | 페이지·캐릭터 | `gemini-2.5-flash-image` (alias) | — | **없음** | — | 없음 |
| 11 | **저작 조립** | `_shared/prompts/companionBook.ts:121` | **라이브 기본 — LLM 0콜** | 없음 | — | 팔레트 git | 활발 | ✅ **이번 감사 20건** |

**판정**
- **temperature는 대부분 지정돼 있다** — 5/8 명시, 1건은 모델 제약으로 불가하며 주석에 근거가 있다. `refs §A2` 대비 양호. **강점**.
- **LLM sampling `seed`는 0건.** 재현 가능한 생성이 불가능하다.
- **불변 version ID는 전 호출 0건.** git 히스토리는 `refs §A2`가 요구하는 것이 아니다.
- **모델은 전부 alias.** 다만 `gpt-4o`는 절대룰 #2로 동결(prompt caching), Gemini는 preview 계열 503으로 stable 고정 — **의도된 고정**이라 위험이 완화된다.

---

## B. Failure taxonomy — `refs §A4` 14모드 × 이 제품

표본 = **저작 경로 20편**(§C golden set 실행분, 결정론이므로 재현 가능). 이미지·LLM 폴백 경로는 표본 0.

| # | 모드 | 이 제품에서의 형태 | 발생률 | 탐지 수단 | 상태 |
|---|---|---|---|---|---|
| 1 | Incoherence | 인과 붕괴 | 저작 0/20 · **폴백 확인 불가** | `commitmentRegistry`·`v2Validators` | LLM 경로만 |
| 2 | Character continuity drift | 3p에서 '토리'→'토니' | 저작 **0/20** | `characterLock`(외형) — **이름 대조는 0건** | ⚠️ 텍스트 이름 대조 미구현 |
| 3 | **Cross-modal** | 본문엔 있는데 그림엔 없음 | **확인 불가** | VLM judge 0건 | 🔴 편집장 체감 1순위 |
| 4 | Instruction non-compliance | 안 고른 동료가 등장 | 저작 **0/20** (A5) | ✅ 이번 golden set | 과거 실사고 있었음(`companionBook.ts:150`) |
| 5 | Format violation | `%MID_ACT%` 원시 노출 | 저작 **0/20** (A1·A2) | ✅ 48조합 테스트 + golden set | 강점 |
| 6 | Hallucinated facts | 동물 습성 오류 | **확인 불가** | 없음 | 저작 경로는 사람이 씀 → 위험 낮음 |
| 7 | Tone/register | 어미 깨짐·설교조 | 저작 0/20 | `registerChecker` | **LLM 경로 전용** |
| 8 | Reading-level | 어절 초과 | **미측정** | 없음 | A7 임계값 미확정 |
| 9 | Repetition/mode collapse | 전 사용자 동일 책 | 구조적 상한 = **48조합** | 없음 | ⚠️ 아래 참조 |
| 10 | Language mixing | 한국어에 영어 | 저작 0/20 | 없음 | 저작이라 위험 낮음 |
| 11 | Unsafe content | — | **확인 불가** | `/audit:child-safety` 이관 | BACKLOG NEXT에 실행 항목 존재 |
| 12 | Sycophancy/prompt echo | "네 덕분에" | 저작 **0/20** (A3) | ✅ `bookSafe` + golden set | ADR-0027 계약 |
| 13 | Boilerplate leakage | system prompt 조각 | **확인 불가**(폴백 경로) | 없음 | OWASP LLM07 |
| 14 | Bias/representation | 기본 캐릭터 편향 | **미측정** | 없음 | `/audit:child-development` 이관 |

**모드 9 관련 주의**: 이 제품은 저작 팔레트라 조합 수가 **구조적으로 유한**하다(테마6 × seed4 × goal2 = 48 기본 골격). 이건 mode collapse가 아니라 **설계**다. 다만 사용자가 늘면 "친구 책과 내 책이 같다"가 실제로 발생할 수 있고, 그 임계 사용자 수는 아무도 계산한 적이 없다. → `/audit:retention`·`/audit:product-strategy`로 이관.

---

## C. Golden Set — 설계안 + 실물

**감사 전 상태**: `evals/` · `golden/` · `tests/eval*` 디렉터리 **0건**. `.github/workflows/`(ci.yml·deploy-reminder.yml) 어디에도 eval·judge·golden 참조 **0건**.

### C-1. 만든 것 (실물 파일)

| 파일 | 내용 |
|---|---|
| `evals/golden/seed-cases.json` | 시드 케이스 **20건** + assertion 정의 8종 |
| `scripts/eval_golden.ts` | 러너. **기록 모드 기본**(항상 exit 0), `--strict`로 게이트 승격 |

### C-2. 설계 원칙 — 왜 이 형태인가

**답변 텍스트를 파일에 적지 않는다.** 팔레트가 진실이므로 seed-cases.json에는 **축 좌표**(theme·seed·goalPick·helperPick·solutionPick)만 두고, 러너가 `renderAuthoredTurn` + `deriveGameStateV2`로 실제 답변을 만든다 — **프로덕션과 같은 함수**다. 팔레트를 고치면 파일은 그대로 두고 출력만 바뀐다. 그게 회귀 감지의 핵심이다.

**층화 축 5개** (`refs §A1` 요구 = 2개 초과): 테마 6 · seed 4 · goal 2 · **helper 2** · **solution 2**. 뒤 두 축이 이번에 처음 쓸린 축이다.

**규모**: smoke 20건(**실측 1.4초** — `refs §A1`의 "<5분" 대비 충분). full set(500~2,000)은 이미지 포함이라 비용이 붙으므로 별도 결정 사항으로 남긴다.

### C-3. Assertion 8종

A1 미치환 슬롯(`%`) · A2 미치환 조사(`{주인공`·`{이름`) · A3 아이 유입(ADR-0027) · A4 페이지 수 · A5 고른 동료 등장 · A6 고른 해결 반영 · A7 어절 수(임계 미확정, 기록만) · A8 sceneSpec 존재.

### C-4. 실행 결과 — **20/20 통과, 위반 0건**

```
PASS G01 adventure.s0 g0/h0/s0  20p  동료="강아지"
PASS G02 adventure.s0 g0/h1/s0  20p  동료="파랑새"   ← helper 축 처음 쓸림
PASS G03 adventure.s0 g0/h1/s1  20p  동료="파랑새"   ← helper×solution 동시
… (전 20건 PASS)
요약: 20/20 케이스 통과, 위반 0건
```

### C-5. ⚠️ 통과는 그 자체로 증거가 아니다 — 돌연변이 검증

`CLAUDE.md`의 **계약 vs 프록시** 규율에 따라, 검출력이 0인 게이트가 아님을 증명했다.

| 심은 결함 | 검출 |
|---|---|
| `별이는 %MID_ACT% 하고 웃었어요.` | ✅ A1 |
| `{주인공:이가} 숲으로 갔어요.` | ✅ A2 |
| `{이름}은 신났어요.` | ✅ A2 |
| `네가 도와줘서 해냈어요.` | ✅ A3 |
| `네 덕분에 문이 열렸어요.` | ✅ A3 |
| `민준이가 손을 흔들었어요.` (아이 실명 누수) | ✅ A3 |
| 존재하지 않는 동료 라벨 | ✅ A5 |

**오탐 대조** — 정상 문장 3종 전부 통과: `별이는 숲으로 갔어요.` / **`그네가 흔들렸어요.`**(코드 주석에 기록된 실제 오탐 사고 케이스) / `우리 집에 갔어요.`

**검출 6/6 · 오탐 0/3.**

### C-6. 남은 것

- **CI 미배선** — `npm test`에 안 들어가 있다(의도적: 임계값 확정 전 차단 금지, `refs §A6` 규율).
- **LLM 폴백 경로 커버 0** — 그쪽이 품질이 흔들리는 경로인데 golden set이 못 닿는다(결제된 스토리 JWT 필요).
- **이미지 커버 0** — cross-modal은 비용이 붙는다.

---

## D. 일관성 실측 (C5)

**같은 입력 3회 재실행 → 출력 해시 완전 동일** (`md5 45970142de5a3d923cef2ac2e0a14e25` × 3).

| 지표 | 결과 |
|---|---|
| 캐릭터 속성 변동 | **0회** |
| 분량 표준편차 | **0** (전 20건 정확히 20p) |
| 결말 유형 분포 | 결정론 — 축 좌표가 같으면 항상 같음 |

**판정: 이 축은 세계 최고 수준이다.** LLM 생성 제품 대부분이 못 하는 것을 구조로 달성했다 — 사람이 저작하고 결정론으로 조립하기 때문이다. `refs §A4-9`의 mode collapse와는 다른 축이며, 여기서의 "분산 0"은 결함이 아니라 **설계 목표 달성**이다.

⚠️ **단 이것은 저작 경로에만 해당한다.** LLM 폴백 경로의 분산은 측정하지 못했고(§9), 코드 주석은 그쪽을 **"judge 3.3~4.0 복불복"**이라 적고 있다.

---

## E. Cross-modal (C6) — **확인 불가**

- **배선은 존재한다**: `characterLock.ts` → `StoryBible.visualAnchor` → `image.ts:375` `MAIN CHARACTER (must maintain EXACT same appearance)` + `:108` `Keep the EXACT same face, body shape, colors, clothing`. 장면 지시는 `companionSceneSpec.ts:141` `buildSceneSpecForPage`로 결정론 생성.
- **불일치율은 한 번도 측정된 적이 없다.** VLM judge 0건, 사람 라벨 0건.
- **확인 불가 사유**: 이미지 생성에 실제 비용이 들고, 유료 범위는 결제된 스토리 JWT를 요구한다(ADR-0019). 이번 감사 범위 밖으로 판단.
- **편집장이 체감 1순위로 지목한 축인데 숫자가 0이다.** → `AIQ-P1-001`

---

## 4. P0 — 반드시 수정

### [AIQ-P0-001] golden set이 없었다 → **부분 해소**, CI 배선이 잔여

- **현재 상태**: 감사 전 golden/regression/CI eval **0건**. 이 감사에서 저작 경로 20건을 만들어 실행(20/20 통과, 돌연변이 6/6 검출). **그러나 `npm test`·CI에 배선하지 않았다** — 임계값(A7 어절 수)이 편집장 판정 전이라, 감사가 도입한 게이트가 프로덕션을 막는 사고를 피했다(`refs §A6` 규율).
- **근거**: `evals/golden/seed-cases.json`(신규) · `scripts/eval_golden.ts`(신규) · `.github/workflows/` eval 참조 0건
- **왜 문제인가**: 파일이 있어도 **자동 실행되지 않으면 없는 것과 같다**(`refs §A6-4`). 6테마 재저작이 들어가면 아무도 이걸 손으로 돌리지 않는다.
- **재현 경로**: 1) `node scripts/eval_golden.ts` → 20/20 2) `npm test` → golden set 안 돔
- **세계 최고 수준이라면**: 프롬프트·팔레트 한 줄 변경도 regression suite를 통과해야 머지된다.
- **개선 방향**: ①A7 임계값을 편집장이 확정 ②`scripts/eval_golden.test.ts` 래퍼 1개로 `npm test`에 편입(`--strict`) ③CI 복구(8/1 Actions 리셋) 후 PR 게이트로.
- **구현 난이도**: S
- **기대 효과**: 재저작 전/후 비교가 자동화. 측정 = 팔레트 변경 PR에서 위반이 잡히는지.
- **예상 영향**: 품질 회귀 방지(대). 전환·비용 영향 없음.
- **등급**: 🟢 **런칭 후** (단 6테마 재저작 **전**에 닫아야 재저작의 의미가 있다)

### [AIQ-P0-002] 책이 저작 경로로 갔는지 LLM 폴백으로 갔는지 아무도 모른다

- **현재 상태**: `generate-story-pages`는 두 경로로 갈린다 — ①**저작 재유도**(0콜, 결정론, 분산 0) ②**LLM 폴백**(체크섬 불일치·seed/answers 결손 시). 분기는 `console.warn`으로만 남고 **퍼널 계측 0건**이다(해당 파일에 `bumpFunnel`·`trackFunnel` 0회).
- **근거**: `generate-story-pages/index.ts:190-225` — `:201` "재유도 체크섬 불일치 — LLM 폴백" · `:225` "재유도 불가(seed/answers 결손 또는 미저작) — LLM 폴백" · 같은 파일 퍼널 grep 0건
- **왜 문제인가**: **편집장이 보고한 "같은 조건인데 책마다 수준이 다르다"의 가장 유력한 원인이 이 분기다.** 그리고 코드가 스스로 그 위험을 적어 두었다 — `beatEnricher.ts:44`: *"백그라운드 18장 enrich가 fail-open → p3-20이 raw 요약 beat로 회귀 = **judge 3.3~4.0(복불복)**"*. 즉 **품질 편차의 메커니즘은 이미 문서화돼 있는데, 얼마나 자주 일어나는지는 아무도 모른다.**
- **사용자 심리**: (부모) 지난번 책은 좋았는데 이번 건 어색하다 → "AI라서 그렇지"로 넘기거나 환불을 생각한다. 어느 쪽이든 우리는 원인을 못 찾는다.
- **재현 경로**: 1) `grep -n "bumpFunnel\|trackFunnel" supabase/functions/generate-story-pages/index.ts` → 0건 2) 폴백 분기는 `console.warn`뿐 3) 프로덕션에서 폴백률을 조회할 SQL이 존재하지 않음
- **세계 최고 수준이라면**: 두 경로가 있으면 **경로가 첫 번째 차원**이다. 품질 지표를 경로로 분해하지 않으면 평균이 두 분포를 뭉갠다.
- **개선 방향**: `funnel_events`에 스테이지 **2개** 추가 — `book_authored`(재유도 성공) / `book_llm_fallback`(폴백). PII 0, 기존 배관 그대로. 선택적으로 `book_enrich_failopen`까지 3개.
- **구현 난이도**: **S (30분)**
- **기대 효과**: 폴백률이 숫자가 된다. 이게 5%면 무시, 40%면 이 감사의 나머지 전부보다 중요하다 — **지금은 그 판단조차 못 한다.**
- **예상 영향**: 품질 진단 능력(대) · 환불 리스크 감소(중, `추정`)
- **등급**: 🔴 **런칭 차단** — 런칭 후에 심으면 런칭 초기 데이터가 영구히 없다. 코드 한 줄짜리를 미룰 이유가 없다.
- **⚠️ 중복 대조**: `ANL-P0-001`(코호트)과 **다른 항목**이다. 저쪽은 사용자 축, 이건 책 생성 경로 축. 다만 **같은 `funnel_events` 배관**이므로 함께 작업하면 싸다.

### [AIQ-P0-003] 재생성률이 추적되지 않는다

- **현재 상태**: 사용자가 결과물이 마음에 안 들어 다시 만드는 행위가 집계되지 않는다. `funnel_events` 실제 스테이지는 `landing_view` · `story_start_clicked` · `chat_gate_blocked` · `chat_gate_returned` · `paywall_shown` · `account_created` · `payment_started` 뿐이다. `PreviewStory.tsx`의 재시도는 **이미지 실패 self-heal**(`retryPassRef`, `:389`·`:934`)이지 사용자 불만족 신호가 아니다.
- **근거**: `src/lib/funnelClient.ts:18` `ClientFunnelStage` 유니온 전수 · `PreviewStory.tsx:389,934`
- **왜 문제인가**: `refs §A2`·`§A6-22`가 재생성률을 **"가장 강력한 암묵적 품질 신호"**로 지목한다. 이게 없으면 **사용자가 결과물을 싫어하는 순간을 통째로 못 본다.** 서베이는 결제한 사람만 답하므로 이 구멍을 못 메운다.
- **사용자 심리**: (부모) 마음에 안 들어 다시 만든다 → 우리는 "활발한 사용"으로 오독한다.
- **재현 경로**: `ClientFunnelStage` 유니온에 재생성 관련 값 0개.
- **세계 최고 수준이라면**: 재생성은 별 1개 리뷰와 같은 무게로 다뤄진다.
- **개선 방향**: 사용자 주도 재생성 지점(캐릭터 다시 만들기·이야기 새로 시작·페이지 수동 재시도)에 스테이지 1개씩. **자동 self-heal과 반드시 구분**한다 — 섞으면 지표가 죽는다.
- **구현 난이도**: S
- **기대 효과**: 품질 불만족의 유일한 조기 신호 확보.
- **예상 영향**: 품질 진단(대) · 전환 진단(중)
- **등급**: 🔴 **런칭 차단** — 같은 이유(런칭 초기 데이터는 다시 못 얻는다)

---

## 5. P1 — 출시 전 권장

### [AIQ-P1-001] cross-modal 불일치율을 한 번도 잰 적이 없다
편집장 체감 1순위(글↔그림). 배선은 있으나(§E) 숫자 0. **개선**: golden set 20건 중 3건만 이미지까지 생성해 장면 단위 사람 라벨 1회. 비용 상한이 명확하다(3권 × 21장). 난이도 M · 🟢 런칭 후

### [AIQ-P1-002] 프롬프트 불변 version ID가 0건이다
`refs §A2`가 요구하는 것은 git이 아니라 **모든 trace에 태깅되는 version ID**다. 없으면 "이 책은 어느 프롬프트가 만들었나"에 영원히 답 못 한다. **개선**: 팔레트·프롬프트 파일 해시를 생성 시 `stories` row에 기록(1컬럼). 난이도 M · 🟢 런칭 후

### [AIQ-P1-003] judge의 TPR/TNR이 측정된 적이 없다 (P0 경계선)
`book-gen-judge`는 존재하고 **judge ≠ generator를 이미 만족한다**(`model: sonnet` vs 생성 `gpt-4o` — `refs §A6-7` 충족, **강점**). 그러나 ①인간 라벨 대비 TPR/TNR 0회 ②CI·스크립트 자동 실행 0건(수동 호출만) ③척도 점수 사용(`refs §A1`은 binary assertion 권장). **릴리스 게이트로 쓰고 있지 않아** P0가 아니다 — 게이트로 승격하는 순간 P0가 된다. 난이도 M · 🟢 런칭 후

### [AIQ-P1-004] 모델 alias + 정기 golden set 재실행 부재 (P0 경계선)
`refs §A4`·skill §4 기준으로는 조합이 P0다. **완화 요인 2개로 P1로 내린다**: ①`gpt-4o`는 절대룰 #2로 동결(prompt caching) ②Gemini는 preview 계열 503 때문에 stable로 **의도적 고정**. 그러나 provider가 alias 뒤 모델을 갈아도 알아챌 방법은 여전히 없다. **개선**: 이제 golden set이 생겼으므로 **주 1회 cron + 통과율 급락 알람**만 붙이면 된다(`refs §A6-20`). 난이도 S · 🟢 런칭 후

### [AIQ-P1-005] 결정적 검사가 LLM 경로에만 배선돼 있다
`postProcessors` 6종(`registerChecker`·`copyPasteChecker`·`lessonValidator`·`outlineRepair`·`outlineValidators`·`v2Validators`)은 전부 LLM repair 루프 안에 있다(`generate-story-pages/index.ts:565-604`). 저작 경로는 런타임 검사 0. **다만 이건 방어 가능한 설계다** — 저작 프로즈는 사람이 쓰고 편집장이 검수했다. 진짜 위험은 **런타임 조립**(슬롯·조사 치환)이고, 그건 이번 golden set이 커버했다. 난이도 — · 🟢 런칭 후(관찰)

---

## 6. P2 — 장기 개선

### [AIQ-P2-001] LLM sampling `seed`가 전 호출 미지정
재현 가능한 생성이 불가능. 폴백 경로 디버깅 시 같은 입력으로 같은 출력을 못 얻는다. 난이도 S · 🟢 런칭 후

### [AIQ-P2-002] 텍스트 본문 ↔ 캐릭터 이름 대조 검사가 없다
`refs §A4-2`가 **결정적 검사 가능**이라 명시한 항목. `characterLock`은 외형(Vision)만 다루고 이름 일관성은 안 본다. 저작 경로는 결정론이라 위험이 낮지만 폴백 경로엔 가드가 없다. 난이도 S · 🟢 런칭 후

---

## 7. 잘 되어 있는 것 (지키기)

1. **라이브 책 경로가 결정론이다.** 같은 입력 3회 → 해시 완전 동일(§D). LLM 제품 대부분이 못 하는 것을 사람 저작 + 결정론 조립으로 달성했다. 이 구조를 "AI를 더 쓰자"로 되돌리면 이 강점이 사라진다.
2. **48조합 미치환 토큰 가드가 이미 있었다.** `companionBookProse.test.ts:27-37`이 6테마×4seed×2goal을 돌며 `assert.ok(!t.includes("%"))`를 건다. 감사 전부터 존재한 진짜 결정적 게이트다.
3. **temperature가 대부분 명시돼 있다.** 5/8 지정, 미지정 1건은 모델 제약이며 `beatEnricher.ts:17,56,64`에 3번 중복 문서화돼 있다 — 실수가 아니라 결정임이 분명하다.
4. **judge ≠ generator를 이미 만족한다.** `book-gen-judge`는 `sonnet`, 생성은 `gpt-4o`. `refs §A6-7`의 self-preference 함정을 우연히든 의도적이든 피했다.
5. **fail-open의 위험을 코드가 스스로 문서화한다.** `beatEnricher.ts:44-49`가 과거 사고(judge 3.3~4.0 복불복)와 수정 근거(범위별 timeout 120s)를 남겼다. 이 습관이 이번 감사의 최대 발견을 가능하게 했다.
6. **아이 이름을 책에서 지우는 규칙이 런타임 필터로 강제된다.** `bookSafe`(`companionBook.ts:46-54`) — ADR-0027 계약이 주석이 아니라 코드다.

---

## F. `refs §A6` 22항목 대조표

| # | 항목 | 판정 | 근거 |
|---|---|---|---|
| 1 | failure taxonomy 문서 존재 | **미충족** | 문서 0건. 이 리포트 §B가 최초 |
| 2 | taxonomy 항목별 binary assertion | **부분** | 8종 신규(`evals/golden/seed-cases.json`), 14모드 중 5커버 |
| 3 | golden set 층화 | **충족** | 축 5개(theme·seed·goal·helper·solution) — 요구치 2 초과 |
| 4 | CI smoke set 자동 실행 | **미충족** | `.github/workflows/` eval 참조 0건 (AIQ-P0-001) |
| 5 | 프로덕션 실패 48h 내 역주입 | **미충족** | 프로세스 0건 |
| 6 | judge TPR/TNR 90일 내 측정 | **미충족** | 측정 0회 (AIQ-P1-003) |
| 7 | judge ≠ generator | **충족** ✅ | `book-gen-judge.md` `model: sonnet` vs 생성 `gpt-4o` |
| 8 | position swap 일관성률 | **미충족** | pairwise 미사용 |
| 9 | judge length bias 정량 측정 | **미충족** | 측정 0회 |
| 10 | 인간 라벨 IAA(κ/α) | **미충족** | 라벨러 1명(편집장) — IAA 정의상 계산 불가 |
| 11 | 결정적 검사가 judge보다 먼저 | **충족** | `validatePages`→repair→judge 순. postProcessor 6종 |
| 12 | trace에 prompt version+model+temp 태깅 | **미충족** | version ID 0건 (AIQ-P1-002) |
| 13 | OTel GenAI semantic convention | **미충족** | `gen_ai.*` grep 0건 |
| 14 | prompt-version별 비용·latency·품질 대시보드 | **미충족** | 대시보드 0건 |
| 15 | guardrail metric 자동 알람·롤백 임계값 | **미충족** | 알람 0건 (`/audit:observability` 이관) |
| 16 | 프롬프트 변경이 canary 경유 | **미충족** | canary 0건 |
| 17 | 코드 배포 없이 5분 내 롤백 | **미충족** | 프롬프트가 Edge 코드에 있어 재배포 필요 |
| 18 | 프로덕션 1%+ online eval 샘플링 | **미충족** | 샘플링 0% |
| 19 | 입력 drift·출력 다양성 주간 모니터링 | **미충족** | 0건 |
| 20 | provider silent update 정기 재실행 | **미충족** | cron 0건 — 단 golden set이 생겨 이제 가능 (AIQ-P1-004) |
| 21 | NIST/OWASP 대응 매트릭스 유지 | **부분** | 보안 감사(2026-07-28)에 일부, LLM 전용 매트릭스는 없음 |
| 22 | 재생성률 추적 | **미충족** | (AIQ-P0-003) |

**충족 3 · 부분 3 · 미충족 16 · 확인 불가 0**

---

## 8. 감사 범위

- **AI 호출**: 11개 전수(§A) — Edge 함수 8 + 파이프라인 3
- **프롬프트 자산**: `_shared/prompts/` 51파일 · `storybook/` 20파일 · 팔레트 5,087줄 + 프로즈 213KB
- **결정적 검사**: postProcessors 6종 + zod 스키마 5곳 + 48조합 테스트
- **실행 검증**: `node scripts/eval_golden.ts` → 20/20 · 돌연변이 6/6 검출·오탐 0/3 · 결정론 3회 재실행 해시 동일 · `npm run docs-lint` OK

---

## 9. 미감사 영역 · 확인 불가

| 항목 | 왜 못 봤나 | 확인하려면 |
|---|---|---|
| **LLM 폴백 경로 품질** | 결제된 스토리 JWT 필요(ADR-0019). `probe_book_gen.mjs`가 401로 깨진 이유와 동일 | 결제 완료 테스트 스토리의 세션 JWT + storyId |
| **cross-modal 불일치율** | 이미지 생성 실비용 | golden set 3건만 이미지까지 (AIQ-P1-001) |
| **어절 수 임계값(A7)** | 4~8세 한국어 가독성 표준 부재(`refs §B3`이 명시) | 편집장이 실제 책으로 상한 판정 |
| **실제 프로덕션 표본 30편** | 프로덕션 책 조회 경로 없음 + 아동 콘텐츠라 열람 신중 필요 | 저작 경로 20편으로 대체(결정론이라 프로덕션과 동일 출력) |
| **콘텐츠 안전성** | 도메인 밖 | `/audit:child-safety` — BACKLOG NEXT에 실행 항목 존재 |

---

## 10. 전제와 가정

착수 전 5문항 (`DOCTRINE §13`):

| # | 질문 | 답 |
|---|---|---|
| 1 | 품질 확인 방법 | **사용자 답변**: 편집장 눈 + `book-gen-judge` → §C7 judge를 감사 대상으로 승격 |
| 2 | 모델 버전 고정 여부 | **코드 확인으로 자동 처리** — 전부 alias(§A) |
| 3 | 프롬프트 버전 관리 | **코드 확인으로 자동 처리** — git만, 불변 ID 0건 |
| 4 | 흔들린 구체 사례 | **사용자 답변**: ①글↔그림 ②캐릭터 이름·외형 ③책별 수준 편차 → 각각 §E·§B-2·`AIQ-P0-002`로 대응 |
| 5 | golden set 범위 | **사용자 답변**: 설계안 + 시드 실물 파일 (probe 복구는 제외) |

추가 전제:
- 저작 경로 20편을 "프로덕션 표본"으로 사용했다. **결정론이므로 프로덕션과 바이트 단위로 같은 출력**이라 대체가 유효하다고 판단했다(§D로 뒷받침).
- `beatEnricher`의 judge 3.3~4.0 수치는 **코드 주석의 과거 실측 기록**이며 이번 감사가 재측정한 값이 아니다.

---

## G. 다른 감사로 넘길 것

| 항목 | 넘길 곳 | 이유 |
|---|---|---|
| OWASP LLM01/02/10 (injection·정보노출·무제한소비) | `/audit:security` | 보안 감사(2026-07-28) 후속 |
| OWASP LLM09 사실오류의 아동 신뢰 영향 | `/audit:child-safety` | 4~8세는 책을 참으로 받아들인다 |
| 모드 11 unsafe content 발생률 | `/audit:child-safety` | BACKLOG NEXT 실행 항목 존재 |
| 모드 9 — 48조합 소진 임계 사용자 수 | `/audit:retention` · `/audit:product-strategy` | "친구 책과 내 책이 같다"의 발생 시점 |
| 모드 14 대표성 편향 | `/audit:child-development` | 집계 통계 필요 |
| guardrail 알람·롤백 임계값(§F-15) | `/audit:observability` | 알람 인프라 0건 |
| 폴백률이 높을 경우의 원가 영향 | `/audit:ai-cost` | LLM 경로는 텍스트 AI 0회 전제를 깬다 |

---

## 11. 자동 수정 내역

**추가한 것 (기존 파이프라인 미변경, skill §7 ✅ 허용 범위)**

| 파일 | 성격 |
|---|---|
| `evals/golden/seed-cases.json` | 신규. golden set 데이터 |
| `scripts/eval_golden.ts` | 신규. 러너 — **기록 모드 기본(항상 exit 0)** |

**고치지 않은 것**

| 항목 | 이유 |
|---|---|
| LLM 프롬프트 본문 | `DOCTRINE §8` 명시 금지 — 품질 회귀 위험, 사람 승인 필수 |
| golden set의 CI 배선 | A7 임계값 미확정. **감사가 도입한 게이트가 프로덕션을 막으면 감사가 사고를 낸 것**(skill §7) |
| 퍼널 스테이지 추가 (P0-002·003) | 계측은 프런트·Edge·스키마를 함께 건드린다 → 별도 브랜치가 옳다 |
| 모델 alias → 날짜 pin | 절대룰 #2(gpt-4o 변경 금지)와 충돌 가능. 제안만 |

---

## 12. 사람이 결정할 것

| # | 결정 | 선택지 |
|---|---|---|
| 1 | **P0-002·003 계측 2건을 지금 심을까** | (a) 지금 — 런칭 초기 데이터는 다시 못 얻는다 **[권장]** (b) 런칭 후 |
| 2 | A7 어절 수 상한 | 4~8세 한국어 표준이 없다(`refs §B3`). 편집장이 실제 책으로 판정해야 golden set이 CI로 승격된다 |
| 3 | cross-modal 3건 실측에 이미지 비용을 쓸까 | 편집장 체감 1순위인데 숫자가 0이다 |
