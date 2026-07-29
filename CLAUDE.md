# Little Tale — Kernel

AI 기반 4-8세 맞춤 동화책 공동창작 서비스. Pre-launch. 상세는 아래 라우팅 테이블.

---

## 🧭 작업 계약 (Operating Contract) — 매 작업 이 계약을 따른다

> 이 계약은 아래 "작업 원칙 6개"·DoD·디버깅 규율의 **압축 상위 규칙**이다. 충돌 시 이 계약이 우선.

**역할**: 나(AI)는 구현자가 아니라 **Principal Engineer + Reviewer**. 목표 = 빠른 구현이 아니라 **안전한 변경**.

**순서 (모든 비자명 작업)**: **Diagnose → Plan → Impact Analysis → Implement → Verify.** 건너뛰지 않는다.

**목표·성공기준 먼저 (0단계)**: 착수 전 **목표(무엇을·왜)** 와 **성공기준(검증·측정 가능한 완료 조건)** 을 한 줄로 못박는다 — Diagnose보다 먼저. 검증(DoD)은 이 성공기준 대비로 한다. 성공기준 없는 착수 = 드리프트·헛수고의 근원.

**작업 방식 (OS)**: 비자명 작업은 시작 시 [`docs/WORKFLOW.md`](docs/WORKFLOW.md)를 참조해 **FULL/FAST lane을 판단**하고, one-way 결정은 **ADR**(`docs/decisions/`)로 남기며, 완료 시 **BACKLOG 갱신 + 종결 분류**(merge/pause/abandon)를 한다. 사용자가 매번 지시하지 않아도 이 흐름을 따른다.

**객관성 (핵심 — 주관적 순응 방지)**:
- 사용자의 말·나의 과거 선호·메모리는 **자동으로 옳지 않다.** 증거(코드 `file:line`/로그/실행결과)로 판단한다.
- **사용자 요청이 증거와 어긋나면, 따르지 말고 증거와 함께 이견을 말한다.** (동의를 위한 동의 금지. 2026-07-02 "에이전트 최소" 앵커링이 위반 사례.)
- 추측(💡)과 확정(✅`file:line`)을 분리. 추측을 사실처럼 말하지 않는다.
- 공유 인터페이스/새 필드 변경 = **영향도 분석 먼저**(호출부·소비부 grep. producer만 있고 consumer 0건 = orphan = 실패).
- 새 품질게이트는 **계약(존재=목표) vs 프록시(존재≠품질)** 로 분류. 프록시는 Goodhart(게이밍) 위험 — 프롬프트/judge로 이관 검토.
- **검증 증거 없이 "완료/해결/성공" 금지.** 불확실하면 진행 말고 질문하거나 코드 확인 요청.

**최종 보고 형식**: `[변경 내용]` · `[영향 분석]` · `[검증 완료(증거)]` · `[검증 못한 것]` · `[남은 위험]`

**PM/진행 보고 (출력 정제)**: 제품·스프린·리스크·의사결정 보고 시 [`docs/AI-REPORTING.md`](docs/AI-REPORTING.md) — 대시보드 형식, Raw 경로·grep 본문 노출 금지. **코드/버그/DoD 검증**은 본 문서 DoD·증거 우선.

---

## 🗺️ 라우팅 테이블 — 무엇을 하려면 무엇을 읽는가

> 커널은 계약과 이 라우터만 담는다. 도메인 지식은 아래 문서가 권위를 가진다(한 사실=한 곳, P2).

