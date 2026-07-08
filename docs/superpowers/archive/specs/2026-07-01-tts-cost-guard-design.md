# TTS 비용 가드 (질문 읽어주기 배포 전제) — 설계

> 2026-07-01. Voice V2-A 질문 읽어주기([[2026-06-30-voice-question-readaloud-v2a-design]])의 **배포 blocking 전제**. 질문-TTS는 무료 구간 전트래픽 + 공개 anon 키라, 라이브 시 `generate-tts` 엔드포인트 직접 호출(앱 UI 우회)로 Google TTS 비용·Supabase 호출비가 무한정 늘 수 있다. 이를 **3겹 가드**로 막는다.

## 위협 모델 (런치 후 기준)
- **정상 사용**: 앱 UI 안에선 질문이 10(Sprout)~15(Strong)개로 고정 → 사용자당 합성 10~15회. 안전.
- **남용(진짜 위험)**: `generate-tts`는 공개 URL이고 anon 키가 프론트에 노출 → 앱을 거치지 않고 스크립트로 `{kind:"question", text:"<최대 2000자>"}`를 무한 반복 호출 가능. 서버는 임의 텍스트를 군말 없이 합성 → 호출마다 과금. 글자당 과금이라 2000자 꽉 채우면 질문(≈30자)의 ~60배 비용.
- **런어웨이 버그**: 클라이언트 코드 결함으로 합성이 반복 호출될 가능성(캐시는 *동일 텍스트*만 막음).

## 핵심 통찰
- per-IP·per-storyId 제한은 공격자가 IP/storyId를 돌리면 우회 가능 → **"바를 높일" 뿐**.
- **하루 전역 예산 kill-switch만이** 공격 방식과 무관하게 **최악 일일 비용을 상한으로 못박는다.** ← 핵심 backstop.
- **verify_jwt = 스킵**: anon 키가 공개라 막는 건 "무인증 스캐너"뿐 → 가성비 0. (theater. 프로젝트 전체가 `verify_jwt=false`인 자세와도 일치.)

## 범위
**IN:**
- `generate-tts`의 **`kind:"question"` 경로에만** 3겹 가드 적용.
- 가드 = (1) 전역 일일 합성 예산 (2) per-IP 슬라이딩 윈도우 (3) per-storyId cap.
- 카운터 저장 = 신규 테이블 `tts_usage` + 원자적 increment RPC.
- 캐시 히트는 가드 대상 **아님**(합성 0 = 비용 0).

**OUT:**
- `kind:"page"`(Typecast 책읽기, 유료·저볼륨·라이브 V1) 경로는 **무변경** — V1 안정성 보호. 필요 시 후속.
- verify_jwt 변경 없음.
- 분산 rate-limit 인프라(Redis 등) — Postgres 카운터로 충분(YAGNI).
- CAPTCHA / 서명 요청 / 실사용자 인증 — 과설계.

## 아키텍처

```
generate-tts (kind === "question")
  1. 캐시 히트? → 반환 (가드 통과, 비용 0)
  2. 캐시 미스 → check_and_increment RPC (story/ip/global 원자 증가 + 카운트 반환)
       └ 한도 초과(셋 중 하나라도) → 429 graceful (합성 안 함)
       └ 통과 → Google 합성 → 업로드 → URL 반환
```

### 데이터 (신규 마이그레이션)
- 테이블 `tts_usage`:
  - `bucket text primary key` — 예: `global:2026-07-01`, `ip:<ip>:<yyyymmddhhmm 10분버킷>`, `story:<storyId>`
  - `count int not null default 0`
  - `created_at timestamptz not null default now()`
- RPC `increment_tts_counters(p_global text, p_ip text, p_story text) returns table(global_count int, ip_count int, story_count int)`:
  - 세 bucket을 각각 `insert ... on conflict (bucket) do update set count = tts_usage.count + 1 returning count` (원자적, 동시성 안전).
  - SECURITY DEFINER, service_role만 실행(엣지가 service_role로 호출). RLS: 테이블은 클라이언트 직접 접근 차단.
- 정리: `pg_cron` 일 1회 `delete from tts_usage where created_at < now() - interval '2 days'` (스테일 버킷 누적 방지).

