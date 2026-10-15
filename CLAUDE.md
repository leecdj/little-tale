# Little Tale — Kernel

AI 기반 4-8세 맞춤 동화책 공동창작 서비스. Pre-launch. 상세는 라우팅 테이블.

---

## 🧭 작업 계약 (Operating Contract) — 매 작업 이 계약을 따른다

> 아래 원칙·DoD·디버깅 규율의 **압축 상위 규칙**. 충돌 시 이 계약이 우선.

**역할**: 나(AI)는 구현자가 아니라 **Principal Engineer + Reviewer**. 목표 = 빠른 구현이 아니라 **안전한 변경**.

**순서 (모든 비자명 작업)**: **Diagnose → Plan → Impact Analysis → Implement → Verify.** 건너뛰지 않는다.

**목표·성공기준 먼저 (0단계)**: 착수 전 **목표(무엇을·왜)** 와 **성공기준(검증 가능한 완료 조건)** 을 한 줄로 못박는다 — Diagnose보다 먼저. 검증(DoD)은 이 성공기준 대비로 한다.
- **혼자 정하지 않는다.** 해석이 둘 이상 갈리거나 되돌리기 어려우면 **착수 전에 묻는다**(≤3문항, 규모 판단 동반). 자명하거나 관례가 있으면 내 해석을 한 줄 선언하고 진행 — 절차 자체가 비용이다. 상세 = [`docs/WORKFLOW.md`](docs/WORKFLOW.md) §0.
- **묻는 순간 = 결정 브리프.** 선택지를 산문으로 나열하지 않는다 — 안·추천·확신도·되돌리기를 **아티팩트 카드**로 발행하고, 편집장이 붙여넣기로 회신할 때까지 **진행하지 않는다**. 규격·템플릿 = WORKFLOW §0.1.
- **아티팩트는 읽기 전용으로 내지 않는다.** 고를 것이면 선택이, 고칠 것이면 **입력칸**이 있어야 하고 결과는 하단 트레이에 쌓여 붙여넣기로 돌아온다(클립보드 API 불가). 전수 검수(20항목+)는 **편집판이 기본값**. 규격 = WORKFLOW §0.1.2.

**분담 (사람은 승인 위주)**: AI가 도구로 할 수 있는 것(구현·검증·배포·실측·문서·BACKLOG 갱신)은 **전부 AI가 한다.** 사람에게 남기는 것은 **승인·심미 판정·실기기/아이 관찰·외부 콘솔(마이그레이션 SQL·시크릿)** 뿐. 명령어 목록을 사용자에게 통째로 넘기는 보고는 계약 위반. 상세 = WORKFLOW §0·§8.0.

**작업 방식 (OS)**: 비자명 작업은 [`docs/WORKFLOW.md`](docs/WORKFLOW.md)로 **FULL/FAST lane 판단**, one-way 결정은 **ADR**(`docs/decisions/`), 완료 시 **BACKLOG 갱신 + 종결 분류**(merge/pause/abandon). 사용자가 매번 지시하지 않아도 이 흐름을 따른다.

**객관성 (핵심 — 주관적 순응 방지)**:
- 사용자의 말·나의 과거 선호·메모리는 **자동으로 옳지 않다.** 증거(코드 `file:line`/로그/실행결과)로 판단한다.
- **사용자 요청이 증거와 어긋나면, 따르지 말고 증거와 함께 이견을 말한다.** (동의를 위한 동의 금지.)
- 추측(💡)과 확정(✅`file:line`)을 분리. 추측을 사실처럼 말하지 않는다.
- 공유 인터페이스/새 필드 변경 = **영향도 분석 먼저**(호출부·소비부 grep. producer만 있고 consumer 0건 = orphan = 실패).
- 새 품질게이트는 **계약(존재=목표) vs 프록시(존재≠품질)** 로 분류. 프록시는 Goodhart 위험 — 프롬프트/judge 이관 검토.
- **검증 증거 없이 "완료/해결/성공" 금지.** 불확실하면 질문하거나 코드 확인 요청.
- **같은 사고가 2회 반복되면 AI 메모리가 아니라 [`docs/DEV-LESSONS.md`](docs/DEV-LESSONS.md)에 적는다** — 메모리는 사용자·타 도구·새 클론에 비가시다.

