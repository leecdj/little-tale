# 메일 템플릿 — 리틀테일이 보내는 모든 메일의 원문

> **왜 이 파일이 있나**: Supabase Auth의 기본 템플릿은 **영문**이다("Reset Password / Follow this
> link to reset the password for your user"). 이 제품의 사용자는 한국 부모이고, 재설정 메일은
> **비밀번호를 잊어 불안한 순간**에 도착한다 — 그 자리에서 영문 메일이 오면 "이게 진짜 리틀테일이
> 보낸 게 맞나"부터 의심하게 된다. 피싱과 구분되지 않는 메일은 열리지 않고, 안 열린 재설정
> 메일은 **산 책을 잃는 경로**다(ADR-0024 §2 · ADR-0031 §이메일 검증).
>
> **어디에 넣나**: Supabase 대시보드 → Authentication → Emails → 해당 템플릿.
> 템플릿은 **리포가 아니라 대시보드에 산다**. 그래서 원문을 여기 둔다 — 여기가 없으면
> 문구를 고칠 때마다 대시보드에서 읽어내야 하고, 리뷰 이력이 남지 않는다.
>
> 🔴 **`supabase config push`로 넣으려 하지 말 것.** `supabase/config.toml`에 `[auth]` 섹션이
> 아예 없어서, 푸시하면 라이브 auth 설정(구글·카카오 provider 포함)이 기본값으로 밀릴 수 있다.
> 이 파일의 내용은 **대시보드 붙여넣기 전용**이다.

---

## ① 비밀번호 재설정 (Reset Password) — 유일한 계정 복구 경로

**Subject** (제목 칸):

```
리틀테일 비밀번호를 다시 정해주세요
```

**Message body** (HTML 칸 — 통째로 교체):

```html
<table width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#faf8f5;padding:32px 16px;font-family:-apple-system,BlinkMacSystemFont,'Apple SD Gothic Neo','Malgun Gothic',sans-serif;">
  <tr>
    <td align="center">
      <table width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:480px;background-color:#ffffff;border-radius:16px;padding:32px 28px;">
        <tr>
          <td style="font-size:15px;font-weight:700;color:#ec7051;padding-bottom:20px;">Little Tale</td>
        </tr>
        <tr>
          <td style="font-size:20px;font-weight:700;color:#3b322b;line-height:1.45;padding-bottom:14px;">
            비밀번호를 다시 정해주세요
          </td>
        </tr>
        <tr>
          <td style="font-size:15px;color:#3b322b;line-height:1.7;padding-bottom:24px;">
            {{ .Email }} 계정의 비밀번호를 다시 정하려고 하시는군요.<br />
            아래 버튼을 누르면 새 비밀번호를 정할 수 있어요.
          </td>
        </tr>
        <tr>
          <td align="center" style="padding-bottom:24px;">
            <a href="{{ .ConfirmationURL }}"
               style="display:inline-block;background-color:#ec7051;color:#ffffff;font-size:16px;font-weight:700;text-decoration:none;padding:14px 32px;border-radius:12px;">
              비밀번호 다시 정하기
            </a>
          </td>
        </tr>
        <tr>
          <td style="font-size:13px;color:#7b6e60;line-height:1.7;padding-bottom:16px;">
            링크는 일정 시간이 지나면 만료돼요. 만료됐다면 로그인 화면에서 다시 받을 수 있어요.<br />
            비밀번호 재설정을 요청하지 않으셨다면 이 메일은 그냥 두셔도 돼요 — 비밀번호는 그대로예요.
          </td>
        </tr>
        <tr>
          <td style="font-size:12px;color:#7b6e60;line-height:1.7;border-top:1px solid #ece6de;padding-top:16px;">
            버튼이 눌리지 않으면 아래 주소를 브라우저에 붙여넣어 주세요.<br />
            <a href="{{ .ConfirmationURL }}" style="color:#ec7051;word-break:break-all;">{{ .ConfirmationURL }}</a>
          </td>
        </tr>
      </table>
      <table width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:480px;padding:20px 28px 0;">
        <tr>
          <td style="font-size:11px;color:#7b6e60;line-height:1.8;">
            리필(Refeel) · 대표 이주은 · 사업자등록번호 694-01-04225<br />
            문의 [비공개 메일]
          </td>
        </tr>
      </table>
    </td>
  </tr>
</table>
```

### 저작 판단 — 왜 이렇게 썼나

- **"1시간 뒤 만료" 같은 숫자를 쓰지 않는다.** 만료 시간은 대시보드 설정값(Email OTP Expiration)이라
  바꾸면 메일이 곧바로 거짓말이 된다. `ResetPassword.tsx:80`의 화면 문구도 같은 이유로
  "일정 시간이 지나면"이다 — **두 문구가 어긋나면 안 된다.**
- **`{{ .Email }}`을 본문에 넣는다.** 받는 사람이 "내가 어느 주소로 가입했는지"를 메일에서 다시
  확인하게 된다 — 결제 화면 계정 주소 고지와 같은 목적(오타 자각)이다.
- **원시 URL을 하단에 다시 노출한다.** 한국 메일 클라이언트(네이버·다음)에서 버튼이 이미지로
  차단되거나 스타일이 날아가는 경우가 있다. 버튼 하나에 의존하면 그때 막다른 길이 된다.
- **이모지 0개** (DESIGN.md §9). 메일 클라이언트마다 다르게 렌더돼 브랜드가 흔들린다.
- **인라인 스타일 + `<table>` 레이아웃.** 메일 클라이언트는 `<style>` 블록·flex/grid를 신뢰할 수 없다.
- 색은 디자인 토큰에서 파생: `--primary` → `#ec7051` · `--foreground` → `#3b322b` ·
  `--muted-foreground` → `#7b6e60` · `--background` → `#faf8f5`.

---

## ② 나머지 템플릿 — 지금은 손대지 않는다

| 템플릿 | 현재 발송 여부 | 판단 |
|---|---|---|
| Confirm signup | **미발송** | `mailer_autoconfirm: true`라 가입 시 확인 메일이 나가지 않는다(ADR-0031이 확정한 설계). 템플릿을 손대도 아무도 못 본다. |
| Magic Link | 미사용 | 로그인 경로는 이메일+비밀번호·구글·카카오 셋뿐이다. |
| Change Email Address | 미사용 | 계정 이메일 변경 UI가 없다. 생기면 그때 함께 저작한다. |
| Invite user | 미사용 | 초대 기능 없음. |

🔴 **Confirm signup 템플릿을 한국어로 바꿨다고 해서 확인 메일이 켜지는 것이 아니다.** 그 스위치는
`mailer_autoconfirm`이고, **끄면 가입이 죽는다** — `signUp`이 세션 없이 반환해 챗 진입 게이트를
통과하지 못한다(ADR-0031 §이메일 검증). 재론 금지.
