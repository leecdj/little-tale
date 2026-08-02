# 프로덕션 준비도 — 해결 계획 (Remediation Plan) · 2026-07-26

> 감사 리포트: [`2026-07-26-production-readiness-audit.md`](2026-07-26-production-readiness-audit.md)
> 이 문서는 **무엇을·왜·어떤 순서로 고칠지**와 **각 작업의 성공기준**을 정의한다. 구현은 서브태스크별 별도 브랜치.
> 작업 계약(CLAUDE.md): 목표·성공기준 → Diagnose → Plan → **Impact Analysis** → Implement → Verify.

---

## 0. 전체 목표와 성공기준

**목표**: 유료 서비스로 전환했을 때 ①돈이 새지 않고 ②아이의 이야기가 죽지 않고 ③장애를 알아챌 수 있는 상태로 만든다.

**전체 성공기준 (측정 가능)**

| # | 기준 | 검증 방법 |
|---|---|---|
| G1 | 무인증 호출로 유료 API를 태울 수 없다 | 인증 없는 `curl` → 401 또는 429. 각 함수별 실측 |
| G2 | 결제 없이 `payment_status='paid'`가 될 수 없다 | 익명 세션으로 `confirm-payment` 빈 바디 → 402/503 |
| G3 | 새로고침·이어하기 후 아이가 계속 진행할 수 있다 | 회귀 테스트 + 실기기 1회 완주 |
| G4 | 게임이 항상 끝난다 | 24슬롯 무입력 시뮬레이션 전부 종료 |
| G5 | 아이 화면에 영문·원시 에러가 뜨지 않는다 | 정적 가드 테스트(신설) 통과 |
| G6 | 프로덕션 장애를 30분 내 인지할 수 있다 | 의도적 실패 주입 → 알림 도달 확인 |

**비목표(이번에 안 함)**: 실물책, strong 분기 확장, 게임 다양성 확대, 번들 대수술.

---

## 1. 착수 순서 (Wave)

각 Wave는 **앞 Wave의 성공기준이 충족돼야** 시작한다. Wave 내부는 병렬 가능.

```
W0 사용자 전용(코드 0줄) ─→ W1 출혈 차단 ─→ W2 이야기 살리기 ─┬─→ W4 결제 오픈
                                    └─→ W3 관측·안전 ──────────┘
                                                              └─→ W5 P1 잔여 → W6 P2
```

**W3(관측)을 W2와 병렬로 앞당기는 근거**: 지금은 W1·W2 수정이 프로덕션에서 실제로 먹혔는지 확인할 수단이 없다. 관측성은 나머지 전부의 **검증 비용을 낮추는 인프라**다.

---

## W0 · 사용자만 할 수 있는 것 (코드 0줄, 오늘)

> 이건 서브태스크가 아니라 **선행 게이트**다. AI가 대신할 수 없다.

| ID | 할 일 | 왜 이게 1번인가 | 성공기준 |
|---|---|---|---|
| **W0-1** | OpenAI·Gemini·Typecast 콘솔에 **예산 하드 캡** 설정 | 현재 무인증 남용의 손실 상한이 "결제카드 한도"뿐. W1이 배포될 때까지의 유일한 방어 | 각 콘솔에 월 상한 + 알림 이메일 설정 완료 스크린샷 |
| **W0-2** | 마이그레이션 실적용 확인<br>`select policyname, roles, cmd from pg_policies where schemaname in ('public','storage');`<br>`select proname from pg_proc where proname='increment_tts_counters';` | **W1-1의 전제.** `increment_tts_counters` RPC가 없으면 레이트리밋이 fail-open으로 무력화되고, 지금 질문 TTS 방어도 없는 상태다 | RPC 존재 여부 · `payment_status` 컬럼 권한 · storage 정책 3종 확인 결과 기록 |
| **W0-3** | `supabase secrets list`로 `TOSS_SECRET_KEY`·`TYPECAST_API_KEY`·`HEALTHCHECK_TOKEN` 유무 확인 | TOSS 키 유무가 P0-2의 활성 여부를, TYPECAST 유무가 P0-3의 비용 위험을 결정 | 3개 키의 존재/부재 기록 |

⚠️ **W0-2 결과가 W1-1의 설계를 바꾼다.** RPC가 없으면 마이그레이션 적용이 W1-1의 선행 작업이 된다.

---

## W1 · 출혈 차단 (돈이 새는 것)

### W1-1 · 전 Edge Function 레이트리밋 (fail-closed)

- **브랜치**: `fix/edge-rate-limit-all-functions`
- **목표**: 무인증 호출로 유료 API를 무제한 태울 수 없게 만든다.
- **문제**: 레이트리밋 소비부가 `generate-tts`의 `question` 분기 한 곳뿐. 나머지 11개 함수 0건.
- **해결**:
  1. `_shared/tts/rateLimit.ts` → `_shared/rateLimit.ts`로 승격(카운터 이름 일반화)
  2. **`generate-tts`의 레이트리밋 블록을 `if (kind === "question")` 밖으로 이동** ← 이 한 건이 출혈의 큰 몫을 즉시 막는다
  3. `story-questions`·`story-hints`·`generate-preview-pages`·`generate-story-pages`·`generate-images`·`generate-character-images`·`chat-summary-titles`에 적용
  4. **fail-open → fail-closed 전환**(RPC 실패 시 통과가 아니라 차단)
