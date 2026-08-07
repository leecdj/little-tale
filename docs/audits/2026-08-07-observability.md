# Observability Audit — Little Tale

> 실행일 2026-08-07 | 커밋 `be764aae` | 브랜치 `audit/observability-2026-08-07` | 감사자 Claude | 도메인 약어 `OBS` | **첫 실행** (이전 observability 리포트 없음)

## 0. 한 줄 결론

집 안 계기판(/admin·Slack 경보·퍼널 계측)은 수준급인데, **집에 불이 나면 계기판도 같이 타는 구조**다 — 밖에서 보는 눈이 0이고, 돈이 걸린 실패 하나(결제 승인 실패)가 무음이다.

## 1. Executive Summary

- **가장 비싼 구멍은 코드 1줄이었다**: "돈은 나갔는데 책이 안 열린" 순간(결제 승인 실패)이 critical 경보 대상(`err_payment`)인데 발화 지점이 없었다. → **이번 브랜치에서 수정 완료** (OBS-P0-001).
- **관측 전체가 Supabase와 운명을 공유한다**: 모든 경보가 `bumpFunnel → DB RPC → Slack` 경로라, Supabase가 죽으면 제품과 알림이 함께 죽는다. 외부 업타임 감시 0건, `health-check` Edge는 배포돼 있으나 **호출자 0**(고아). 편집장 답변 그대로 "사용자 제보로 안다" — 이 감사의 실패 기준 그 자체다. → 외부 무료 모니터 10분 설정으로 닫힌다 (OBS-P0-002).
- 예상 밖 프런트 에러(JS 예외·흰 화면)는 콘솔에만 남고 어디에도 도달하지 않는다 (OBS-P0-003, 부분 수정).
- 요청 하나를 끝까지 따라갈 수단(상관관계 ID·구조화 로그)이 없어, 부모 문의가 오면 "그 건"을 특정할 수 없다 (OBS-P0-004).
- 강점이 뚜렷하다: 경보 정책의 판단/배달 분리 설계, 결제 실패율·품질 폴백률·예산이 보이는 /admin, PII 절제 로깅은 세계 수준 관행에 가깝다. **이 설계 위에 구멍 5개만 메우면 된다** — 새 플랫폼 도입이 아니라 배선 완결이 처방이다.

이전 대비: 해결 — / 미해결 — / 신규 15 (첫 실행).

## 2. 스코어보드

| 영역 | 현재 | 세계 최고 수준 대비 | 핵심 격차 |
|---|---|---|---|
| 업타임·외부 감시 | **F** | 어떤 SaaS도 외부 프로브 1개는 둔다 | 외부에서 보는 눈 0, health-check 고아 |
| 에러 추적 (프런트) | **F** | Sentry류 수집 + 릴리스 태깅 | 크래시가 콘솔에만 남는다 |
| 에러 추적 (서버) | D | trace + 원인 분류 | 콘솔 문자열 + 수동 발굴 |
| 알림 | B− | 수신 확인·runbook 링크 | 설계 A급, 커버리지 구멍 + 수신 미실증 |
| 대시보드·비즈니스 지표 | **B+** | 실시간 push | 결제 실패율·폴백률·예산이 이미 보인다 (pull) |
| 로깅 품질 | D | 구조화 JSON + 상관 ID | console 문자열 311개, 상관 ID 0 (PII 절제는 A) |
| AI 파이프라인 관측 | C− | 토큰·버전·분류 태깅 | 재생성률·폴백률 ✓ / 토큰·버전·원인 ✗ |
| 인시던트 프로세스 | **F** | runbook + 상태 고지 경로 | 문서 0건, 사용자 고지 경로 0건 |

## 3. Top 5 — 지금 당장 가장 큰 효과 (ROI 순)

1. **[OBS-P0-001] 결제 승인 실패 `err_payment` 발화** — 1줄, ✅ 이번 브랜치에서 수정됨. 라이브 키 전환 후 첫 결제 사고를 Slack이 1건부터 잡게 된다.
2. **[OBS-P0-002] 외부 업타임 모니터 + health-check 주기 호출** — 코드 0줄, 외부 설정 ~10분(무료). "사용자보다 먼저 안다"로 판 자체가 바뀐다. 설정값 = `docs/audits/patches/OBS-P0-002.md`.
3. **[OBS-P1-004] Slack 경보 실수신 검증** — 웹훅은 8/3에 주입됐지만 실제 채널 도달이 실증된 적 없다. 테스트 발화 1회 + 수신 확인이면 끝(절차 = PLAYTEST-QUEUE 등재).
4. **[OBS-P0-003] 프런트 크래시 가시화** — AppErrorBoundary → `error_shown` 계측(✅ 부분 수정) + Sentry 무료 티어 도입 제안.
5. **[OBS-P0-005] 인시던트 런북 채택** — 본 리포트의 초안(§인시던트 대응 절차)을 승인만 하면 된다. 1인 운영에서 "터진 날 무엇을 하는가"가 처음으로 문서가 된다.

## 4. P0 — 반드시 수정

### [OBS-P0-001] critical 경보 `err_payment`가 정작 "돈은 나갔는데 책이 안 열린" 순간을 못 본다

