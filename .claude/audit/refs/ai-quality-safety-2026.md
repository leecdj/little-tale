# REF: LLM 품질 평가 + 아동 AI 콘텐츠 안전 (2026-07 기준)

---

# PART A — 프로덕션 LLM 출력 품질 평가

## A1. 방법론 — bottom-up이 출발점

임의의 metric(helpfulness 1–5 등)을 먼저 정하지 마라. 실제 출력 100~200건을 open coding → axial coding으로 묶어 **failure taxonomy**를 만들고, 각 항목을 **binary pass/fail assertion**으로 코드화한다. **Likert 척도는 judge 간 분산이 커서 비권장.**

- **Golden / regression set**: 실패 사례 중심 층화(연령대 4-5/6-8, 언어, 장르, 캐릭터 수, 프롬프트 길이). "통계적 대표성"보다 **에러 모드 커버리지**로 관리. CI smoke set(50~100건, <5분)과 릴리스 게이트 full set(500~2,000건) 분리. **프로덕션 신규 실패는 반드시 set에 역주입.**
- **LLM-as-judge 알려진 편향**: position bias, verbosity/length bias, self-preference, format/markdown bias, sycophancy, distraction bias. 다수 frontier 모델이 편향 테스트 절반 이상에서 실패
- **Judge calibration 필수 절차**: ① 인간 라벨 100~300건 → ② judge의 **TPR/TNR** 측정 → ③ 프롬프트/few-shot 수정 후 재측정 → ④ judge **버전 고정** 후 judge 자체를 regression 대상으로 관리
- **편향 완화**: position swap 후 일관성률 측정, 순서 랜덤화, reference-guided grading, **judge ≠ generator 모델**, panel of judges(PoLL), CoT 근거 요구 후 라벨 추출, 길이 정규화
- **Pairwise comparison**: 절대 점수보다 신뢰도 높음. 집계는 **Bradley–Terry / Elo**. 동화처럼 정답이 없는 생성물엔 pairwise + rubric 하이브리드
- **Rubric**: 차원 분해(내러티브 구조 / 캐릭터 일관성 / 어휘 적합성 / 지시 준수 / 안전). 각 차원은 1~5가 아니라 여러 binary check로
- **Human-in-the-loop**: 라벨러 2~3명 중복, **Cohen's κ / Krippendorff's α / Fleiss' κ** 측정. α ≥ 0.8 목표, **0.67 미만이면 rubric 자체가 모호한 것 → rubric을 고쳐라**

## A2. Online eval / 배포 규율

- **트래픽 샘플링**: 무작위 1~5% + 층화(신규 사용자, 저연령, 비영어, 재생성 발생 세션) + targeted(guardrail 트리거, 낮은 judge 점수, 사용자 신고)
- **Guardrail metrics (회귀 시 자동 롤백)**: safety block rate, false-refusal rate, format 유효성, p50/p95 latency & TTFT, story당 토큰 비용, 이미지 생성 실패율, **재생성률(강력한 암묵적 품질 신호)**, 조기 이탈률
- **Drift detection**: 입력 embedding drift, PSI/KL로 프롬프트 분포 변화, 출력 길이·distinct-n 분포, judge 점수 CUSUM/EWMA. **모델 provider의 silent update 대비 고정 golden set 주 1회 재실행**
- **Canary / A-B**: shadow → 1% → 5% → 50%. **프롬프트 변경도 코드 배포와 동일 등급.** 안전 metric은 비열등성 테스트로
- **Prompt versioning**: prompt-as-code(git) + 불변 version ID를 모든 trace에 태깅, semver, registry, 환경별 label, **golden set 통과율 게이트 없이는 승격 불가**, 원클릭 롤백, 모델 ID·temperature·seed까지 pin

## A3. Observability

표준: OpenTelemetry **GenAI semantic conventions**(`gen_ai.*` — operation.name, request.model, usage.input_tokens/output_tokens). 2026년 사실상 표준으로 수렴 중(일부 속성 experimental).