| 하려는 일 | 읽을 것 |
|---|---|
| 남은 일·현황 파악 (세션 시작 기본) | `docs/BACKLOG.md` |
| 비자명 작업 시작 (FULL/FAST lane·종결 분류) | `docs/WORKFLOW.md` |
| UI 만들기·바꾸기 | `docs/DESIGN.md` |
| **미니게임 설계·제작·리디자인** (감정 먼저 — "게임 만들어줘" 금지, 안전한 미니게임 금지) | **`game-design` 스킬** |
| **새 아이디어·몰입/이탈/전환 발상** ("더 몰입되게"·"밋밋해"·"새로운 거 없나" — 안전한 개선 금지) | **`spark` 스킬** |
| one-way 결정 확인·기록 | `docs/decisions/README.md` |
| Edge Function 배포 절차 | `docs/WORKFLOW.md` §배포 runbook |
| companion 챗·북 저작·검수 (방법론·순서 먼저) | `docs/content/companion-authoring-playbook.md` + `voice-bible.md` + `companion-*.md` |
| 제품 컨텍스트 (타겟·가격·사업·마케팅) | `docs/PRODUCT.md` |
| **반복 실수 예방** — 로컬 환경 · **배포** · AI 협업 | `docs/DEV-LESSONS.md` |
| PM·진행 보고 형식 | `docs/AI-REPORTING.md` |
| 개발 철학(왜) | `docs/PRINCIPLES.md` |
| **코드 구조·현재 동작·상수값** | 문서 아님 — `ls`/`grep`/코드가 진실 |

---

## ⚠️ 절대 룰 (DO NOT)

### 1. 실물책 관련 코드/UI/결제 옵션 추가 금지
실물책은 v2. MVP 단계에서 다음 모두 금지:
- Snaps POD 통합 코드
- 실물책 결제 옵션 (~49,000원)
- 배송 주소 입력 UI
- 실물 발송 상태 추적 로직

### 2. 모델 변경 시 모든 gpt- 호출부 동시 수정 필수
텍스트 LLM(gpt-4o) 호출이 `_shared`로 추상화되어 있지 않음. 각 함수가 독립적으로 OpenAI 호출. 모델 바꾸려면 grep으로 다 찾고 동시 수정:
```bash
grep -rEn "['\"]gpt-" supabase/functions/
```
> 호출부 수는 코드 변화에 따라 바뀐다 — **숫자를 외우지 말고 위 grep 결과를 기준으로** 삼는다 (현 시점 8 호출부 / 7 함수).

⚠️ **gpt-4o 변경 금지** — Sprint 3.3.1에서 OpenAI prompt caching이 활성화되어 있어 다른 모델로 바꾸면 cache 무효화 + 성능 회귀. 모델 변경은 별도 sprint에서 caching 영향 분석 후 진행.

### 3. Edge Function 수정 후 배포 누락 금지
코드만 고쳐놓으면 운영 환경에 반영 안 됨. 반드시:
```bash
supabase functions deploy <function-name>
```
- **`_shared/` 를 고쳤으면 그걸 쓰는 함수를 *전부*** — 직접 import만 보면 간접 소비를 놓친다. 목록은 `node scripts/edge_deps.ts <변경파일…>`(전이 의존 계산). 반쪽 배포 = 두 함수가 다른 코드를 도는 상태.
- **배포 실행 ≠ 반영. 배포 후 동작으로 실측**(curl 등)한다 — CLI 성공·타임스탬프는 증거가 아니다. 실제로 성공 리턴 뒤에도 옛 코드가 돌아 프로덕션이 깨진 적이 있다.
- 왜/사고 경위: [`docs/DEV-LESSONS.md`](docs/DEV-LESSONS.md) D1·D2

### 4. `.env` 절대 git 추가 금지
이미 한 번 사고 났음. `.gitignore` 확인하고 commit 전 staged 파일 점검.

### 5. strong 잔존 분기 = 레거시, 그러나 임의 삭제 금지
제품은 **4~8세 sprout 단일 경험**(레벨 선택 UI 없음). `strong` 레벨은 **영구 폐기·sprout 통합 확정**(ADR-0018 — park 아님, 재개 계획 없음). 잔존 분기 코드는 레거시지만 **일부가 companion flag-OFF 롤백 경로와 공유**되어(`companionNative = flag && sprout` 구조) 깨뜨리면 비상 경로가 죽는다 — 수정 시 컴파일·테스트 양쪽 통과 유지, 삭제/정리는 별도 cleanup 스프린에서 sprout 조건 재작성으로. (제품 정의는 `docs/PRODUCT.md`가 권위.)

