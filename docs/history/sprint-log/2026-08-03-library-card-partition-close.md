# 2026-08-03 — [책장] ②-5 카드 분할 재검 종결 (② 배치 완료)

- PR: https://github.com/leecdj/wonder-words-ai/pull/841
- 재검에서 실결함 2건 수정: ①결제 완료 책이 "이어하기"+"그림 만드는 중" 두 카드 동시 노출
  (제외 집합에 paidInProgress 누락) ②완성 탭 뱃지·헤더 CTA가 paid 슬롯 미반영(진입로 실종).
- `libraryCardPartition.test.ts` 신설 — 16조합 전수 "한 책 = 카드 1장" + fail-closed 예외 +
  글루 소스 계약 3종. purge 30일은 판정 종결(TTS 캐시만 삭제 — 카드 약속 무모순, 문구 조건은 ③-B로).
- 이로써 책장 영속성 감사 **② 배치 전체 종결** — 잔여는 ③-A(NOW)·③-B(NEXT).
