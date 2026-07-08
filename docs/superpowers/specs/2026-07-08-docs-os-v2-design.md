# docs 운영체계 v2 — Orchestrator 커널 재편 (설계)

- 날짜: 2026-07-08
- 상태: 설계 승인됨 (구현 계획 대기)
- 관련: `docs/PRINCIPLES.md`(P0~P7), `docs/WORKFLOW.md`(v1 메커니즘), DEV-LESSONS W12
- 브랜치: `chore/docs-os-v2-spec`(이 spec) → `chore/docs-os-v2-kernel`(Phase 1) → `chore/docs-os-v2-terrain`(Phase 2)

---

## 0. 문제 (진단 결과)

문서 운영체계 v1(PRINCIPLES→WORKFLOW→ADR)의 **철학은 옳으나 강제 수단이 v2로 유보**되어, 원칙이 예언한 실패(P0: "기억해서 하는 체계는 낡는다")가 이미 발생 중.

**증거 (2026-07-08 git 대조):**

| # | 실패 | 근본 원인 |
|---|---|---|
| 1 | CLAUDE.md:5·BACKLOG:17,19가 `feat/companion-full-authored`를 "미머지"로 표기 — 실제 main 머지 완료(merge `abb281f`) | 수동 갱신 실패 = P0 위반. DEV-LESSONS **W12 재발** |
| 2 | `decisions/README.md`가 "살아있는 결정: 아직 없음" — 실제 ADR 6개 존재 | 인덱스 수동 동기 실패 = P2 위반 |
| 3 | ADR-0002 `supersedes: 0001`인데 0001의 `superseded-by:` 빈칸, 0001 여전히 `accepted`, 0002 여전히 `proposed`(배포됨) | supersede 체인 수동 유지 실패 = P5 위반 |
| 4 | ADR 포맷 2갈래(0001/2/5 frontmatter · 0003/4/6 불릿) | 기계 파싱 불가 |
| 5 | CLAUDE.md Living-doc 룰(:504-518)이 존재하지 않는 섹션 5개(Known Bugs·Critical 이슈 C1-CN·누적 Cleanup·Edge Functions 표·Sprint 3+4) 갱신 지시 | 커널 자기모순 |
| 6 | CLAUDE.md:405 "Next.js 페이지/컴포넌트" — 스택은 Vite+React | 옛 시대 화석 |
| 7 | CLAUDE.md Pre-flight `git checkout main`+`pull` vs DEV-LESSONS:85 "checkout main이 hang→`git branch -f`" | 같은 행위에 두 문서 상반 지시 |
| 8 | 상태 4중 기록(커널 헤더·BACKLOG·sdd/progress[untracked]·SPRINT-LOG), UI 갭 3중 기록(BACKLOG·UI-AUDIT·DESIGN 주석) | P2 위반, 갱신 시 반드시 어긋남 |
| 9 | superpowers 87개 발판 대부분이 완료 기능의 발판 → "폴더=상태" 규약이 거짓 신호. companion spec 4세대 공존 | P6·P7 미이행(archive가 v2 유보) |

