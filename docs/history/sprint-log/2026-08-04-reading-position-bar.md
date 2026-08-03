# 읽기 위치 바 — 탭 1회로 임의 페이지 이동 (2026-08-04)

책 부록 이니셔티브의 **Phase 1**. PR [#900](https://github.com/leecdj/wonder-words-ai/pull/900) 머지 → 프로덕션 배포 READY 실측(`dpl_Hk8Ax…`, commit `fe62b201`).
설계 = `docs/superpowers/specs/2026-08-04-book-appendix-vocabulary-design.md` · 계획 = `docs/superpowers/plans/2026-08-04-reading-position-bar.md`

## 무엇을 고쳤나

2쪽 → 6쪽에 ▶를 네 번 눌러야 했고, **모바일엔 페이지 점프 UI가 아예 없었다**(`turnToPage`는 낭독 추종 전용). 이제 바를 한 번 탭하면 그 페이지로 간다.

- `src/lib/readingPosition.ts` — 순수 계산(페이지↔바 위치 왕복, 잠금 구간, 점프 목적지). DOM·React 의존 0
- `src/components/book/ReadingPositionBar.tsx` — 탭 1급(4~8세라 드래그가 아니다), 키보드 ←→, 히트 영역 44px
- `PreviewStory` — 모바일 = 컨트롤 맨 윗줄 / 데스크탑 = 삽화 진행바 아래

## 검증이 잡은 결함 3건 (이게 이 배치의 핵심)

**⑴ 브라우저에서만 보였다 — 두 바가 쌍둥이였다.**
채움에 `from-primary to-peach`를 썼더니 **바로 위 삽화 진행바와 같은 물건으로 읽혔다.** typecheck·테스트는 이미 전부 통과한 상태였다. 채움을 조용한 단색(`bg-primary/30`)으로 낮추고 시선은 핸들이 가져가게 했다. → `frontend` 스킬이 존재하는 이유가 정확히 이 종류다.

**⑵ jsdom에 `PointerEvent`가 없다.**
`fireEvent.pointerDown`이 맨 `Event`로 폴백해 **`clientX`가 유실**됐다. `vitestSetup.ts`에 폴리필 — 그 파일 원칙("깨진 브라우저 API만 채운다 · 실패를 보고 한 줄씩 늘린다")에 정확히 해당한다. **다른 포인터 UI 테스트도 같은 함정을 밟게 돼 있었다.**

**⑶ 그 경로로 `onJump(NaN)`이 그대로 나갔다.**
유한성 가드 추가. 알아낸 사실: **NaN은 진짜 포인터 이벤트로는 못 들어온다** — `MouseEvent`가 webidl 단계에서 거부한다. 들어오는 경로는 **포인터 이벤트가 아닌 것**이 `pointerdown`으로 올라올 때다. 그래서 테스트도 그 조건(맨 `Event` 디스패치)으로 짰고, **가드를 빼면 그 테스트만 깨지는 것으로 음성 대조**했다.

## 하지 않은 것 (의도)

- **삽화 진행바 미변경.** 그건 "그림이 몇 장 그려졌나"고 이건 "어디를 읽나"다 — 브라우저에서 `aria-valuemax` 불변 확인.
- **`STORYBOOK_PAGE_COUNT` 미분리.** Phase 1엔 부록 페이지가 없어 소비자 0 = orphan이 된다. Phase 2에서 실제 소비자와 함께 쪼갠다.
- 낭독의 `spreadMode` 하드코딩(`true`/`false`)은 **각 분기에서 맞는 값**이라 버그가 아니다 — 계획서에 "고치지 말 것"으로 명시해 뒀다.

## 검증 증거

- `npm run verify` — 로직 **5941 pass / 0 fail** · UI **68 pass** · typecheck 0 · docs-lint OK. lint 경고 수 변경 전후 동일(기존 것)
- 브라우저(headless Chrome + CDP — MCP가 기존 프로필에 묶여 못 붙어 대체 수단): 데스크탑 1440×900 · 모바일 390×844에서 **트랙 65% 탭 → 표지 → 13쪽**, **ArrowLeft → 12쪽**. 콘솔 신규 에러·경고 **0**(React Router future flag는 변경 전에도 있던 기저값)

## 미검증으로 남긴 것

**미결제 화면을 브라우저로 못 봤다** — dev 진입 키가 `paid-complete`/`paid-partial` 둘뿐이라 무료 상태를 띄울 경로가 없다. 잠금 구간 톤과 "잠긴 위치 탭 → CTA 게이트 이동"은 **단위 테스트로만 잠겨 있고 육안 미확인**이다.