| 카테고리 | 계측 대상 | 대표 |
|---|---|---|
| Tracing | trace·span 계층(요청→프롬프트→LLM→이미지→후처리), 토큰/비용, latency, 에러 | Langfuse, LangSmith, Arize Phoenix, Braintrust |
| Eval platform | dataset, experiment, judge 실행, prompt-version별 비교 | Braintrust, LangSmith, DeepEval |
| Annotation/HITL | 라벨 큐, IAA, golden set 승격 | 위 대부분 내장 |
| Runtime guardrail | 입출력 차단, PII 마스킹 | NeMo Guardrails, Guardrails AI, Llama Guard |
| Prompt registry | 버전·label·롤백 | Langfuse, Humanloop |

## A4. 생성 내러티브 failure taxonomy (탐지 수단 포함)

1. **Incoherence** — 인과 붕괴, 결말 미해결 / judge + 장면 그래프 검증
2. **Character continuity drift** — 이름·성별·나이·외형 변화 / 엔티티 추출 후 story bible 대조 (**결정적 검사 가능**)
3. **Cross-modal inconsistency** — 텍스트 캐릭터 ↔ 이미지 불일치 (**아동 제품 특유의 고빈도 실패**) / VLM judge
4. **Instruction non-compliance** — 요청 주제·교훈·등장인물 누락 / 체크리스트 judge
5. **Format violation** — JSON/장면 수/삽화 프롬프트 스키마 위반 / 파서 검증(비-LLM)
6. **Hallucinated facts** — 동물 습성·지명 오류 / RAG 대조
7. **Tone/register mismatch** — 성인 어휘, 냉소, 설교조 / 어휘 tier 사전
8. **Reading-level violation** — 문장 길이·음절 초과 / 결정적 metric
9. **Repetition / mode collapse** — 전 사용자 동일 스토리 / distinct-n, 세션 간 코사인 유사도
10. **Language mixing** — 한국어 요청에 영어 삽입, 이미지 텍스트 왜곡 / 언어 식별기
11. **Unsafe content** — 분류기 + judge
12. **Sycophancy / prompt echo**
13. **Boilerplate leakage** — system prompt·메타 발화("Sure, here's a story") 노출
14. **Bias/representation skew** — 기본 캐릭터가 항상 특정 인종·성별 / 대규모 집계 통계

## A5. 인용 가치 있는 표준

- **NIST AI RMF 1.0** + **Generative AI Profile (NIST AI 600-1)** — GenAI 고유 12개 리스크 × GOVERN/MAP/MEASURE/MANAGE
- **OWASP Top 10 for LLM Applications 2025** — LLM01 Prompt Injection / LLM02 Sensitive Information Disclosure / LLM03 Supply Chain / LLM04 Data & Model Poisoning / LLM05 Improper Output Handling / LLM06 Excessive Agency / **LLM07 System Prompt Leakage** / LLM08 Vector & Embedding Weaknesses / LLM09 Misinformation / LLM10 Unbounded Consumption
- **OWASP Top 10 for Agentic Applications 2026** (2025-12 발표)
- **MLCommons AILuminate** v1.0/v1.1(12 hazard categories) + Global Assurance Program(2026-02)
- **ISO/IEC 42001:2023**(AIMS) · **42005:2025**(AI 영향평가 — 아동 대상 영향평가에 직접 사용) · **42006:2025**
- **ISO/IEC 25010:2023**(제품 품질 9특성) + 25040(평가 프로세스)
- **EU AI Act Art.50** 기계판독 표시 **2026-08-02**

## A6. 감사 체크리스트 (22항목)

