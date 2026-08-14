# 2026-08-14 — Toss 후속 3건 판정 + 죽은 상수 "20페이지" 삭제 (결제·정리)

PR [#1199](https://github.com/leecdj/wonder-words-ai/pull/1199) 머지.

편집장 지시("토스 저게 필요한지만 확인해 — 이번에 심사용으로 전체 배선 다 끝났다").

## Toss 후속 3건 → 1건 (2건은 코드로 DROP)

### ① 퍼널 언더카운트 — DROP

`confirm-payment/index.ts:194-209`: `stories` UPDATE가 실패하면 500으로 빠져
`bumpFunnel("payment_confirmed")`에 도달하지 못한다. **사실이다.**

그런데 PR#566 본인이 "돈·해금 무영향, analytics만"이라 적었고 맞다. 게다가 그 상황
(돈은 나갔는데 책이 잠김)의 **해금은 웹훅이 덮는다** — 아래 ②.

### ② webhook failed 복구 사각 — DROP (이미 닫혀 있었다)

`toss-webhook/index.ts:93-99`가 정확히 그 케이스를 처리한다:

```ts
if (ledger.status === "confirmed") {
  // 원장 confirmed ≠ stories paid 성공. 이 웹훅이 그 케이스의 최후 안전망
  .update({ payment_status: "paid" })   // 멱등 수렴
}
```

DONE이 아닌 상태(취소·대기)를 안 건드리는 것은 사각이 아니라 **옳은 동작**이다 —
복구할 결제가 없다. 코드 주석도 "취소·환불 이벤트는 여기서 다루지 않는다"(`:19`)로 명시.

### ③ webhook 레이트리밋 — 유지 (M→S)

실측: `toss-webhook`에 가드 **0건**. 위조는 Toss 재조회로 무력화되지만
**아웃바운드 낭비**가 열려 있다(두들기면 그때마다 우리가 Toss API 호출).

**동반 발견 — 400이 재시도 루프를 부른다.** `paymentKey`가 없으면 **400**을 반환하는데
(`:48-53`), 코드 자신이 "Toss는 200 외 응답을 재시도한다"(`:18`)고 적어 뒀다. 나중에
`DEPOSIT_CALLBACK`(페이로드에 paymentKey 없음) 같은 이벤트를 하나라도 구독하면 무한
재시도가 된다. 위쪽 "모르는 paymentKey" 경로는 이미 200으로 종결하므로(`:64`) 규약을 맞춘다.

## 웹훅 등록은 미루되, 라이브 체크리스트에 박았다

편집장 판정: **테스트 상점 웹훅 등록은 지금 불필요**(실사용자가 없어 울릴 일이 없다).
맞다 — 웹훅은 "결제는 됐는데 브라우저가 이탈한" 실사용 상황용이다.

⚠️ 다만 라이브 전환 절차가 **①키 ②키 ③재배포 ④결제 1건** 4단계였고 **웹훅 등록이 빠져
있었다.** 미루기로 한 이상 라이브 전환이 **처음 켜는 순간**이 되므로, 절차에 넣었다:

- URL = `https://your-project-ref.supabase.co/functions/v1/toss-webhook`
- 구독 이벤트 = **`PAYMENT_STATUS_CHANGED` 하나만**
  - `CANCEL_STATUS_CHANGED` ✗ — 코드가 취소·환불을 안 다룬다
  - `DEPOSIT_CALLBACK` ✗ — paymentKey가 없어 400 → 재시도 루프
- 테스트 상점과 라이브 상점은 **웹훅이 따로**다

## 죽은 상수 "20페이지" 삭제 (PRD-P1-001) — 실행 완료

`LANGUAGE_CONFIG`의 `userMessage`가 5개 언어 전부 "스무 쪽짜리 책을 쓰라"를 들고 있었다.
본문이 15장으로 바뀐 뒤에도 남았고, **소비처 0건**을 전수 확인했다 — 이 상수를 읽는 4곳
(`summary.ts:100,339` · `storybook.ts:108` · `storybook/toolDefinition.ts:17`)이 전부
`langInfo.name`만 쓴다. 코드베이스의 다른 `userMessage`는 동명이인 지역 변수다.

위험은 값이 틀린 게 아니라 **"이미 있네"로 보여 배선되는 것**이라, 보간이 아니라 삭제를 택했다.
되살리지 말라는 이유를 상수 자리에 주석으로 남겼다.

동반: 주석의 "20장" 3곳을 15장으로(`paywallText.ts:39` · `validateRequestBody.ts:120,128`).

⚠️ **배포 필요** — `_shared` 변경이라 `node scripts/edge_deps.ts` 산출 **17개 함수** 전부
재배포해야 한다(절대룰 #3). 머지 후 WORKFLOW §8.0.

## 함께 정리

- **접근성 대비 항목 제거** — PR#1194로 이미 완료된 좀비였다
  (`src/index.css:42` `--primary-foreground: var(--hero-ink)` 확인).

## 결과

NEXT **6 → 4**.

## reviewer 검수 (PASS)

독립 검수에서 소비처 0건·배포 17함수·verify 숫자를 **재실행으로** 확인했다. 지적 3건 반영:
⑴ 이 문서의 "NEXT 5→4"가 오기(실측 6→4) ⑵ PR 링크 누락 ⑶ 패치 파일이 실행 후에도 "(제안)".

💡 **리뷰어 보너스 발견(안 고침)**: `LANGUAGE_CONFIG`의 `instruction` 필드도 소비부 grep **0건**이다.
즉 이 상수에서 실제로 쓰이는 건 `.name` 하나뿐이다. 이번 범위 밖이라 남겨 두되 다음 정리 후보.
또 `PRD-P1-001` ID가 `2026-08-01-production.md`(아이 이름 길이, 이미 완료)와 **중복 부여**돼 있다 —
이 PR이 만든 문제는 아니나 감사 ID 재사용 시 혼선 소지.
