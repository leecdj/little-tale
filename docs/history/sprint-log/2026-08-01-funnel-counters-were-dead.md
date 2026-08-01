# 계측 7종과 광고 출처 분해가 서버에서 400으로 죽고 있었다 (2026-08-01)

PR [#769](https://github.com/leecdj/wonder-words-ai/pull/769) — 머지·배포·라이브 실측 완료.

## 무엇이 문제였나

`src/lib/funnelClient.ts`에 계측 7종이 추가됐는데(`f1b707e8`·`8b4e8be6`) 서버 화이트리스트
`_shared/clientFunnelStages.ts`는 7개 그대로였다. `track-funnel`이 exact match로 검사해
전부 400 `"unknown stage"`로 거부했고, `trackFunnel`은 **실패를 삼킨다.**

| | 건수 |
|---|---|
| 클라가 보내던 단계 | **14** |
| 서버가 허용하던 단계 | **7** |

죽어 있던 것: `preview_reached` · `game_started` · `game_skipped` · `share_created` ·
`pdf_downloaded` · `error_shown` · `image_retry_clicked`.

같은 이유로 **광고 출처 분해는 100% 죽어 있었다** — 클라는 `landing_view__insta` 형태로 보내는데
exact match엔 없는 이름이다. 광고를 집행해도 ROI를 잴 수단이 없었다.

## 이 버그의 진짜 비용

**대시보드의 0은 "그 일이 안 일어났다"로 읽히지 "계측이 죽었다"로는 안 읽힌다.**
계측이 조용히 죽는 것이 없는 것보다 나쁘다 — 있다고 믿고 판단하게 된다.

## 무엇을 했나

- 누락 7종 등재 — 클라 union과 서버 목록을 맞췄다.
- `normalizeClientFunnelStage()` — `base__src`를 분해해 검증. 출처는 서버가 소유한 목록으로
  검사하되 **미등록 출처는 거부가 아니라 `__other`로 접는다.** 새 광고에 배포가 안 따라갔다고
  계측이 통째로 죽으면(방금 그랬다) 목록의 존재 이유가 없다. 카디널리티는 목록+other로 묶인다.
- `hint_card_art_missing` — 힌트 카드가 그림 없이 렌더된 세션. optionId가 있으면 카드 그림은
  언제나 나오므로, 이건 그림 결손이 아니라 **챗 턴이 폴백으로 떨어진 비율**을 센다.
  ⚠️ 표시 경로(`setBranchHintOptions` 4곳)는 손대지 않고 effect로만 관측 — 선택지는 companion의
  유일한 입력 수단이라 회귀하면 제품이 멈춘다. diff는 순수 추가 17줄.

## 재발 방지

`clientFunnelStages.test.ts` — **클라 union ⊆ 서버 목록**을 CI가 강제한다.
`origin/main` 기준으로 실패한다(14 vs 7). 접미사 정규화 5종도 함께.

## 라이브 실측

프로덕션 카운터 오염을 피해 **신설 합성 행**으로 검증했다(오염은 `landing_view__other` 1건뿐):

- `landing_view__zzqa1`(미등록 출처) → **200** — 구 코드였다면 400. 신 코드가 라이브임을 증명
- `bogus_stage` → **400** — 화이트리스트는 여전히 닫혀 있다

## 남은 것

**데이터는 오늘부터다.** 이전 기간은 복구 불가(400으로 버려졌다). 광고 집행 전이라 실질 손실은 작다.