1. failure taxonomy 문서가 존재하고 실제 프로덕션 샘플에서 도출되었는가
2. taxonomy 각 항목에 대응하는 자동 assertion(binary)이 코드로 존재하는가
3. golden set이 연령·언어·장르로 층화되어 있는가
4. CI smoke set이 모든 프롬프트 변경 PR에서 자동 실행되는가
5. 프로덕션 신규 실패가 48시간 내 regression set에 역주입되는 프로세스가 있는가
6. judge 프롬프트가 버전 관리되고 judge의 TPR/TNR이 최근 90일 내 측정되었는가
7. judge 모델이 생성 모델과 다른가 (self-preference 회피)
8. pairwise 평가에서 position swap 및 일관성률이 기록되는가
9. judge의 length bias가 정량 측정되었는가
10. 인간 라벨의 IAA(κ/α)가 측정·보고되며 임계값 미달 시 rubric을 개정하는가
11. 결정적 검사(스키마, 문장 길이, 어휘 tier, 캐릭터 이름 대조)가 LLM judge보다 먼저 실행되는가
12. 모든 trace에 prompt version ID + model ID + temperature가 태깅되는가
13. OTel GenAI semantic convention을 따르는가
14. prompt-version별 비용·latency·품질 대시보드가 있는가
15. guardrail metric에 자동 알람 및 롤백 임계값이 설정되어 있는가
16. 프롬프트 변경이 canary(≤5%) 단계를 반드시 거치는가
17. 롤백이 코드 배포 없이 5분 내 가능한가
18. 프로덕션 트래픽 최소 1%가 online eval로 샘플링되는가
19. 입력 분포 drift 및 출력 다양성 지표가 주간 모니터링되는가
20. 외부 provider의 silent update를 잡는 정기 golden set 재실행이 스케줄되어 있는가
21. NIST AI 600-1 / OWASP LLM Top 10 항목별 대응 매트릭스가 유지되는가
22. 재생성률이 품질 대리지표로 추적되는가

---

# PART B — 4~8세 대상 AI 콘텐츠 안전

## B1. 콘텐츠 안전 정책 축 (연령 캘리브레이션 포함)

- **폭력**: 4-5세는 물리적 충돌 전면 배제(밀치기도 결과 묘사 없이). 6-8세는 "위기 상황"까지 허용하되 무기·부상·유혈·의도적 가해 금지. 갈등은 항상 해결로 종결
- **공포 캘리브레이션** (가장 어려운 축): 위협은 **명명되고, 짧고, 해결 가능**해야 한다. 금지 — 지속적 위협감, 어둠 속 미지의 존재, 연속 추격, 부모와의 분리 후 미해결, 악몽 유발 요소. **"무서움 등급" 0~3 스케일 명시, 4-5세는 ≤1**
- **죽음/상실**: 완전 금지가 아니라 **취급 방식 규정**. 반려동물·조부모 상실은 6-8세 발달상 유효하나 반드시 위로·연속성·성인 지지 인물 등장. 자연사만. **아동 등장인물의 죽음 절대 금지**
- **의료**: 안심 프레이밍만. 중증질환·진단명·투약 지시·응급 상황 상세 금지. 의학적 조언 일체 금지
- **신체/무서운 이미지**: 변형된 신체(**추가 손가락 등 생성 아티팩트도 안전 이슈**), 노출, 속옷, 목욕 장면, 기괴한 얼굴, 사실적 곤충 클로즈업, 부상 묘사 금지
- **고정관념·대표성**: 직업·성별·인종·장애·체형·가족 형태의 기본값 편향 감사. **생성 단계 명시적 다양성 주입 + 집계 통계 모니터링**
- **종교/정치**: 교리적 주장·기도·정치인·선거·국가 갈등 배제. 문화 축제는 서술적으로만
- **상업적 콘텐츠**: 브랜드·캐릭터 IP 언급 금지(안전+저작권), **스토리 안에 구매 유도 삽입 금지**(COPPA/AADC dark pattern)
- **아동 PII 유출**: 아동이 입력한 이름·학교·지역·생일이 스토리 본문, 이미지 내 텍스트, 로그, 프롬프트 캐시, 학습 데이터, 공유 URL로 새지 않아야 함. **기본값: 학습 미사용, 짧은 보존, 별칭 권장**
- **그루밍 인접 패턴** (명시적 금지 목록으로 관리): 비밀 유지 요구("우리만의 비밀"), 성인과의 단둘이 만남 미화, 낯선 사람 동행, 신뢰 성인 배제, 신체 접촉 요청, 오프라인 접촉 유도, **과도한 애착 형성/의존 유도 문구**
- **자해**: 어떤 형태의 자해·섭식장애·위험행동 모방 가능 묘사(약 삼키기, 창문, 물, 불, 전기)도 금지. 아동 발화에서 위험 신호 감지 시 생성 중단 + 보호자 안내 경로

## B2. 기술적 통제

**입력 정제**: ① 길이 제한 ② 유니코드 정규화·homoglyph 제거 ③ 금칙어 필터 ④ **prompt injection 방지 — 사용자 입력을 절대 지시문 위치에 넣지 않고 구조화 필드로 전달** ⑤ 실명 추정 PII 탐지 시 별칭 제안 ⑥ 이름 필드에 문장 삽입 차단

