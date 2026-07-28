---
adr: 0017
status: accepted
date: 2026-07-28
topic: payments, ux-journey, preview-async
supersedes:
superseded-by:
---

# ADR-0017: 결제 confirm = 즉시 해금, 복구·영속은 백그라운드 (완성표시 불변식 유지)

## Context

Experience Audit(2026-07-26, P0-2③)이 확인한 문제: `handlePayment`가 서버 confirm
성공 **후에도** 백그라운드 텍스트 복구(`runBackgroundText`, 150s 타임아웃 ×2)와 완성
영속(`dbCompleteStory`)을 모달 안에서 await했다. companion 저작 경로에선 텍스트가
이미 완성돼 드물지만, LLM 폴백/타임아웃 세션에선 부모가 돈을 낸 직후 "결제 처리 중..."
버튼이 최악 수 분 고정 — 화면 멈춤으로 읽히는 최악의 타이밍이고, Toss 실결제가 붙으면
"결제됐는데 반응 없음" 민원 지점이 된다.

단, 순서를 바꾸면 깨지기 쉬운 불변식이 하나 있다: **Phase 3C 영속 effect는
`hasPaidDigital`이 true가 되는 즉시 `syncPagesToDb`(pages 전체 덮어쓰기 +
`status='completed'`)를 실행한다.** 분리 전에는 hasPaidDigital이 복구 완료 *후에야*
true였으므로 "영속은 항상 최종 텍스트 이후"가 자동 보장됐다 — 순진하게 분리하면
부분 페이지(무료 N장)가 completed로 조기 기록되고, 그 레이스 창에서 탭이 닫히면
유료 책이 부분 페이지로 고정된다(재열람 self-heal은 이미지 누락만 복구).

## Decision

1. **confirm 성공 = 즉시 해금.** `hasPaid`/`hasPaidDigital` 세팅, 모달 닫기, toast까지를
   confirm 직후 동기 실행한다. 유저는 결제 즉시 책을 계속 읽는다.
2. **복구·영속·이미지 착수는 `completePaidBookInBackground()`로 분리** — 순서·실패
   처리(재시도 1회, 실패 시 error 상태 + 재시도 배너)는 분리 전과 동일하다.
3. **완성표시 불변식은 영속 effect가 지킨다**: 전체 텍스트 확보
   (`storyPagesRef.length >= STORYBOOK_PAGE_COUNT`) 또는 **이번 결제 건 복구의
   확정 실패**(`previewTextGen === "error"`)일 때만 `syncPagesToDb`를 진행한다.
   "error"가 항상 그 뜻이 되도록, `completePaidBookInBackground`는 복구 진입 직전
   `previewTextGen`을 `"background"`로 갱신한다 — 결제 이전부터 남아 있던 stale
   "error"(재시도 배너를 띄운 채 결제하는 지원 경로)가 가드를 통과하는 것을 막는다.
   즉 "영속은 항상 최종 텍스트(또는 이번 복구의 확정 실패) 이후"가 코드로 명시된다.

## Consequences

- 결제 체감이 confirm 왕복 시간으로 수렴(수 분 → 수 초). 결제 직후 이탈해도
  서버 confirm이 이미 끝났으므로 재열람 복원 경로(paid restore + self-heal)가 동작.
- 복구가 진행 중인 동안 무료 페이지의 base64 이미지 업로드가 복구 완료까지 미뤄진다
  (수십 초 지연 — 실해 없음: 잠금 페이지는 미노출이고 완료 직후 영속된다).
- Toss 실결제 배선 시에도 이 구조가 전제다: 과금 완료 후 UI를 잡아두는 대기는 금지.
