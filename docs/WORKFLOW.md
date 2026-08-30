# 작업 방식 (Workflow)

> **성격:** 이 문서는 [docs/PRINCIPLES.md](PRINCIPLES.md)의 원칙을 *오늘의 도구로 어떻게 지키는지*(문서 배치·작업 순서·강제 지점)를 정의한다. 이건 **현재 구현**이라 도구가 바뀌면 여기가 바뀐다. 원칙은 저기, 메커니즘은 여기.
> 기억 없는 새 세션은 이 문서를 읽고 같은 방식으로 일한다.

---

## 0. 착수 프로토콜 — 무엇을 묻고, 누가 무엇을 하는가

> 커널 작업 계약 "목표·성공기준 먼저(0단계)"와 "분담"의 상세. **읽기 전에 발동해야 하는 행동**이라
> 커널이 압축본을 들고 있고, 여기가 원본이다.

### 0.1 착수 전 질문 — 갈림이 있을 때만

**묻는다** (아래 중 하나라도):
- **목표 해석이 둘 이상**으로 갈린다 (예: "표지에 조연" = 조연을 그린다 vs 조연 없이 상황만)
- **되돌리기 어렵다** — one-way door · 저작 대량 · 라이브 데이터 변경
- **성공기준을 내가 정하면 틀릴 수 있다** — 심미·아동 반응·제품 우선순위가 걸린 것

**안 묻는다** (내 해석을 **한 줄 선언**하고 진행):
- 자명하거나 관례가 있다 · 되돌리기 쉽다 · 틀려도 손해가 작다
- 답을 기다리는 비용 > 틀렸을 때 고치는 비용

**형식**: **≤3문항**, 각 문항은 선택지를 주고 **추천 1개를 표시**한다. 열린 질문 나열 금지 —
편집장은 판정하는 사람이지 스펙을 쓰는 사람이 아니다. 규모 판단(§4 FULL/FAST)을 같은 자리에서
함께 제시해 "이만큼 큰 일인데 이 방향 맞나"를 한 번에 승인받는다.

> **왜 이 절이 생겼나** (2026-08-01): AI가 목표·성공기준을 혼자 정하고 착수해 편집장이 중간에
> 두 번 방향을 틀었다("조연 없이 배경만" → "조연이 필수면 등장"). 착수 전 1문항이면 아꼈을 왕복이다.
> 반대 실패도 있다 — 자명한 것까지 물으면 절차가 비용이 된다. 그래서 **갈림이 있을 때만**이다.

### 0.1.1 결정 브리프 — 물을 때의 **유일한** 출력 형태 **[신설 2026-08-04]**

§0.1의 "묻는다"에 걸리면 **산문으로 선택지를 나열하지 않는다.** [`docs/templates/decision-brief.html`](templates/decision-brief.html)을
스크래치패드로 복사해 맨 위 `DECISIONS` 배열만 갈아끼우고 `Artifact`로 발행한다. 나머지 렌더·선택·복사는 템플릿이 한다.

**결정 하나에 반드시 들어가는 것** (빠지면 판정이 아니라 설명이 된다):

| 필드 | 내용 | 없을 때 |
|---|---|---|
| `pros` / `cons` | 각 **1개씩만** — 가장 결정적인 것 | 장단점 나열은 판정을 미루는 행위 |
| `cost` | AI 세션 N번 (시간 아님) | 편집장이 규모를 못 잰다 |
| `revert` | 쉬움 / 어려움 | one-way door가 숨는다 |
| `recommended` + `confidence` | 추천 **1개** + 확신도 % | 헤징 금지 — "둘 다 일리 있다"는 산출물이 아니다 |
| `disproof` | 추천이 틀렸을 시나리오 + **가장 싼 확인 실험** | 확신도가 근거 없는 숫자가 된다 |

**회수 프로토콜 (아티팩트의 구조적 한계)**: 아티팩트는 **선택값을 세션으로 돌려주지 못한다** —
이 계정의 런타임 capability는 `downloads`·`mcp`뿐이고 회신 채널이 없다. 그래서 하단 트레이에 선택이
`결정: 1-B · 2-A` 형태로 **쌓이고**, 편집장이 그걸 채팅에 붙여넣는다.
**발행 후 AI는 대기한다** — 붙여넣기 없이 추정으로 진행하면 이 절의 목적이 통째로 무효다.

> ⚠️ **`navigator.clipboard`는 이 런타임에서 동작하지 않는다** (2026-08-05 실측 — "복사 안 되더라").
> 복사 버튼을 만들지 말고, **선택이 하단 트레이에 누적**되게 하고 `[전체 선택]` 버튼이 Range를 잡아 준다.
> 편집장이 ⌘C를 누른다. 같은 이유로 "누르면 복사됨" 토스트도 거짓말이 된다.

