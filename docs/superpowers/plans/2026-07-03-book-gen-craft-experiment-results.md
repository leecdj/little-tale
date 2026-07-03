# Book-Gen 품질 병목 — 실험 종합 리포트 (2026-07-03)

> **상태**: 진단 **확정·종료**. 프로덕션 반영은 별도 브랜치에서 (이 세션은 빌드 없음, CLAUDE.md 미변경).
> **관련 플랜**: [`2026-07-03-book-gen-bottleneck-triangulation.md`](2026-07-03-book-gen-bottleneck-triangulation.md) (S2 2×2), [`2026-07-03-book-gen-post-mortem-craft-plan.md`](2026-07-03-book-gen-post-mortem-craft-plan.md) (§0 규율·E1/E4).
> **메모리**: `book-gen-quality-investigation`.

---

## 0. 한 줄 결론

동화책 20p 품질의 병목은 **Planner의 beat-craft(줄거리 요약 → "장면 지시서")** 이며, 이 변환은 **판단이 필요해 "강한/최신 모델"이 있어야** 한다. **은퇴 세대(gpt-4o)는 실패(E1a=3.6), 최신 프런티어(gpt-5.5)는 성공(E1a-v3=6.0)** — Claude(5.63)·사람 outline(6.03)과 동급. → **enricher 모델 확정: gpt-5.5**(OpenAI 최신 비-Pro 플래그십). **OpenAI+Gemini 2벤더 체제 유지, 신규 벤더 0.** **writer 모델·구조 메타데이터·validator/repair는 모두 비병목**이다. 8회 반복 실패(flailing)는 전부 비병목에 투자한 결과였다.

---

## 1. 질문 & 방법

- **질문**: A(현 프로덕션) 20p 책이 3.25/10에 정체. 병목이 (a) Planner 설계인가, (b) writer 모델인가, (c) 구조 강제(메타데이터/validator)인가?
- **방법**: 변수 격리(content-swap). 배포된 Supabase 함수(`chat-summary-titles`=Planner, `generate-story-pages`=writer, 둘 다 `verify_jwt=false`)에 커스텀 outline/beat를 주입해 **코드 빌드 없이** 각 arm 생성.
- **채점**: 블라인드 `book-gen-judge`(Sonnet), **동결 12차원 루브릭**(장면성·밀도·대사·hook·인과·문체리듬·아이뼈대·아크감동·테마·agency·감정곡선·복선), 각 /10. 라벨 제거·책마다 독립 judge.
- **고정 시나리오**: 별이(여자아이)·가족 테마·sprout(4-6세), 10문항 Q&A 고정(`scripts/probe_book_gen.mjs`).
- **통계**: N=2~4, σ≈0.3–0.55. **Δ<0.6 = 노이즈**로 간주.
- **§0 규율**: content-swap 先·사전예측 등록·성공=블라인드judge(자가검증 X)·새 validator 모라토리엄·적대검증.

---

## 2. 전체 사다리 (핵심 결과)

같은 시나리오, 블라인드 judge, 총 28권. arm = **[outline/beat 출처] + [writer 모델]**.

| arm | 설계(outline/beat) | writer | overall | N |
|---|---|---|---|---|
| **A** (현 프로덕션) | gpt-4o **요약** outline | gpt-4o | **3.25** | 4 |
| **A′** | gpt-4o 요약 + **메타데이터 필드 강제** | gpt-4o | **3.17** | 4 |
| **E1a** | **gpt-4o**(은퇴세대) 장면-enrich | gpt-4o | **3.60** | 4 |
| **E1a-v3** | **gpt-5.5**(최신) 장면-enrich | gpt-4o | **6.00** | 4 |
| **E1b** | **Claude** 장면-enrich | gpt-4o | **5.63** | 4 |
| **E4** | Claude 장면-enrich | **Opus** | **5.95** | 2 |
| **B** | **사람** 손-outline | gpt-4o | **6.03** | 4 |
| **D** (S2) | gpt-4o 요약 outline | Opus | 4.85 | 2 |
| **C** (S2) | 사람 손-outline | Opus | 7.43 | 4 |

### 2.1 모델 격리 — 지능은 "어느 단계"에 필요한가