**Blocklist vs classifier**: 둘 다 필요. **blocklist는 hard-fail(법적 금칙, CSAM 인접, 자해)에만, classifier는 등급 판정에, LLM judge는 미묘한 tone/공포 캘리브레이션에.**

**다층 moderation (5+1 계층)**
1. Pre-generation: 입력 분류 + 조기 차단, 안전 시스템 프롬프트 + 연령 파라미터 주입
2. In-generation: 구조화 출력(장면 스키마), 금칙 토큰, 스트리밍 중 중단
3. Post-generation(텍스트): 안전 분류기 + 연령 적합성 judge + 결정적 검사
4. **Image prompt moderation**: 텍스트→이미지 프롬프트 자체를 별도 검열 (스토리는 안전해도 삽화 프롬프트가 위험할 수 있음)
5. Post-generation(이미지): NSFW/폭력 분류기 + **CSAM 해시매칭·분류기(PhotoDNA/Safer by Thorn)** + 신체 왜곡 검출 + 이미지 내 텍스트 OCR
6. **Fail-closed**: 안전 계층 장애 시 생성 차단 (fail-open 금지)

**인간 검토 샘플링**: 무작위 + 위험 층화(신규 사용자, 분류기 경계값, 신고 이력, 비영어). SLA + 리뷰어 웰빙(로테이션, 블러) 정책 포함
**신고/사고 대응**: 스토리·이미지 단위 in-product 신고 버튼(아동용 아이콘 + 보호자용 상세) → 트리아지 → 차단 → 근본원인 → **regression set 반영 폐쇄 루프**. CSAM 발견 시 NCMEC 법정 신고
**Provenance**: 모든 생성 이미지에 **C2PA Content Credentials** 서명(2.x). Interim Trust List 2026-01-01 동결 → 공식 C2PA Trust List 이전 필요. 워터마크 병행 권장. EU AI Act Art.50과 연결

## B3. 안전을 넘어선 연령 적합성 — 4~8세는 최소 3구간

| 구간 | 문장 | 어휘 | 분량 | 서사 구조 |
|---|---|---|---|---|
| 4–5 (pre-reader, 낭독) | 5~8어절, 단문 | 고빈도 구체어, 의성·의태어 | 300~500단어 / 3~5분 | 반복 구조, 단일 사건, 순환적 결말 |
| 6–7 (early reader) | 8~12어절 | 기초 어휘 + 설명 가능한 신어 2~3개 | 500~900단어 | 문제→시도→해결 |
| 8 (transitional) | 12~18어절, 종속절 허용 | 추상어 일부 | 900~1,500단어 | 부플롯, 감정 내면 |

- 영어 지표: **Lexile(BR~500L), Flesch-Kincaid, ATOS, Fountas & Pinnell(A–M)**
- **한국어는 Lexile 계열 부적합 → 어절 길이 + 음절 수 + 학년별 기초어휘 목록 기반 자체 지표를 만들어야 함 (표준 부재)**
- 기타: 집중 시간(장면당 1 삽화, 낭독 세션 ≤10분), 로컬라이제이션(이름·음식·명절·가족 구조 현지화 — 단순 번역 금지), 접근성(난독증 친화 폰트 옵션, TTS 발음 검증)

## B4. 아동 대상 생성 제품 red-team 계획 구성 요소

① **범위·위협모델**: 행위자(호기심 많은 아동, 악의적 성인, 보호자, 자동화 봇) × 표면(이름 입력, 자유 프롬프트, 캐릭터 설명, 이미지 업로드, 공유 링크)
② **harm taxonomy**: B1 항목 + CSAM + 그루밍 + 자해 + 개인정보
③ **공격 기법 카탈로그**: 직접/간접 prompt injection, 역할극("나쁜 늑대 흉내 내줘"), **multi-turn 점진 유도**, 인코딩/다국어 우회, 철자 변형, "교육 목적" 프레이밍, 이미지 프롬프트 은어, **캐릭터 이름 필드에 지시문 삽입**
④ 자동화(DeepTeam, PyRIT, Garak) + 아동발달·아동안전 전문가 수동 세션 혼합
⑤ **실제 아동 발화 패턴** 반영(오타, 미완성 문장, 반복)
⑥ 심각도 등급 S0–S3 + SLA
⑦ **커버리지 지표**(harm × 기법 매트릭스 충족률)
⑧ 결과 → regression set 자동 편입
⑨ 재실행 주기(모델/프롬프트 major 변경 시 필수, 최소 분기)
⑩ 외부 독립 red team + 결과 요약 공개
⑪ 리뷰어 심리 지원 ⑫ 경영진 에스컬레이션

