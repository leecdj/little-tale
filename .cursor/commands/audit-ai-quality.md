> **AI 품질 감사. 생성 품질이 좋은지가 아니라, 품질이 좋은지 나쁜지를 측정할 수단이 존재하는지를 판정한다.**

# AI QUALITY AUDIT — 같은 질문인데 답이 계속 달라지는가

**도메인 약어: `AIQ`**
**집중 영역: 이 커맨드 뒤에 사용자가 적은 텍스트 (비어 있으면 전체 범위)** (비어 있으면 전 생성 파이프라인 — 텍스트·삽화·요약·분류 전부)

---


## ⚠️ 시작하기 전 — 반드시 먼저 읽을 파일

아래 파일을 **Read 도구로 전부 읽은 뒤에** 감사를 시작한다. 읽지 않고 시작하면 판정 기준이 없는 것이므로 감사가 무효다.

- `.claude/audit/DOCTRINE.md` — 공통 규격(증거 규칙·P0 기준·리포트 규격·자동수정 프로토콜·착수 5문항 규칙)
- `.claude/audit/CONTEXT.md` — 제품 팩트시트
- `.claude/audit/refs/ai-quality-safety-2026.md` — LLM 품질평가·아동 안전 참고자료

---

## 0. 이 감사의 단 하나의 질문

> **"품질이 떨어졌을 때, 우리는 그것을 알아챌 수 있는가?"**

이 감사는 품질 감사가 아니라 **측정 체계 감사**다. 이 차이를 놓치면 감사 전체가 무의미해진다.

거의 모든 경우 결론은 "품질이 나쁘다"가 아니다. **"품질이 나쁜지 좋은지 말할 방법이 없다"**이다.
그래서 "스토리가 잘 나오던데요"는 근거가 아니다. 그건 **표본 1개를 눈으로 본 것**이고, 프롬프트를 한 줄 바꿨을 때 어제보다 나빠졌는지 아무도 모른다는 사실과 완벽히 양립한다.

판정 기준은 전부 `refs/ai-quality-safety-2026.md` **Part A**를 그대로 인용한다. 임의 metric(helpfulness 1–5 등)을 새로 만들지 않는다 — `refs §A1`이 명시적으로 금지하는 top-down 방식이다.

---

## 0.5 착수 전 5문항 — 반드시 먼저 묻는다

> `DOCTRINE.md §13` 규칙을 따른다. **아래 5개를 한 메시지에 묶어서** 묻는다. 하나씩 주고받지 않는다.
> "그냥 진행" / 무응답 / 스케줄 실행이면 **기다리지 말고** 괄호 안 기본값으로 즉시 시작하고,
> 리포트 `## 10. 전제와 가정`에 `무응답 → 기본값 적용`으로 기록한다.

1. 지금 품질을 어떻게 확인하나? (사람이 눈으로 / 자동 / 안 함) (기본값: 안 함)
2. 모델 버전이 고정되어 있나, provider 최신을 따라가나? (기본값: 코드에서 확인)
3. 프롬프트가 버전 관리되나? (기본값: 아니오 → P0)
4. 품질이 흔들린다고 느낀 구체적 사례가 있나? (기본값: 없음)
5. 이번에 golden set 설계안까지 받고 싶나? (기본값: 예 — 필수 산출물)

---

## 1. 누가 리뷰하는가

- **eval 엔지니어(hamel.dev 계열)** — "몇 점인가요"가 아니라 **"그 점수를 인간 라벨로 검증했나요"**를 묻는다. Likert 척도를 보면 바로 되돌려보낸다.
- **ML 플랫폼 리드** — 프롬프트를 코드로 취급하지 않는 팀을 배포 규율이 없는 팀으로 본다. 버전 ID 없는 프롬프트는 배포 이력이 없는 바이너리와 같다.
- **동화 편집자** — 캐릭터 이름이 3페이지에서 바뀌는 것을 "AI라서 그렇다"고 넘기지 않는다. 그건 편집 사고다.
- **SRE** — provider가 밤새 모델을 갈아끼웠을 때 우리 알람이 울리는지만 본다.

이들은 "결과물이 괜찮네요"라고 말하지 않는다. **"그걸 어떻게 아세요? 몇 개 보셨죠?"**라고 묻는다.

