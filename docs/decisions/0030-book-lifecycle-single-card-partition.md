---
adr: 0030
status: accepted
date: 2026-08-02
topic: product
supersedes:
superseded-by:
---

# ADR-0030: 책 생애주기는 단일 판정으로 분할한다 — 한 책 = 정확히 한 카드

> 배경 진단: [`2026-08-02-library-persistence-audit.md`](../audits/2026-08-02-library-persistence-audit.md) (상태 매트릭스 §B · 설계검토 위험 14건 반영 §F-②)

## Context

책 한 권의 상태는 5개 저장소(라우터 state · sessionStorage · localStorage · DB · Storage)에
흩어져 있는데 공식 상태 정의가 없었다. 그 결과:

- **미리보기까지 간 미결제 책**은 어떤 책장 카드도 받지 못했다 — 아이가 만든 책이 실재하고
  DB에 텍스트까지 있는데 재진입 경로가 0이었다(감사 촉발 증상 · P1-1).
- 같은 책이 "진행 중"과 "완성됨"에 동시에 뜨는 사고가 반복됐다(T7 등).
- 완주한 챗의 "이어하기"는 입력 수단이 없는 죽은 화면으로 떨어졌다(P0-3).

## Decision

1. **판정은 순수 함수 하나** — `src/lib/libraryCardKind.ts`. if-체인이라 분할(한 입력 =
   정확히 한 카드)이 구조적으로 보장된다: `completed` → `paid-in-progress` →
   `preview-ready`(pages ≥ 1) → `chat-in-progress`.
2. **`preview-ready` 판정은 pages ≥ 1** — "answers 완주"가 아니다. answers는 빈 답변 제거·
   재시도 축소로 완주를 탐지하지 못하고(설계검토 심각 2), pages 기준이면 카드가 여는
   `/preview/:id`에 보여줄 것이 항상 존재해 "빈 책 + 결제 버튼"이 구조적으로 불가능하다(심각 3).
   완주 마커 컬럼(마이그레이션)도 이 근거로 기각.
3. **무료 미리보기 텍스트(N장)+확정 제목은 생성 즉시 DB 영속** — 삽화 업로드 성공과 분리
   (P1-3·P1-4). 제목은 `title`·`final_title` 동시(한 책 두 이름 방지). 유료 본문(무료 구간 다음 장부터 끝까지)은
   결제 전 영속하지 않는다(ADR-0019 유지).
4. **CI 불변식은 판정 함수의 분기 전수 테스트**(`libraryCardKind.test.ts`) — 소스 문자열
   검사는 프록시(Goodhart)라 기각(설계검토 경고 12). 새 상태를 추가하면 이 분할 테스트가
   먼저 깨진다.

## Consequences

- 미결제 in-progress row는 30일 후 purge 대상(기존 정책) — 카드는 DB 질의 기반이라 row가
  사라지면 카드도 조용히 사라진다(죽은 링크 없음). 카드 문구는 보존 기간을 약속하지 않는다.
- `chat-in-progress`(pages=0) 완주본의 죽은 챗은 **복원 시 제목 다이얼로그 재개**로 탈출한다
  (§F-② 4번 개정 2026-08-02 — 원안의 forward-단일 처방은 pages=0에 보여줄 것이 없어 순환 공백이었다).
- 로컬 기록과 DB 카드의 상호배제는 책장 렌더 필터가 담당한다(같은 dbStoryId 이중 노출 금지).
