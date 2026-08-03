# 메일 발송 인프라 종결 — 배선할 코드는 없었고, 죽은 화면이 하나 있었다 (2026-08-03)

런칭 D-14 NOW 최상단 항목. **성공기준 충족**: 재설정 메일 실수신(네이버·Gmail 양쪽 받은편지함)
+ 버튼 클릭 → `/reset-password` 착지.

PR: [#869](https://github.com/leecdj/wonder-words-ai/pull/869) ·
[#870](https://github.com/leecdj/wonder-words-ai/pull/870) ·
[#875](https://github.com/leecdj/wonder-words-ai/pull/875)

## 제목이 틀렸다 — "배선한다"는 할 일이 아니었다

프런트 재설정 경로는 **처음부터 전부 있었다**: `Login.tsx:522` 진입 → `auth.ts:118` 발송 →
`ResetPassword.tsx` 착지 → `App.tsx:134` 라우트. Resend 커스텀 SMTP도 이미 연결돼 있었다.
없던 것은 코드가 아니라 **쓸 수 있는 상태로 도달하는 것**이었다.

착수 전에 그 사실을 알았다면 규모 판정이 M에서 S로 바뀌었을 것이다. 교훈: **"배선한다"류
제목은 착수 시 배선 여부부터 grep으로 확인한다.**

## 진단이 두 번 뒤집혔다

**1차(틀림)**: apex `littletale.co.kr`에 SPF·MX가 0건인 것을 보고 "확정 원인"이라 적었다.

**2차(실측)**: mail-tester로 AI가 직접 발송·수신해 전체 헤더를 읽었더니 —

| 항목 | 결과 |
|---|---|
| DMARC | `pass header.from=littletale.co.kr` |
| DKIM | `pass header.d=littletale.co.kr s=resend` (author 정렬) |
| SPF | `Pass` (envelope `@send.littletale.co.kr`) |
| SpamAssassin | **-0.1 / 5.0** |
| text/plain | **있음** (`multipart/alternative`) |

`send.` 서브도메인이 relaxed alignment로 apex를 커버하므로 apex SPF/MX는 인증에 필요 없었다.
"text/plain이 없다"는 추정도 함께 반증됐다. **확정으로 적었던 것을 확정으로 취소했다.**

> 💡 **사람에게 헤더를 요청하기 전에 mail-tester로 AI가 먼저 잰다.** 주소는
> `test-<임의문자열>@srv1.mail-tester.com`으로 직접 만들 수 있고(클라이언트 생성 방식),
> 결과는 `mail-tester.com/test-<그 문자열>`에서 읽는다. 사람 왕복 0회.

## 진짜 결함은 만료된 링크였다 (런칭 차단급)

편집장이 실제로 눌러보고서야 드러났다. 만료 링크는 이렇게 돌아온다(재현 완료):

```
GET .../auth/v1/verify?token=<만료>&type=recovery&redirect_to=.../reset-password
→ 303  .../reset-password#error=access_denied&error_code=otp_expired
```

착지는 맞는데, 앱 루트의 `useOAuthReturn`이 주소에 `error`가 있으면 **무조건 소셜 복귀 실패**로
읽고 `/login`으로 밀어냈다. 그래서 비밀번호를 잊은 부모가 **"소셜 로그인에 실패했어요"**를 봤다.
소셜을 한 번도 안 쓴 사람에게도.

**가장 나쁜 부분**: `ResetPassword.tsx`에 만료 안내 화면이 **이미 있었는데 도달 불가능한
죽은 코드**였다 — 막다른 길을 막으려고 만든 화면이(감사 PRD-P0-002) 정작 그 상황에서 안 떴다.

수정은 **경로 기준 조기 반환**(`AUTH_EMAIL_LANDING_PATHS`). 에러 코드로 가르지 않은 이유 =
GoTrue가 코드를 하나 추가할 때마다 뚫린다. 조기 반환이 `parseOAuthError` **앞**이어야 한다는
순서까지 테스트로 잠갔다(뒤면 소셜 실패 표식이 먼저 쓰여 유령 배너가 남는다).

## 문구 판단을 뒤집었다 — 모호함이 사고를 냈다

만료 안내를 처음엔 "일정 시간이 지나면"으로 썼다. 근거는 *"설정값이라 바꾸면 메일이 거짓말이
된다"*였고, 원칙 자체는 옳았다. 그런데 **그 모호함이 실제 사고를 냈다** — 18:26에 받은 메일을
19:52에 눌렀다(86분, 만료 60분). 언제까지 유효한지 모르면 부모는 "나중에" 하고 닫고,
그 나중이 대개 한 시간 뒤다. **"한 시간"으로 명시**하고, `mailer_otp_exp`와 묶인 문구라는
경고를 저작 파일에 남겼다.

## 결과

| | 1차 (영문 기본 템플릿) | 2차 (한국어 + 버그 수정) |
|---|---|---|
| 네이버 | 미측정 | ✅ 받은편지함 |
| Gmail | 🔴 스팸 + 피싱 경고 + 링크 죽음 | ✅ **받은편지함 + 버튼 정상** |
| mail-tester | 9/10 | **10/10** |

## Custom Domain $10 — 안 산다

링크 도메인 불일치(`From: littletale.co.kr` ↔ 링크 `littletale.supabase.co`)가 유일하게 남은
구조적 축이었고, 해소책은 Supabase Custom Domain 애드온 **월 $10**이었다(조직은 이미 Pro).

**두 메일함 다 통과했으므로 사지 않는다.** 돈보다 딸려오는 것이 크다 — 구글·카카오 OAuth
redirect URI 갱신 + `VITE_SUPABASE_URL` 교체 + 프런트 재배포(`VITE_`는 번들에 박힌다).
런칭 D-14에 로그인을 깨뜨리는 것이 스팸함보다 나쁘다.

> ⚠️ **재론 조건**: 실고객이 "메일이 안 온다"고 보고하거나, 다음 도달 측정에서 스팸으로
> 떨어지면 그때 다시 연다. 그 전에는 재론하지 않는다.

## 사람 몫이 사라진 것들

편집장이 `SUPABASE_ACCESS_TOKEN`·`SUPABASE_SERVICE_ROLE_KEY`를 `.env`에 넣어준 뒤:

- **메일 템플릿** — 대시보드 붙여넣기 → Management API PATCH로 AI가 직접(2회 적용)
- **테스트 계정 정리** — 외부 콘솔 → admin users API로 AI가 직접(7개 폐기).
  삭제 전 **대상별 결제본 수를 세고 하나라도 섞이면 전체 중단** 규율 적용. 결제본
  «번져도 괜찮아» 무사.
- **헤더 진단** — 사람이 "원본 보기" → mail-tester로 AI가 직접

## 사고 2건 (별도 기록)

- **PR #870이 커밋 3개 중 2개만 머지** — 유실된 것이 하필 오진을 정정하는 커밋이라, main에
  틀린 진단이 살아 있었다. `merge-base`로 검출해 cherry-pick으로 회수. 이 프로젝트에서
  4번째 재발이다.
- **다른 워크트리가 띄운 dev 서버로 검증** — 8080의 cwd가 `.worktrees/sandbox`였다.
  새 요소가 "DOM에 아예 없으면" 코드보다 **서버 신원**을 먼저 의심한다 → DEV-LESSONS L4.

## 남긴 것

- `docs/content/email-templates.md` — 메일 원문 단일 소스(템플릿은 대시보드에 살아서
  리포에 원문이 없으면 리뷰 이력이 남지 않는다) + `supabase config push` 금지 경고
- DEV-LESSONS **L4**(남의 워크트리 dev 서버) · **D6**(HTTP 200은 발송 증거가 아니다 +
  config push 금지) · **D7**(에러 파라미터를 한 흐름의 것으로 단정하면 다른 흐름이 죽는다)
- BACKLOG 신규 1건 — 처리방침이 약속한 **영수증 발송이 코드에 0건**
  (`PrivacyPolicy.tsx:53`이 이미 고지 중이다. 선행이던 SMTP는 해소됐다)

## 💡 안 고친 것

소셜 실패 배너가 소셜 카드 안에 있어, 카카오·구글이 **둘 다 꺼지면 실패 안내가 침묵**한다
(2026-08-01 사고의 재발 조건). 프로덕션은 둘 다 ON이라 현재 무해 — 플래그만 남긴다.
