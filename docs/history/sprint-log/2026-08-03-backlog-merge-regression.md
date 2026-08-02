# BACKLOG NOW 훼손 3연쇄 — 문서 머지 충돌은 CI가 못 잡는다 (2026-08-03)

같은 날 같은 섹션(BACKLOG NOW)이 **머지 충돌 해소로 세 번 훼손**됐다. 코드가 아니라 문서라
어떤 게이트도 울리지 않았고, 다음 세션이 **이미 끝난 일을 착수하려다** 되돌아왔다(실제 발생).

## 연쇄

1. **PR [#841](https://github.com/leecdj/wonder-words-ai/pull/841) 병합 커밋 `053b157b`** — NOW 훅을 병합 전 상태로 해소.
   #840(6테마 재저작 계획서)·#841(②-5 카드 분할)의 **삭제가 양쪽 다 되살아남**.
   각 PR 자체 diff엔 삭제가 정확히 들어 있다: `git diff d1794832^ 1e169d42 -- docs/BACKLOG.md`.
2. **PR [#843](https://github.com/leecdj/wonder-words-ai/pull/843)** — 다른 세션이 1번을 발견해 재삭제. 그러나 그 PR의 `main` 병합 커밋 `cc7afb55`가
   이번엔 **③-A 항목을 중복**시켰다(구 텍스트 + #842가 갱신한 신 텍스트 둘 다 생존).
   결과: `main` NOW = 워크북 · ③-A(구) · 계획서(좀비) · ②-5(좀비) · ③-A(신) · 결제감사 = **6줄, 상한 5 초과**.
3. **본 PR** — 구 ③-A 1줄 + 좀비 2줄 삭제 → NOW 3줄. `docs-lint` 통과.

## 산출물은 멀쩡했다

되살아난 항목들의 실제 작업은 전부 종결돼 있었다 — 계획서 파일
(`docs/superpowers/specs/2026-08-03-six-theme-rewrite-plan.md`)·분할 테스트
(`src/lib/libraryCardPartition.test.ts`, 재실행 37/37 통과)·종결 조각 2개 모두 실재.
잃은 것은 BACKLOG 줄뿐이지만, **BACKLOG는 세션 시작의 단일 진실**이라 비용이 컸다.

## 왜 반복되나

`docs/BACKLOG.md`는 한 섹션에 여러 브랜치가 동시에 손대는 유일한 파일인데,
`- [ ] **[영역]…**` 줄들이 서로 비슷해 3-way 머지가 훅을 통째로 고르는 쪽으로 자주 진다.
`npm run verify`의 `docs-lint`는 링크·상한·ADR 무결성을 보지 검사하지 **중복 항목·되살아난
항목은 안 본다**.

## 규약 (다음 세션용)

BACKLOG 항목을 **삭제**한 PR은 머지 직후 한 줄로 확인한다 — CI가 대신 못 해 준다:

```bash
git fetch origin && git show origin/main:docs/BACKLOG.md | grep -c '<지운 항목 제목 일부>'   # 0이어야 한다
git show origin/main:docs/BACKLOG.md | grep -c '③-A'                                      # 중복 없어야 한다
```

병행 세션이 여럿일 때 BACKLOG 단독 PR은 **짧게 열고 바로 머지**한다. 오래 열려 있을수록
그 사이 머지가 훅을 되돌린다.

PR: [#844](https://github.com/leecdj/wonder-words-ai/pull/844)