- **현재 상태**: `err_payment`는 Toss 리다이렉트 실패 착지(`src/pages/PaymentFail.tsx:30` — 카드 인증 단계 실패)에서만 발화한다. 서버 승인(confirm) 실패 — 재시도 1회 후에도 `!confirmed.ok` — 는 `setState("failed")`만 하고 끝난다.
- **근거**: `src/pages/PaymentSuccess.tsx:38-41` — `if (!confirmed.ok) { setState("failed"); return; }` (trackFunnel 0건). 같은 파일 84-86행 주석이 스스로 "제품 전체에서 문의가 가장 절실한 자리"라고 적어 두었다. `alertPolicy.ts:26`은 `err_payment`를 critical(1건부터 발화)로 정의한다.
- **왜 문제인가**: 카드 인증 실패(PaymentFail)는 대부분 사용자 사유(한도·잔액)지만, **confirm 실패는 우리 쪽 사고**(Edge 다운·Toss 시크릿·원장 결함)일 확률이 높다. 즉 경보가 필요한 쪽이 무음이고, 덜 필요한 쪽만 울린다. 라이브 키 전환 직후가 결제가 죽을 유일한 창이라는 기존 진단(`docs/DEV-LESSONS.md` 402 사고)과 겹치면: 전환일에 결제가 전면 실패해도 Slack은 조용하다.
- **사용자 심리**: 부모 — "결제했는데 안 열려요. 사기인가?" 신뢰가 한 번에 무너지는 유형의 사건.
- **재현 경로**: 1) Toss 결제창 완료 → `/payment/success` 착지 2) confirm-payment가 2회 연속 실패(예: Edge 5xx) 3) "결제 확인이 조금 늦어지고 있어요" 화면 4) `funnel_events`에 아무 행도 없음 → Slack 무음.
- **세계 최고 수준이라면**: Stripe는 결제 실패를 사유별로 분해해 실시간 대시보드+웹훅으로 민다. 최소선은 "승인 실패 1건 = 즉시 알림"이다.
- **개선 방향**: confirm 2회 실패 지점에 `trackFunnel("err_payment")` 1줄. 기존 critical 정책(1·5·20·100 임계)에 그대로 편입된다. 세션당 1회 dedupe라 재시도 버튼 반복도 오염 없음.
- **구현 난이도**: S · **기대 효과**: 결제 사고 감지 시간 "부모 문의까지 무한대" → "1건 즉시". **예상 영향**: 신뢰↑大, 매출 손실 방지↑大.
- ✅ **자동 수정됨** (이번 브랜치 커밋 참조, §11).

### [OBS-P0-002] 제품이 죽으면 관측도 함께 죽는다 — 외부에서 보는 눈이 0이다

- **현재 상태**: 모든 경보 경로가 `bumpFunnel → Supabase RPC → Slack`(`_shared/funnelCounter.ts:68-77`)이다. Supabase 프로젝트 장애·Edge 전면 다운·DB 마비 = 제품 정지 **그리고** 경보 정지. Vercel 프런트 다운도 마찬가지(계측이 프런트에서 시작하므로). 외부 업타임 모니터 0건(착수 전 문항 2 답변 + `package.json`·`.github/` grep 0건), `health-check` Edge는 배포·ACTIVE 상태이나(functions list 실측, version 48) **호출자가 리포·cron·CI 어디에도 없다**(`rg "health.check" src scripts .github` → 0건, `.github/workflows/` = ci.yml·deploy-reminder.yml뿐, `supabase/migrations` pg_cron 0건).
- **근거**: `supabase/functions/health-check/index.ts:1-62` (OpenAI·Gemini 실프로브 + slow/timeout 분리까지 구현돼 있다 — 쓰는 곳만 없다), 착수 전 문항 1 답변: "사용자 제보로 안다 + 직접 열어봐야 안다".
- **왜 문제인가**: 이 감사의 실패 기준("사용자가 우리보다 먼저 알면 진 것")이 현재 구조의 **기본 동작**이다. 특히 Gemini 선불 지갑 소진(전면 429, 기존 실사고 위험으로 등재됨)은 우리 쪽 예산 카운터(`budget_img_*`)가 못 잡는다 — 그건 우리 한도 기준이지 Google 잔액이 아니다. health-check가 Gemini를 실프로브하므로 **스케줄만 붙이면 이 구멍까지 닫힌다**.
- **사용자 심리**: 아이 — 잠자리에서 책이 안 그려진다. 부모 — "돈 내라더니 서비스가 죽어 있네."
- **재현 경로**: [가설 — 검증 방법: Supabase 프로젝트 일시 정지 후 관찰] 1) Supabase 장애 2) 사이트는 뜨지만 챗·이미지 전부 실패 3) 계측도 같은 인프라라 Slack 무음 4) 첫 신호 = 부모 메일.
- **세계 최고 수준이라면**: Google SRE의 첫 원칙 — 감시는 감시 대상과 장애 도메인을 분리한다. 스타트업 최소선 = 외부 무료 프로브 2개(사이트 + 헬스 엔드포인트).
- **개선 방향**: ① UptimeRobot(무료 50모니터/5분 간격)로 `https://littletale.co.kr` GET 감시 → Slack 연동 ② cron-job.org(무료)로 health-check를 30분 간격 호출(HEALTHCHECK_TOKEN 헤더) → 실패 시 알림. 정확한 설정값·curl = `docs/audits/patches/OBS-P0-002.md`. 월 비용 0원(예산 답변 3만원 이내).
- **구현 난이도**: S(외부 설정 ~10분) · **기대 효과**: 전면 장애 감지 "무한대 → ≤10분". **예상 영향**: 신뢰↑大.
- ❌ 자동 수정 안 함 — 외부 서비스 설정은 금지 목록(DOCTRINE §8). 패치 문서로 제안.

### [OBS-P0-003] 예상 밖 프런트 에러는 어디에도 도달하지 않는다

