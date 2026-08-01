# 2026-08-01 — 커스텀 SMTP 도입 + DNS를 Cloudflare로 이전 (infra)

편집장 결정으로 SMTP를 도입했고, 그 과정에서 **DNS 제공자를 카페24 → Cloudflare로 이전**했다.
코드 변경 0. 전부 외부 설정과 DNS다.

## 왜 SMTP였나

Supabase 내장 메일러는 **시간당 2건**이고 공식적으로 프로덕션 비권장이다. 지금 복구 수단이
비밀번호 재설정 메일 하나뿐이라, 런칭 트래픽에서 한 시간에 3명만 잊어도 세 번째가 막힌다.

**Resend를 골랐다.** SendGrid는 2025-05에 무료 플랜을 폐지해(체험 60일 후 월 $19.95) 사실상
선택지가 하나였다. Resend는 월 3,000통 영구 무료(일 100통) — 내장 메일러의 시간당 병목이 사라진다.

## 왜 DNS를 옮겨야 했나 (예상 못 한 비용)

**카페24 DNS는 서브도메인 MX를 등록할 수 없다.** MX 추가 다이얼로그에 호스트 입력칸이 없고,
루트(`littletale.co.kr`)로만 들어간다. 실제로 루트에 들어가 **`@littletale.co.kr` 수신이
잠시 죽었다**(즉시 삭제).

Resend는 반송 처리를 위해 `send.<도메인>`에 MX를 요구하고, 서브도메인 이름만 바꿀 수 있을 뿐
없앨 수는 없다(공식 문서 확인). 요즘 메일 서비스 대부분이 같은 구조라 **카페24 DNS를 쓰는 한
계속 막히는 문제**였다.

→ 네임서버를 Cloudflare로 옮겼다. 무료이고, 사용자 0명·계정 0개인 지금이 가장 안전한 시점이었다.

## 이전 절차 (되돌릴 수 있게)

1. **레코드 전수 조사 먼저.** `dig`로 6개 확인 — A(루트→Vercel `216.198.79.1`) · CNAME(`www`) ·
   **CNAME(`*` 와일드카드)** · TXT 3종(DKIM·SPF·DMARC). ⚠️ 와일드카드는 목록에 안 드러나
   랜덤 서브도메인 조회로 발견했다 — 놓쳤으면 이전 후 모든 서브도메인이 죽었다.
2. Cloudflare 자동 스캔이 6개를 정확히 가져왔다(와일드카드 포함).
3. 🔴 **A·CNAME 3개의 Proxied(주황)를 DNS only(회색)로 내렸다.** Vercel은 자체 CDN·SSL을
   쓰므로 Cloudflare 프록시를 겹치면 인증서 갱신 실패·리다이렉트 루프가 난다.
4. 카페24 네임서버 변경 → `charles.ns.cloudflare.com` · `jill.ns.cloudflare.com`.
   ⚠️ 「다른 네임서버」 라디오를 선택해야 한다 — 안 고르면 카페24 값이 그대로 재접수된다(2회 발생).
5. 카페24 안내는 24~48시간이었으나 **실제 전파는 수 분**이었다(`.kr` 레지스트리·공용 리졸버 확인).
6. `send` MX를 **Cloudflare API로** 추가 — 이 이전의 목적.

## 검증 (실측)

- **레코드 6개 전수 대조** 후 이전, 이전 후 재대조 — 전부 일치
- **사이트 생존**: `littletale.co.kr` · `www` · `/login` 전부 **200**, TLS 인증서 유효(10/1까지)
- **Resend 4종**: MX(send)·SPF(send)·DKIM·DMARC 전부 조회됨, 루트 MX 없음
- **발송 실측 2건 (편집장 확인)**:
  ① Resend 직접 발송 → 도착. 인증 안 된 도메인은 Resend가 거부하므로 **도메인 인증의 증거**다.
  ② **비밀번호 재설정 메일** → 도착. Supabase → Resend → 메일함 전 구간 검증.
  둘 다 발신 `noreply@littletale.co.kr`.

## 남은 것 / 주의

- **Supabase Vercel Integration을 켜지 말 것.** Supabase가 Vercel 환경변수를 덮어써
  `VITE_SUPABASE_URL`(현재 `littletale.supabase.co`)을 되돌릴 수 있다.
- 한국 ISP(네이버·다음)는 신규 발신 도메인에 엄격하다. 지메일은 확인됐고 **네이버는 미확인**.
- DNS는 이제 `CLOUDFLARE_API_TOKEN`으로 AI가 직접 다룬다(zone `littletale.co.kr` DNS 편집 한정).
  Resend 키는 검증 후 `.env`에서 제거했다.
- Resend 무료 한도 **일 100통**. 넘길 규모가 되면 유료 전환 판단이 필요하다.
