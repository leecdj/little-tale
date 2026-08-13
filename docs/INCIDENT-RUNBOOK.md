# 장애 대응 런북

> **이 문서의 독자는 새벽 3시의 나 자신이다.** 그때는 판단력이 없다 —
> 그래서 여기엔 "생각할 것"이 아니라 **순서대로 실행할 것**만 적는다.
>
> 근거: `docs/audits/2026-08-07-observability.md` OBS-P0-005.
> 1인 운영(bus factor 1)이라 이 문서가 없으면 대응 절차가 **한 사람 머릿속에만** 있다.

---

## 0. 30초 판단 — 지금 무엇이 깨졌나

| 신호 | 어디서 보나 | 무엇이 깨진 것인가 |
|---|---|---|
| Slack `결제가 실패하고 있습니다` | Slack | **돈**. 최우선 |
| Slack `로그인이 실패하고 있습니다` | Slack | **입구**. 신규 유입 0 |
| Slack `그림 예산 100%` | Slack | 이미지 전면 실패(지갑) |
| Slack `AI가 안전을 이유로…` | Slack | 안전 축 — 급하지 않다. 아침에 |
| 사이트가 안 열린다 | UptimeRobot / 직접 | 프런트 배포 or Vercel |
| "책이 안 만들어져요" 문의 | 메일 | AI 프로바이더 or Edge |

**아무 신호도 없는데 사용자가 제보했다** = 관측 공백이다. 대응 후 그 공백을 반드시 기록한다.

---

## 1. 확인 (순서대로, 각 1분)

```bash
# ① 사이트가 살아 있는가
curl -s -o /dev/null -w "%{http_code}\n" https://littletale.co.kr/

# ② 어느 함수가 죽었는가 — 토큰 불필요, 즉답. 200이면 살아 있다
B=https://your-project-ref.supabase.co/functions/v1
for f in generate-images generate-character-images story-questions; do
  printf "%-26s " "$f"; curl -s -o /dev/null -w "%{http_code}\n" "$B/$f?ping=1"
done
# 500이 나오면 그 함수의 워커가 죽은 것이다(모듈 로드 실패 포함) → §3 롤백으로.
# ⚠️ 2026-08-13에 여기서 시간을 가장 많이 썼다. 그때는 이 프로브가 없어서
#    "살아 있어도 500, 죽어도 500"이라 로그를 파야 어느 쪽인지 알 수 있었다.

# ②-b 외부 AI(OpenAI·Gemini)까지 보려면 — ⚠️ HEALTHCHECK_TOKEN 원본은 분실됐다(해시만 남음).
#     쓰려면 먼저 재발급: supabase secrets set HEALTHCHECK_TOKEN=<새값> --project-ref your-project-ref
curl -s "https://your-project-ref.supabase.co/functions/v1/health-check?token=$HEALTHCHECK_TOKEN"

# ③ 함수가 전부 ACTIVE인가 · 마지막 배포가 언제인가
supabase functions list --project-ref your-project-ref

# ④ 최근 배포가 원인인가 — main의 마지막 머지 시각과 장애 시각을 대조
git log origin/main --oneline -5 --date=iso --format="%h %ad %s"
```

**⑤ 계기판**: `/admin` → 에러 피드. 어느 단계가 몇 건인지 본다.
`critical` 행이 있으면 그 단계가 원인이다. 없는데 사용자가 아프면 §5로.

---

## 2. 판단 — 되돌릴 것인가

> **원칙: 원인을 찾기 전에 되돌린다.** 진단은 사용자가 정상으로 돌아온 뒤에 한다.

| 조건 | 조치 |
|---|---|
| 장애 시각이 **최근 배포 직후**다 | → §3 롤백. 진단은 그 뒤 |
| 배포와 무관하고 **외부 프로바이더**가 죽었다 | → §4 완화. 롤백은 의미 없다 |
| 원인 불명 + 결제/로그인이 막혔다 | → §3 롤백부터. 아니면 진단이 길어진다 |
| 원인 불명 + 영향이 부분적이다 | → §5 조사. 성급한 롤백이 더 위험할 수 있다 |