- **현재 상태**: 에러 추적 도구 0건(`rg 'sentry|datadog|posthog|opentelemetry…' package.json src supabase` → 0건). `AppErrorBoundary`는 렌더 예외를 잡아 아이용 화면을 그리지만 **콘솔에만 기록**한다(`src/components/AppErrorBoundary.tsx:37-40`). `window.onerror`·`unhandledrejection` 전역 핸들러 0건(grep 실측). 계측(`error_shown`·`err_*`)은 전부 "우리가 예상한" 실패 지점에만 심어져 있다.
- **근거**: 위 grep 3종 + `AppErrorBoundary.tsx` 주석 자체가 "rAF 루프·이벤트 핸들러·비동기 콜백 예외는 잡히지 않는다"고 명시.
- **왜 문제인가**: 배포 후 특정 기기에서만 터지는 JS 예외(이 리포 이력상 실재: 청크 로드 실패, iOS 오디오, React error #310)가 **몇 명이 겪는지조차 셀 수 없다**. C1 판정 기준 "에러 추적이 없으면 즉시 최상위 P0".
- **사용자 심리**: 아이 — 흰 화면 또는 멈춘 이야기. 4~8세는 새로고침을 모른다. 그날 이야기는 거기서 죽는다.
- **재현 경로**: 1) 배포 직후 구버전 탭에서 lazy 청크 404 2) 게임 밖 영역이면 AppErrorBoundary 화면 3) 우리 쪽 기록 = 그 기기의 콘솔뿐(회수 불가).
- **세계 최고 수준이라면**: Sentry 무료 티어(월 5k 이벤트)로 릴리스별 crash-free rate를 본다. 아동 제품은 소스맵 업로드 + PII scrubbing 기본.
- **개선 방향**: ① (즉시, ✅ 수정됨) `AppErrorBoundary.componentDidCatch`에 `trackFunnel("error_shown")` — 크래시 화면이 뜬 세션 수가 /admin error feed에 잡힌다 ② (권장) Sentry 무료 티어 도입 — 의존성 추가라 제안만: `@sentry/react` + `beforeSend`에서 PII scrub + DSN은 Vercel env. ③ (중간 대안) `err_crash` 스테이지 신설은 `clientFunnelStages`+`alertPolicy`+`admin_error_feed` SQL 3곳 동기 변경(마이그레이션 동반)이라 별도 작업으로.
- **구현 난이도**: ① S ② M · **기대 효과**: 크래시 겪은 세션 수가 0 → 가시화. **예상 영향**: 리텐션↑中, 품질 회귀 감지↑大.
- ✅ ①만 자동 수정됨. ②③은 제안.

### [OBS-P0-004] 요청 하나를 처음부터 끝까지 따라갈 수단이 없다

- **현재 상태**: 상관관계 ID 0건(`rg 'requestId|correlationId|traceId|x-request-id' src supabase` → 유의미 0건 — 유일 매치는 `requestIdleCallback`), 구조화 로거 0건, console 문자열 로그 311개(src 102 + Edge 209, `rg --stats` 실측). Supabase Edge 로그는 함수별·시간대 검색만 가능하다.
- **근거**: 위 grep 실측. 한 권의 책 = `story-questions`(×10) → `generate-preview-pages` → `generate-story-pages` → `generate-images`(×N) → `confirm-payment` 최소 5개 함수를 관통하는데, 이들을 묶는 키가 로그에 없다(storyId가 일부 로그에 있으나 일관 규약 없음).
- **왜 문제인가**: 부모가 "어제 저녁에 책이 안 나왔어요"라고 문의하면, 지금은 시간대 전체 로그를 사람이 눈으로 훑어야 한다. C2 판정 기준 P0. 고객 지원 담당자(리뷰 관점 §1)의 직무 — "이 요청의 trace ID를 주세요" — 가 성립하지 않는다.
- **사용자 심리**: 부모 — 문의했는데 "확인이 어렵다"는 답을 받는 순간 환불+이탈.
- **재현 경로**: 1) 임의 스토리 하나를 고른다 2) 그 스토리의 생성 전 과정을 Supabase 로그에서 재구성해 본다 3) storyId 로그가 없는 함수(confirm-payment 등)에서 추적이 끊긴다.
- **세계 최고 수준이라면**: OTel trace 전파. 우리 규모의 최소선 = **storyId를 모든 Edge 로그 라인의 접두어로** 찍는 한 줄 규약(프런트 생성 UUID 전파보다 싸고, 이 제품의 자연 키다).
- **개선 방향**: `_shared`에 `logCtx(storyId, fn)` 헬퍼 1개 + 각 함수 진입점에서 `console.log = ` 래핑 대신 명시적 접두어 사용. 3파일 초과 구조 변경이라 제안만 — 설계 = `docs/audits/patches/OBS-P0-004.md`.
- **구현 난이도**: M · **기대 효과**: 문의 1건 조사 시간 "수십 분·불가" → "storyId 검색 1회". **예상 영향**: 신뢰↑中, 운영 비용↓中.
- ❌ 자동 수정 안 함(구조 변경). 패치 문서로 제안.

### [OBS-P0-005] 장애가 터진 날 무엇을 하는지가 어디에도 없다 (1인 운영 = bus factor 1)