**커널 비대:** CLAUDE.md 693줄 중 매 세션 필요분은 절반 이하. 나머지는 코드(`types.ts`·`questions.ts`·`storyConstants.ts`)·BACKLOG·WORKFLOW가 원본인 사실의 복제 = P1·P3 위반. 매 세션 로드되므로 stale 한 줄의 파급이 가장 큼(#1이 그 사례).

## 1. 목표

1. **stale spec 방지** — 수동 갱신 의존 제거, 기계가 검출
2. **current truth 유지** — 하나의 사실은 한 곳에서만 권위(P2)
3. **context 최소화** — always-on 커널을 얇고 안정적으로(P3)
4. **AI 혼동 제거** — 현행/이력, 기준/참고가 명확(P4·P6)

**제약:** 1인 개발자 + AI 협업. 도구 = Cursor · Claude 웹 · Claude Code CLI 3체제(도구 중립 유지). CI(GitHub Actions)·husky 기존 인프라 활용. 안전·정확·지속가능 우선.

**비목표:** 생성형 문서 전환(방향 C)은 과설계(YAGNI)로 기각. 검사(lint)로 충분한 것을 빌드(생성)로 풀지 않음.

## 2. 설계 원칙: 커널 = Orchestrator (라우터)

커널의 유일한 책임을 **"매 세션 로드되는 계약 + 라우팅 테이블"**로 재정의. 도메인 지식은 담지 않고 "작업 유형 X면 문서 Y를 읽어라"만 라우팅. 어느 도구가 읽어도 같은 라우터 → 도구 중립.

**커널 입장 자격 (3문항 — Living-doc 룰 대체):**
1. 매 세션 필요한가? (특정 작업만이면 → 포인터)
2. 다른 곳에 원본이 있는가? (코드·BACKLOG·WORKFLOW가 원본이면 → 복제 금지, 포인터)
3. 자주 바뀌는가? (자주 바뀌면 → 커널 밖. 커널은 안정적이어야 캐시·stale 양쪽 이득)

## 3. 새 CLAUDE.md 목차 (693줄 → 목표 ~220줄, 상한 300줄)

```
# Little Tale — Kernel
정체성 1줄 (상태 서사·날짜 없음)

🧭 작업 계약            유지 (Operating Contract 그대로)
🗺️ 라우팅 테이블         신설 (§4)
⚠️ 절대 룰              기존 8개 + Git 절대금지 4줄 승격 = 12개
🏗️ Tech Stack          유지·축소 (이미지 모델 상세는 코드 포인터)
🏗️ 코드 구조            유지 (이미 포인터 방식 — 문서 내 모범)
📝 작업 원칙            12개 → 6개 (계약과 중복인 1·2·7·8 제거;
                        도구 분배·축 좁히기·보너스 플래그·브랜치 격리 유지)
✅ DoD + 디버깅 규율     유지 (reviewer 채점기준)
💻 자주 쓰는 명령        압축 (DEV-LESSONS 중복 제거)
🎯 우선순위·품질·v2 금지  압축 유지
📏 커널 유지 룰          Living-doc 룰 대체: 입장 자격 3문항 +
                        "상태·날짜 서사 금지" + 상한 300줄
```

**섹션별 처분:**

| 현 섹션(줄) | 처분 | 근거·이관처 |
|---|---|---|
| 헤더 상태 blob (:5) | **이관** → BACKLOG | 날짜 붙은 진행 서사 = #1 사고 진원. 커널엔 정체성 1줄 |
| 작업 계약 (:11-32) | 유지 | 커널 존재 이유 |
| 제품 정의 (:35-60) | 압축 + 이관 | 한줄설명·차별점·MVP범위(변경금지) 유지 / 타겟상세·가격·마케팅 → PRODUCT.md |
| 절대 룰 8개 (:63-101) | 유지 | 커널 본질 |
| Tech Stack (:104-118) | 유지·축소 | 이미지 모델 상세 → 코드 포인터 |
| 코드 구조 (:121-130) | 유지 | 이미 포인터 방식 |
| 본편 생성 흐름 (:133-174) | **삭제** | `pipeline/` 코드가 진실(P1). 포인터 2줄 |
| 캐릭터 일관성 (:178-217) | 3줄 압축 | 절대룰 #8이 보호 담당. JSON 예시=코드 복제 |
| Sprout/Strong 표 (:221-263) | **삭제** | `types.ts`가 진실. grep 포인터 |
| Freemium 분기 (:267-297) | MVP 범위와 병합 | 파일 내 2중 기록. 상수 → `storyConstants.ts` |
| Phase A-F (:301-357) | **삭제** | `questions.ts`가 진실. *의도*(emotion 제거)는 코드 주석으로 |
| 작업 원칙 12개 (:360-443) | 6개 압축 | 1·2·7·8 계약과 중복 |
| DoD+디버깅 (:446-467) | 유지 | reviewer 채점기준 |
| Pre-flight (:470-500) | **이관** → WORKFLOW | 작업 절차. git hang 모순도 여기서 수정 |
| Living-doc 룰 (:504-546) | **재작성** | 없는 섹션 5개 참조. 입장 자격 3문항으로 |
| Git Workflow (:549-597) | **이관** → WORKFLOW | 절대금지 4줄만 절대룰 승격 |
| 자주 쓰는 명령 (:600-646) | 유지·압축 | 실용·안정. DEV-LESSONS 중복 정리 |
| 우선순위·품질·v2 (:650-693) | 압축 유지 | 마케팅·사업(:672-681)만 → PRODUCT.md |

## 4. 라우팅 테이블 (커널 상단 신설)

| 하려는 일 | 읽을 문서 |
|---|---|
| 남은 일·현황 (세션 시작 기본) | `docs/BACKLOG.md` |
| 비자명 작업 시작 (lane·종결) | `docs/WORKFLOW.md` |
| UI 만들기·바꾸기 | `docs/DESIGN.md` |
| one-way 결정 확인·기록 | `docs/decisions/README.md` |
| Edge Function 배포 | `docs/WORKFLOW.md` §8 runbook |
| companion 저작·검수 | `docs/content/voice-bible.md` + 시트 |
| 제품 컨텍스트(타겟·가격·사업·마케팅) | `docs/PRODUCT.md` (신설) |
| 로컬 환경 사고 예방 | `docs/DEV-LESSONS.md` |
| PM 보고 형식 | `docs/AI-REPORTING.md` |
| 코드 구조·현재 동작 | 문서 아님 — `ls`/`grep`/코드 |

## 5. 문서 지형 재편

- **신설 `docs/PRODUCT.md`**: 제품 정의 상세·타겟·가격·Freemium 흐름·마케팅·사업자 현황(커널 이관). 안정적 = stale 위험 낮음.
- **폐지 `docs/UI-CONSISTENCY-AUDIT.md`**: 잔여 갭을 BACKLOG §UI 잔여로 흡수(중복 제거) 후 삭제. UI 갭 기록 = BACKLOG 한 곳.
- **`docs/DESIGN.md`**: *(코드)/(as-is)/(미완)* 주석 제거 — as-is는 코드가 진실(P1). to-be 스펙+토큰+컴포넌트 규격만.
- **`docs/WORKFLOW.md`**: Pre-flight·Git Workflow 흡수. `git checkout main` hang 모순을 DEV-LESSONS 환경노트 기준으로 통일.
- **`docs/BACKLOG.md`**: 커널 상태 서사 인수. `.superpowers/sdd/progress.md`(untracked) 참조 제거 — 해당 Minor 항목 본문 인라인. **규약 추가: 영속 문서는 untracked 파일 참조 금지.**
- 즉시 수정: "미머지" 표기(#1, 이미 머지), Next.js 오기(#6).

## 6. ADR 정비

- 포맷 **frontmatter 단일화**(0003·0004·0006 변환). 본문 결정 내용 불변, 메타데이터 정규화만 → P5 위반 아님.
- 체인 복구: 0002 `proposed`→`accepted`(실구현·배포), 0001에 `superseded-by: 0002`.
- README 인덱스 복구: 살아있는(0002~0006)·대체된(0001) 등재. 이후 게이트가 동기 강제.
- 아카이브 선행조건 이행: superpowers 발판 참조 grep → 살아있는 로드베어링 결정은 ADR 승격(WORKFLOW §7이 설계해둔 going-forward 예외).

## 7. superpowers 아카이브

- `docs/superpowers/archive/` 신설. **기준: 기능이 main 머지 완료 → archive** (`git mv`로 이력 보존).
- 잔류(현행): BACKLOG `[~]` 항목 참조분만 — book-gen 병목 3부작(2026-07-03)·companion full-authored·book-pipeline-integration 등. 실행 시 BACKLOG 참조 grep 전수 확정.
- companion 구세대 3세대(choice-pixar·single-call·scene-script) → archive.
- 잔존 링크 archive 경로 갱신 — 깨진 링크는 §8 게이트가 검출.

## 8. docs-lint 게이트 (경량, 순수 node 스크립트)

`scripts/docs_lint.ts` + `npm run docs-lint`, **CI 하드 게이트**(husky 제외 — "pre-commit은 빠르게" 기존 철학 유지).

| # | 체크 | 잡는 사고 |
|---|---|---|
| 1 | CLAUDE.md ≤ 300줄 | 커널 재비대 |
| 2 | 커널에 날짜(`20\d\d-\d\d-\d\d`)·상태 문구(`미머지`·`진행 중`·`브랜치 feat/`) 금지 | #1 재발 |
| 3 | ADR frontmatter 스키마 + supersede 양방향 일치 + README 인덱스 전수 등재 | #2·#3·#4 |
| 4 | BACKLOG "머지 전" 언급 브랜치가 실제 main 머지됐으면 fail | W12/#1 재발 |
| 5 | docs 내 상대 링크 대상 실존 | 아카이브 이동 후 깨진 참조 |
| 6 | 폐지 문서(UI-AUDIT) 참조 잔존 검출 | 유령 참조 |

**구현 메모:** `node --test` 환경 준수(vitest hang). git 상태는 `git branch --merged main` 파싱. 순수 로직이라 supabase import 없음.

## 9. 실행 순서 (2 Phase, 안전 우선)

| Phase | 브랜치 | 내용 | 게이트 |
|---|---|---|---|
| **1** | `chore/docs-os-v2-kernel` | §3·§4·§5의 커널·PRODUCT.md·모순수정 + §8 lint+CI | docs-lint 통과 + reviewer 에이전트 + 사용자 검수 → 머지 |
| **2** | `chore/docs-os-v2-terrain` | §5 잔여(UI-AUDIT 폐지·DESIGN·WORKFLOW 흡수) + §6 ADR + §7 아카이브 | docs-lint(링크) + 참조 grep 0건 + 사용자 검수 → 머지 |

각 Phase 종료 시 BACKLOG 갱신(기존 finish 규약). Phase 1 머지 시점부터 모든 세션이 얇은 커널 효과. Phase 분리 이유: 커널+게이트를 먼저 안정화해 즉시 효과, 지형 재편(참조 이동 리스크)은 격리.

## 10. 검증 방법

- **각 Phase:** `npm run docs-lint` 통과, `npm run typecheck` 클린(스크립트 타입), reviewer 에이전트 통과.
- **Phase 1 회귀:** 새 커널이 라우팅 테이블만으로 "UI 작업"·"배포"·"남은 일" 3개 시나리오를 올바른 문서로 안내하는지 확인.
- **Phase 2 회귀:** archive 이동 후 `grep -rn "superpowers/\(plans\|specs\|research\)/" docs/ CLAUDE.md` 결과가 전부 실존 경로거나 archive 경로.
- **최종:** 커널 줄 수 측정(`wc -l CLAUDE.md` ≤ 300), 상태·UI갭 단일 기록 확인(중복 grep 0건).

## 11. 리스크

| 리스크 | 등급 | 완화 |
|---|---|---|
| 커널 압축 시 절대룰·계약 등 필수 정보 유실 | 🔴 | §3 처분표를 체크리스트화, reviewer 에이전트가 "절대룰 8개 보존" 확인 |
| archive 이동으로 살아있는 참조 끊김 | 🟡 | §8 게이트 #5 링크 체크 + Phase 2 회귀 grep. 이동 전 참조 전수 grep |
| ADR 소급 승격이 "going-forward" 원칙과 충돌 | 🟢 | WORKFLOW §7이 이미 아카이브 선행조건으로 명시한 예외 — 위반 아니라 이행 |
| docs-lint 스크립트 자체가 새 유지대상 | 🟢 | 순수 grep 수준, 테스트 동반. 생성형(C) 대비 최소 표면 |