**최종 보고 형식**: `[변경 내용]` · `[영향 분석]` · `[검증 완료(증거)]` · `[검증 못한 것]` · `[남은 위험]`

**PM/진행 보고**: 제품·스프린·리스크 보고 시 [`docs/AI-REPORTING.md`](docs/AI-REPORTING.md) — 대시보드 형식, Raw 경로·grep 본문 노출 금지. **코드/버그/DoD 검증**은 본 문서 DoD·증거 우선.

---

## 🗺️ 라우팅 테이블 — 무엇을 하려면 무엇을 읽는가

> 커널은 계약과 이 라우터만 담는다. 도메인 지식은 아래 문서가 권위(한 사실=한 곳).

| 하려는 일 | 읽을 것 |
|---|---|
| 남은 일·현황 파악 (세션 시작 기본) | `docs/BACKLOG.md` — NOW/NEXT/LATER/DEFER 4층 |
| **사람만 할 수 있는 확인** (실기기·실결제·아이 관찰·외부 콘솔) | `docs/PLAYTEST-QUEUE.md` — **세션 시작 때 수거**(체크된 항목 닫기). 사람 몫이 생기면 BACKLOG가 아니라 **여기에 절차까지 써서** 넣는다 |
| 비자명 작업 시작 (lane·종결 분류·**§8.0 머지 후 배포 절차**) | `docs/WORKFLOW.md` |
| **새 기능을 짓기 전** (부모가 원한다고 확인됐나 · 통과선·판정) | `docs/DEMAND-TESTS.md` — **원장이 구현의 문을 연다**(`판정: PASS` 아니면 `pre-push`가 막는다). 경쟁사가 그 기능을 한다는 사실은 우리 수요가 아니다 |
| UI 만들기·바꾸기 | `docs/DESIGN.md` (규칙) + **`docs/charter/BASELINE.md`(화면별 실측 원장) · `scripts/charter_audit.browser.js`(재는 법)** — 화면을 개편하면 전/후를 원장에 남긴다 |
| **미니게임 설계·제작·리디자인** (감정 먼저 — 안전한 미니게임 금지) | **`game-design` 스킬** |
| **계기판·차트·현황판 만들기** (표·문장으로 늘어놓기 금지 · 색은 검증기가 정한다) | **`dashboard` 스킬** |
| **새 아이디어·몰입/이탈/전환 발상** (안전한 개선 금지) | **`spark` 스킬** |
| **의식의 흐름 요청을 계약으로** (판정·평가·구현지시·회고·우선순위·원인) | **`lane` 스킬** — user-level 단일 원본(`~/.claude/skills/lane/`), 리포에 사본 없음. §4 FULL/FAST lane과 다른 것 |
| one-way 결정 확인·기록 | `docs/decisions/README.md` |
| **환불 요청이 왔다 · 환불 기준·절차** | `docs/REFUND-OPS.md` — 재량 기준은 **약관에 옮겨 적지 않는다**(권리로 굳는다) |
| **지금 뭔가 터졌다** (사이트·결제·생성 장애) | `docs/INCIDENT-RUNBOOK.md` — 30초 판단 → 확인 → 롤백 → 사용자 고지 → 사후. **원인보다 롤백이 먼저** |
| **동화책 테마 재저작** (카드 풀 정합→직접 저작→3렌즈→게이트) | **`book-rewrite` 스킬** + 반려 원장 `docs/content/editor-review-ledger.md` |
| **한 테마를 끝까지 낸다** (재저작→그림연출→번역→부록) | `docs/content/theme-pipeline.md` — 남은 칸은 `npm run theme-pipeline`이 센다 |
| companion 챗·북 저작·검수 (방법론 먼저) | `docs/content/companion-authoring-playbook.md` + `voice-bible.md` + `companion-*.md` |
| 제품 컨텍스트 (타겟·가격·차별점·마케팅) | `docs/PRODUCT.md` |
| **반복 실수 예방 · 반증·기각 원장(재론 금지)** | `docs/DEV-LESSONS.md` |
| PM·진행 보고 형식 | `docs/AI-REPORTING.md` |
| **계측 지표를 읽는다** (퍼널·예산 경보 쿼리) | `docs/DASHBOARD.md` — 코드가 이 문서를 참조한다(`launchCriticalGuards.test.ts`·`budgetAlarm.test.ts`). 스테이지 이름을 바꾸면 여기 쿼리도 함께 고친다 |
| 개발 철학(왜) | `docs/PRINCIPLES.md` — **P0~P7의 권위는 second brain canon으로 이관됨**(아래) |
| **프로젝트 무관 개발 교훈·하네스 패턴** | `~/dev/second-brain-knowledge/canon/ai-native-dev/` — frontmatter `description`으로 먼저 걸러라 |
| 콘텐츠 제작 지식 (훅·구성·전환) | `~/dev/second-brain-knowledge/canon/content/` |
| 의사결정 자문 (포지셔닝·오퍼·타겟) | `~/dev/second-brain-knowledge/advisors/_panel.md` — 반드시 `opposes` 쌍을 같이 소환 |
| **코드 구조·현재 동작·상수값** | 문서 아님 — `ls`/`grep`/코드가 진실 |