- **현재 상태**: 인시던트 절차 문서 0건(`rg '인시던트|장애 대응|상태 페이지' docs/` → 무관 매치뿐). 사용자 고지 경로 0건 — 상태 페이지·공지 배너 컴포넌트·장애 안내 메일 템플릿 없음(`docs/content/email-templates.md`는 가입·복구 메일만). 롤백은 WORKFLOW §8이 배포 절차만 다루고 "직전으로 되돌리기"는 미기술.
- **근거**: 위 grep + `docs/WORKFLOW.md` §8 + C8 판정 기준(담당자 1인이면 P0).
- **왜 문제인가**: 1인 운영에서 절차가 머릿속에만 있으면, 장애 순간의 판단 비용이 가장 비쌀 때 가장 큰 부하가 걸린다. 특히 **부모에게 무엇을 언제 말할지**가 즉흥이 되면 신뢰 사고가 이중으로 난다. 약관 8조 ②(기술 장애 = 전액 환불)와 연결되는 금전 절차인데 트리거 기준이 없다.
- **사용자 심리**: 부모 — 장애 중 아무 공지가 없으면 "망한 서비스"로 각인.
- **재현 경로**: [가설] 지금 이 순간 결제가 전면 실패한다고 가정하고 "첫 30분에 할 일"을 적어 보라 — 참조할 문서가 없다.
- **세계 최고 수준이라면**: 감지→판단→완화→고지→복구→사후의 1장짜리 runbook + 상태 고지 채널. PagerDuty가 아니라 **종이 한 장**이 최소선이다.
- **개선 방향**: 본 리포트 §인시던트 대응 절차 초안을 docs 루트의 `INCIDENT` 런북 문서로 승격 — 신설이라 승인만 하면 된다. 공지 배너는 별도 작업(랜딩 상단 1줄 배너, env flag로 켬).
- **구현 난이도**: S(채택) + M(배너) · **기대 효과**: 장애 대응 시간·품질의 하한 확보. **예상 영향**: 신뢰↑大.
- ❌ 자동 수정 안 함(운영 문서 신설은 편집장 승인 사안). 초안은 아래 포함.

## 5. P1 — 출시 전 권장

### [OBS-P1-001] 서버측 실패는 세지도 분류하지도 않는다

- **현재 상태**: `err_*` 발화 4종이 전부 프런트다(`Login.tsx`·`PaymentFail.tsx`·`PreviewStory.tsx:601,1270,1455`). Edge 함수 내부 실패는 `console.error` + 5xx 응답뿐 — 클라이언트가 살아서 그걸 보고 대신 세 줘야 카운트된다. 클라이언트가 없는 실패(`toss-webhook` 실패 — `toss-webhook/index.ts:85,102,123,135,144` 전부 콘솔+500, Toss 재시도 의존)와 클라이언트가 죽은 실패(탭 닫힘·Edge wall-clock kill)는 어디에도 안 잡힌다. 실패 원인 분류(타임아웃/프로바이더/스키마/안전차단)도 없다 — `err_book` 1건이 떠도 "왜"는 로그 수동 발굴.
- **근거**: 위 파일:라인 + `generate-story-pages/index.ts:707-708`(최상위 catch → console.error만).
- **왜 문제인가**: Slack이 "책 생성이 실패하고 있습니다 (오늘 3명)"까지는 말해 주는데 그다음 질문("Gemini인가 OpenAI인가 우리인가")에 5분 안에 답할 수 없다 — 이 감사의 단 하나의 질문 후반부가 미충족.
- **세계 최고 수준이라면**: 실패를 `timeout|provider|schema|safety`로 태깅해 사유별 카운터로. Stripe 대시보드의 실패 사유 분해가 준거.
- **개선 방향**: ① Edge 최상위 catch에서 `bumpFunnel("err_book_server")`류 서버측 발화(스테이지 신설은 admin_error_feed CASE 동기 필요 — 마이그레이션 동반 별도 작업) ② 우선은 console.error를 `[err:timeout]`류 접두어로 통일해 로그 검색만이라도 분류되게(S).
- **구현 난이도**: M · **기대 효과**: 경보→원인 도달 시간 단축. **예상 영향**: 운영 비용↓中.

### [OBS-P1-002] 실패 로그에 모델 응답 원문이 남는다 (아이 이름 포함 가능)

- **현재 상태**: `generate-story-pages/index.ts:420` — tool call 누락 시 `JSON.stringify(data).substring(0, 500)`을 console.error로 남긴다. 이 응답의 `message.content`는 생성 산문일 수 있고, 프롬프트에 `childName`이 들어가므로 산문에 아이 이름이 포함될 수 있다.
- **근거**: 같은 파일 128행이 `childName present: !!childName`으로 마스킹 규율을 이미 지키고 있다 — 이 한 곳만 규율 밖이다.
- **왜 문제인가**: 로그는 가장 자주 잊히는 개인정보 저장소(리뷰 관점 §1). 이름 단독이라 식별력은 낮고 실패 경로에서만 발생하므로 P0가 아닌 P1로 판정하되, 수정 비용이 0에 가깝다.
- **개선 방향**: 구조 정보만 로깅(finish_reason·content 유무·길이). ✅ **자동 수정됨** — ⚠️ Edge 변경이라 **머지 후 `generate-story-pages` 배포 필요**.
- **구현 난이도**: S · **예상 영향**: 프라이버시 리스크↓.

### [OBS-P1-003] 콘텐츠 버전이 어떤 기록에도 태깅되지 않는다