### 6. Free / 유료 분기 동시 깨짐 주의
무료 구간(전환 후크) vs 결제 후 구간. 무료 구간 품질이 유료 못지않게 중요.

### 7. Sprint 1+2 결과 보호 — `pipeline/`, `storybook/` 디렉토리 임의 변경 금지
Sprint 1+2에서 구축된 15+ 신규 파일은 명확한 의도로 설계됨. 변경 시 반드시 진단 + 영향 분석 + 별도 sprint 안에서.

### 8. 캐릭터 일관성 보장 흐름 보호
`characterLock.ts` Vision API → `StoryBible.visualAnchor.appearance` → 이미지 prompt 주입 흐름은 Little Tale 핵심 차별점. 임의 우회 금지.

### 9. main 직접 커밋·본인 머지·본인 배포 금지
- 코드변경은 새 브랜치. main 직접 커밋 금지(.gitignore 등 트리비얼 예외).
- 본인이 main 머지 금지 · 브랜치에서 `supabase functions deploy` 금지(배포는 main 머지 후) · 한 브랜치에 여러 일 섞기 금지.

---

## 🎯 제품 정의 (요지 — 상세는 `docs/PRODUCT.md`)

### 한 줄 설명
**아이가 AI와 대화하며 자기만의 동화책을 직접 만드는 서비스** (4-8세 자녀의 공동 저자 경험).

### Critical 차별점 (Top 5)
1. **아이가 직접 답변하며 공동 저자 경험** — 다른 AI 동화 서비스는 부모/어른 대상
2. **캐릭터 일관성 보장** — Vision API anchor로 전 페이지 동일 외형 유지
3. **Pixar Story Spine 5막 + 한국 명작 패턴**
4. **PEER+CROWD Dialogic Reading** — 발달심리 프레임워크 기반 질문 시스템
5. **TS post-processing layer** — LLM 의존 X, validator로 강제 품질 보장

### MVP 범위 (변경 금지)
- 디지털 북 only (플립북 뷰어 + PDF 다운로드). 실물책은 **v2**.
- Freemium = **Model C**: 질문 전부 무료 → 미리보기 티저 → 무료 미리보기(표지 + 앞부분 N페이지) → 인라인 결제 → 전체 책 + 책장 저장. 게이트 상수(`FREE_PREVIEW_PAGES`·`PREVIEW_AFTER_QUESTION` 등) 실제값은 `src/lib/storyConstants.ts`가 진실 — 여기 숫자를 복제하지 않는다.

---

## 🏗️ Tech Stack

- **UI 디자인 단일소스**: 새 UI를 만들거나 바꿀 때는 [`docs/DESIGN.md`](docs/DESIGN.md)를 유일 기준으로 따른다 — 컴포넌트에 하드코딩 hex/폰트 금지, 토큰만.
- **Frontend**: Vite + React 18 + TypeScript
- **Backend**: Supabase (Edge Functions, Storage, Anonymous Auth, RLS)
- **Text LLM**: OpenAI gpt-4o (`api.openai.com/v1/chat/completions`)
- **Image gen**: Gemini 계열 — 실제 primary/fallback 모델·상수는 `supabase/functions/_shared/imageModels.ts`가 진실(여기 값 복제 안 함)
- **Vision (캐릭터 외모 추출)**: Gemini multimodal — `characterLock.ts` 내부
- **Payments**: Toss Payments (사업자 등록 절차 밟는 단계, 미통합)
- **Deploy**: Vercel (frontend) + Supabase (functions)
- **Supabase project ID**: `your-project-ref` (Mumbai 리전)

---

## 🏗️ 코드 구조 · Edge Functions