- **영향도**:
  - `_shared/` 변경 → **소비 함수 전부 재배포**. 목록: `node scripts/edge_deps.ts supabase/functions/_shared/rateLimit.ts`
  - ⚠️ fail-closed 전환은 **RPC 장애 시 서비스 전면 중단**을 의미한다. 한도를 넉넉히 잡고(정상 사용의 10배) 배포 후 실사용 지표를 보며 조인다
  - ⚠️ 무료 퍼널(절대룰 #6)을 막으면 안 된다 — 한도는 "1권 완주"를 여유 있게 통과해야 함
  - 마이그레이션 신설 **불필요**(기존 `tts_usage` + RPC 재사용)
- **성공기준**:
  - `grep -rL "rateLimit" supabase/functions/*/index.ts` → health-check·confirm-payment만 남음
  - 배포 후 `curl` 반복 → 429 수신 실측 (절대룰 #3: 배포 실행 ≠ 반영)
  - **1권 정상 완주가 한도에 걸리지 않음**을 실플레이로 확인
  - `npm test` 통과
- **난이도**: 중 (반나절~1일) · **선행**: W0-2

### W1-2 · deprecated 2함수 삭제

- **브랜치**: `chore/delete-deprecated-edge-functions`
- **목표**: 가장 방어가 약한 공격 표면을 공짜로 제거.
- **문제**: `generate-page-image`·`generate-animation-music`이 "호출하지 않음"이라 적힌 채 `verify_jwt=false`로 배포돼 있고, zod·타임아웃 0에 생 `fetch`다.
- **해결**: `supabase functions delete <name>` ×2 + `config.toml` 항목 제거 + 디렉토리 삭제.
- **영향도**: 호출부 **0건 실측 완료**(`src/`·`scripts/`). 회귀 없음. 되돌리려면 재배포만 하면 됨(코드는 git에 남음).
- **성공기준**: 두 엔드포인트에 `curl` → 404. `grep -rn "generate-page-image\|generate-animation-music" src/ supabase/config.toml` → 0건.
- **난이도**: 하 (30분) · **선행**: 없음 (지금 바로 가능)

### W1-3 · SSRF allowlist

- **브랜치**: `fix/reference-image-ssrf-allowlist`
- **목표**: 우리 서버가 제3자 대상 트래픽 증폭기로 쓰이는 것을 막는다.
- **문제**: `referenceImageForGemini.ts:89-92`의 URL 검사가 스킴뿐. 호스트 allowlist·사설IP 차단 없음. URL 필드 3개 × 4.5MB = 요청당 최대 13.5MB egress.
- **해결**: `url.host !== new URL(SUPABASE_URL).host`면 거부.
- **영향도**: ⚠️ **절대룰 #8(캐릭터 일관성) 경로가 이 함수를 지난다.** 다만 실사용 URL은 전부 `getPublicUrl()` 산출물이라 `SUPABASE_URL` 호스트다 → 안 깨진다. `withCacheBust()`가 쿼리스트링을 붙이므로 **host만 비교하고 path/query는 건드리지 말 것**.
- **성공기준**: 외부 호스트 URL → 참조 무시(에러 아님, 기존 폴백). **배포 후 신규 1권 생성해 캐릭터 일관성 육안 확인**(절대룰 #8 회귀 방지).
- **난이도**: 하 (1~2시간) · **선행**: 없음

### W1-4 · 요청 크기·출력 토큰 상한

- **브랜치**: `fix/request-size-and-token-caps`
- **목표**: 요청 1건으로 gpt-4o 컨텍스트를 채우는 증폭을 막는다.
- **문제**: `outline20` 원소 값 크기 무제한 · `generate-preview-pages`는 zod 자체가 없고 Q&A를 쌍당 12,000자 · `generate-story-pages`·`chat-summary-titles`에 `max_completion_tokens` 없음.
- **해결**: zod에 필드별 길이 상한 · `generate-preview-pages` 스키마 신설 + slice 12,000→2,000 · 출력 토큰 상한 부여.
- **영향도**: ⚠️ **출력 토큰 상한을 낮게 잡으면 20장 tool call이 잘려 책이 깨진다.** 먼저 p95 출력 토큰을 실측하고 **여유 2배**로 설정할 것. 무작정 낮추면 안 되는 값이다.
- **성공기준**: 거대 페이로드 `curl` → 400. **정상 1권 생성이 상한에 안 걸림**을 실측(N≥3).
- **난이도**: 중 (1일) · **선행**: W1-1(같은 파일군 충돌 회피)

---

## W2 · 이야기 살리기 (아이가 못 쓰는 것)

### W2-1 · 복원 시 선택 카드 재요청 ★최우선

- **브랜치**: `fix/restore-branch-hints-on-resume`
- **목표**: 새로고침·이어하기 후에도 아이가 계속 진행할 수 있게 한다.
- **문제**: `restoreFromSavedStory`(`StoryStudio.tsx:1580-1603`)가 `prefetchBranchHints`를 부르지 않아 카드가 0개인데, 자유입력은 제거돼 있어(`:2586`) **입력 수단이 없다.** 자동저장·이어하기 기능 전체가 무효.
- **해결**: 복원 말미에 마지막 질문 기준으로 `prefetchBranchHints` 1회 호출.
- **영향도**: `companionFallbackChoices`(`companionBranchFallback.ts:67-107`)가 **네트워크 0으로 2장을 보장**하므로 오프라인에서도 복구된다. ⚠️ 질문 텍스트는 **저장본을 쓰고 덮어쓰지 말 것**(재생성하면 아이가 이미 본 질문이 바뀐다).
- **성공기준**:
  - 회귀 테스트: "복원 직후 `branchHintOptions.length === 2`"
  - 실기기: Q5에서 새로고침 → 카드 2장 표시 → 탭 → 다음 질문 진행
  - 책장 "이어하기" 경로도 동일 확인
- **난이도**: 하 (반나절) · **선행**: 없음

### W2-2 · `hasPaid` 스코프 정리

- **브랜치**: `fix/haspaid-scope-per-story`
- **목표**: 같은 탭 두 번째 책이 무료로 열리는 것을 막는다.
- **문제**: `sessionStorage.hasPaid`를 **제거하는 코드가 전 코드베이스에 없고** 스토리 id 스코프도 없다. 두 번째 책의 Q4 티저(전환 후크)까지 스킵된다.
- **해결**: 1단계 — `StoryStudio.tsx:2302-2303`의 기존 removeItem 블록에 `hasPaid`·`previewCoverImageUrl` 2줄 추가. 2단계(선택) — `hasPaid:<dbStoryId>` 키로 스코프화.
- **영향도**: 그 자리는 이미 "정리성 removeItem을 먼저 실행"이라는 근거 주석이 있는 정확한 위치다. 결제 직후 흐름(`PreviewStory.tsx:1545`)은 그 뒤에 다시 세팅하므로 안 깨진다. ⚠️ 결제 완료 후 새로고침 시 `hasPaid`가 필요하므로 **제목 확정 시점에만** 지울 것.
- **성공기준**: 1권 결제 → 같은 탭 2권째 → **Q4 티저 뜸 + 5페이지 이후 잠김 + 결제 CTA 표시**. 1권 결제 후 새로고침 → 여전히 잠금 해제 유지.
- **난이도**: 하 (2시간) · **선행**: 없음

### W2-3 · 미완 책의 완성 확정 차단 + self-heal

- **브랜치**: `fix/no-complete-on-partial-book`
- **목표**: 결제했는데 4페이지짜리 책이 영구 확정되는 것을 막는다.
- **문제**: `PreviewStory.tsx:1549-1576`이 뒷이야기 복구 실패 후에도 `dbCompleteStory`를 호출한다. 복구 배너는 세션 state 의존이라 새로고침하면 사라지고, `/preview/:id` self-heal은 **이미지만** 복구한다.
- **해결**: ① `pages.length === STORYBOOK_PAGE_COUNT`일 때만 `dbCompleteStory` ② `/preview/:id` 로드 시 `payment_status==='paid' && pages.length < 20` → 텍스트 self-heal ③ 배너 조건을 세션 state 대신 "실제 페이지 수 < 20 && 결제됨"으로.
- **영향도**: ⚠️ **새 status 값을 쓰지 말 것.** `status`에 `CHECK (status IN ('in-progress','completed'))` 제약이 있어 마이그레이션이 필요한데, 이 프로젝트에서 마이그레이션은 CI 미적용·드리프트 이력·CLI 인증 차단으로 가장 비싼 경로다. **`status`는 그대로 두고 호출만 게이트**하면 `payment_status`와의 조합으로 이미 식별된다(두 값은 `PreviewStory.tsx:779` 주석대로 이미 분리돼 있음).
  - **수용하는 부작용**: 결제했으나 미완인 책이 책장 "만들던 이야기" 탭에 뜬다(`MyLibrary.tsx:59`가 completed를 status로 필터). "영구히 4페이지인 완성책"보다 낫고, self-heal 완료 시 자동으로 completed로 이동한다.
- **성공기준**: 백그라운드 텍스트를 강제 실패시킨 뒤 결제 → 책장에서 재진입 → **20장으로 자동 복구**. 마이그레이션 **0건**.
- **난이도**: 중 (1일) · **선행**: 없음

### W2-4 · 게임 플레이 하드 타임아웃

- **브랜치**: `fix/game-play-hard-timeout`
- **목표**: 아이가 손을 놓아도 게임이 끝나고 이야기가 이어지게 한다.
- **문제**: 셸에 play 단계 타임아웃이 없어 **24슬롯 중 23개가 무입력 시 무한**. 그동안 `pendingGameAnswerRef`가 물려 이야기도 정지한다.
- **해결**: `GameStage.tsx`의 `phase === "play"` 진입 시 `setTimeout(() => setPhase("clear"), PLAY_MAX_MS)`. 45초 제안.
- **영향도**: 엔진 8곳이 아니라 **셸 한 곳**이라 회귀면이 최소다. `clear`로 보내면 기존 축하·자동 복귀 경로를 그대로 타므로 아이는 "실패"를 보지 않는다(ADR-0015 "스테이크≠벌" 유지). 기존 clear 타이머와의 레이스는 두 id를 ref에 보관해 해소.
- **성공기준**:
  - 8엔진 공통 계약 테스트 신설: "무입력 60초 안에 종료 경로 존재" — **현재 방치 테스트는 slide 하나뿐이라 이게 P0-7이 290개 테스트를 통과한 이유다**
  - 24슬롯 무입력 시뮬레이션 전부 종료
  - 실기기: 게임 진입 후 방치 → 45초 뒤 축하 → 이야기 복귀
- **난이도**: 하 (반나절) · **선행**: 없음

### W2-5 · 루트 ErrorBoundary + 아이 앞 에러 정화 ★새로 승격

> 에러 노출 감사에서 **예상보다 심각한 것**이 나와 P1에서 W2(P0급)로 올린다.

- **브랜치**: `fix/child-safe-error-surface`
- **목표**: 아이 화면에 영문·원시 에러·개발자 문구가 절대 뜨지 않게 하고, 렌더 크래시 시 백지 대신 복구 경로를 준다.
- **문제** (전부 `file:line` 확인됨):
  1. **루트 ErrorBoundary 없음** — `App.tsx`·`main.tsx` 어디에도 없다. 게임 외 어디서든 렌더 예외 = **백지 화면**, 돌아갈 길 없음
  2. `errorInWorld.ts`는 **매퍼가 아니다** — 인자 0개, 하드코딩 문자열 1개. 소비부도 1곳뿐
  3. `friendlyErrorDescription`(`StoryStudio.tsx:175-186`)이 **`return rawMessage`로 폴스루** — 3개 패턴만 잡고 나머지는 원문 노출
  4. `StoryStudio.tsx:1197` — 아이가 "연결 오류 / **Failed to fetch**"를 봄
  5. `ReadAloudPlayer.tsx:104` — 읽어주기 실패 시 원시 `error.message`
  6. `StoryStudio.tsx:1333` — `String(e)` → **"[object Object]"**
  7. `StoryStudio.tsx:1461` — `detail ||`가 **서버 원문을 한글 폴백보다 우선**, `:1468`은 HTTP 상태번호 노출
  8. `StoryStudio.tsx:1158,1550,1966` — **Lovable 플랫폼 운영자 문구** "Settings → Workspace → Usage에서 크레딧을 충전해주세요"가 아이 화면에. **이 앱에 그런 UI는 없다**
  9. `NotFound.tsx:14-18` — 캐치올 라우트가 **영문 "404 / Oops! Page not found / Return to Home"**. 스캐폴드 그대로
  10. `Login.tsx:35,53`·`ResetPassword.tsx:40` — Supabase 영문 원문이 DOM에
- **해결**: ① 루트 ErrorBoundary 신설(한글 폴백 + "처음으로" CTA) ② `errorInWorld.ts`를 **진짜 매퍼로 승격**(`toChildSafeMessage(err): string`, 화이트리스트 방식 — 매칭 실패 시 **폴백 반환**, 원문 금지) ③ 위 10곳을 매퍼 경유로 교체 ④ `NotFound` 한글·마스코트 재작성 ⑤ Lovable 문구 삭제.
- **영향도**: 표시 문구만 바뀌고 제어 흐름은 그대로. ⚠️ 원문을 지우면 **디버깅이 어려워지므로** `console.error`에는 원문을 남긴다(현재 `MyLibrary.tsx:99-109`가 이미 그 패턴 — 콘솔엔 상세, UI엔 한글).
- **성공기준**:
  - **정적 가드 테스트 신설**: 사용자 노출 문자열에 `error.message`·`String(e)`·영문 폴백이 없다 (`legalDocs.test.ts`가 법정 문구에 쓰는 것과 같은 기법)
  - 네트워크 차단 상태로 카드 탭 → **한글 in-world 문구만** 표시
  - 렌더 예외 강제 주입 → 백지 대신 한글 복구 화면
  - `/없는경로` 접근 → 한글 404
- **난이도**: 중 (1~2일) · **선행**: 없음

### W2-6 · iOS Safari 치명 3건 ★새로 승격

> iOS 감사에서 **이전 판정을 뒤집는 것**이 나와 W2로 올린다.

- **브랜치**: `fix/ios-safari-critical`
- **⚠️ 자기 정정**: 1차 리포트에서 "`100vh` 0건, 전부 `100dvh` → iOS 기본기 좋다"고 적었으나 **틀렸다.** `vite.config.ts`에 `build` 블록이 없어 Vite 기본 타깃이 **safari14**인데, `dvh`는 **Safari 15.4+**다. 미지원 브라우저는 선언을 **통째로 버려** `height:auto`가 되고, `flex flex-col` 채팅 컬럼이 **붕괴한다.** `100vh` 폴백 선언이 없다. 즉 이건 "올바른 수정"이 아니라 **선언한 지원 범위와 실제 출고물의 불일치**다.

- **문제 3건**:
  1. **`100dvh` 폴백 없음** — `StoryStudio.tsx:2426`·`PreviewStory.tsx:1765`·`PlayIndex.tsx:125`. iOS 15.3 이하에서 앱 셸 레이아웃 붕괴. 같은 축으로 `aspect-ratio`(Safari 15.0+)가 19곳에 쓰이는데 **`hitGeometry.ts:7`이 "스프라이트는 화면에서 진짜 원"임을 전제로 판정**한다 → Safari 14에서 시각과 히트박스가 어긋나는 **기능 결함**이다.
  2. **`viewport-fit=cover` 누락** (`index.html:5`) — `env(safe-area-inset-*)` 3곳이 iPhone에서 **전부 0px로 읽힌다.** 노치·홈 인디케이터 대응이 무효. **1줄 수정.**
  3. **`touch-action` 이 게임 밖에 0건** — `ChoiceCards.tsx:169`는 아이의 **유일한 입력 수단**인데 신난 아이가 두 번 탭하면 **페이지가 확대된다.** `button.tsx:8`의 공용 `buttonVariants`에 한 번 넣으면 전 버튼이 덮인다(최고 레버리지).
- **해결**: ① `vite.config.ts`에 `build.target: ['es2020','safari15.4']` + `package.json`에 `browserslist` 명시(현재 autoprefixer가 기본값으로 추측 중) — **또는** `100vh` 폴백 선언 추가 ② `viewport-fit=cover` 1줄 ③ `button.tsx:8`과 `ChoiceCards`에 `touch-action: manipulation`.
- **영향도**: ①은 지원 범위를 **명시적으로 좁히는** 결정이다(iOS 14 포기). 4~8세 부모의 기기 분포상 합리적이나 **제품 결정이므로 확인 필요**. ②는 레이아웃이 노치만큼 내려오므로 **육안 재확인** 필요. ③은 확대만 막고 스크롤/핀치줌은 유지된다(`maximum-scale`을 쓰지 않으므로 접근성 훼손 없음 — 현재 뷰포트는 이 점에서 올바르다).
- **성공기준**: iOS 실기기에서 ①채팅 화면 레이아웃 정상 ②노치 영역 침범 없음 ③선택 카드 연속 탭 시 확대 안 됨. 빌드 타깃과 실제 사용 CSS 기능이 **일치**함을 문서화.
- **난이도**: 하~중 (반나절) · **선행**: 없음

### W2-7 · 읽어주기 iOS 무음 — 원인 후보 확정

- **브랜치**: `fix/readaloud-ios-gesture-token`
- **왜 지금**: BACKLOG에 "모바일 TTS 무음 리포트 = **원인 미확정**, 오토플레이 제스처 정책 후보 **확신도 45%**"가 오래 열려 있었다. 이번 감사가 **구체적 기전**을 찾았다.
- **문제**: `ReadAloudPlayer.tsx:80-105` — `el.play()`(`:94`) 앞에 `await fetchPageAudio(...)`(`:82`)가 있다. **iOS는 `await`를 건너면 사용자 제스처 토큰이 만료된다**(전형적 함정). 그러면 `play()`가 `NotAllowedError`로 거부되고, `:104`의 catch가 이를 **TTS 네트워크 실패와 같은 핸들러로** 처리해 원시 메시지 토스트를 띄운다. 다른 5개 오디오 호출부는 전부 조용히 삼키는데 여기만 노출된다.
- **해결**: ① `await` **전에** 오디오 엘리먼트를 만들어 `play()` 후 즉시 `pause()`로 제스처 토큰을 소비(표준 우회) ② `e.name === "NotAllowedError"`를 별도 분기해 원시 메시지 대신 in-world 안내.
- **영향도**: 오디오 계층은 감사에서 **"코드베이스에서 가장 강한 영역"**으로 평가됐다(3중 언락 메커니즘, `webkitAudioContext` 폴백, 리스너 누수 0). 이 한 곳만 예외다. W2-5(에러 정화)와 파일이 겹치므로 **함께 처리** 권장.
- **성공기준**: iOS 실기기에서 읽어주기 첫 탭 → **소리 재생**. 실패 시에도 원시 영문 미노출. (⚠️ 이 가설이 맞는지는 실기기가 판정한다 — 코드 근거는 강하나 **확정은 아니다**.)
- **난이도**: 하 · **선행**: 없음

---

## W3 · 관측성과 콘텐츠 안전 (W2와 병렬)

### W3-1 · 서버측 관측 (정책 영향 0) ★먼저

- **브랜치**: `feat/server-side-observability`
- **목표**: 프로덕션 장애를 사람이 알아챌 수 있게 한다.
- **문제**: 에러추적·분석 도구 0건. `console.error` 78건이 아무도 안 보는 곳으로. 운영용 `health-check`는 **자동 호출부 0건**.
- **해결**: ① `health-check`에 정기 호출부 부여(cron 또는 외부 업타임 모니터) + 실패 시 알림 ② Edge Function 구조적 로깅(요청 id·함수명·소요·결과) ③ 서버측 익명 카운터(생성 성공/실패, 결제 성공/실패) — `tts_usage` 패턴 재사용.
- **영향도**: ⚠️ **처리방침이 `PrivacyPolicy.tsx:78`·`:243`에서 "추적 도구를 사용하지 않습니다"라고 명시한다.** 이 서브태스크는 **브라우저에서 새로 수집하는 것이 없어** 정책 개정이 불필요하다 — 그래서 먼저 한다.
- **성공기준**: 의도적으로 함수를 실패시킴 → **30분 내 알림 도달**. `health-check` 호출 이력이 남는다.
- **난이도**: 중 (1일) · **선행**: W0-3(HEALTHCHECK_TOKEN 확인)

### W3-2 · 에러 추적 도입 (정책 소폭 개정 동반)

- **브랜치**: `feat/error-tracking`
- **영향도**: 정책이 금지한 것은 "광고 및 **이용 행태 분석**"이라 에러 모니터링은 범주가 다르다. 단 ① Sentry 기본 수집이 IP·UA 포함 → §2 수집항목 추가 ② 미국 사업자 → §5 위탁·국외이전 표에 추가(**Vercel 누락 건과 함께 처리**) ③ **PII 스크러빙 필수** — 이 앱은 `childName`을 React state에 들고 있어 breadcrumb으로 샐 수 있다.
- **성공기준**: 테스트 예외 → 대시보드 도달. **스크러빙 검증: 아이 이름이 이벤트 어디에도 없음**. 정책 §2·§5 갱신 + `legalDocs.test.ts` 가드 갱신.
- **난이도**: 중 · **선행**: W3-1, 법률 확인

### W3-3 · 전환율 분석 — **코드 착수 전 의사결정 필요**

- **문제**: 정책 §11과 **정면 충돌**. 개정 → `terms_version` 상승 → **전 유저 재동의**(전환율 손실).
- **결정 사항**: (a) 정책 개정하고 도입 (b) 서버측 익명 퍼널로 대체(W3-1 확장) (c) 런칭 후로 연기.
- **권고**: **(b)**. 서버측 카운터로 "Q몇에서 이탈하는가 / 결제 전환율"은 측정 가능하고 정책 리스크가 0이다.
- **난이도**: — (의사결정)

### W3-4 · 콘텐츠 안전 검증 레이어

- **브랜치**: `feat/content-safety-validation`
- **목표**: 모델의 선의 외에 최소 1겹의 코드 방어를 만든다.
- **문제**: 검증기 12종이 **전부 QUALITY**(문체·인과)이고 폭력·공포 기각 0건. 전부 fail-open이며 `validationReport`는 출고를 게이트하지 않는다. Gemini `safetySettings` 0건, `blockReason`/`finishReason` 분기 0건. `core.ts:294-302`의 `safetyRules`는 **orphan**(프롬프트 미주입).
- **해결**: ① `generate-preview-pages`에 zod 신설(W1-4와 병합 가능) ② 생성된 책 텍스트 안전 검증기 1개 신설 — **fail-closed** ③ Gemini `safetySettings` 명시 + 차단 사유 분기·로깅 ④ orphan `safetyRules`를 배선하거나 삭제(둘 중 하나, 방치 금지).
- **영향도**: ⚠️ fail-closed 검증기는 **오탐 시 정상 책의 출고를 막는다.** 먼저 **로그 전용(shadow) 모드**로 배포해 오탐률을 실측한 뒤 차단으로 승격할 것. 이건 프록시 게이트가 되기 쉬우니(Goodhart) 키워드가 아니라 **명백한 위험군**만 잡게 좁게 설계한다.
- **성공기준**: shadow 모드 N≥20권에서 **오탐 0** 확인 후 차단 승격. 안전 차단 시 사용자에게 in-world 문구 표시(에러 아님).
- **난이도**: 중~상 · **선행**: W1-4

---

## W4 · 결제 오픈 (Toss 연동과 **동시에**)

### W4-1 · `confirm-payment` fail-closed 전환 + Toss 실검증

- **브랜치**: `feat/toss-payment-verification`
- **문제**: `shouldMockApprove`가 키 부재 시 **승인**한다. 소유권만 보고 `paid`를 찍어 이미지 게이트까지 열린다.
- **해결**: ① mock 승인을 **명시적 opt-in**으로(`ALLOW_MOCK_PAYMENT=on`일 때만), 키 없으면 **503** ② Toss `/v1/payments/confirm` 실검증 활성화 — `status==='DONE' && totalAmount===amount && orderId` 전부 대조 ③ **`orderId` 서버 발급 + 재사용(replay) 차단** — 현재 발급 주체가 코드에 없다.
- **영향도**: 🚨 **런칭 순서 함정** — `confirm-payment/index.ts:117`은 키가 **있는데** 배선이 없으면 전부 402다. **키 주입과 실검증 배선은 반드시 같은 배포로 나가야 한다.** 순서를 틀리면 아무도 결제할 수 없다.
  - ⚠️ 이 변경 후 **W2-2(hasPaid)와 W2-3(미완 확정)이 결제 경로에 물려 있으므로 회귀 확인 필수**.
- **성공기준**: 키 없는 환경에서 `confirm-payment` → 503. 위조 `paymentKey` → 402. 실결제 1건 → paid + 20장 전달. **동일 `orderId` 재사용 → 거부**.
- **난이도**: 중~상 · **선행**: W1·W2 완료, 사업자 등록·Toss 심사

### W4-2 · 텍스트 페이월 서버 권위화 (ADR 대상)

- **문제**: 유료 본문 20장이 결제 전 클라이언트로 전송되고 잠금은 순수 클라 함수. 서버 게이트는 이미지에만 있다.
- **선택지**: (A) 백그라운드 생성을 결제 후로 이동 — 원가↓, 결제 후 대기↑ / (B) 생성은 유지하되 응답에서 유료 구간 마스킹 + 결제 후 별도 회수 — 대기시간 유지, Edge 1개 신설.
- **영향도**: **대기시간 vs 텍스트 보호의 정면 트레이드오프**라 ADR이 필요하다. 절대룰 #6 — 어느 쪽이든 무료 4장 퍼널은 막히면 안 된다.
- **권고**: 런칭 후 실제 전환율 데이터를 보고 결정. 지금 감으로 정하지 말 것(BACKLOG의 "A/B 없이 감으로 정하지 말라"와 같은 축).
- **난이도**: 중 · **선행**: W4-1 + ADR 작성

---

## W5 · P1 잔여

| ID | 작업 | 성공기준 | 난이도 |
|---|---|---|---|
| W5-1 | Edge 호출 헤더를 세션 JWT로 통일 → `verify_jwt=true` | ⚠️ **선행 필수**: 직접 fetch **16곳이 전부 anon publishable 키**를 보내고 이 키는 `sb_publishable_` 신형이라 **JWT가 아니다** → 그냥 켜면 16곳 401. `portraitGeneration.ts:7-15`의 `buildHeaders()`를 `src/lib/edgeHeaders.ts`로 추출해 16곳 적용 후 전환.<br>기준: `grep -c "VITE_SUPABASE_PUBLISHABLE_KEY}\`" src/` → 0, 전 기능 회귀 통과 | 중 |
| W5-2 | CORS 오리진 화이트리스트 | `_shared/constants.ts` 변경 = **소비 함수 전부 재배포**(`edge_deps.ts`로 목록). 타 오리진 브라우저 호출 차단 실측 | 하 |
| W5-3 | rAF 루프 try/catch → 셸 escalate | 게임 8종. 예외 주입 시 화면 정지 대신 이야기 복귀 | 중 |
| W5-4 | 게임 음소거 배선 (`setGameAudioMuted`/`setGameMusicMuted` 호출부 0건) | 헤더 음소거 ON → 24슬롯 전부 무음 | 하 |
| W5-5 | 삽화 `<img>` onError/onLoad + 재시도 노출 | 객체 삭제된 책 재열람 → 깨진 아이콘 대신 플레이스홀더 + "다시 그리기" | 하 |
| W5-6 | 세션 스냅샷에 `imageUrl` 저장(재생성 방지) | 결제 후 새로고침 → 이미지 재생성 0건 | 하 |
| W5-7 | 클라 타임아웃 ≥ 서버 최악 + 타임아웃 코드화 | 생성 150s→300s 등. `err.code==='TIMEOUT'` 분기(정규식 판정 제거) | 하 |
| W5-8 | 캐릭터 PNG 6종 → webp 변환 | 13MB → 1MB 이하. 40px 아바타에 2.6MB PNG를 쓰지 않음 | 하 |
| W5-9 | 보안 헤더 (`vercel.json`) | X-Frame-Options·X-Content-Type-Options·Referrer-Policy + **CSP는 Report-Only 먼저**(Vite·jsPDF 동적 import·Gemini/Storage 이미지 도메인 때문에 즉시 enforce하면 앱이 깨진다) | 하 |
| W5-10 | 브라우저 뒤로가기 가드 | 생성 중 뒤로 → 확인창. `useBlocker` 또는 popstate 트랩 | 중 |
| W5-11 | 결제 다이얼로그 iOS 키보드 대응 | `dialog.tsx:42`가 `fixed top-50% translate-y--50%`인데 `visualViewport` 핸들링 0건 → **비밀번호 필드가 iOS 키보드 밑에 깔려 스크롤 불가**. 대상이 결제 폼(`PreviewStory.tsx:2342,2354,2362`)이라 매출 직결.<br>기준: iOS 실기기에서 6개 필드 전부 입력 가능 | 중 |
| W5-12 | `overscroll-contain` 누락 보완 | `StudioChatLog.tsx:60`(아이 메인 화면)·`PreviewStory.tsx:190`. 형제 `:253`/`:320`은 이미 적용돼 있어 **일관성 결함**. HomePage·MyLibrary는 body 스크롤이라 pull-to-refresh 노출 | 하 |

---

## W6 · P2 (런칭 후)

**게임 폴리시**: 피날레 스크림 `pointer-events-none`(「건너뛰기」 6.4초 무효) · 「한 번 더」를 `onClick`+슬롭으로 · leaf 돌풍 소프트락(손익분기 0.125장/초) · slide 길이(2.3초) · `touch-action` 6슬롯 · BGM 2.1초 잔향 · 피날레 타이머 7종 해제 · lure aspect 보정.

**reduced-motion 잔여**: `LoadingAnimation.tsx`(무한 애니 9개)·`TypingIndicator.tsx:17,21,25`(무한 3개)·`ImageGenLoader.tsx:22` **전부 미게이트**. `.ww-card-shimmer`·`animate-rotate-hint`는 무한인데 `index.css` reduce 블록에 없고 호출부 클래스로만 방어돼 취약. 반대로 `.animate-float`·`.animate-wiggle`·`.animate-sheen`·`.animate-bounce-gentle`·`.animate-celebrate`는 **사용처 0건인 죽은 CSS**인데 reduce 블록 자리를 차지해 **블록이 실제보다 완전해 보이게** 만든다.
(참고: `TestimonialsMarquee`는 레이아웃 폴백까지 갖춘 모범 사례, `WaveDivider`는 애니메이션 자체가 없음, JS confetti 2곳은 `disableForReducedMotion` 정상.)

**세션·상태**: 탭 간 조정(`BroadcastChannel` 0건) · sessionStorage용 `storage` 리스너(동작 안 하는 코드) · ~~"용의 비밀 정원" 가짜 책 폴백 제거~~ **완료(2026-08-02 P0 격상 — 책장 리다이렉트로 대체, `previewSessionLossGuard.test.ts` 가드. 근거: 책장 전수 감사)** · 포그라운드 실패 재시도 버튼 · 익명 신원 기기 종속(`loadInProgress` orphan) · in-progress row 공유(BACKLOG 기인지).

**위생**: `anon` 롤 UPDATE 회수 · gitleaks CI · dead code(`PopGame`·`chatPhase.ts`·`BookCelebration.tsx`·고아 에셋 2건) · lint 39건 정리 후 차단 승격(CI 주석이 "19개"로 stale) · **"24개 게임" 표기 정정**(엔진이 실제로 다르게 도는 조합은 12종).

**iOS 잔여**: `pb-safe`는 **정의되지 않은 no-op 클래스**(빌드 CSS에 부재 — 같은 줄 `safe-bottom`이 실제 동작) · `package.json`에 `browserslist` 없음(autoprefixer가 기본값으로 추측 중 — 이번엔 운 좋게 `-webkit-backdrop-filter` 10곳 전부 정상 출력됐으나 고정돼 있지 않다) · `Cart.tsx:44`·`GoodsShop.tsx:125`의 `supports-[backdrop-filter]`는 **비-prefix 속성만 테스트**해 iOS 17과 18에서 헤더 모양이 달라진다(안전한 방향으로 열화) · `-webkit-touch-callout` 0건 → 삽화 롱프레스 시 "이미지 저장" 시트가 게임·플립북 위로 뜬다 · `text-wrap: balance`(Safari 17.5+, 미적용 시 미관만).

**법무**: IP 자동 파기 · §5 위탁표에 Vercel 추가 · 국외이전 별도 동의(A안: 동의 시점을 창작 시작 전으로 이동).

---

## 2. 미완 감사 — 다음 세션 (세션 한도로 중단)

**"문제 없음"이 아니라 "안 봤음"이다.** 계획을 세우기 전에 감사가 먼저다.

| 영역 | 왜 필요한가 |
|---|---|
| **스토리 파이프라인 정합** (최우선) | 챗↔책↔이미지 orphan · "아이 선택이 책에 반영되는 시드가 24개 중 9개뿐"(BACKLOG) 검증 · Q10 보상 도달 보장 · **캐릭터 앵커 실배선 확인/반증**(절대룰 #8 핵심). **제품의 차별점 자체가 여기 있다** |
| 성능 리렌더·메모리 | 매 프레임 setState의 실제 비용, 게임 외 영역 누수 |
| 접근성 **대비비·터치타깃 실측** | WCAG 계산, 44px 미만 전수. (iOS 호환·reduced-motion·에러 노출은 **완료**) |

**이번 라운드에서 추가로 완료된 것**: iOS Safari 호환 전수(§W2-6·W5-11·W5-12) · `prefers-reduced-motion` 커버리지 전수(§W6) · 아이 앞 에러 노출 전수(§W2-5) · 오디오 제스처 정책(§W2-7 — BACKLOG의 "원인 미확정" TTS 무음에 **구체적 기전 후보** 확보).

---

## 3. 이 계획의 검증 규율

- **각 서브태스크 = 1 브랜치 = 1 PR.** 한 브랜치에 여러 일 금지(작업 원칙 6).
- **Edge Function 변경은 배포 후 `curl` 실측까지가 완료**(절대룰 #3 — 배포 실행 ≠ 반영).
- **`_shared/` 변경 시 `node scripts/edge_deps.ts`로 전이 의존 함수 전부 배포.**
- 비자명 변경은 commit 전 **reviewer 에이전트** 통과.
- **AI "클린" 판정은 완료가 아니다.** 실기기·실플레이 게이트는 사용자만 닫을 수 있다.