- **현재 상태**: `rg 'PROMPT_VERSION|promptVersion|prompt_version' supabase src` → 0건. 프롬프트·팔레트(산문 원장) 버전이 로그·funnel 차원·stories 행 어디에도 없다.
- **근거**: 위 grep. refs §A2는 이를 P0로 규정하나 **증거로 하향 판정**: ① 책 본문은 텍스트 LLM 0회(결정론 저작, ADR-0023)라 "어제 바꾼 프롬프트" 표면이 작다 ② 변경은 git 단일 스트림 + Edge 배포 version(functions list의 version 193 등)으로 시점 역산이 가능하다 ③ 다만 챗(`story-questions`)·enricher(`beatEnricher`)는 LLM 경로라 회귀 시 "언제부터"를 데이터로 못 가른다.
- **개선 방향**: 팔레트/프롬프트 파일의 git short-hash 1개를 상수로 굽고(`_shared/contentVersion.ts`, 빌드 스크립트 생성) `book_authored` 발화의 dim 또는 stories 행에 태깅. 별도 작업.
- **구현 난이도**: M · **예상 영향**: 품질 회귀 원인 규명 가능↑.

### [OBS-P1-004] Slack 경보의 실수신이 한 번도 실증되지 않았다

- **현재 상태**: `SLACK_WEBHOOK_URL` 시크릿은 프로덕션에 존재(secrets list 실측, 2026-08-03 주입). 그러나 착수 전 문항 1의 답이 "사용자 제보 + 직접 열어봐야" — **Slack이 감지 경로로 인식되고 있지 않다.** 실제 경보가 채널에 도달한 이력·테스트 발화 기록을 확인할 수 없었다.
- **왜 문제인가**: C5 기준 — 수신자가 정의되지 않은 알림은 없는 알림이다. 웹훅 URL 오타·채널 아카이브·알림 음소거 중 하나라도 참이면 경보 스택 전체가 장식이다.
- **개선 방향**: 스테이징 아닌 실환경에서 1회 강제 발화(예: `err_login`을 로컬에서 의도적으로 1건 — critical이라 1건에 울린다) 후 폰에서 수신 확인. 카운터 1 오염은 무해(계기판에서 그 날짜 각주). **절차를 PLAYTEST-QUEUE에 등재**(사람 몫 = 폰에서 알림 확인뿐, 발화는 AI가 수행).
- **구현 난이도**: S · **예상 영향**: 경보 스택 신뢰도 확정.

### [OBS-P1-005] 로그 보존 기간이 플랜에 달려 있는데 플랜을 모른다

- **현재 상태**: Edge Function 로그 보존은 Supabase 플랜 의존(Free 1일 / Pro 7일). 현재 프로젝트 플랜은 CLI로 확인 불가 — **확인 불가** 항목. `funnel_events`·`payment_orders`는 Postgres 행이라 영구(조사 가능성 좋음).
- **왜 문제인가**: 부모 문의는 며칠 뒤에 온다. 보존이 1일이면 OBS-P0-004를 고쳐도 조사할 로그 자체가 없다.
- **개선 방향**: Supabase 대시보드에서 플랜 확인(사람 1분) → Free면 최소 Pro 확인 또는 중요 이벤트의 DB 영속(이미 원장·funnel로 상당 부분 커버) 방침 확정.
- **구현 난이도**: S(확인) · **예상 영향**: 사후 조사 가능성 확보.

### [OBS-P1-006] latency가 어디에도 집계되지 않는다

- **현재 상태**: `[timing]` 콘솔 로그는 있으나(`generate-story-pages/index.ts:319,401,586`) 문자열이라 p50/p95 집계 불가. 이미지 18~23초·본생성 등 핵심 체감 지표가 회귀해도(예: 30초→60초) 아무 신호가 없다. 골든 시그널 4개 중 latency·saturation 부재, traffic·errors는 funnel로 부분 충족.
- **개선 방향**: 저비용 1안 — 완료 로그에 ms 버킷 스테이지(`gen_book_slow_30s` 등)를 warning 없이 info로 적재해 계기판 추이만 확보. OTel 도입은 P2.
- **구현 난이도**: M · **예상 영향**: 성능 회귀 감지↑.

## 6. P2 — 장기 개선

### [OBS-P2-001] 계측이 이식 불가능하다 (OTel GenAI 규약 0)
`gen_ai.*` 속성·토큰 usage 기록 0건. 지금 규모에선 과잉이나, Langfuse류를 붙이는 날 전부 재작업이 된다. 신규 계측 추가 시 필드명만이라도 규약을 따르는 것부터.

### [OBS-P2-002] `budget_llm_*` 계열이 심각도 매핑 밖이다
`bumpBudgetAlarm`(`rateLimit.ts:184`)은 scope 일반이지만 `alertPolicy.ts:26-29`는 `budget_img_*`만 등재 — LLM 예산 90/100 도달은 info로 떨어져 울리지 않는다. 텍스트 비용이 미미(책당 LLM 0회)해 P2. 챗 트래픽 급증 시 재평가.

### [OBS-P2-003] 조연 초상 영속 실패가 조용히 사라진다
`PreviewStory.tsx:476,499` — `persistCastPortrait` 실패를 `.catch(() => undefined)`로 무시. 결제 후 재열람 시 초상 재생성 → 캐릭터 일관성(핵심 차별점) 흔들릴 수 있는데 발생 여부를 셀 수 없다. 최소 console.error 1줄.

### [OBS-P2-004] console 문자열 로그 311개의 구조화
검색·집계 가능한 JSON 라인으로 점진 전환. OBS-P0-004 헬퍼 도입 시 함께.

## 7. 잘 되어 있는 것 (개편 시 없애면 안 되는 강점)