> 🔴 **롤백을 2회 했는데 안 살아나면 즉시 멈추고 로그 스택을 확보한다.**
> 세 번째 롤백은 시간 낭비다 — 롤백으로 안 고쳐지는 장애가 실재한다.
> 대표 사례: **원격 import**(`deno.land/x`)는 배포할 때마다 새로 받아오므로, 우리 코드를
> 어느 시점으로 되돌려도 같은 것을 가져온다. 2026-08-13 장애가 정확히 이 모양이었고,
> 롤백 2회를 태운 뒤에야 로그를 봤다(`docs/history/incidents/2026-08-13-…`).
>
> 로그 스택 확보:
> ```bash
> TOKEN=$(grep "^SUPABASE_ACCESS_TOKEN=" .env | cut -d= -f2-)
> curl -sS -G "https://api.supabase.com/v1/projects/your-project-ref/analytics/endpoints/logs.all" \
>   -H "Authorization: Bearer $TOKEN" \
>   --data-urlencode "sql=select timestamp, event_message from function_logs where event_message not like '%shutdown%' order by timestamp desc limit 5"
> ```

---

## 3. 롤백

### 프런트 (Vercel)

main이 Git 자동배포다. 되돌리는 방법은 둘.

```bash
# (권장) 문제 커밋을 revert → main 머지 → 자동 재배포
git revert <sha> && git push   # PR 경유(절대룰 #9)

# (급할 때) Vercel 대시보드 → Deployments → 직전 정상 배포 → Promote to Production
```

**소요**: revert 경로 ~5분(빌드 포함) / Promote 경로 ~1분.

### Edge Functions

⚠️ **Supabase에는 원클릭 롤백이 없다.** 이전 커밋을 체크아웃해 다시 배포하는 것이 롤백이다.

```bash
git checkout <직전_정상_sha>
node scripts/edge_deps.ts <바뀐 파일들…>          # 전이 의존 전부 뽑고
supabase functions deploy <각 함수> --project-ref your-project-ref
supabase functions list --project-ref your-project-ref   # 버전 상승 확인
git checkout main
```

**소요**: 함수 1개 ~40초. `_shared` 변경이면 10개 이상일 수 있어 **~10분**.
→ 이것이 우리 롤백 시간의 상한이다.

### DB 마이그레이션

⚠️ **자동 down이 없다.** 되돌리려면 역방향 SQL을 직접 쓴다.
그래서 마이그레이션은 **되돌릴 필요가 없게** 쓴다 — `CREATE OR REPLACE`, 컬럼 추가는 nullable,
삭제는 별도 스프린으로. 파괴적 변경을 급하게 넣지 않는 것이 유일한 방어다.

---

## 4. 외부 의존이 죽었을 때

| 프로바이더 | 증상 | 지금 할 수 있는 것 |
|---|---|---|
| **Gemini (이미지)** | 그림 전량 실패, 429 | 지갑 잔액 확인이 먼저다(선불이라 마르면 전면 429). 충전 외 우회 없음 |
| **OpenAI (텍스트)** | 책·질문 생성 실패 | 대기. 폴백 모델 없음 |
| **Toss (결제)** | 결제창·승인 실패 | 토스 상태 페이지 확인. 우리 쪽 조치 없음 |
| **Supabase** | 전부 실패 | status.supabase.com. 우리 쪽 조치 없음 |

**공통**: 우리가 할 수 있는 게 없을 때도 **사용자에게는 말해야 한다** → §6.

---

## 5. 조사 — 그 한 건을 찾는 법

부모 문의는 "어제 만든 책이 안 열려요"로 온다. 조사 단위는 **책 하나**다.

1. 문의 메일에서 **책 번호(storyId)**를 얻는다. 신고 메일은 프리필돼 있다(`support.ts`).
2. Supabase 로그 검색창에 **storyId 앞 8자**를 넣는다 → 그 책의 결제·본문·삽화 로그가 함께 나온다
   (`_shared/logCtx.ts` 규약. 아직 전 함수 이관은 안 끝났다 — §7).