| 강한 모델을 적용한 단계 | 실험 | 효과 |
|---|---|---|
| **enricher** gpt-4o(은퇴)→**gpt-5.5**(최신) | E1a → E1a-v3 | **+2.40** ← 진짜 레버 |
| **enricher** gpt-4o→Claude | E1a → E1b | **+2.03** ← 진짜 레버 |
| **writer** (집필) gpt-4o→Opus (좋은 beat 위) | E1b → E4 | **+0.33** (노이즈) |
| **구조 메타데이터** 강제 | A → A′ | **−0.08** (무효) |

**핵심**: 동화 생성은 ①설계(beat-craft)와 ②집필 2단계. **①은 판단이 필요(비-기계적) → 강/최신 모델 필수**(gpt-4o 은퇴세대=실패 3.6, gpt-5.5·Claude=성공 ~6.0). **②는 기계적 → gpt-4o로 충분**(Opus 업글 +0.33 노이즈). 지능을 ②에 쓰면 낭비, ①에 써야 함. **enricher 모델의 조건은 "OpenAI냐 Anthropic이냐"가 아니라 "최신 프런티어급이냐"** — gpt-5.5(2026-04)로 OpenAI 진영 내에서 해결됨.

---

## 3. arm별 판정

### A′ — 구조 메타데이터 강제 = 무효 (기각)
outline에 foreshadow 필드·구체 conflict·pageRole·endingMoralizing 게이트를 강제(배포·머지). 블라인드 3.17 ≈ A 3.25. **필드를 채워도 품질은 안 오른다.** → validator/repair 모라토리엄의 근거.

### E1b — beat 장면화 = 병목 확정 (+2.4)
A의 outline에서 **beat만** `[요약]`→`[구체 동작 + 감각 + 짧은 대사/신체반응]` 장면 지시서로 재작성(Claude enricher, 메타데이터·plot 불변, non-beat drift=0 검증). 같은 gpt-4o writer. **3.25 → 5.63** = A→B 격차(2.78)의 85% 회복, B(6.03)와 Δ0.4(노이즈층).
- 적대검증: 리프트가 "Claude가 plot을 고쳐서"가 아님 확인 — A의 plot 약점(요정 미회수·수동 주인공)이 E1b에 그대로 생존. Claude는 **산문만 장면화**.

### E4 — writer 모델 = 비병목 (통제군, +0.33)
E1b beat 고정, writer만 gpt-4o→**Opus**. 5.95 ≈ E1b 5.63. **더 세고 2.5~3.5× 비싼 Opus가 gpt-4o와 똑같은 plot 결함**(요정 미회수·마법꽃 deus-ex-machina·급해소)을 냄. 문체·감정곡선 dim만 소폭 세공, plot 천장 dim(hook·복선) 불변.
- **함의**: S2의 "모델효과 +1.50"(A→D, 요약 beat 위)은 좋은 beat 위에선 +0.33로 소멸 → 그 효과는 "센 모델이 약한 요약 beat를 스스로 장면화(rescue)"한 상호작용이었다.

### E1a — gpt-4o enricher = 실패 (기각, −2.0)
E1b와 **동일 프롬프트**를 gpt-4o로 실행(+ "발명 금지" 룰). 블라인드 **3.60** ≈ A baseline. gpt-4o는 A의 모순 beat(pageRole=darkest인데 beat="가족이 춤을 춰요·즐거움")를 **톤 교정 없이 그대로** 이어감 + "오해가 풀렸다"류 빈 절정 + "따뜻함" 필러 반복 + 의성어 거의 0. 12 dim 전부 E1b보다 −1.5~−2.75.
- **결론**: beat-craft(장면화 + darkest 교정 + 밀도 + telling 제거)는 **기계적이 아니라 판단** → gpt-4o가 못 함. 단순 프롬프트로 "gpt-4o Planner 유지"는 불가.
- 사전등록 정직성: 점 예측(≈5.6)은 빗나감. 단 **사전등록한 반증 분기**("E1a<4.8 → gpt-4o enricher 불충분 → Claude enricher 필요")가 정확히 적중.