1. **경보 스택의 3분리 설계** — 판단(`alertPolicy.ts`)/배달(`slackAlert.ts`)/집계(`funnelCounter.ts`)가 분리되고, 임계 **정확 일치**에만 발화해 알림 폭주를 구조적으로 막는다. `alertPolicy.test.ts`가 `admin_error_feed` SQL의 CASE를 직접 읽어 화면·Slack 심각도 동기화를 CI로 강제 — 이건 세계 수준 관행이다.
2. **/admin 계기판이 비즈니스 지표를 이미 본다** — 결제 실패율은 funnel이 아니라 **원장**(`payment_orders`) 기준(`admin_kpi_summary`, migration 20260804 117-131행), 품질은 authored vs fallback 비율, 비용은 오늘 그림 장수×58원. `docs/DASHBOARD.md`가 "경보→할 일" 표(155행)까지 갖춘 사실상의 mini-runbook이다.
3. **계측 이벤트의 의미론 설계** — `error_shown`("사람이 겪었나"), `game_error_skipped`(아이 선택과 우리 잘못의 분리), 수동 재시도와 자동 self-heal의 분리(refs §A2 재생성률 반영), `err_image`의 "대기 ≠ 실패" 게이트(`PreviewStory.tsx:1252-1270`). 이벤트 하나하나에 판정 가능한 질문이 붙어 있다.
4. **PII 절제 로깅 규율** — `childName present: !!childName`(`generate-story-pages:128`), prompt는 길이만(`generate-images:291`). 전 로그 grep에서 아동 식별정보 평문 출력 **0건**(예외 1건 = OBS-P1-002, 수정됨).
5. **지갑 마름 사전 경보** — `bumpBudgetAlarm` 70/90/100%가 "429가 뜬 뒤"가 아니라 도달 순간을 1회씩 잡는다(scalability 감사 SCL-P0-001의 처방이 실제로 살아 있다).

## 관측 공백 지도

판정: **OBSERVED**(자동 인지+원인 도달) / **LOGGED**(흔적만, 사람이 찾아야) / **BLIND**(기록 없음) / **HARMFUL**(PII 동반).

| 여정 단계 | 위치 | 로그 | 에러 추적 | trace | 지표 | 알림 | 판정 |
|---|---|---|---|---|---|---|---|
| 랜딩·라우팅 | 프런트 | ✗ | ✗ | ✗ | `landing_view` | ✗ | **BLIND**(JS 예외) |
| 프런트 크래시(전역) | 프런트 | 콘솔(회수 불가) | ✗ | ✗ | ✅ 이번에 `error_shown` 추가 | ✗ | BLIND→LOGGED |
| 챗 Q1~10 | Edge `story-questions` | console | ✗ | ✗ | `chat_q*` | ✗ | LOGGED |
| 게임 | 프런트 | console | GameErrorBoundary→`game_error_skipped` | ✗ | started/cleared/skipped | ✗ | **OBSERVED급**(모범) |
| 티저 | Edge `generate-preview-pages` | console | ✗ | ✗ | `teaser_text_requested` | ✗ | LOGGED |
| 미리보기 텍스트 | Edge `generate-story-pages` | console `[timing]` | ✗ | ✗ | `err_book`(클라)·fallback 2종 | warning 3건~ | LOGGED+ |
| 이미지 | Edge `generate-images` | console | ✗ | ✗ | `err_image`(재시도 소진 후)·`image_generated`·budget | warning/critical | LOGGED+ |
| 결제 주문 | Edge `create-payment-order` | console | ✗ | ✗ | `payment_started` | ✗ | LOGGED |
| **결제 승인** | Edge `confirm-payment` + 프런트 | console | ✗ | ✗ | ✅ 이번에 `err_payment` 추가 | ✅ critical 1건~ | **BLIND→OBSERVED** |
| 결제 웹훅 | Edge `toss-webhook` | console | ✗ | ✗ | `payment_confirmed`만(성공만) | ✗ | **BLIND**(실패측) |
| TTS | Edge `generate-tts` | console | ✗ | ✗ | `tts_usage` 테이블 | ✗ | LOGGED |
| 공유 | Edge `share/shared-story` | console | ✗ | ✗ | `share_viewed` | ✗ | LOGGED |
| 사이트 자체 다운 | Vercel/Supabase | — | — | — | — | ✗ | **BLIND** ← P0-002 |
| 외부 API 건강 | health-check | 구현됨 | — | — | — | **호출자 0** | **BLIND** ← P0-002 |

**결론 칸**: 사이트 다운 · 웹훅 실패측 · 프런트 전역 예외 3개의 BLIND가 이 감사의 결론이다(승인 실패 BLIND는 이번 브랜치에서 닫음).

## 최소 알림 세트 제안 (10)

기존 6종은 이미 라이브(코드 기준) — 유지. 신규 4종만 추가하면 된다.