**하지 않는 것**: 자명한 것에 브리프 발행(§0.1 "안 묻는다"가 그대로 우선) · 결정 4개 이상(≤3문항 유지) ·
브리프 발행하고 같은 턴에 구현 착수. 아티팩트 발행이 불가능한 환경이면 `AskUserQuestion` 카드로 폴백한다.

### 0.1.2 아티팩트 일반 계약 — 읽기 전용 문서를 내지 않는다 **[신설 2026-08-05]**

§0.1.1은 **결정**을 물을 때의 형식이다. 이 절은 **모든 아티팩트**에 걸린다.

> "지금 네가 만들어주는 거는 내가 아무것도 할 수 없어. 그냥 읽기 전용이어가지고"
> — 편집장, 2026-08-05. 제목 144 + 요약 48을 표로 냈더니 고칠 곳을 손으로 타이핑해야 했다.

**아티팩트의 목적은 보고가 아니라 편집장의 다음 행동을 한 번에 끝내는 것이다.** 그래서:

| 편집장이 할 일 | 내는 형태 | 템플릿 |
|---|---|---|
| **고른다** (안 A/B/C) | 결정 브리프 — 선택이 트레이에 누적 | [`decision-brief.html`](templates/decision-brief.html) |
| **고친다** (카피·제목·문구 전수 검수) | **편집판** — 칸에서 직접 수정, 바뀐 것만 트레이에 누적 | [`review-editor.html`](templates/review-editor.html) |
| **본다** (현황·감사·비교) | 수치는 표가 아니라 **차트·전후 대조**로. 산문 나열 금지 | — |

**공통 규격**:
- **한눈에 판정 가능해야 한다** — 스크롤해서 읽어야 알 수 있으면 실패다. 수치는 상단 스트립, 근거는 그 아래.
- **되돌려 받을 것이 있으면 반드시 입력 가능**하게. 편집장이 채팅에 다시 타이핑하는 순간 그 아티팩트는 실패한 것이다.
- **회수 형식은 내가 기계적으로 적용할 수 있는 모양**이어야 한다 (`magic s0B 제목2 = …`). 산문 회신을 요구하지 않는다.
- 그림·다이어그램이 문장보다 빠르면 그린다. 장식이 아니라 **판단을 줄이는 것**만.
- 전수 검수는 **읽기 전용으로 내지 않는다** — 항목이 20개를 넘으면 편집판이 기본값이다.