### 한도 (env로 조정 가능, 기본값)
- `TTS_Q_GLOBAL_DAILY_MAX` (기본 **20000**) — 하루 전역 질문 합성 상한. 초과 시 그날 신규 합성 중단.
- `TTS_Q_IP_WINDOW_MAX` (기본 **60**) — 10분 버킷당 IP별 합성 상한.
- `TTS_Q_STORY_MAX` (기본 **40**) — storyId당 누적 질문 합성 상한(질문 15 + 재생/재시도 여유).
- 엣지가 RPC 반환 카운트를 이 한도와 비교(미설정 시 기본값). 한도 변경에 마이그레이션 불필요.

### IP 추출
- `x-forwarded-for` 첫 IP. 없으면 `ip:unknown` 버킷(공유되지만 전역 예산이 backstop).

## 데이터 흐름 (차단 시)
- 한도 초과 → `errorResponse("TTS_RATE_LIMITED", 429)`.
- 프론트(`useQuestionAudio`)는 이미 `!res.ok` 시 **조용히 무시**(텍스트가 본질, 사용자 피해 0). 추가 프론트 변경 불필요.
- 로그: 차단 시 `console.warn`로 bucket+count 남겨 운영 가시성 확보.

## 에러·견고성
- RPC 호출 자체 실패(DB 일시 장애) → **합성을 막지 않고 통과**(fail-open) + warn 로그. (가용성 우선; 전역 예산은 정상 시 backstop. 단 RPC 연속 실패는 모니터링 대상.) ※ 대안 fail-closed는 DB 장애 시 음성 전면 중단이라 UX 손상 → fail-open 채택.
- 캐시 경로는 가드 전혀 안 거침(비용 0).

## 테스트
- **순수 로직 node:test**: 한도 비교 함수 `isRateLimited(counts, limits)` (각 차원 초과 판정 + 경계값) — 엣지에서 분리한 순수 헬퍼 `_shared/tts/rateLimit.ts`.
- 버킷 키 빌더(`globalDayKey(date)`, `ipWindowKey(ip, date)`, `storyKey(id)`) 순수 + 결정론 테스트.
- RPC/엣지 통합: 배포 후 curl — (a) 정상 1회 200, (b) story 한도 초과까지 반복 후 429, (c) 캐시 히트는 카운트 안 오름 확인.
- 마이그레이션: 로컬 `supabase db reset` 또는 스테이징에서 RPC 원자성/동시성 확인.

## 배포
- `supabase db push` (마이그레이션: 테이블 + RPC + pg_cron) → `supabase functions deploy generate-tts` → (선택) `supabase secrets set TTS_Q_GLOBAL_DAILY_MAX=...` 등 한도 조정.
- 이 가드 배포가 **질문 읽어주기 음성 ON의 전제** — 이후 `GOOGLE_TTS_API_KEY` 등록 + 음성 라이브.

## 절대룰 점검
- 모델캐싱(#2): 무관(TTS). gpt- 호출부 무변경.
- Edge 배포(#3): `generate-tts` 재배포 + `supabase db push`. 본인 배포 X(안내만).
- 브랜치 격리(#12): `feat/tts-cost-guard`.
- Sprout/Strong: 가드는 연령 무관(질문 경로 공통).
- Free/Paid: 가드는 **질문(무료) 경로만**. 책(유료, Typecast) 경로 무변경 → V1 라이브 안정성 보호.
- RLS/스키마(3-layer): 신규 테이블 RLS로 클라이언트 직접 접근 차단, 엣지(service_role)만.

## 기각한 대안
- **verify_jwt=true**: anon 키 공개 → theater. 스킵.
- **page 경로도 가드**: 라이브 V1(유료·저볼륨) 건드림 → 위험 대비 이득 적음. 후속.
- **per-IP/story만(전역 예산 없이)**: IP/storyId 회전으로 우회 → 최악 비용 상한 없음. 전역 예산 필수.
- **Redis/외부 rate-limiter**: Postgres 카운터로 충분. 인프라 과설계.
- **fail-closed(RPC 실패 시 합성 차단)**: DB 장애 시 음성 전면 중단 → UX 손상. fail-open 채택.

---

관련: [[2026-06-30-voice-question-readaloud-v2a-design]] · [[conversion-priority-decision]]