| # | 상태 | 지표 | 임계값 | 측정 창 | 채널 | 수신자 | 받으면 할 일 (runbook 1줄) |
|---|---|---|---|---|---|---|---|
| 1 | 기존 | `err_login` | 1·5·20·100세션 | 당일 누적 | Slack | 편집장 | /admin error feed → Supabase Auth 상태 확인 |
| 2 | 기존 | `err_payment` (✅이번에 승인 실패까지 포함) | 1·5·20·100 | 당일 | Slack | 편집장 | Toss 대시보드 ↔ payment_orders 대조, 402면 키 확인 |
| 3 | 기존 | `budget_img_100` | 도달 1회 | 당일 | Slack | 편집장 | DASHBOARD.md ②-2 — `IMG_RL_GLOBAL_DAILY_MAX` 입구 조절 |
| 4 | 기존 | `err_image` | 3·20·100 | 당일 | Slack | 편집장 | 계기판 → 3건 동시면 Gemini 잔액/상태 확인 |
| 5 | 기존 | `err_book` | 3·20·100 | 당일 | Slack | 편집장 | Edge 로그 `[timing]`·OpenAI 상태 확인 |
| 6 | 기존 | `budget_img_90` | 도달 1회 | 당일 | Slack | 편집장 | 오늘 남은 시간과 소진 속도 비교 |
| 7 | **신규** | 사이트 다운 (littletale.co.kr GET /) | 5분 간격 2연속 실패 | 실시간 | UptimeRobot→Slack | 편집장 | Vercel deployments → 직전 배포 Promote(롤백) |
| 8 | **신규** | health-check `ok:false` (OpenAI/Gemini 프로브) | 30분 간격 1회 실패 | 실시간 | cron-job.org→(실패시 메일/Slack) | 편집장 | 응답 body의 어느 프로브인지 확인 → Gemini면 지갑 잔액 |
| 9 | **신규** | 웹훅 침묵: `payment_orders.status='pending'` 30분 초과 잔존 | ≥1건 | 일 1회 | /admin 점검 항목(§DASHBOARD 매일 볼 것에 추가) | 편집장 | Toss 대시보드에서 해당 주문 실상태 대조 |
| 10 | **신규** | 프런트 크래시 `error_shown` 급증 | 전일 대비 +10세션 | 일 1회 | /admin | 편집장 | 최근 배포 diff 확인 → 재현 → 필요시 롤백 |

7·8은 외부 설정(패치 문서), 9·10은 계기판 일일 점검 항목 — 자동화(pg_cron→Slack)는 다음 배치.

## 인시던트 대응 절차 초안 (승인 시 docs 루트에 `INCIDENT` 런북으로 신설)

**감지** — Slack 경보 / UptimeRobot / 부모 문의 중 하나가 오면 아래로.

**판단 (5분)** — ① /admin error feed에서 어느 `err_*`인지 ② health-check 1회 호출(`curl -H "Authorization: Bearer $HEALTHCHECK_TOKEN" https://your-project-ref.supabase.co/functions/v1/health-check`)로 외부 API 축 배제 ③ 최근 24h 내 배포가 있었는지(`gh run list`·Vercel deployments) — 있으면 그 배포가 제1용의자.

**완화** —
- 프런트 회귀: Vercel → Deployments → 직전 Production → **Promote to Production** (코드 수정보다 롤백 먼저)
- Edge 회귀: `git checkout <직전커밋> -- supabase/functions/<fn> supabase/functions/_shared` → `supabase functions deploy <fn> --project-ref your-project-ref` → curl 실측
- 이미지 429(지갑): Google Cloud 콘솔 잔액 확인·충전, 임시로 `IMG_RL_GLOBAL_DAILY_MAX` 하향해 입구 조절
- 결제 사고: Toss 대시보드에서 결제 실상태 확인 → 이중청구 확인 시 즉시 취소 → REFUND-OPS 기준 적용

**사용자 고지** — 30분 내 미복구 시: (현재 배너 경로 없음 — 도입 전까지) 문의 채널 응대 문구: *"지금 일부 기능에 문제가 있어 고치고 있어요. 결제하신 책이 안 열리는 경우 전액 환불해 드립니다(약관 8조). 복구되면 이 메일로 알려드릴게요."* 결제 장애 시 진행 중이던 부모에게는 선제 발송.

**복구 확인** — 실경로 1회 왕복(챗 1문 → 티저 → 미리보기) + 계기판 err 카운터 증가 멈춤 확인.

**사후 (24h 내)** — `docs/DEV-LESSONS.md`에 원인·재발 방지 1건 등재, 해당 실패를 감지 못 한 계측 구멍이 있었으면 그 스테이지 추가가 후속 작업.

## A. AI 파이프라인 계측 대조표 (refs §A2–A3)

| guardrail metric (§A2 8종) | 수집 여부 | 근거 |
|---|---|---|
| safety block rate | ✗ | 안전 차단을 실패 일반과 구분하는 스테이지 없음 |
| false-refusal rate | ✗ | 동상 |
| format 유효성 | △ | 결정론 validator + `book_llm_fallback_checksum/nodata` 카운터(`generate-story-pages:223,257`) — 근접 신호는 있음 |
| p50/p95 latency & TTFT | ✗ | `[timing]` 문자열 로그만, 집계 불가 (OBS-P1-006) |
| story당 토큰 비용 | ✗ | usage 기록 0건. 이미지 장수→원화는 ✓(`admin_kpi_summary` cost_today_krw) |
| 이미지 생성 실패율 | △ | `err_image`(세션) + `image_generated`로 근사 가능, 장수 기준 실패율은 없음 |
| **재생성률** | ✓ | 수동 재시도·자동 self-heal 분리 계측(funnelClient AIQ-P0-003 주석) |
| 조기 이탈률 | ✓ | `admin_question_dropoff` |

§A3 `gen_ai.*` semantic conventions: **0건** (P2-001). prompt version ID trace 태깅: **0건** (P1-003으로 하향, 근거 동 항목).

## B. 삼켜진 에러 목록

핵심 여정의 빈 `catch {}`: **0건** (`rg 'catch\s*(\(\s*\w*\s*\))?\s*\{\s*\}' src supabase/functions` → 0). `.catch(() => …)` 노이즈 무시 계열은 전수 확인 결과 대부분 의도적·주석 근거 있음:

| 위치 | 무시하는 것 | 사용자가 보는 것 | 판정 |
|---|---|---|---|
| `src/lib/audioUnlock.ts`·`useBgm`·`useSfx`·`uxSfx`·`gameAudio` 등 오디오 계열 다수 | iOS 자동재생 거부 | 무음(설계상 허용) | 의도적 — 유지 |
| `src/pages/HomePage.tsx:88-89`, `games/registry.ts:80` | prefetch 실패 | 없음(다음 실호출이 다시 시도) | 무해 |
| `src/pages/PreviewStory.tsx:476,499` | 조연 초상 영속 실패 | 당장 없음 — 재열람 시 일관성 흔들림 가능 | **OBS-P2-003** |
| `src/pages/StoryStudio.tsx:1357` | 프리페치 묶음 실패 → null | 폴백 경로 | 무해(후속 처리 있음) |
| `src/hooks/useQuestionAudio.ts:78` | json 파싱 실패 → null | 후속 분기 처리 | 무해 |

## C. 로그 개인정보 노출 목록

| 위치 | 노출 | 판정 |
|---|---|---|
| `generate-story-pages/index.ts:420` | 실패 시 모델 응답 원문 500자(생성 산문에 아이 이름 포함 가능) | **P1-002 · ✅ 수정됨**(구조 정보만) |
| `generate-story-pages:128`·`chat-summary-titles:68,72` | `!!childName`·개수만 | 모범 — 0건 판정 근거 |
| `generate-images:291` | prompt **길이**만 | 모범 |
| 프런트 전체 | `NotFound.tsx:31` 경로만 | 0건 |

## D. 다른 감사로 넘길 것

- `/audit:privacy` — 로그 PII 정책의 문서화(마스킹 규율이 코드 관행일 뿐 규정이 없다)
- `/audit:ai-cost` — 토큰 미기록 상태의 원가 검증 한계, 관측 비용 상한
- `/audit:production` — 롤백 절차의 **실행 리허설**(문서만으로는 미검증)
- `/audit:analytics` — `error_shown` 의미 확장(크래시 포함)에 따른 지표 해석 갱신
- `/audit:parent-trust` — 장애 고지 문구·배너의 신뢰 관점 검토

## 8. 감사 범위

- Edge Functions 17개 전수(배포 목록 `supabase functions list` 실측 대조 — repo와 일치 확인), `_shared` 관측 관련 5개 파일 정독(funnelCounter·alertPolicy·slackAlert·rateLimit·clientFunnelStages), 프런트 계측·에러 경로 6개 파일 정독(funnelClient·AppErrorBoundary·PaymentSuccess·PaymentFail·PreviewStory 해당 구간·Login 해당 구간), 마이그레이션 1건(admin_dashboard), 운영 문서 2건(DASHBOARD.md·WORKFLOW §8), 시크릿 목록(이름만)·workflows 2건.
- grep 전수 스캔: 관측 SDK·구조화 로거·상관 ID·빈 catch·PII 로그·prompt version·token usage·cron/schedule.

## 9. 미감사 영역 · 확인 불가

- **Supabase 플랜·로그 보존 기간** — CLI로 확인 불가. 대시보드에서 사람 확인 필요(OBS-P1-005).
- **Slack 채널 실수신** — 시크릿 존재까지만 확인. 실발화 테스트는 프로덕션 카운터 오염이라 감사 중 수행하지 않음(절차 = P1-004, PLAYTEST-QUEUE).
- **Vercel 쪽 로그·애널리틱스 설정** — vercel.json에 없음. 계정 콘솔 설정은 미확인.
- **funnel 카운터 실증가**(SQL 검증) — analytics 감사 영역이라 중복 수행 안 함.
- **Edge 콜드스타트·wall-clock kill 실측** — 재현 비용 대비 이번 범위 밖.

## 10. 전제와 가정

- 착수 전 5문항 답변: 에러 인지 = "사용자 제보 + 직접 열어봐야"(복수) / 외부 도구 = 없음 / 예산 = 소액 가능(월 ~3만원) / 미해결 사례 = "기억 안 남" → **기본값(없음) 적용** / 팀 구성 문항은 CONTEXT.md(1인 + AI)로 대체.
- 제안 도구는 예산 답변에 따라 전부 무료 티어 우선(UptimeRobot·cron-job.org·Sentry free)으로 구성했다.
- refs §A2의 "prompt version 미태깅 = P0"는 본 제품의 결정론 저작 구조를 근거로 P1로 하향했다(OBS-P1-003에 근거 명시).

## 11. 자동 수정 내역

| Finding | 조치 | 상태 |
|---|---|---|
| OBS-P0-001 | `PaymentSuccess.tsx` confirm 2회 실패 지점에 `trackFunnel("err_payment")` | ✅ 수정 (커밋 별도) |
| OBS-P0-003 ① | `AppErrorBoundary.componentDidCatch`에 `trackFunnel("error_shown")` | ✅ 수정 (커밋 별도) |
| OBS-P1-002 | `generate-story-pages:420` 모델 응답 원문 → 구조 정보만 로깅 | ✅ 수정 — **머지 후 `generate-story-pages` 배포 필요** |
| OBS-P0-002 | 외부 업타임·health-check 스케줄 | ❌ 외부 설정 금지 → `patches/OBS-P0-002.md` |
| OBS-P0-004 | storyId 로그 규약 | ❌ 3파일 초과 구조 변경 → `patches/OBS-P0-004.md` |
| OBS-P0-005 | 인시던트 런북 | ❌ 운영 문서 신설은 승인 사안 → 본 리포트 초안 채택 대기 |
| P0-003 ②(Sentry)·P1-001·P1-003·P1-006 | 의존성/마이그레이션/구조 변경 | ❌ 제안만 |