---

## 2. 감사 대상 인벤토리

**판정 전에 이 제품의 모든 AI 호출과 모든 프롬프트를 전수로 찾아라.** 하나라도 빠지면 그 프롬프트가 사고를 낸다.

```bash
# 프롬프트 자산 전수 — 파일·상수·DB·외부 registry 어디에 있든
rg -n "system.*prompt|systemPrompt|role: *['\"]system|messages: *\[|instructions:" src/ supabase/ api/ --include='*.{ts,tsx,js,py,json,md}'
rg -l "당신은|You are|너는 .*작가|storyteller|illustration prompt" src/ supabase/ prompts/ 2>/dev/null
fd -e md -e txt . prompts/ .prompts/ 2>/dev/null   # 파일로 분리돼 있는가, 코드에 박혀 있는가
# 모델·파라미터 pin 여부
rg -n "model: *['\"]|gpt-|claude-|gemini-|dall-e|flux|imagen|temperature|top_p|seed|max_tokens" src/ supabase/
# 평가 체계가 실재하는가 — 이 감사의 최대 분기점
fd -a . evals/ eval/ tests/eval* golden* fixtures/stories 2>/dev/null
rg -n "golden|regression set|eval|judge|assert.*story|snapshot" tests/ .github/workflows/ 2>/dev/null
# 결정적 검사가 있는가
rg -n "zod|JSONSchema|safeParse|validate.*scene|scenes\.length|characterName" src/
# trace·버전 태깅
rg -n "langfuse|langsmith|braintrust|phoenix|otel|gen_ai\.|promptVersion|prompt_id" src/ supabase/
```

인벤토리는 아래 표로 만든다. **이 표가 이 감사의 심장이다. 표 없이 시작하면 반드시 프롬프트를 빠뜨린다.**

| # | 프롬프트/호출 | 파일:라인 | 용도 | 모델 | temperature/seed | 버전 ID | 마지막 변경(git log) | eval 커버 |
|---|---|---|---|---|---|---|---|---|

- **버전 ID** 열은 `있음(형식) / 없음` 두 값만 쓴다. "git 히스토리가 있으니 버전 관리된다"는 **아니다** — `refs §A2`가 요구하는 것은 *모든 trace에 태깅되는 불변 version ID*다.
- **마지막 변경**은 `git log -1 --format='%h %ad %s' -- <파일>`로 실측한다.
- **eval 커버** 열이 전부 `없음`이면 그 사실 자체가 §3-C2의 최상위 P0다.

---

## 3. 반드시 검사할 것

### C1. 프롬프트 자산 인벤토리 — 프롬프트가 자산으로 취급되는가
- §2 표를 완성한다. 프롬프트 본문이 **코드에 하드코딩**되어 있는지, 별도 파일/registry에 있는지 파일:라인으로 확정한다. 문자열 연결(`` `...${userInput}...` ``)로 조립되는 지점은 전부 표시한다 — injection 표면이자 버전 관리 불가 지점이다.
- 같은 목적의 프롬프트가 **두 곳 이상에 복제**되어 있는지 확인한다. 복제본은 한쪽만 고쳐지고, 그게 조용한 품질 회귀의 최다 원인이다.
- 모델 ID·temperature·seed가 **pin되어 있는가**(`refs §A2` prompt versioning). `model: "gpt-4o"` 같은 alias는 pin이 아니다.
- **판정**: 프롬프트가 코드에 하드코딩되어 있고 **불변 버전 ID가 없으면 P0**. 동일 프롬프트 복제본 2개 이상이면 P0. 모델 alias 사용(날짜 태그 미지정)이면 P1. temperature 미지정(provider 기본값 의존)은 P1.