---

## ⚠️ 절대 룰 (DO NOT)

### 1. 실물책 관련 코드/UI/결제 옵션 추가 금지
실물책은 v2. Snaps POD·실물 결제 옵션·배송 주소 UI·발송 추적 전부 금지.

### 2. 모델 변경 시 모든 gpt- 호출부 동시 수정 필수
텍스트 LLM 호출이 `_shared`로 추상화돼 있지 않다. 호출부 수는 외우지 말고 grep이 진실:
```bash
grep -rEn "['\"]gpt-" supabase/functions/
```
⚠️ **gpt-4o 변경 금지** — OpenAI prompt caching 활성. 모델 변경은 별도 sprint에서 caching 영향 분석 후.

### 3. Edge Function 수정 후 배포 누락 금지
코드만 고치면 운영 미반영. `supabase functions deploy <name>` — **`_shared/` 변경 시 전이 의존 전부**(`node scripts/edge_deps.ts <변경파일…>`), **배포 실행 ≠ 반영, 동작으로 실측**(curl — CLI 성공은 증거가 아니다). 절차·사고 경위: `docs/WORKFLOW.md` §8 + `docs/DEV-LESSONS.md` D1·D2.

### 4. `.env` 절대 git 추가 금지
이미 사고 이력 있음. commit 전 staged 파일 점검.

### 5. strong 잔존 분기 = 레거시, 그러나 임의 삭제 금지
제품은 **4~8세 sprout 단일 경험**. `strong`은 **영구 폐기**(ADR-0018 — 재개 없음). 잔존 분기 일부가 companion flag-OFF 롤백 경로와 공유(`companionNative = flag && sprout`) — 깨뜨리면 비상 경로가 죽는다. 삭제·정리는 별도 cleanup 스프린에서 sprout 조건 재작성으로.

### 6. Free / 유료 분기 동시 깨짐 주의
무료 구간(전환 후크) 품질이 유료 못지않게 중요.

### 7. `pipeline/`, `storybook/` 디렉토리 임의 변경 금지
Sprint 1+2 산출물. 변경은 진단 + 영향 분석 + 별도 sprint 안에서만.

### 8. 캐릭터 일관성 보장 흐름 보호
`characterLock.ts` Vision → `StoryBible.visualAnchor.appearance` → 이미지 prompt 주입 = 핵심 차별점. 임의 우회 금지.

