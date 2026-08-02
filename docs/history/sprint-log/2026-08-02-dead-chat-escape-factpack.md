# 2026-08-02 — 완주 챗 죽은 화면 탈출 + fact_pack 자동저장 소실 (fix, ②-4)

PR #819 (검수 2왕복 — 1차 FAIL 3건 반영 후 PASS). 책장 영속성 ② 배치 4번
(`../../audits/2026-08-02-library-persistence-audit.md` §F-② 4번 — **개정 있음**, 승인 = 머지).

- **죽은 챗 탈출**: 완주(10/10) 저장본 복원은 카드 0·자유입력 없음·피날레 게이트 신호
  없음 = 탈출구 0이었다. 원계획 처방(forward는 `/preview/:id` 단일 + pages=0은 카드 없음)은
  pages=0 완주본에게 보여줄 것이 없어 **순환 공백**(ADR-0030 Consequences는 "4번이 담당"이라
  적고, 4번은 forward 불가 조건만 정의) — 검수가 발견. 개정: pages≥1은 #817 카드가, pages=0은
  **복원 시 제목 다이얼로그 재개**(결정론 제목 폴백)가 받는다.
- **fact_pack/outline_20 소실**: `saveProgress`가 매 자동저장마다 `?? null`로 덮어써 결제
  배달의 세션 소실 폴백(`generate-story-pages:184`)이 영구히 죽어 있었다. undefined=보존
  조건부 기록으로 교정 + 복원 경로가 DB row 값을 상태로 재적재(없으면 완주 복원 후 무료
  미리보기가 조용히 LLM 폴백으로 강등 — 검수 실증) + outline20 빈 배열 truthy 함정 교정
  (2차 검수가 실증한 제 실수 — "고쳤다"고 주장한 패턴이 한 필드에서 재발하고 있었다).

검증: `npm run verify` GREEN(로직 5,894·컴포넌트 65·typecheck·docs-lint) ×2회,
`deadChatEscapeWiring.test.ts` 4건 되돌림-실패 실증(검수자 직접). **잔여 의무**: 머지 후
라이브에서 완주→이어하기→제목 확정→무료 4장 저작 경로(LLM 폴백 아님) 실측(검수 조건부 승인).