**왜 이 절이 생겼나** (2026-08-05): 같은 세션에서 두 번 실패했다. ①복사 버튼을 달았으나
`navigator.clipboard`가 막혀 아무것도 복사되지 않았다 ②읽기 전용 전수표를 내서 편집장이
"버섯 갓 이것만 바꾸자"를 손으로 쳐야 했고, **같은 낱말이 든 제목·본문은 놓쳤다**(#1043에서 뒤늦게 수정).
읽기 전용 산출물은 검수 누락을 만든다 — 편집장이 전수를 훑을 유인이 없기 때문이다.

### 0.2 분담 — 사람은 승인 위주

| 누가 | 무엇 |
|---|---|
| **AI** | 진단·설계·구현·테스트·검증·**배포·라이브 실측**·문서(ADR·sprint-log)·BACKLOG 갱신·PR 생성 |
| **사람(편집장)** | **승인**(방향·머지 버튼) · **심미/카피 판정** · **실기기·아이 실플레이 관찰** · **외부 콘솔**(마이그레이션 SQL·시크릿 주입·플랫폼 설정) |

**실측 일반 원칙**: 검증 항목 중 AI가 도구로 대신할 수 있는 것(curl·grep·스크립트·브라우저 MCP)은
**전부 AI가 먼저 수행**하고, 사용자에게는 사용자만 할 수 있는 것만 남긴다. 배포·실측을 명령어
목록으로 통째로 넘기는 보고는 이 계약 위반이다(§8.0의 같은 원칙 — 그쪽은 배포 맥락 상세).

⚠️ 사람 몫으로 넘길 때는 **복붙 가능한 정확한 절차**로 준다. "확인해 주세요"는 넘김이 아니라 방치다.

### 0.3 세션 위생 — 토큰은 품질 예산이다 **[신설 2026-08-03]**

품질 게이트(reviewer·실측)는 줄이지 않는다 — 줄일 것은 낭비다. 근거 = 2026-08-02 사용 통계
(병행 4+ 세션 65%·>150k 컨텍스트 91%·브라우저 MCP 27%):

- **병행 세션 줄 세우기** (사람): 동시 4+ 세션이 사용량 최대 축이고 ADR 번호 충돌 실사고의 원인.
  급하지 않으면 순차로. 병행이 필요하면 worktree 격리 + `gh pr list`로 작업 반경 확인.
- **작업 전환 = `/clear` · 장기 작업 중간 = `/compact`** (사람): 한 세션에 여러 일을 이어붙이는
  것이 >150k 컨텍스트의 주원인.
- **브라우저 MCP 실측은 검증 단계에서만** (AI): 스크린샷·스냅샷이 세션 끝까지 컨텍스트에 남는다.
  탐색은 grep/Read로 먼저, 브라우저는 증거 수집에만. 대량 실측 종료 후 보고에 `/compact` 권고 포함.
- 서브에이전트는 기존 규칙 유지(태스크당 reviewer 1스폰 · 재검수 = SendMessage).
- **reviewer는 상시 승인이다 — 물어보지 말고 실행한다** (AI) **[편집장 확정 2026-08-05]**:
  비자명 변경(DoD 대상)이면 commit/merge 전에 **매번 reviewer를 띄운다.** "에이전트를 띄울까요?"는
  묻지 않는다 — 이 줄이 그 승인이다.
  ⚠️ **AI 도구 설정이 에이전트 호출을 막는 세션이 있다**(2026-08-05 실사고: 세션 지시
  `Do not call the AgentTool unless the user requested it` 때문에 검수 없이 PR이 나갔다).
  그런 세션에서는 **작업을 시작할 때 그 사실을 먼저 알리고 편집장의 한 줄 요청을 받는다.**
  최종 보고의 `[검증 못한 것]`에 조용히 적고 넘어가는 것은 계약 위반이다.

### 0.4 감사 예산 — 상한이 한쪽에만 있으면 압력이 그쪽으로 흐른다 **[신설 2026-08-03]**

**진단**: BACKLOG에는 층별 상한(NOW 5·NEXT 15·LATER 30)이 있는데 **감사 생산에는 없었다.**
결과 = 2026-07-27~08-03 **8일에 감사 20건**(총 24건) → 그 산출물이 BACKLOG를 66항목까지 밀어
**LATER 30/30 포화** → 그 사이 제품은 런칭하지 않았다. 감사는 "해야 할 일"을 **늘리기만** 하고
줄이지 않는다. 진짜 비용은 토큰이 아니라 **결정 지연**이었다("할 게 너무 많이 정의돼서 못 고른다").

**규칙**: 런칭 전 **신규 감사 0**(편집장 승인 2026-08-03). 기존 24건 소진만 한다.
`scripts/docs_lint.ts`의 `checkAuditBudget`이 **CI 차단**으로 강제한다 — `checkKernelSize`가
커널 비대를 막는 것과 같은 모양이다. 산문 규칙은 지켜지지 않으므로 게이트로 만든다.

- 새 감사가 정말 필요하면 **`AUDIT_BUDGET`을 올리는 커밋을 남긴다.** 그 한 줄이 "지금 감사를
  하나 더 늘린다"는 의식적 결정의 기록이다. 막는 게 목적이 아니라 **몰래 늘어나는 것**을 막는다.
- 감사에서 나온 항목은 BACKLOG로 흡수되거나 **기각으로 닫힌다.** 리포트가 늘어나는 것 자체는
  진척이 아니다.

> 💡 함께 나온 실측: `docs/` 58,590줄 중 `superpowers/archive/`가 **37%(85파일)**이고,
> 흔한 용어 grep의 **22%가 죽은 문서**에서 나온다("결제" → 135파일 중 30). 다만 **매 세션
> 자동 로드되는 것은 `CLAUDE.md` 158줄뿐**이다 — 문서량은 토큰이 아니라 **검색 노이즈와
> 낡은 판단**으로 비용을 만든다. 감량 항목 = BACKLOG "[정리] 죽은 문서를 검색 대상에서 뺀다".

---

## 1. 원칙 → 현재 구현

| 원칙 | 오늘의 구현 |
|---|---|
| P0 규율 아닌 구조 | 강제 = 기계 게이트(husky/CI) + 독립 리뷰(reviewer 에이전트). §7 |
| P1 코드 복제 금지 | 구조·함수·API는 문서화 안 함 → 코드/`ls`/`grep`으로 확인 |
| P2 권위 한 곳 | 영속 권위 문서 도메인당 1개. §3 |
| P3 얇은 always-on | `CLAUDE.md` = 얇은 kernel(계약·절대룰·포인터). 이력·상태는 밖으로 |
| P4 지위 자기선언 | 각 문서 상단 배너 + **폴더 위치 = 상태 표식**. §3 |
| P5 결정 불변·대체 | ADR(`docs/decisions/`), 불변·supersede 링크. §8 |
| P6 종결 시 운명 확정 | Finish 단계 3-way. §6 |
| P7 죽은 것 제거 | 은퇴 발판은 archive/ 또는 삭제 |

---

## 2. 문서 생애 분류

**영속(권위) — 도메인당 1개:**
- `CLAUDE.md` — always-on kernel(계약·절대룰·포인터)
- `docs/PRINCIPLES.md` — 철학
- `docs/WORKFLOW.md` — 이 문서(작업 방식)
- `docs/BACKLOG.md` — 현행 상태·남은 일
- `docs/DESIGN.md` — UI 규격
- `docs/DEV-LESSONS.md` — 개발 교훈
- `docs/decisions/` — 결정 기록(ADR)

**ephemeral(발판) — 기능마다 생성:**
- `docs/superpowers/specs|plans|research/` — 진행 중 기능의 설계·계획·리서치
- `.superpowers/sdd/` — task 스크래치(untracked)

**이력:** `docs/history/`

### 폴더 = 상태 표식 (v1)
v1은 **위치가 곧 상태**다. `specs/`에 있으면 진행 중, `decisions/`에 있으면 살아있는 결정, `history/`에 있으면 이력. 별도 표식 파일 없이 위치로 판단한다.

> ⚠️ **legacy → archive:** 병합 완료된 발판은 `docs/superpowers/archive/{specs,plans,research}/`로 옮겼다(Task 11). **`specs/`·`plans/`·`research/`에 남아있는 파일 = 현재/진행 중인 것만**이고, `archive/`에 있으면 병합 완료된 이력이다 — 폴더 = 상태 표식이 그대로 유지된다.

---

## 3. Role ↔ Binding

파이프라인은 **Role**(안정)로 정의한다. **Binding**(현재 도구)은 바뀌면 이 열만 갱신한다.

| Role | 책임(하나) | 현재 Binding |
|---|---|---|
| Grounding | 규칙 접지 | 세션 시작 `CLAUDE.md` auto-load |
| Design | 의도·접근 탐색 | brainstorming |
| Design Review | one-way door·blast-radius 판정 | design-reviewer 에이전트 |
| Decision Record | 영속 결정 기록 | ADR(`docs/decisions/`) |
| Planning | 실행 태스크화 | writing-plans |
| Implementation | test-first 구현 | TDD + subagent-driven |
| Independent Review | 변경 정확성 + OS-준수 | reviewer 에이전트 |
| Domain Judgment | 도메인 품질 심판 | book-gen-judge · dialogue-immersion-judge |
| Machine Gate | 기계 검증 | husky + CI |
| Classification | 종결 처리 | v1: 수동(이 문서 따라) / v2: finish-script |

---

## 4. 기능 파이프라인 (2-lane)

**FULL** (아래 中 하나라도 해당): 공유 인터페이스·새 필드 · one-way door · 프롬프트/모델/파이프라인 계약 · 다중 컴포넌트 관통 · 새 기능/아키텍처
→ Grounding → Design → (Design Review) → Decision Record(있으면) → Planning → Implementation → Independent Review → Finish

**FAST** (전부 충족): 자명·국소(오타·카피·상수·flag·스타일) · 되돌리기 쉬움 · 계약 무변경
→ Implementation → Independent Review → Finish (+ BACKLOG 한 줄)

> FAST는 우회로가 아니라 *설계된 lane*이다. 자명하지 않으면 FULL.

---

## 5. 종결 (Finish) — 3-way

산출물은 종결 시 반드시 운명이 정해진다(P6). Finish는 **이벤트를 고르고 발생시키는 역할만** — 뒤처리는 아래대로.

| 이벤트 | 언제 | 처리 |
|---|---|---|
| **merge-bound** | PR 생성 시(AI가 same-diff) | ADR 필요시 존재 확인 · BACKLOG 갱신 · **완료 기록 = `docs/history/sprint-log/` 조각 파일 1개**(단일 로그 파일에 추가 금지 — 100% 충돌, 그 README 참조) · 발판을 archive/로 이동 · 대체된 결정 supersede 표시. **사람은 GitHub UI 머지만** |
| **pause** | 세션 종료·기능 미완 | 발판 그대로 유지. 다음 세션이 브랜치명 → plan 체크박스로 재개 |
| **abandon** | 브랜치 폐기 | 발판은 브랜치와 함께 소멸. 재사용할 결론이 나왔으면 **dead-end 한 줄**을 BACKLOG에 남긴다 |

---

## 6. 체크포인트 (단일 책임)

| 체크포인트 | **하나의** 책임 | 안 하는 것 |
|---|---|---|
| **Machine Gate** (husky/CI) | 기계 검증: `npm test` · `npm run typecheck` · lint | 코드 옳음 판단·생애 처리 X |
| **Independent Review** (reviewer) | 변경이 옳은가 + OS-준수 | 뒤처리 실행 X |
| **Finish** | 종결 이벤트 발생만 | 판단·뒤처리 X |

> ⚠️ **강제(v1):** 자동화(finish-script·문서 lint)는 **v2**다. v1 강제 = **Machine Gate(husky/CI) + Independent Review(reviewer)**. 따라서 v1에선 상태 전이·정리를 사람/AI가 *이 문서를 따라 수동으로* 하고, **reviewer 에이전트가 누락을 잡는다.** 규칙을 kernel 설명이 아니라 이 체크포인트가 강제한다.

---

## 7. 결정 기록 (ADR)

- 영속 결정은 `docs/decisions/`에 ADR로 남긴다. **불변** — 바뀌면 새 ADR이 옛 것을 `superseded-by`로 대체한다.
- ADR은 **진짜 one-way 결정만**(대부분 기능은 ADR 0). 형식·INDEX는 `docs/decisions/README.md`.
- **retroactive seed 안 함** — going-forward만.

> ⚠️ **결합(coupling):** 발판을 `archive/`로 이동하기 전에, **참조 grep으로 로드베어링 결정을 찾아 ADR로 먼저 옮기는 것이 선행조건**이다(안 하면 살아있는 결정이 archive에 매몰). 이 순서를 지키지 않고 archive 이동 금지.

---

## 8. 📦 배포 runbook (Edge Function 운영 지식)

> 코드·config에 없는 배포 순서·주의사항. `supabase functions deploy <name>`은 기본, 아래는 함수별 추가 절차.

### 8.0 역할 분담 — 머지·배포·검증 (2026-07-30 편집장 결정)

**사용자(편집장)의 몫은 GitHub에서 PR 머지 버튼 하나다.** 나머지는 전부 AI가 수행한다:

1. 커밋 직후 **AI가 push + PR 링크 제공** (물어보지 않는다)
2. 머지 확인 후 **AI가 워크트리 `git pull --ff-only`** → HEAD가 머지 커밋인지 확인
3. **AI가 배포 대상 산출**(`node scripts/edge_deps.ts <변경파일…>`) → **AI가 직접 배포**
4. **AI가 업로드 목록 육안 확인** — 변경된 `_shared/*.ts`·신규 파일이 목록에 보여야 신코드다
   (안 보이면 pull 전 옛 코드가 올라간 것 — CLI "Deployed" 성공은 증거가 아니다, 절대룰 #3)
5. **AI가 라이브 실측**(curl 등 관측 가능한 마커)까지 마치고 결과를 보고한다
6. 마이그레이션 SQL·시크릿 주입 등 사용자 권한이 필요한 것만 **복붙 가능한 정확한 절차**로 넘긴다
7. 🔴 **AI가 자기 워크트리를 거둔다** — `git worktree remove <경로>` + 머지된 로컬 브랜치 삭제.
   머지된 브랜치는 죽은 브랜치다(거기 커밋을 더 밀면 고아가 된다). 워크트리를 남기면 다음 세션이
   **어느 코드를 서빙 중인지 헷갈린다** — 실제로 그 오진으로 "수정 전 코드를 측정해 안 고쳐졌다"고
   판정한 이력이 있다(dev-env-gotchas: 포트→cwd 지도).
   > 근거(2026-08-30 전수 조사): 이 줄이 없어서 워크트리가 **43개 · 5.6GB**, 로컬 브랜치가
   > **1,091개**(그중 966개가 이미 main에 들어간 것)까지 쌓였다. 정리 판정은 세 조건을 **전부**
   > 만족할 때만이다 — ① HEAD가 `origin/main`의 조상 ② 24시간간 파일 수정 0건 ③ tracked 변경 0건.
   > ⚠️ **소유 판정을 경로로 하지 말 것.** 세션 스크래치패드 밖(`.worktrees/`)에서 도는 세션이
   > 있어서, 그 기준이면 살아 있는 세션의 작업판을 지운다(실제로 그럴 뻔했다 — 판정은 **파일
   > 수정 시각**으로). 같은 조사에서 **푸시 안 된 커밋 6개 + 미커밋 4건**을 든 워크트리가
   > 나왔다 — 지웠으면 그 작업만 세상에서 사라졌다.

> 분담 원본은 **§0.2**다. 여기는 배포 맥락의 구체 절차 — 원칙이 갈리면 §0.2가 우선.

#### 8.0-F 프런트(Vercel) 배포 — main만 자동, 브랜치 프리뷰는 무시 (2026-07-30 사장님 승인)

`vercel.json`의 **`ignoreCommand`** 가 브랜치를 골라 빌드한다:

```
[ -n "$VERCEL_GIT_COMMIT_REF" ] && [ "$VERCEL_GIT_COMMIT_REF" != "main" ]
```

exit 0 = 무시, exit 1 = 빌드(Vercel 규약 — 직관과 반대다). 따라서
**main 푸시 = 빌드 · 다른 브랜치 = 무시 · ref 없음(hook·CLI 배포) = 빌드**.
마지막 항이 중요하다 — 이게 없으면 수동 폴백(deploy hook)까지 같이 죽는다.

근거 사고(2026-07-30): 병렬 세션들의 브랜치 푸시가 만든 프리뷰 배포가 Hobby 배포 한도(롤링 24h)를
소진 → 16:05~18:06 사이 main 머지 10+건(#611 오디오·#614 결제 빈책 수정 포함)이 프로덕션에
못 나가고 littletale.co.kr이 2시간 동안 옛 번들을 서빙했다. 프리뷰는 이 팀에서 미사용
(SSO 벽 — 검증은 늘 머지 후 실사이트)이라 한도만 소모했다.

1차 처방은 `git.deploymentEnabled: false`(전면 OFF)였으나 **머지가 배포를 트리거하지 않게 되어
AI가 매번 기억해야 하는 일**이 됐고, 그 날 바로 누락 사고가 났다(DEV-LESSONS M6 — #635·#639·#643이
1시간 넘게 라이브에 없었다). `deploymentEnabled`를 객체로 써서 "main만 켜기"는 **불가능하다** —
명시하지 않은 브랜치는 기본 true라 프리뷰가 되살아난다(Vercel 문서 확인). 그래서 `ignoreCommand`로 옮겼다.

**머지 후 프런트 배포 (AI 수행 — 위 1~6과 같은 계약):**
1. 기본은 **자동** — main 머지가 프로덕션 빌드를 트리거한다. 그래도 **실측은 AI 몫**:
   `vercel ls --prod`로 production READY + **라이브 번들에서 마커 grep**까지 해야 끝이다.
   ⚠️ 라우트 청크는 `index-*.js`에 없다(코드 스플리팅) — `index`에서 청크 목록을 뽑아 전수 검색.
2. 수동 트리거(자동이 안 돌 때): `curl -X POST "$VERCEL_DEPLOY_HOOK_MAIN"` — URL은 **로컬 `.env`에만**
   있다(리포 커밋 절대 금지 — 소지자 누구나 빌드를 트리거할 수 있는 시크릿.
   분실 시 `vercel deploy-hooks list --scope leecdjs-projects`, 재발급은 `create`).
3. 응답 `{"job":{...}}`은 **접수증이지 배포 증거가 아니다** — 한도에 걸리면 잡이 조용히 증발한다
   (2026-07-30 실측). 반드시 READY 실측.
4. 롤백: `ignoreCommand` 한 줄을 지우면 모든 브랜치가 다시 프리뷰를 만든다(one-way 아님).

⚠️ 미확인: **무시된 빌드가 Hobby 배포 수 한도를 소모하는지**는 문서에 없다. 브랜치 푸시가 잦은 날
main 배포가 다시 막히면 이 항을 의심할 것(그때는 `deploymentEnabled: false` + hook으로 되돌린다).

⚠️ 과도기: 옛 `vercel.json`(`deploymentEnabled: false`)로 딴 브랜치는 그 설정을 그대로 쓴다 —
새 main에서 딴 브랜치부터 적용되며 자연 소멸.

> 근거 사고(2026-07-30): AI가 배포를 "머지 후 3줄 실행"으로 안내 → 사용자가 pull 전 워크트리에서
> 실행 → confirm-payment 옛 코드 업로드 + 신규 함수 2개 "no such file". 사람이 절차를 외우게
> 하지 말고 AI가 절차를 수행한다.

### generate-tts
- **배포 순서(필수):** `supabase db push` → `supabase functions deploy generate-tts` → `TYPECAST_API_KEY` 시크릿 set(question 음성도 Typecast로 통일). *(이 순서·시크릿 의무는 config.toml에 없다 — config엔 `verify_jwt`만 있음.)*
- **상태:** page(책 읽기, Typecast) = V1 라이브. question(질문 읽기, Typecast) = **V2-A, 구현 = 본 브랜치 · main 머지·배포 대기**.
- **후속:** STT(V2) · Phase3D `verify_jwt` + 결제검증 하드닝.

### submit-survey (F10 — 결제 후 3문항 서베이)
- **의존 마이그레이션:** `20260730000000_create_funnel_events.sql`(F4) — `increment_funnel_stage` RPC가 없으면 이 함수는 **100% 500을 반환**한다(클라는 소프트 에러만 보여 조용히 실패).
- **배포 순서(필수):** ① 프로덕션에 RPC 존재 확인(`select proname from pg_proc where proname='increment_funnel_stage';`) → 없으면 `supabase db push` ② `supabase functions deploy submit-survey` ③ **실측**: 로그인 세션 JWT로 curl → 200 `{ok:true}` + `SELECT * FROM funnel_events WHERE stage LIKE 'survey_%';` row 생성 확인(배포 실행≠반영 — 절대룰 #3).
- **상태:** ✅ 머지·배포·프로덕션 실측 완료(2026-07-31 — 200/401/400 + `funnel_events` row 생성).
- **🔴 선택 자유서술 추가분(2026-07-31)** — 의존 마이그레이션이 **하나 더** 생겼다:
  `20260801000000_create_survey_comments.sql`. 없으면 글을 적어 보낸 사람만 500을 받는다
  (점수만 준 사람은 멀쩡해서 **부분 장애로 보이지 않는다** — 놓치기 쉬운 형태다).
  순서: ① SQL Editor로 마이그레이션 적용(`db push`는 이 프로젝트에서 권한 오류 — D5 참조)
  ② `supabase functions deploy submit-survey --project-ref your-project-ref`
  ③ 실측: 글 포함 curl → 200 + `select count(*) from survey_comments;` 증가 ·
  연락처 섞은 글 → 저장본에 `[삭제됨]` · 301자 → 400.
  ⚠️ **배포 없이 마이그레이션만 적용하면** 구 함수가 `comment` 필드를 "허용 외 키"로 보고
  전부 400을 준다 — 마이그레이션과 배포는 한 창에서 이어서 한다.

### create-share-link · shared-story (F9 — 공유 링크)
- **의존 마이그레이션:** `20260731000000_create_story_shares.sql`. 없으면 두 함수가 42P01로 깨진다.
- **배포 순서(필수):** ① 마이그레이션 적용 ② `supabase functions deploy create-share-link shared-story` ③ 실측(아래).
- **⚠️ `supabase db push`가 이 프로젝트에서 실패한다(2026-07-31 실측):** `permission denied to alter role cli_login_postgres` — CLI가 로그인 역할을 만들지 못한다(`migration list`도 같은 에러). **대안: 대시보드 SQL Editor에 마이그레이션 SQL을 붙여 실행**한다. 이후 `db push` 충돌 시 `migration repair --status applied`가 정석(이 리포는 수동 적용 이력이 있다).
- **실측 12종(2026-07-31 전부 통과):** 미결제 발급 402 · 무인증 401 · 남의 storyId 404 · **삽화 0장 409**(레이스 차단) · 삽화 완성 후 200 발급 · 재발급 시 같은 토큰(멱등) · 비로그인 조회 200(**최상위 5키 / pages 3키 / PII·프롬프트 유출 0**) · 틀린 토큰 404 · 취소 후 404 · `view_count` 계측 · **책 삭제 시 공유 row CASCADE 소멸**(ADR-0012 계약 유지).
- **상태:** 백엔드 ✅ 라이브. 프런트(렌더러 추출 → `/s/:token` 뷰어 → 공유 CTA → noindex 헤더) 잔여.

### 🔴 결제 모드 전환 (Toss) — 원자적으로
서버 시크릿 `TOSS_SECRET_KEY`만 넣으면 **그 순간 프로덕션 결제가 전부 402로 죽는다**(프론트는 클라 키가 없어 mock 경로로 confirm을 부르기 때문). 시크릿과 프론트 키(`VITE_TOSS_CLIENT_KEY` + 재배포)는 **한 창에서 함께** 넣고 결제 1건을 즉시 실측한다. 복구는 `supabase secrets unset TOSS_SECRET_KEY` → 8초 후 confirm이 `{"ok":true,"mock":true}` 200이면 정상. 사고 경위·룰 = [`docs/DEV-LESSONS.md`](DEV-LESSONS.md) D3.

---

## 9. Pre-flight 체크리스트 + Git 작업 절차

> 커널(`CLAUDE.md`)이 Task 2 트림에서 걷어낸 Pre-flight 체크리스트·Git Workflow(브랜치 네이밍·커밋 규약·절대 금지)를 여기로 흡수. Sprint 시절 용어는 현재 OS(§4 FULL/FAST, §5 Finish 3-way, §2 문서 생애)에 맞춰 갱신. main 절대 금지의 요약은 `CLAUDE.md` 절대 룰 #9 — 여기는 그 상세 절차.

### 9.1 Pre-flight 체크리스트

**작업 시작 전**
- [ ] **목표 + 성공기준 1줄 명시** (커널 계약 0단계 — 검증·측정 가능하게. 이걸 안 하면 드리프트/헛수고)
- [ ] **여러 건이 한 스트림으로 오면 원자 태스크로 분해** — 태스크 1개 = **근본원인 1개 = 성공기준 1개**.
      태스크별로 lane(§4)과 브랜치를 **따로** 판정한다(한 브랜치 = 한 일, 절대룰 #9). 분해표는
      `증상 / 근거 file:line / 근본원인 / 성공기준`을 열로 갖는다 — 근거 열이 비면 아직 진단이 안 끝난 것이다.
- [ ] `docs/BACKLOG.md`로 현행 상태 확인 (커널이 아니라 여기가 현행 상태 단일 소스, §2)
- [ ] `git status` 확인 (working tree clean)
- [ ] main 최신화 — ⚠️ **`git checkout main`은 이 환경에서 hang한다**(`docs/DEV-LESSONS.md:85`). 대신:
  ```bash
  git branch -f main origin/main          # 로컬 main을 원격 최신으로 강제 이동 (checkout 없이 — hang 회피)
  git symbolic-ref HEAD refs/heads/main   # HEAD를 main으로 전환 (checkout 대신)
  git pull                                # 필요 시 추가 최신화
  ```
- [ ] 새 브랜치 따기: `git checkout -b [type]/[description]` (prefix는 §9.2)
- [ ] 관련 코드 read + 진단 (수정 전)

**작업 중**
- [ ] Step별 분리 (한 commit = 한 논리적 단위)
- [ ] 보너스 발견은 별도 브랜치 — 같은 브랜치에서 같이 안 고침 (§9.4)
- [ ] `npm run typecheck` 통과 (각 step 후). `npm run build`는 이 환경에서 25분+로 느려 비실용적 — 타입 게이트는 typecheck로 대체.
- [ ] `CLAUDE.md` 절대 룰 보호 영역 무수정 확인

**완료 시 (Finish — §5 3-way 참고)**
- [ ] `docs/BACKLOG.md` 갱신 ⭐ — 완료 항목 삭제/상태 갱신 (CLAUDE.md 자체를 sprint마다 갱신하던 구 룰은 폐기 — 커널은 얇게 유지가 P3, BACKLOG가 이 역할 인수)
- [ ] commit 메시지 짧고 명확 (§9.3)
- [ ] 사용자에게 보고: 변경 파일 리스트 · `git diff main` 요약 · 테스트 결과 · PR 링크 — **본인이 main 머지 금지**(머지는 사용자가 GitHub UI에서)
- [ ] 사용자 검수·머지 → **AI가 §8.0 절차 수행**(pull → edge_deps → 배포 → 업로드 목록 확인 → 라이브 실측 → **워크트리·브랜치 거두기**)

**완료 후 (post-deploy)**
- [ ] 실제 동작 검증 (풀이 1회 / curl / 앱)
- [ ] 관련 로그 확인
- [ ] 사용자 피드백 수집 → 다음 작업 조정

### 9.2 브랜치 네이밍

| Prefix | 용도 |
|---|---|
| `fix/` | 버그 수정 |
| `feat/` | 새 기능 |
| `chore/` | 사소한 정리, 문서, 설정 |
| `refactor/` | 동작 변경 없는 리팩터 |
| `docs/` | 문서 |

### 9.3 커밋 메시지

Conventional Commits 형식, 짧게:
- `fix: phase F 질문 반복 차단`
- `feat: storyAnalyzer for Q&A extraction`
- `docs: BACKLOG 갱신`

메시지 길이: title 한 줄(50-72자). body 생략 OK(`git log`로 변경 파일 확인 가능).

### 9.4 절대 금지 (git) — `CLAUDE.md` 절대 룰 #9 상세

- ❌ main 직접 커밋 (`.gitignore` 같은 트리비얼 예외 제외)
- ❌ 본인이 main에 머지 (사용자 검수 후 직접 머지)
- ❌ 브랜치에서 `supabase functions deploy` 실행 (배포는 main 머지 후 — 머지된 main에서의 배포는 §8.0대로 AI가 수행)
- ❌ 한 브랜치에 여러 버그/기능 섞기
- **진행 중 다른 이슈 발견 시**: 브랜치 범위 밖 이슈는 "💡 보너스 발견"으로 보고만 하고, 같은 브랜치에서 같이 고치지 않는다.

**main 따라잡기는 rebase 아니라 `git merge origin/main`** (2026-07-31 측정 근거). 이 리포는 이미 머지 커밋 636개 = 머지 기반이라 일직선 히스토리를 만들 이유가 없다. 반면 rebase는 브랜치 커밋을 하나씩 다시 얹으므로 **같은 충돌을 커밋 수만큼** 풀게 한다. `rerere.enabled=true`(autoupdate는 **끈다** — 자동 스테이징은 비슷하지만 다른 충돌에 옛 해결을 조용히 적용한다)로 재발분은 자동 채워지되 눈으로 확인하고 넣는다.