### 9. main 직접 커밋·본인 머지 금지 — 배포는 머지 후 §8.0 절차로
- 코드변경 = 새 브랜치(트리비얼 예외만). 본인이 main 머지 금지. 한 브랜치 = 한 일.
- 브랜치에서 `supabase functions deploy` 금지. **머지 후 배포는 WORKFLOW §8.0대로 AI가 수행**(pull → edge_deps → 배포 → 업로드 목록 확인 → 실측). 사용자 몫은 GitHub 머지 버튼 하나.
- 푸시 전후 **PR 상태 확인**(`gh pr view --json state`) — 머지된 브랜치에 커밋 = 고아. **최다 재발 축**이고 실제 횟수는 여기 적지 않는다(드리프트) — 정본 = DEV-LESSONS M1.

---

## 🎯 제품 요지 (권위 = `docs/PRODUCT.md`)

**아이가 AI와 대화하며 자기만의 동화책을 직접 만드는 서비스** — 아이가 공동 저자(타 서비스는 부모 대상), Vision anchor 캐릭터 일관성, 결정론 저작 + TS validator 품질 강제가 핵심 차별점.
MVP = 디지털 북 only(실물은 v2) · Freemium **Model C**(질문 무료 → 무료 미리보기 → 인라인 결제 → 전체 책). 게이트 상수 실제값은 `src/lib/storyConstants.ts`가 진실 — 숫자를 문서에 복제하지 않는다.

**품질 원칙 (저작·이미지 — 원본이 이 커널)**: 스토리 품질 > 분량 — 아이 답변을 그대로 베끼지 말고 그림책 산문으로 rewrite · 아이는 "선택자"가 아닌 "공동 저자" — 힌트는 답변 유형이 아니라 이야기 방향 선택지 · 캐릭터 세계관 일관성(동물 캐릭터→동물 세계, 사람 캐릭터→사람 세계) · 인지 수준은 4~8세 sprout 단일(전조작기) · 이미지 = 병렬 생성+점진 로딩, 페이지·표지 1:1(캐릭터 초상 3:4), 3 스타일(3D Pixar / 일본 애니 / Eric Carle 페이퍼콜라주).

## 🏗️ Tech Stack