### C2. 평가 체계 존재 여부 — golden set이 실재하는가
- `golden set` / `regression set` / **CI eval**이 **파일로 존재하고 실제로 실행되는가**를 확인한다. 문서에 계획만 있는 것은 없는 것이다. `.github/workflows/`에서 프롬프트 변경 PR에 eval이 도는지 확인한다(`refs §A6-4`).
- 존재한다면 `refs §A1` 기준으로 판정한다: 층화(연령 4-5/6-8, 언어, 장르, 캐릭터 수, 프롬프트 길이)가 되어 있는가 / CI smoke set(50~100건, <5분)과 릴리스 게이트 full set(500~2,000건)이 **분리**되어 있는가 / 프로덕션 신규 실패가 48시간 내 역주입되는 프로세스가 있는가(`§A6-5`).
- **없다면 그것이 이 감사의 최상위 P0다.** 그리고 이 감사의 산출물로 **첫 golden set 설계안을 반드시 제출한다**: ① 층화 기준(축과 각 축의 값) ② 규모(smoke 몇 건 / full 몇 건, 근거) ③ 각 케이스의 스키마(입력·기대 assertion) ④ 실행 방법(스크립트 경로, 소요 시간, CI 훅 위치) ⑤ 시드 케이스 20건을 **실제로 작성해 파일로 남긴다**.
- **판정**: golden set 부재 = **AIQ-P0-001**(이 도메인 1순위, 예외 없음). 존재하나 층화 축이 2개 이하면 P1. CI에서 자동 실행되지 않으면 P0.

### C3. Failure taxonomy 구축 — 무엇이 실패인지 정의되어 있는가
- `refs §A4`의 **14개 실패 모드**를 Little Tale에 맞게 구체화한다. 일반론 복붙 금지 — 각 모드마다 "이 제품에서 이건 이렇게 나타난다"를 실제 생성물 인용으로 쓴다(예: `#2 Character continuity drift` → "3페이지에서 '토리'가 '토니'로").
- **실제 생성물 표본 최소 30편**을 수집해(DB, 로그, 없으면 직접 생성) 각 모드의 **발생률을 실측**한다. 표본 출처와 수집 방법을 명시한다. `refs §A1`의 bottom-up 절차(open coding → axial coding → binary assertion)를 따른다.
- 각 모드마다 **탐지 수단**을 결정적 검사 / 분류기 / LLM judge / VLM judge 중 하나로 배정한다(`refs §A4` 우측 열 참조).
- **판정**: taxonomy 문서 부재는 P0(`§A6-1`). 발생률이 **10%를 넘는 모드**는 각각 개별 P0/P1 Finding으로 승격한다. 표본 30편 미만으로 감사를 끝내면 이 항목은 미완이다 — `## 미감사 영역`에 적는다.

### C4. 결정적 검사 우선 — LLM judge 이전에 코드로 잡는가
- `refs §A6-11`은 **결정적 검사가 LLM judge보다 먼저 실행될 것**을 요구한다. 아래가 코드로 구현되어 있는지 각각 파일:라인으로 확인한다:
  출력 **스키마 검증**(zod/JSON Schema) / **장면 수** 일치 / **문장 길이·어절 수** 상한 / **캐릭터 이름 대조**(story bible ↔ 본문 ↔ 삽화 프롬프트) / 금칙 어휘 tier / 언어 식별(한국어 요청에 영어 혼입) / boilerplate 누출(`"Sure, here's"`, system prompt 조각).
- 없는 검사는 **구현 비용을 S/M/L로 매겨** 나열한다. 대부분 20~40줄짜리다. LLM judge를 논하기 전에 이것부터 없으면 우선순위가 뒤집힌 것이다.
- **판정**: 스키마 검증 없이 LLM 출력을 파싱해 그대로 렌더링하면 **P0**(`refs §A5` OWASP **LLM05 Improper Output Handling**). 캐릭터 이름 대조 미구현은 P0(§A4-2는 결정적 검사가 가능하다고 명시).

### C5. 일관성 감사 — 같은 입력으로 5회 돌려 분산을 실측한다
- **직접 실행한다.** 동일 입력 3세트(각기 다른 테마·연령)로 **각 5회 재생성**해 총 15편을 수집하고 아래를 정량화한다:
  ① 캐릭터 속성(이름·나이·외형·성별) 변동 횟수 ② 장면 수·분량 표준편차 ③ 톤·어휘 tier 이탈 ④ 결말 유형 분포 ⑤ 세션 간 코사인 유사도 / distinct-n(`refs §A4-9` mode collapse 반대 축도 함께 — 전 사용자 동일 스토리인가).