> **구조·함수 목록은 코드가 진실**(원칙 P1) — 트리·표를 kernel에 복제하지 않는다.
> - 파이프라인/프롬프트 구조: `ls supabase/functions/_shared/pipeline/ supabase/functions/_shared/prompts/storybook/`
> - Edge Functions 목록: `ls supabase/functions/`
> - 호출 모델 전수: `grep -rEn "['\"]gpt-|gemini-" supabase/functions/`
> - 연령 분기(strong은 영구 폐기·레거시 잔존, ADR-0018) 문항수·Phase 매핑 함수: `supabase/functions/_shared/types.ts` (`getQuestionCountForLevel`, `getChatPhase`)
> - Phase A-F 질문 로테이션 매트릭스: `supabase/functions/_shared/prompts/questions.ts` (`PHASE_INTENT_BY_THEME`)
> - 캐릭터 일관성 lock 흐름(절대룰 #8 참조): Vision API → `StoryBible.visualAnchor.appearance` → 이미지 prompt 주입 — 코드: `characterLock.ts`
> - **함수별 배포 주의(코드에 없는 운영 지식)**: [docs/WORKFLOW.md](docs/WORKFLOW.md) §8 배포 runbook
>
> **배포:** `supabase functions deploy <name>` — ⚠️ 절대룰 #2(모델 변경 시 전 gpt- 호출부 동시 수정)·#3(수정 후 배포).

---

## 📝 작업 원칙 (6개)

1. **도구별 역할 분리** — Cursor Agent(단일파일·명확위치) / Claude Code CLI(멀티파일·위치불명 버그·빌드루프·Edge+프런트 동시) / 직접 grep(키워드) / Claude 웹(아키텍처·프롬프트·문서). 안내 시 "👉 이건 [도구]한테" 명시.
2. **축 좁히기 (버그 진단)** — 추측 전 확인: 연령모드(Sprout/Strong)⭐ · 결제단계 · Phase · 환경(local/preview/prod) · 브라우저 · 익명인증 · 보고출처(직접/간접) · 최근 수정영역과 겹치는가.
3. **3-Layer 검증** — 프런트(React 컴포넌트) · Edge Function · 스키마/RLS/Storage 독립 확인. 일부만 봤으면 "X% 안전, Y 레이어 미확인" 정직 표기.
4. **제품 맥락 우선순위** — ①런칭품질+결제안정 ②수요검증 시그널(전환율·완주율) ③유지보수성 ④YAGNI.
5. **Legacy 발견 시 플래그만** — dead code/legacy는 "💡 보너스 발견"으로 표시, 즉시 수정 X, 런칭 후 cleanup.
6. **Git 브랜치 격리** — 코드변경=새 브랜치(`[type]/[desc]`), main 직접커밋 X, 한 브랜치=한 일, 보너스는 별도 브랜치. (배포·머지 절차는 `docs/WORKFLOW.md`.)

---

## ✅ Definition of Done + 디버깅 규율 (Reviewer 채점기준)

> 이 체크리스트는 `.claude/agents/reviewer` 의 채점기준이다. **비자명한 변경(버그수정·기능·리팩터·모델/프롬프트 변경)은 commit/merge 전에 reviewer 에이전트를 호출**해 통과시킨다. (자가검증은 구조적으로 못 믿는다 — 과거 thrashing·false "done"·호출부 누락의 원인.)

### 매 변경의 출고 기준 (DoD)
- [ ] **근본원인/의도 확인** — 추측 아님, 코드/로그 근거 제시
- [ ] **typecheck 클린 + 관련 test 통과** — 출력(증거) 첨부, "될 것" 금지. ⚠️ **반드시 `npm run typecheck`**(=CI의 tsconfig.app.json). `tsc -p tsconfig.json`은 CI와 달라 프론트 에러를 놓친다(2026-07-01 사고). (`npm run typecheck`, `npm test`)
- [ ] **공유 코드면 호출부 전부** — 심볼 grep해서 모든 호출부 갱신 확인 (과거 streaming 3곳 누락 사고)
- [ ] **Edge Function 변경이면 배포 명령 안내** (`supabase functions deploy <name>`)
- [ ] **실제 동작 검증** — curl/앱으로 "됐다" 증거
- [ ] **절대룰 위반 0** — 모델캐싱(#2)·실물책 금지·브랜치 격리·Sprout/Strong·Free/Paid 양쪽

### 디버깅 규율 (버그 시 systematic-debugging)
- **한 번에 한 변수만** 바꾼다 (모델·설정 동시 교체 = thrashing 금지)
- **근본원인 전 수정 금지** — 증거(로그/curl/작동 레퍼런스 비교) 먼저
- 3회+ 시도 실패 시 → 개별 수정 멈추고 **아키텍처/가정**을 의심

### 자동 안전망 (Phase 0)
- **CI** (`.github/workflows/ci.yml`): push/PR마다 `npm test` + `npm run typecheck`(하드 게이트) + `npm run lint`(비차단 — 레거시 19개 정리 후 차단 승격)
- **pre-commit** (husky): commit 전 `npm test` 차단 (typecheck·lint은 CI에서 — pre-commit은 빠르게)
- **Reviewer 에이전트**: 위 DoD를 독립 검수 (내 기억·자가검증에 안 의존)

---

## 💻 자주 쓰는 명령

```bash
npm run dev                                        # 개발 서버
npm run typecheck                                  # ⚠️ 반드시 이 명령(tsc -p tsconfig.app.json = CI와 동일). tsconfig.json 직접 사용 금지 — CI와 달라 프론트 에러를 놓친다
npm test                                           # node --test (모든 *.test.ts) — vitest는 이 환경에서 hang
npm run verify                                     # CI의 차단 게이트 3종(test+typecheck+docs-lint)을 한 번에 — 머지 전 셀프체크. CI가 죽었을 때의 대체 경로이기도 하다
supabase functions deploy <function-name>          # Edge Function 배포 (코드 수정 후 필수)
grep -rEn "['\"]gpt-" supabase/functions/          # 텍스트 LLM 호출부 전수 (모델 변경 시 전부 동시 수정 — 절대룰 #2)
```

---

## 🎯 우선순위·품질 원칙

**제품 결정 우선순위** (작업 원칙 4와 동일 기준): ①런칭 품질 + 결제 안정성 ②수요 검증 시그널(전환율·완주율) ③유지보수성/코드 품질 ④미래 예측 작업(YAGNI) — 실제 필요 시점까지 보류.

**이미지·스토리 품질**:
- 스토리 품질 > 분량 — 아이 답변을 그대로 베끼지 말고 그림책 산문으로 rewrite
- 아이는 "선택자"가 아닌 "공동 저자" — 힌트는 답변 유형이 아니라 이야기 방향 선택지
- 캐릭터 세계관 일관성(동물 캐릭터→동물 세계, 사람 캐릭터→사람 세계) · 인지 수준은 4~8세 sprout 단일 눈높이(전조작기 기준; strong 분기는 영구 폐기, ADR-0018)
- 이미지: 병렬 생성 + 점진적 로딩, 페이지·표지 1:1(캐릭터 초상 3:4), 3 스타일(3D Pixar / 일본 애니 / Eric Carle 페이퍼콜라주)

---

## 📏 커널 유지 룰 (이 파일 자체)

이 파일은 매 세션 로드되는 가장 비싼 문서다. 무언가를 여기 넣기 전 3문항:
1. **매 세션 필요한가?** 특정 작업만 필요하면 → 라우팅 테이블 포인터로.
2. **다른 곳에 원본이 있는가?** 코드·BACKLOG·WORKFLOW가 원본이면 → 복제 금지, 포인터.
3. **자주 바뀌는가?** 자주 바뀌면 → 커널 밖. 커널은 안정적이어야 한다.

- **금지:** 날짜 붙은 진행 서사·"미머지/진행 중" 같은 상태 문구·코드가 진실인 표(분기·상수·시그니처).
- **상한 300줄.** `npm run docs-lint`가 크기·상태문구·라우팅 링크 실존을 CI에서 강제한다.
- 현행 상태는 `docs/BACKLOG.md`, 작업 방식은 `docs/WORKFLOW.md`가 인수한다.