3. 안 나오면 시각·이메일로 `payment_orders` → `stories`를 역추적한다.

---

## 6. 사용자에게 말하기

> **원칙: 우리가 먼저 말한다.** 부모가 물어서 알게 되면 그 시점에 신뢰는 이미 깨졌다.

**결제가 막혔을 때** (가장 급하다)
> 결제 과정에 문제가 있어 확인 중입니다. 요금이 청구됐는데 책이 열리지 않으셨다면
> 전액 환불해 드립니다. 확인되는 대로 다시 알려드리겠습니다.

**그림·책 생성이 막혔을 때**
> 지금 동화책 만들기가 일시적으로 어렵습니다. 만들던 이야기는 그대로 저장돼 있어
> 복구되면 이어서 만드실 수 있습니다.

**복구 후**
> 문제가 해결됐습니다. 불편을 드려 죄송합니다. [영향받은 분께 개별 조치가 있으면 여기 적는다]

**어디로 보내나**: 카카오 채널 공지 + 영향받은 사용자에게 개별 메일(`docs/content/email-templates.md`).
⚠️ 상태 페이지는 없다. 만들 때까지는 카카오 채널이 그 역할이다.

---

## 7. 사후 — 30분 안에 적는다

`docs/history/incidents/YYYY-MM-DD-<한줄>.md` 에 다음만:

```
무슨 일이 있었나   (사용자가 겪은 것으로. "RPC가 500" 말고 "결제 후 책이 안 열림")
언제부터 언제까지  (감지 시각 ≠ 시작 시각. 둘 다 적는다 — 그 차이가 관측 공백이다)
어떻게 알았나      (경보 / 사용자 제보 ← 제보였다면 그게 이번 사고의 두 번째 결함이다)
무엇을 했나
왜 일어났나
다시 안 일어나게 무엇을 바꿨나  (테스트 1개 이상. 없으면 안 고친 것이다)
```

**사람을 탓하지 않는다.** 1인 팀에서 그건 자기비난이 되고, 자기비난은 기록을 멈추게 한다.

---

## 8. 아직 없는 것 (정직하게)

이 런북이 전제하지만 **아직 갖춰지지 않은 것**들이다. 채워지면 이 절에서 지운다.

- ~~**외부 업타임 감시**~~ — **✅ 2026-08-13 켜졌다.** Better Stack 무료가 3분마다 사이트와
  핵심 함수 3종(`?ping=1`)을 밖에서 찌르고, 죽으면 Slack `#general` + 이메일로 온다.
  설정·근거 = `docs/audits/patches/OBS-P0-002.md`.
  🔴 이게 왜 생겼는지는 잊지 말 것 — 같은 날 삽화 생성이 통째로 죽어 있었는데 경보도 제보도
  없었고, 무관한 작업 중 **우연히** 발견했다.
- **외부 AI 프로바이더 프로브** — **의도적으로 안 만들었다.** 실제 이미지를 만드는 유일한 유료
  모니터인데, 같은 사고를 `err_image`·`budget_img_90` 경보가 **실트래픽에서 공짜로** 잡는다.
  그래서 남는 사각은 "**사용자가 아무도 없는 시간대에** 외부가 죽은 것"뿐이다. 런칭 시점에 재판단.
- **감시가 못 보는 것** — 위 감시는 **생사만** 본다. 함수는 200을 주는데 20장 중 3장만 실패하는
  **부분 실패**, 그리고 **품질 저하**(이상한 그림·재미없는 이야기)는 잡지 못한다.
  그건 `/admin` 계기판과 `err_*` 경보, 그리고 사람 눈의 몫이다.
- **상태 페이지** — 없다. 카카오 채널로 대신한다.
- **storyId 로그 규약 전 함수 적용** — `confirm-payment`·`generate-images`만 적용됨. 나머지는 시간대 훑기.
- **에러 추적 도구(Sentry류)** — 없다. 프런트 예외는 `error_shown` 카운터로만 잡힌다(사유 없음).
- **온콜 교대** — 1인이다. 자는 동안의 장애는 아침에 대응한다는 뜻이고, 그게 현재의 SLO다.