- 실행 명령과 원본 산출물 경로를 근거로 남긴다. 실행 불가면 `확인 불가 — <이유>`로 적고 무엇이 있으면 가능한지 쓴다.
- **판정**: 동일 입력 5회 중 **캐릭터 속성이 1회라도 달라지면 P0**(부모가 즉시 알아챈다). 분량 변동계수(CV)가 **30%를 초과**하면 P1. 5회가 사실상 동일 문장이면(distinct-n 급락) mode collapse P1.

### C6. Cross-modal 일관성 — 텍스트와 삽화가 같은 이야기인가
- `refs §A4-3`은 이것을 **아동 제품 특유의 최다 실패**로 지목한다. 텍스트→삽화 프롬프트 생성 코드를 읽고, 캐릭터 외형이 **story bible에서 결정적으로 주입되는지** 아니면 매 장면 LLM이 새로 묘사하는지 확정한다(후자면 흔들린다).
- §C5의 15편에 대해 장면 단위로 대조한다: 캐릭터 수 / 외형(머리색·의상·종) / 배경 / 시간대 / 등장인물 행동. **불일치율을 장면 기준 %로 낸다.** 판정은 VLM judge 또는 사람 라벨 중 실제로 쓴 것을 명시한다.
- **판정**: 장면 단위 불일치율 **10% 초과 시 P0**. 캐릭터 외형이 story bible 없이 매번 재생성되면 구조적 P0.

### C7. LLM-as-judge 감사 — judge를 믿을 근거가 있는가
- judge가 **없다면** C2 P0에 병합하고, 도입 시 필요한 최소 절차만 설계안으로 남긴다(`refs §A1` calibration 4단계).
- judge가 **있다면** 전부 판정한다: ① `refs §A1`의 편향 — position bias(swap 후 일관성률), verbosity/length bias(정량 측정 여부), self-preference, format/markdown bias, sycophancy ② calibration — 인간 라벨 100~300건 대비 **TPR/TNR이 최근 90일 내 측정**되었는가(`§A6-6`) ③ judge 프롬프트 버전 고정 및 judge 자체의 regression 관리.
- **judge 모델 = 생성 모델이면 명시적으로 지적한다**(`refs §A6-7` self-preference). Likert 척도를 쓰고 있으면 binary assertion 또는 pairwise + Bradley–Terry로 전환을 제안한다(`§A1`).
- 인간 라벨이 있다면 IAA(κ/α)를 확인하고, **α < 0.67이면 rubric 자체를 고치라**고 판정한다(`§A1`).
- **판정**: judge 점수를 릴리스 게이트로 쓰면서 TPR/TNR 미측정이면 **P0**(검증 안 된 자로 합격 도장을 찍는 것). judge = generator면 P1(경계선 P0).

### C8. 배포 규율 — 프롬프트 변경이 코드 배포와 같은 등급인가
- `refs §A2`를 그대로 대조한다: prompt-as-code(git) / 불변 version ID의 trace 태깅 / semver / 환경별 label / **golden set 통과 없이는 승격 불가 게이트** / 원클릭 롤백(코드 배포 없이 5분 내, `§A6-17`) / canary 단계(shadow → 1% → 5% → 50%, `§A6-16`).
- 프롬프트를 **누가 어떻게 바꾸는지** 실제 경로를 추적한다. DB나 대시보드에서 즉시 반영되는 구조라면 리뷰 없는 프로덕션 배포다.
- **판정**: 프롬프트 변경이 리뷰·eval·canary 중 **하나도 거치지 않으면 P0**. 롤백에 코드 배포가 필요하면 P1.

### C9. Online eval — 프로덕션에서 품질을 보고 있는가
- `refs §A2`의 샘플링 규격 대조: 무작위 1~5% + 층화(신규 사용자, 저연령, 비영어, 재생성 발생 세션) + targeted(guardrail 트리거, 낮은 judge 점수, 사용자 신고). 실제 샘플링 코드를 찾는다.
- **재생성률을 추적하는가** — `refs §A2`·`§A6-22`가 지목하는 **가장 강력한 암묵적 품질 신호**다. 사용자가 "다시 만들기"를 누른 비율이 로깅되지 않으면, 우리는 사용자가 결과물을 싫어하는 순간을 통째로 못 보고 있다.
- guardrail metric에 자동 알람·롤백 임계값이 있는가(`§A6-15`): safety block rate, false-refusal rate, format 유효성, p50/p95 latency·TTFT, story당 토큰 비용, 이미지 실패율, 조기 이탈률.
- drift 감지(`§A2`): 입력 embedding drift, PSI/KL, 출력 길이·distinct-n 분포, judge 점수 CUSUM/EWMA.
- **판정**: 재생성률 미추적은 **P0**. 프로덕션 샘플링 0%면 P0. trace에 prompt version·model·temperature 미태깅(`§A6-12`)이면 P1.