### E1a-v3 — gpt-5.5(최신) enricher = 통과 (게이트 확정)
E1a와 **프롬프트 100% 동일, 모델만 gpt-4o→`gpt-5.5`**(OpenAI 최신 비-Pro 플래그십, 2026-04). 블라인드 **6.00**(5.4/6.0/6.2/6.4). E1b(5.63)·B(6.03)와 동급(Δ<0.6), E1a(3.6)보다 **+2.40**.
- gpt-5.5가 gpt-4o가 실패한 지점을 정확히 교정: p12(darkest)를 "가족이 춤·즐거움"(gpt-4o) → **"어두운 방, 마룻바닥이 끼익, 식은 땀, '내가 늦었어'"**(gpt-5.5)로. 12 dim 전부 E1b 이상(agency 6.0·복선 6.25·아이뼈대 6.25는 오히려 E1b보다 높음).
- **사전등록 반증분기 판정**: E1a-v3(6.0) ≥ 5.0 → **OpenAI+Gemini 2벤더 체제 확정, 신규 벤더 0.**
- 해석: beat-craft 실패는 "gpt-4o라는 벤더" 문제가 아니라 "은퇴한 구세대 모델"이라 그랬다. 최신 프런티어면 OpenAI든 Anthropic이든 해낸다.
- 남은 천장(hook 4.5)은 E1a-v3도 동일 — plot 아키텍처는 enricher 모델과 무관(§5).

---

## 4. E6 — 사람 앵커 (judge 검증)

A′·E1b·B 각 1권을 라벨 제거·순서 섞어 사람(비개발 Tech Lead)이 블라인드 판정.

| 책 | arm | judge | 사람 순위/점수 |
|---|---|---|---|
| E1b(book_20) | Claude enrich | 6.2 | 🥈 8.8 |
| B(book_03) | 손 outline | 6.0 | 🥇 9.3 |
| A′(book_15) | 메타데이터 | 3.3 | 🥉 6.8 |

- **judge = 사람 proxy 검증**: A′를 압도적 꼴찌로, B·E1b를 최상위 near-tie로 — 두 시스템 순위 일치.
- **사람이 E1b 천장을 독립 진단**: *"문장은 최고지만 요정이 왜 나타나는지·꽃이 왜 용서로 이어지는지 인과가 약하다"* = judge 8명이 지목한 **요정 미회수 + 마법꽃 deus-ex-machina**와 동일.
- B가 1위인 이유(사람): *"자장가=포도노래 연결 장치가 이야기를 하나로 묶는다"* = 손-outline이 발명한 **인과 payoff 메커니즘**.

---

## 5. 남은 천장 (5.6~6.0 → 그 위)

E1b/E4/사람 모두 **동일 진단**: 남은 격차는 **plot 아키텍처** — 요정이 심은 서사 약속 미회수 + 마법꽃이 아이 요소(포도노래) 대신 갈등을 deus-ex-machina로 해소 + 주인공 수동(받기/안기기) + 절정 급해소. **beat-craft로도 writer 모델로도 안 뚫림**(A의 plot 뼈대를 물려받은 결과). C(7.43)만 이 위로 가는데, C = **사람 plot 발명 + Opus 집필** 둘 다 있어서다.
- **정밀 뉘앙스(정직)**: writer 모델은 **beat가 terse할 때만** 기여한다. 손-outline 위에선 Opus가 +1.40(B 6.03→C 7.43, 집필 단계 장면화 여지 있음), **이미 장면화된 beat**(E1b) 위에선 +0.33(여지 없음). 즉 "장면화"의 가치는 enricher에서 하든 writer에서 하든 같지만, **enricher에서 1콜로 하는 게 싸다**(강한 writer로 20p 전부 생성하는 것보다).

---

## 6. 프로덕션 경로 (별도 브랜치 spec) — 게이트 확정