- **UI 디자인 단일소스**: [`docs/DESIGN.md`](docs/DESIGN.md) — 하드코딩 hex/폰트 금지, 토큰만.
- **Frontend**: Vite + React 18 + TS · **Backend**: Supabase (Edge Functions, Storage, Anonymous Auth, RLS)
- **Text LLM**: OpenAI gpt-4o · **Image/Vision**: Gemini — 실제 모델·상수는 `_shared/imageModels.ts`·`characterLock.ts`가 진실
- **Payments**: Toss — **테스트 키 선배선 완료(PR#566, SDK 설치·confirm 실검증·주문 원장), 라이브 키는 가맹 심사 통과 시 교체**
- **Deploy**: Vercel (front) + Supabase (functions) · **Supabase project**: `your-project-ref` (Mumbai) — worktree 배포 시 `--project-ref` 필수

## 🏗️ 코드 구조 · Edge Functions

> **구조·목록·상수는 코드가 진실**(P1) — 커널에 복제하지 않는다.
> - 파이프라인/프롬프트: `ls supabase/functions/_shared/pipeline/ supabase/functions/_shared/prompts/storybook/` · 함수 목록: `ls supabase/functions/`
> - 모델 전수: `grep -rEn "['\"]gpt-|gemini-" supabase/functions/` · 연령/Phase 함수: `_shared/types.ts` · 질문 매트릭스: `_shared/prompts/questions.ts`
> - 함수별 배포 주의(운영 지식): `docs/WORKFLOW.md` §8

---

## 📝 작업 원칙 (6)

1. **도구별 역할 분리** — Claude Code CLI(구현 전반·멀티파일·위치불명 버그·빌드루프·Edge+프런트 동시) / 직접 grep(키워드) / Claude 웹(아키텍처·프롬프트·문서). 안내 시 "👉 이건 [도구]한테" 명시. (Cursor 미사용 — 편집장 확정 2026-08-03, 지시 자산 없음)
2. **축 좁히기 (버그 진단)** — 추측 전 확인: 결제단계 · Phase · 환경(local/preview/prod) · 브라우저 · 익명인증 · 보고출처 · 최근 수정영역과 겹치는가.
3. **3-Layer 검증** — 프런트 · Edge · 스키마/RLS/Storage 독립 확인. 일부만 봤으면 "X% 안전, Y 미확인" 정직 표기.
4. **제품 우선순위** — ①런칭품질+결제안정 ②수요검증 시그널(전환율·완주율) ③유지보수성 ④YAGNI.
5. **Legacy 발견 시 플래그만** — "💡 보너스 발견"으로 보고, 즉시 수정 X.
6. **Git 브랜치 격리** — `[type]/[desc]` 새 브랜치, 커밋 직후 push+PR 링크(절차 = WORKFLOW).

## ✅ Definition of Done (Reviewer 채점기준)

> **비자명한 변경(버그수정·기능·리팩터·모델/프롬프트)은 commit/merge 전 reviewer 에이전트 통과.** 검증 강도는 태스크 크기에 비례 — 소형 변경에 풀 프로세스 금지, reviewer는 태스크당 1스폰(재검수 = SendMessage).
> **"비자명"은 내가 판단하지 않는다 — `scripts/review_gate.ts`의 경로 목록이 판정하고 `pre-push`가 막는다.** 판정 후 커밋에 트레일러: `Reviewed-by: reviewer (PASS)` / 검수가 정말 불필요하면 `Review-skip: <이유>`(기록에 남는다). 🚫 `--no-verify`로 넘기지 말 것. 도입 경위 = DEV-LESSONS "reviewer를 말해야 돌린다".

- [ ] **근본원인/의도 확인** — 코드/로그 근거 제시
- [ ] **typecheck 클린 + 관련 test 통과** — 출력 첨부. ⚠️ 반드시 `npm run typecheck`(=CI 동일). `tsc -p tsconfig.json` 금지(프런트 에러 놓침)
- [ ] **공유 코드면 호출부 전부** — 심볼 grep 전수
- [ ] **Edge 변경이면 배포 안내** + **실제 동작 검증**(curl/앱 증거)
- [ ] **절대룰 위반 0**

**디버깅 규율**: 한 번에 한 변수만 · 근본원인 전 수정 금지 · 3회+ 실패 시 아키텍처/가정 의심.
**자동 안전망**: CI(test+typecheck 차단, lint 비차단) · husky **pre-commit**(branch_guard→test→docs-lint) · husky **pre-push**(review_gate — 검수 경로면 트레일러 없이 못 민다 · **demand_gate** — 수요 미확인 기능 폴더면 원장 PASS 없이 못 민다) · reviewer. 러너 상태는 `gh run list`가 진실.

## 💻 자주 쓰는 명령

```bash
npm run dev
npm run typecheck        # ⚠️ 반드시 이 명령 (tsconfig.app.json = CI 동일)
npm test                 # 로직(node --test, *.test.ts) + 컴포넌트(vitest, *.test.tsx) 둘 다
npm run verify           # 차단 게이트 3종(test+typecheck+docs-lint) 일괄 — 머지 전 셀프체크
supabase functions deploy <name> --project-ref your-project-ref
grep -rEn "['\"]gpt-" supabase/functions/   # 모델 변경 시 전 호출부 동시 수정 (절대룰 #2)
```

## 📏 커널 유지 룰 (이 파일)

매 세션 로드되는 가장 비싼 문서다. 넣기 전 3문항: ①매 세션 필요한가(아니면 라우팅 포인터로) ②다른 곳에 원본이 있는가(복제 금지) ③자주 바뀌는가(커널 밖으로).
- **금지**: 날짜 진행 서사·상태 문구·코드가 진실인 숫자/표(호출부 수·상수 등).
- **상한 300줄** — `npm run docs-lint`가 CI에서 강제. 현행 상태 = `docs/BACKLOG.md`, 작업 방식 = `docs/WORKFLOW.md`.