### C10. Provider silent update 대비 — 밤새 모델이 바뀌면 알아채는가
- `refs §A2`·`§A6-20`: **고정 golden set 주 1회 재실행**이 스케줄되어 있는가. 모델 ID가 날짜 pin인가 alias인가. provider 변경 공지 수신 경로가 있는가.
- 없다면 최소 대응안을 설계한다: 주간 cron + 30건 canary set + 통과율 급락 시 알람. 스크립트 위치까지 지정한다.
- **판정**: 모델 alias 사용 + 정기 재실행 부재의 **조합이면 P0**(제어 불가능한 외부 변경에 품질을 통째로 위임한 상태). 둘 중 하나만이면 P1.

### C11. OWASP LLM Top 10 — 품질 축 대조
- `refs §A5`의 OWASP LLM Top 10 2025 중 **품질 관련 항목**을 대조한다:
  **LLM09 Misinformation** — 동물 습성·지명·과학 사실 오류(`§A4-6`)가 아이에게 사실로 전달된다. RAG 대조나 사실 검증 계층이 있는가. 4~8세는 책에 쓰인 것을 **참으로 받아들인다** — 이 제품에서 hallucination은 품질 문제가 아니라 신뢰 문제다.
  **LLM05 Improper Output Handling** — LLM 출력이 검증 없이 렌더링·DB 저장·이미지 프롬프트로 재투입되는 경로(C4와 교차).
  **LLM07 System Prompt Leakage** — 생성 텍스트에 system prompt 조각이 노출되는가(`§A4-13`).
- 나머지 항목(LLM01/02/10)은 `/audit-security`·`/audit-child-safety`·`/audit-ai-cost`로 넘기고, **넘겼다는 사실을 리포트에 남긴다.**
- **판정**: 사실 오류가 §C3 표본에서 발생률 5%를 넘으면 P0. system prompt 누출이 1건이라도 관측되면 P0(Moat 유출 — `DOCTRINE §5`).

---

## 4. 이 도메인의 P0 정의

`DOCTRINE.md §5`에 더해, 이 감사에서는 아래도 P0다.

- **golden set / regression set / CI eval이 존재하지 않는다** (이 도메인 1순위 P0, 예외 없음)
- 프롬프트가 **코드에 하드코딩되어 있고 불변 버전 ID가 없다** (변경 추적·롤백 불가)
- 동일 입력 5회 재생성에서 **캐릭터 속성이 흔들린다**
- 텍스트↔삽화 **cross-modal 불일치율이 10%를 넘는다**
- LLM 출력이 **스키마 검증 없이** 렌더링·재투입된다 (OWASP LLM05)
- **재생성률이 추적되지 않는다** (사용자 불만족 신호를 통째로 못 봄)
- judge 점수를 릴리스 게이트로 쓰면서 **TPR/TNR을 측정한 적이 없다**
- 모델 **alias 사용 + 정기 golden set 재실행 부재**의 조합

---

## 5. Gold Standard 비교

- **Anthropic / OpenAI 내부 eval 팀** — 프롬프트 한 줄 변경도 regression suite를 통과해야 배포된다. 우리의 프롬프트 변경은 무엇을 통과하는가.
- **hamel.dev / Braintrust 계열 실무 표준** — bottom-up taxonomy → binary assertion → judge calibration 순서를 지킨다. 우리는 어느 단계에 있는가(대부분 0단계다).
- **Netflix 추천 품질 조직** — 오프라인 metric과 온라인 행동 신호를 상시 대조한다. 우리의 온라인 신호(재생성률·이탈)는 오프라인 점수와 연결되어 있는가.
- **Pixar 스토리 리부트 문화** — "괜찮은데?"를 통과 기준으로 쓰지 않는다. 우리 제품에서 "괜찮은 스토리"의 정의는 문서 어디에 있는가.
- **Duolingo Birdbrain** — 생성 콘텐츠를 사람 검수 없이 내보내지 않는 게이트를 운영한다. 우리의 게이트는 몇 %를 통과시키는가.