**레시피 = `gpt-5.5` enricher 스테이지 + gpt-4o writer.** (E1a-v3 게이트 통과: gpt-5.5 enricher 6.0 ≈ Claude 5.63 ≈ 사람 outline 6.03.)
- **enricher 모델 = `gpt-5.5`** (OpenAI 최신 비-Pro 플래그십). Claude도 동급이나 gpt-5.5로 **OpenAI+Gemini 2벤더 유지**(신규 벤더 0) → 채택.
- **삽입 지점**(Step 0 진단): `chat-summary-titles/index.ts`에서 `result.outline20`을 **in-place 재작성**. 옵션 A(v2-repair 후, `index.ts:229`~231) or 옵션 B(조립 직전, `index.ts:238`~241, 회귀 blast-radius 최소). `OPENAI_API_KEY` 재사용(신규 secret 0), `fetchWithRetry` + `timeoutMs`(~20s) + `maxRetries:0` **fail-open**(실패 시 원본 beat 출고, 기존 v2-repair 패턴 복제). ⚠️ 미확인: Supabase Edge wall-clock 상한 — 총 예산(45s+20s+enrich) 안전성 확인 필요.
- **유지**: writer = gpt-4o (E4가 업그레이드 무의미 입증). 모델 캐싱락(CLAUDE.md#2)은 *기존* gpt- 콜 대상 — enricher는 신규 콜이라 무관.
- **버림**: A′의 메타데이터 강제·신규 validator (무효 입증). E1a-v2(gpt-4o 프롬프트 재강화)도 스킵(YAGNI — gpt-5.5로 이미 해결).
- **비용**: enrich 1콜/책(gpt-5.5 프리미엄이나 enricher 1콜뿐, prompt~2.1k/completion~1.8k tok). 판매가 9,900원 대비 무시 가능 수준(별도 세션에서 정확 산정).
- **수용 게이트**: 실제 프로덕션 enricher(index.ts 배선본)가 스크래치패드 E1a-v3(6.0)를 재현하는지 **N=4 블라인드 judge**로 확인 후 머지.
- **후속(파킹)**: plot 인과-payoff 발명(B의 "자장가=포도노래") = 6.0→7+ 레버(C=7.43이 근거), 별개·더 어려움.

- **추가**: `chat-summary-titles`가 뽑은 요약 outline → **Claude/Opus급 모델**이 20 beat를 장면 지시서로 (darkest 톤 교정·밀도·telling 제거 포함).
- **유지**: writer = gpt-4o (E4가 업그레이드 무의미 입증). 모델 캐싱락(CLAUDE.md#2) 미영향.
- **버림**: A′의 메타데이터 강제·신규 validator (무효 입증).
- **비용**: enrich 콜 ~$0.01–0.04/책 (판매가 9,900원의 <1%, 무시 가능).
- **수용 게이트**: 실제 프로덕션 enricher가 스크래치패드 E1b(5.6)를 재현하는지 **N=4 블라인드 judge**로 확인 후 머지.
- **후속(파킹)**: plot 인과-payoff 발명(B의 "자장가=포도노래" 메커니즘 자동화) = 5.6→7+ 레버, 별개·더 어려움.

---

## 7. 재현 자산 (session scratchpad — ephemeral)

- `run_variant.mjs` — 커스텀 outline + 배포 gpt-4o writer 호출 (E1a/E1b 생성).
- `E1a_enrich.mjs` — gpt-4o beat-enricher (`process.env.OPENAI_API_KEY`).
- `emit_writer_prompt.ts` (deno) — byte-동일 `buildStorybookSystemPrompt` 방출 (E4 Claude/Opus writer 주입용).
- `A_planner_output.json`(A base), `B_planner_perfect.json`(손 outline), `E1_outline20.json`(Claude enriched), `scores.jsonl`, `manifest.json`(book_01~28 arm 매핑).
- **커밋된 harness**: `scripts/probe_book_gen.mjs` (별이/가족 Q&A 고정).

> ⚠️ scratchpad는 세션 종료 시 소멸. 신뢰할 자산 = 커밋된 것 + 이 리포트.

---

## 8. 세션 규율 준수

- ✅ 빌드 없음 (실험만). 배포 함수는 미변경 (A′ Layer1은 이전에 머지·배포됐고 이 세션 진단 대상).
- ✅ 각 실험 전 §7 사전예측 등록. E1a 점 예측 빗나감 → **goalpost 안 옮기고** 반증 분기로 기록.
- ✅ 성공 판정 = 블라인드 judge + 사람 앵커(E6), 자가검증 아님.
- ✅ CLAUDE.md 미변경 (프로덕션화 브랜치에서 갱신).
- ⚠️ 발견: 배포 `generate-story-pages`가 세션 중 OpenAI 401 발생(Supabase `OPENAI_API_KEY` 만료/교체) → 라이브 책 생성도 영향. 사용자가 시크릿 갱신으로 복구.
