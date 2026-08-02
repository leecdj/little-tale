# 2026-08-02 — 책장 영속성 ② 배치: hasPaid 스코프 + 미리보기 재진입 카드 (feat/fix)

PR #816(머지) · #817(검수 반영·재검수 중). 촉발 = CEO 실기기 관측 "무료 4장 보고 나가면
책장에 그 상태로 안 남는다" → 전수 감사(`../../audits/2026-08-02-library-persistence-audit.md`)
→ 설계검토 위험 14건 반영(§F-② 개정) → 순서대로 출하.

- **#816 hasPaid 세션 전염 차단(②-0)** — 세션 `hasPaid`는 탭 전역인데 결제는 책 단위.
  책장 이어하기가 `clearPerStorySession`을 안 불렀고(주석은 "진입점 둘"이라 선언, 호출은
  HomePage뿐), `/preview/:id` 단조 sync effect가 focus마다 stale 플래그를 끌어올려 DB
  미결제 판정을 뒤집었다. 이어하기 정리 호출 + 미결제 판정 시 원천 제거 + `dbStoryId`를
  per-story 키 목록에 추가. 보너스: 결제실패 화면이 stale id로 엉뚱한 책에 복귀하던 잠재
  결함도 함께 소멸(검수 확인).
- **#817 미리보기 재진입 카드 + ADR-0030(②-1·2 + 3 절반)** — 무료 N장 텍스트+확정 제목을
  생성 즉시 영속(삽화 성공 종속 해소), `libraryCardKind` if-체인으로 "한 책 = 정확히 한 카드"
  분할(분기 전수 테스트 = CI 불변식), 책장 preview-ready 카드 신설. 1차 검수 **FAIL**이
  잡은 것: 카드가 row 재사용 결함(P0-2)의 노출면을 넓힌다 — 재사용 시 `saveProgress`가
  pages를 안 건드려 "새 책 제목 + 헌 책 미리보기 텍스트" 오염 카드가 된다. pages≥1 재사용
  제외 가드를 같은 PR로 승격(§F-② 3번 절반 선반영).

검증: 두 브랜치 각각 `npm run verify` GREEN(로직 5,891+·컴포넌트 65·typecheck·docs-lint),
검수자가 신규 가드 테스트를 소스 되돌림으로 fail 실증(회귀탐지력 확인). ①(P0-1 가짜 책
결제 차단, PR #812)은 라이브 번들 grep으로 실측 완료.

잔여(§F-②): 3번 잔여(휴리스틱 5곳 id 정리) · 4번(죽은 챗 forward + fact_pack null 덮어쓰기
수정 — 소비자 실재 확정) · 6번 체크리스트 · 7번 진단 SQL 2건(사용자 SQL Editor).