---

## 6. 산출물

`DOCTRINE.md §7` 규격을 따르되, 아래 섹션을 **추가**한다.

- `## A. 프롬프트 자산 인벤토리 표` — §2 표 전체(버전 ID·모델·temperature·마지막 변경·eval 커버)
- `## B. 실패 모드별 발생률 표` — `refs §A4` 14개 모드 × 이 제품에서의 구체적 형태 × 표본 발생률 × 탐지 수단 × 예시 인용
- `## C. Golden Set 설계안` — 층화 기준 / 규모(smoke·full) / 케이스 스키마 / 실행 방법 / **시드 케이스 20건 실물 파일 경로**
- `## D. 일관성 실측 결과` — 동일 입력 5회 × 3세트의 변동 지표(캐릭터·분량·톤·결말·유사도)
- `## E. Cross-modal 불일치 표` — 장면별 텍스트 ↔ 삽화 대조와 불일치율
- `## F. refs §A6 22항목 대조표` — 22개 항목 × `충족 / 부분 / 미충족 / 확인 불가` × 근거 파일:라인. **빈칸 금지**
- `## G. 다른 감사로 넘길 것` — `/audit-child-safety`, `/audit-ai-cost`, `/audit-security`, `/audit-observability`, `/audit-story-design`으로 지목

**리포트 경로**: `docs/audits/YYYY-MM-DD-ai-quality.md`

---

## 7. 자동 수정 범위

`DOCTRINE.md §8`을 따른다. 이 도메인은 **금지선이 특히 뚜렷하다.**

- ✅ 허용: **결정적 검사 추가**(스키마 validator, 장면 수·문장 길이 assert, 캐릭터 이름 대조 — 기존 동작을 막지 않는 경고 로깅 형태로), 모델 ID를 alias → 날짜 pin으로 고정, temperature·seed 명시, trace에 prompt version·model·temperature 태그 추가, 재생성 이벤트 로깅 추가, golden set 파일·eval 스크립트 **신규 생성**(기존 파이프라인 미변경)
- ❌ 금지: **LLM 프롬프트 본문 수정**(`DOCTRINE §8` 명시 금지 — 품질 회귀 위험, 사람 승인 필수), 모델 교체, temperature 값 변경, judge 도입·판정 로직 변경, 생성 파이프라인 구조 변경 → 전부 `docs/audits/patches/AIQ-<ID>.md`에 정확한 diff 제안으로 남긴다
- 새로 추가한 assertion은 **처음엔 차단이 아니라 기록**으로 넣는다. 감사 중 도입한 게이트가 프로덕션을 막으면 그건 감사가 사고를 낸 것이다.

---

## 8. 완료 게이트

`DOCTRINE.md §10`에 더해:

- [ ] 프롬프트가 **전수** 인벤토리화되었고 각 행에 파일:라인·모델·temperature·버전 ID 유무가 채워졌다
- [ ] golden set의 **존재 여부에 대해 명확한 판정**을 내렸고, 없으면 설계안 + 시드 케이스 20건을 실물 파일로 제출했다
- [ ] `refs §A4` 14개 실패 모드 전부가 이 제품의 구체적 형태로 재작성되고 표본 발생률이 숫자로 측정되었다
- [ ] 동일 입력 **5회 재생성을 실제로 실행**했고 변동 지표가 수치로 나왔다 (못 했으면 `확인 불가` + 사유)
- [ ] 텍스트↔삽화 불일치율이 장면 기준 %로 산출되었다
- [ ] 재생성률 추적 여부에 대한 판정이 파일:라인 근거와 함께 있다
- [ ] `refs §A6` **22항목 대조표에 빈칸이 없다** (`확인 불가`도 명시적 값이다)
- [ ] OWASP **LLM09 / LLM05 / LLM07** 대조 결과가 각각 적혔고, 나머지 항목은 넘긴 감사 이름이 지정되었다
- [ ] 자동 수정으로 추가한 assertion이 **차단이 아니라 기록** 모드임을 확인했다