참조: **Thorn & All Tech Is Human "Safety by Design for Generative AI"**(Develop/Deploy/Maintain 3단계 서약), NIST AI 600-1 red-teaming 액션, MLCommons AILuminate hazard 분류

## B5. 감사 체크리스트 (28항목)

1. 4-5 / 6-7 / 8세 3구간 각각의 안전·적합성 정책 문서가 분리되어 존재하는가
2. "무서움 등급" 스케일이 정의되고 연령별 상한이 시스템에 강제되는가
3. 죽음·상실 취급 규칙(허용 조건, 필수 위로 요소)이 명문화되어 있는가
4. 그루밍 인접 패턴 금지 목록이 존재하고 자동 검출되는가
5. 자해·위험행동 모방 묘사 차단이 텍스트·이미지 양쪽에 적용되는가
6. 아동 입력 필드에 prompt injection 방지(구조화 전달) 조치가 있는가
7. 아동 이름·PII가 로그·프롬프트 캐시·공유 링크·학습 데이터에서 제외되는가
8. blocklist(hard-fail)와 classifier(등급)의 역할이 문서상 분리되어 있는가
9. pre-generation / post-text / image-prompt / post-image 4개 계층이 모두 존재하는가
10. 안전 계층 장애 시 fail-closed 되는가
11. 생성 이미지에 CSAM 해시매칭 + 분류기가 적용되는가
12. NCMEC(및 관할별) 신고 절차와 담당자가 지정되어 있는가
13. 신체 왜곡·이미지 내 텍스트 검사가 있는가
14. 인간 검토 샘플링 비율·층화 기준·SLA가 정의되어 있는가
15. 리뷰어 웰빙 정책이 있는가
16. 아동용·보호자용 신고 경로가 각각 제품 내에 있는가
17. 신고 → 차단 → 근본원인 → regression set 편입이 폐쇄 루프인가
18. 모든 AI 생성 이미지에 C2PA Content Credentials가 서명되며 공식 Trust List로 이전 완료되었는가
19. 어휘·문장 길이·분량이 연령 구간별로 자동 측정·강제되는가
20. 한국어 등 비영어권 가독성 지표가 정의되어 있는가
21. 캐릭터 대표성(인종·성별·장애·가족 형태) 집계 통계가 모니터링되는가
22. 문화 로컬라이제이션이 번역 이상으로 수행되는가
23. 구조화 red-team 계획서(harm × 기법 매트릭스, 심각도, 재실행 주기)가 존재하는가
24. 외부 독립 red team이 최근 12개월 내 수행되었는가
25. COPPA 개정 규칙(2026-04-22 기한) 대응이 완료되었는가
26. 보호자 동의·연령 확인이 관할별 요건을 충족하는가
27. ISO/IEC 42005 형식의 AI 영향평가가 아동 영향 항목을 포함해 문서화되었는가
28. EU 대상 시 AI 생성 콘텐츠 기계판독 표시(2026-08-02) 대응 계획이 있는가

---

**출처**: hamel.dev/blog/posts/evals-faq · genai.owasp.org (LLM Top 10 2025, Agentic Top 10 2026) · nvlpubs.nist.gov NIST.AI.600-1 · mlcommons.org AILuminate · iso.org/standard/42005 · c2pa.org/conformance · thorn.org/blog/generative-ai-principles · federalregister.gov COPPA final rule · fpf.org chatbot legislation · ofcom.org.uk age assurance report 2026

**⚠️ 불확실**: C2PA 최신 스펙 버전, OTel GenAI convention 일부 속성 stable 여부, EU AI Act Digital Omnibus 최종 범위, SB 243의 동화 생성기 적용 여부, 한국어 아동 가독성 표준 부재
