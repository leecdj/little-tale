# BKL — 미머지 브랜치 판정표

> `node scripts/branch_triage.ts > docs/audits/patches/BKL-branch-triage.md`로 재생성한다.
> **이 파일은 아무것도 지우지 않는다.** 삭제는 맨 아래 명령을 사람이 직접 실행한다.

미머지 브랜치 **67개** (2026-07-30 실측 47 → 늘었다. 손으로 판정하는 방식이라 아무도 안 했다.)

## 판정 요약

| 판정 | 개수 | 뜻 |
|---|---|---|
| **안전삭제** | 1 | 내용이 main과 같다. 지워도 잃을 것이 없다. |
| **죽은대상** | 2 | 고치려던 파일이 지금 main에 없다. 살릴 대상 자체가 사라졌다. |
| **화석** | 4 | PR이 머지 없이 닫혔다 — 하지 않기로 결정된 것. |
| **머지전잔재** | 2 | 남은 커밋이 전부 **PR 머지 이전** 것이다 — 스쿼시/리베이스로 해시만 달라졌을 뿐 내용은 main에 있다. 안전하게 지운다. |
| **이후재작업** | 45 | 브랜치에 머지 후 커밋이 남았지만 **main이 그 뒤 같은 파일을 다시 손댔다**. 남은 것은 낡은 판본이라 되살리면 오히려 회귀다. 지운다. |
| **머지후고아** | 4 | 🔴 **PR 머지 이후에 밀어 넣은 커밋**이 있다. 그 PR에 안 실렸으므로 main에 없다 — 이 리포의 반복 사고(DEV-LESSONS M1). **살릴 것이 있는지 반드시 본다.** |
| **살아있음** | 8 | 🔴 main에 없는 새 파일이 들어 있다. **여기에만 있는 작업일 수 있다 — 지우기 전에 반드시 확인.** |
| **진행중** | 1 | 열린 PR. 손대지 않는다. |

## 안전삭제 (1)

내용이 main과 같다. 지워도 잃을 것이 없다.

| 날짜 | 브랜치 | PR | 남은 커밋 | 변화 | 최근 커밋 |
|---|---|---|---|---|---|
| 2026-07-16 | `fix/companion-sense-question-dedup` | #213 MERGED | 2 | 변화 없음 | Revert "feat(studio): 힌트 카드 채팅 버블 데스크탑 폭 1.3배 (sm:w-40→w-52)" |

## 죽은대상 (2)

고치려던 파일이 지금 main에 없다. 살릴 대상 자체가 사라졌다.

| 날짜 | 브랜치 | PR | 남은 커밋 | 변화 | 최근 커밋 |
|---|---|---|---|---|---|
| 2026-07-04 | `chore/book-gen-profiler` | — PR없음 | 1 | 1 file changed, 87 insertions(+) | chore: book-gen latency/cost profiler (per-stage measured, N=3 s |
| 2026-07-20 | `docs/game-roadmap-sync` | #305 MERGED | 1 | 1 file changed, 145 insertions(+) | docs(game): 게임필 레이어 계획 — 하네스 우선, A·B·C 순서 |

## 화석 (4)

PR이 머지 없이 닫혔다 — 하지 않기로 결정된 것.

| 날짜 | 브랜치 | PR | 남은 커밋 | 변화 | 최근 커밋 |
|---|---|---|---|---|---|
| 2026-07-22 | `feat/preview-offer-after-q4` | #391 CLOSED | 1 | 4 files changed, 121 insertions(+), 3 deletions(-) | feat(preview): 오퍼 카피 개인화 — Q4 조력자 답변 반영 ("강아지랑 함께 떠나기 전에…") |
| 2026-07-23 | `feat/games-24-final` | #410 CLOSED | 6 | 27 files changed, 1426 insertions(+), 6 deletions(-) | feat(game): ST-D G7 소풍 잡기 신규 엔진 (catch, friendship.3, 22/24) |
| 2026-08-03 | `docs/anon-count-measured` | #853 CLOSED | 1 | 3 files changed, 47 insertions(+), 28 deletions(-) | docs: 익명 잔존을 AI가 직접 실측한다 — 사람 SQL 1건 불필요 |
| 2026-08-13 | `fix/landing-anchor-scroll` | #1170 CLOSED | 1 | 1 file changed, 29 insertions(+), 5 deletions(-) | fix(랜딩): 해시 앵커가 실제로 그 섹션으로 간다 (#product-info 무동작) |

## 머지전잔재 (2)

남은 커밋이 전부 **PR 머지 이전** 것이다 — 스쿼시/리베이스로 해시만 달라졌을 뿐 내용은 main에 있다. 안전하게 지운다.

| 날짜 | 브랜치 | PR | 남은 커밋 | 변화 | 최근 커밋 |
|---|---|---|---|---|---|
| 2026-07-22 | `feat/spark-skill` | #403 MERGED | 2 | 3 files changed, 87 insertions(+), 1 deletion(-) | docs(game): spark 스킬 구현 완료 반영 (#403) — BACKLOG |
| 2026-07-23 | `feat/preview-teaser-deterministic-prose` | #406 MERGED | 2 | 5 files changed, 290 insertions(+), 7 deletions(-) | feat(preview): 결정론 티저 6테마 전량 저작 + done 카드 폰트 +1단계 |

## 이후재작업 (45)

브랜치에 머지 후 커밋이 남았지만 **main이 그 뒤 같은 파일을 다시 손댔다**. 남은 것은 낡은 판본이라 되살리면 오히려 회귀다. 지운다.

| 날짜 | 브랜치 | PR | 남은 커밋 | 변화 | 최근 커밋 |
|---|---|---|---|---|---|
| 2026-07-18 | `feat/book-landscape-clean` | #251 MERGED | 1 | 7 files changed, 35 insertions(+), 182 deletions(-) | revert(preview): 모바일 가로 지원 폐기 — 세로 단일 + "크게 보기" 토글로 대체 |
| 2026-07-18 | `feat/companion-closing-adventure` | #254 MERGED | 2 | 4 files changed, 17 insertions(+), 15 deletions(-) | fix(companion): 1B 작별 카드 — 무지개로 배웅은 실행 불가한 행위 |
| 2026-07-19 | `feat/game-difficulty-t15` | #276 MERGED | 4 | 3 files changed, 162 insertions(+), 27 deletions(-) | fix(game): 초반 폭탄 비율 14% → 8% |
| 2026-07-21 | `docs/game-frame-audit` | #334 MERGED | 1 | 1 file changed, 10 insertions(+), 8 deletions(-) | docs(game): §9.6 결정 확정 — 대상 아트 슬롯별·CLEAR 톤 override·축 G3동시 |
| 2026-07-21 | `feat/goal-reflected-backdrop` | #345 MERGED | 2 | 10 files changed, 12 insertions(+), 9 deletions(-) | fix(stage): friendship 손잡기 — 상징(그네+하트) → 뒷모습 두 친구(사용자 확정) |
| 2026-07-22 | `feat/chat-sound-notice` | #364 MERGED | 1 | 1 file changed, 7 insertions(+) | docs(lessons): C3 — 기술 목표용 UI 추천 전 상류에서 이미 처리되는지 퍼널 전수 확인 |
| 2026-07-22 | `feat/dodge-onboarding` | #397 MERGED | 2 | 3 files changed, 71 insertions(+), 23 deletions(-) | docs(game): ST-O dodge 완료 반영 (#397) — BACKLOG·§13.1 (reviewer me |
| 2026-07-22 | `feat/game-st-c-rhythm` | #383 MERGED | 1 | 1 file changed, 1 insertion(+), 1 deletion(-) | fix(game): rhythm 테스트 prefer-const — reviewer 경고 반영 |
| 2026-07-22 | `feat/lure-onboarding` | #402 MERGED | 2 | 3 files changed, 27 insertions(+), 3 deletions(-) | docs(game): ST-O 온보딩 라이브 전 게임 완료 반영 (sparkle #401·lure #402) |
| 2026-07-22 | `feat/preview-teaser-scenespec` | #390 MERGED | 1 | 3 files changed, 37 insertions(+), 3 deletions(-) | feat(preview): 티저 산문 톤 고정 — "심장박동+참여" (대사 1개·아이에게 묻는 질문 훅 필수) |
| 2026-07-22 | `fix/family-workbook-round4` | #355 MERGED | 1 | 3 files changed, 12 insertions(+), 12 deletions(-) | fix(family): 검토항목 반영 — P18·목말·소원 |
| 2026-07-22 | `fix/finale-double-typing-indicator` | #399 MERGED | 2 | 4 files changed, 78 insertions(+), 43 deletions(-) | fix(studio): q10 피날레 중복 팝업 정리 — 낭독 스킵 알약 + 완성 토스트 제거 |
| 2026-07-22 | `fix/nature-workbook-apply` | #398 MERGED | 2 | 10 files changed, 423 insertions(+), 415 deletions(-) | fix(workbook): nature reviewer 후속 — ep2 걸림돌 "나오기" 프레임 정합 + farew |
| 2026-07-22 | `fix/preview-p4-recovery` | #387 MERGED | 2 | 6 files changed, 158 insertions(+), 6 deletions(-) | feat(preview): 티저 산문 톤 고정 — "심장박동+참여" (대사 1개·아이에게 묻는 질문 훅 필수) |
| 2026-07-23 | `feat/games-catch-leaf` | #411 MERGED | 2 | 21 files changed, 1335 insertions(+), 6 deletions(-) | feat(game): ST-E G8 낙엽 쓸어 모으기 신규 엔진 (leaf, nature.2·3, 24/24) |
| 2026-07-23 | `feat/games-st-g-differentiation` | #413 MERGED | 2 | 9 files changed, 313 insertions(+), 31 deletions(-) | feat(game): ST-G G-4 sparkle 목표물 거동 3프리셋 — 5슬롯 조준 감각 차별화 |
| 2026-07-23 | `feat/games-st-g-rest` | #416 MERGED | 4 | 9 files changed, 521 insertions(+), 31 deletions(-) | feat(game): ST-G G-3 dodge 아치문 선택 — 위/아래 둘 다 통과 (growth.0) |
| 2026-07-23 | `fix/bg-cut-diversity-round2` | #418 MERGED | 2 | 6 files changed, 9 insertions(+), 6 deletions(-) | feat(bg): round2 컷 재저작 이미지 적용 — growth s3 a2 전경지배·nature s0g0 a3 |
| 2026-07-23 | `fix/bg-shot-spec-camera-diversity` | #414 MERGED | 4 | 36 files changed, 23 insertions(+), 11 deletions(-) | feat(bg): 무대 성장 s1 거리사다리 재생성 적용 + 스펙 (best-of) |
| 2026-07-26 | `design/phase5-preview` | #485 MERGED | 1 | 6 files changed, 43 insertions(+), 18 deletions(-) | fix(design): 편지 카피 4~8세 눈높이 재작성 + 이모지 자리에 SVG 채움 |
| 2026-07-30 | `docs/payment-account-flow-decision` | #662 MERGED | 1 | 2 files changed, 3 insertions(+), 4 deletions(-) | docs(payments): RLS WITH CHECK 실측 반영 — 보안 홀 없음, 승계 서버 기능 필수 확정 |
| 2026-07-30 | `feat/clear-hold-tap-continue` | #563 MERGED | 2 | 3 files changed, 38 insertions(+), 3 deletions(-) | docs(backlog): S8 부분 구현 명시 + 실플레이 QA 체크리스트 ⑦ 추가 (검수 반영) |
| 2026-07-30 | `feat/portrait-tap-reveal` | #635 MERGED | 1 | 6 files changed, 88 insertions(+), 15 deletions(-) | fix(studio): 리뷰 반영 — 레거시 리빌 메시지 정리 + 빈 말풍선 방어선 |
| 2026-07-30 | `feat/preview-sound` | #554 MERGED | 1 | 3 files changed, 77 insertions(+), 31 deletions(-) | fix(preview): 넘기지도 않았는데 넘김음이 나던 문제 + 회전 후 방향 반전 (검수 반영) |
| 2026-07-30 | `feat/reveal-tap-hint` | #660 MERGED | 2 | 74 files changed, 15832 insertions(+), 56 deletions(-) | fix(studio): 손가락 제거 — 도착 후광 + 링만 남긴다 (사용자 판정) |
| 2026-07-30 | `fix/consumer-error-copy` | #559 MERGED | 1 | 1 file changed, 3 insertions(+), 3 deletions(-) | docs(backlog): S5 잔여·S6 완료 반영 + S6 스코프 확장 명시 (검수 경고 2건) |
| 2026-07-30 | `fix/s19-radius-monotonic` | #619 MERGED | 1 | 2 files changed, 2 insertions(+), 2 deletions(-) | docs(design): 3xl 주석 과장 표현 정정 (리뷰 경고) |
| 2026-07-31 | `feat/launch-dashboard` | #729 MERGED | 1 | 7 files changed, 179 insertions(+), 8 deletions(-) | feat(analytics): 광고별 전환 + 게임·공유·오류 계측 5종 추가 |
| 2026-08-01 | `feat/book-reading-immersion` | #753 MERGED | 1 | 4 files changed, 174 insertions(+), 42 deletions(-) | fix(book): 소리 끄기 버튼 추가 + 넘김음 3겹 재설계 |
| 2026-08-02 | `docs/adr-anonymous-removal` | #818 MERGED | 3 | 3 files changed, 112 insertions(+), 15 deletions(-) | docs(adr): 인증 설정을 실측해 선행 조건을 갱신하고 이메일 검증 정책을 정한다 |
| 2026-08-03 | `audit/backlog-2026-08-03` | #837 MERGED | 1 | 35 files changed, 10 insertions(+), 7525 deletions(-) | docs(cleanup): Cursor 미사용 확정 — 커널 역할 배정 삭제 + .cursor/ 32파일 제거 |
| 2026-08-03 | `docs/anon-census-zero` | #859 MERGED | 1 | 2 files changed, 22 insertions(+), 2 deletions(-) | docs: 스토리지 고아 207개 실측 기록 — ①-b의 0은 착시였다 |
| 2026-08-03 | `docs/mail-verify-address` | #870 MERGED | 1 | 2 files changed, 27 insertions(+), 16 deletions(-) | docs: 스팸 원인 재진단 — 앞선 "apex SPF/MX 확정 원인"을 반증하고 정정 |
| 2026-08-04 | `chore/appendix-remaining-system` | #977 MERGED | 1 | 2 files changed, 59 insertions(+), 12 deletions(-) | fix(appendix): 풀면 화면이 정리된다 — 폰에서 `다음` 버튼이 화면 밖에 있었다 |
| 2026-08-04 | `content/p13-recovery` | #983 MERGED | 1 | 9 files changed, 29 insertions(+), 11 deletions(-) | content: 표제어를 억지로 붙여 만든 비문 전수 — 648문장 검사 |
| 2026-08-04 | `docs/chat-rewrite-closed` | #938 MERGED | 1 | 3 files changed, 6 insertions(+), 3 deletions(-) | docs: 콘텐츠 안전성 judge 기각 — BACKLOG에서 삭제, 근거는 기각 원장으로 |
| 2026-08-04 | `feat/book-prose-gate` | #944 MERGED | 1 | 2 files changed, 16 insertions(+), 6 deletions(-) | feat(book): 무대 연속성 결함 발견 — 그리고 이건 정규식으로 못 잡는다 |
| 2026-08-04 | `feat/share-og-card` | #945 MERGED | 1 | 2 files changed, 32 insertions(+), 1 deletion(-) | fix: 공유 og 함수를 웹 표준 fetch export로 (500 회피) |
| 2026-08-04 | `fix/admin-rpc-ambiguous` | #921 MERGED | 3 | 4 files changed, 396 insertions(+), 21 deletions(-) | docs(admin): 표마다 "무엇을 뜻하고 그래서 뭘 하나"를 붙인다 |
| 2026-08-05 | `content/book-titles-k-criteria` | #1027 MERGED | 1 | 8 files changed, 254 insertions(+), 246 deletions(-) | content(titles): 편집장 13선에서 작법을 역산해 144개를 다시 쓴다 — 호칭·사물·부름 |
| 2026-08-05 | `feat/shot-by-page` | #995 MERGED | 1 | 3 files changed, 356 insertions(+), 228 deletions(-) | content(image): 무대 4단계 저작 — 자연·성장 16경로 |
| 2026-08-05 | `fix/teaser-prose-shorter` | #1025 MERGED | 1 | 2 files changed, 191 insertions(+), 83 deletions(-) | fix(teaser): 티저 상황 문장을 챗 원문 기준으로 전면 재저작 (48조합) |
| 2026-08-06 | `design/appendix-demo-pass2` | #1101 MERGED | 1 | 6 files changed, 150 insertions(+), 81 deletions(-) | design(랜딩·부록): 부모 질문 문안 교체 + 시연 마감 + 과정 섹션 숨통 |
| 2026-08-13 | `docs/monitor-ping-live` | #1174 MERGED | 1 | 2 files changed, 34 insertions(+), 20 deletions(-) | docs(ops): 경보 실도달 반증 완료 — 관측 공백이 닫혔다 |
| 2026-08-13 | `fix/preview-cover-persist-before-payment` | #1160 MERGED | 1 | 2 files changed, 53 insertions(+), 7 deletions(-) | fix(표지): 결제해도 표지가 아이가 본 그 그림(티저)으로 남는다 |

## 머지후고아 (4)

🔴 **PR 머지 이후에 밀어 넣은 커밋**이 있다. 그 PR에 안 실렸으므로 main에 없다 — 이 리포의 반복 사고(DEV-LESSONS M1). **살릴 것이 있는지 반드시 본다.**

| 날짜 | 브랜치 | PR | 남은 커밋 | 변화 | 최근 커밋 |
|---|---|---|---|---|---|
| 2026-07-17 | `docs/scene-spec-design` | #238 MERGED | 1 | 2 files changed, 688 insertions(+), 4 deletions(-) | docs(plan): SceneSpec 구현 플랜 6태스크 + 스펙 정합 2곳(place v1 단순화·초상 호출부  |
| 2026-08-02 | `fix/image-page-label-text` | #785 MERGED | 1 | 1 file changed, 56 insertions(+), 7 deletions(-) | docs(image): R5 2차도 기각 — 가드 위치가 아니라 달력이라는 사물이 원인이다 |
| 2026-08-04 | `fix/social-account-collision` | #910 MERGED | 1 | 1 file changed, 3 insertions(+), 3 deletions(-) | fix(login): 소셜 안내를 단정이 아니라 질문으로 — 편집장 카피 검수 |
| 2026-08-06 | `docs/book-structure-standard` | #1072 MERGED | 2 | 1 file changed, 14 insertions(+) | docs(standard): 규칙 7~11 — 편집장 외부 검수(GPT) 유입분 |

## 살아있음 (8)

🔴 main에 없는 새 파일이 들어 있다. **여기에만 있는 작업일 수 있다 — 지우기 전에 반드시 확인.**

| 날짜 | 브랜치 | PR | 남은 커밋 | 변화 | 최근 커밋 |
|---|---|---|---|---|---|
| 2026-05-23 | `feat/sprint-3-image-pipeline` | — PR없음 | 4 | 3 files changed, 299 insertions(+), 7 deletions(-) | docs: update CLAUDE.md for Sprint 3.2 |
| 2026-07-01 | `feat/r1-enrichment` | — PR없음 | 1 | 1 file changed, 3 insertions(+), 2 deletions(-) | fix(r1): 힌트 중복금지에 콜백 예외 — 사물·인물을 새 행동으로 잇기 허용(v2) |
| 2026-07-02 | `chore/judge-header-fix` | — PR없음 | 1 | 1 file changed, 15 insertions(+) | docs(lessons): 오늘 실수 3건 추가 (W7 카운트라벨 갱신·W8 orphan 배선·W9 always-o |
| 2026-07-04 | `debug/companion-flag-log` | — PR없음 | 1 | 1 file changed, 9 insertions(+) | debug: story-questions COMPANION_CHAT flag/env 진단 로그 (임시) |
| 2026-07-04 | `fix/companion-prompt-dominance` | — PR없음 | 3 | 2 files changed, 45 insertions(+), 8 deletions(-) | fix(companion): Q1 첫인사 전용 포맷(옛날이야기식 X → '안녕 지은아!') + 각도블록을 프롬프트  |
| 2026-07-05 | `docs/companion-strong-spec` | — PR없음 | 1 | 2 files changed, 106 insertions(+), 1 deletion(-) | docs(companion): Strong 15문항 3택 설계 스펙 초안 (G1 검수용) |
| 2026-07-10 | `docs/backlog-reconcile-post-107` | — PR없음 | 2 | 5 files changed, 61 insertions(+), 14 deletions(-) | Merge pull request #109 from leecdj/docs/level-unification-sprou |
| 2026-07-10 | `docs/level-unification-sprout-single` | — PR없음 | 1 | 5 files changed, 61 insertions(+), 14 deletions(-) | docs(product): ADR-0008 레벨 구분 폐지 정합 — 4~8세 sprout 단일 |

## 진행중 (1)

열린 PR. 손대지 않는다.

| 날짜 | 브랜치 | PR | 남은 커밋 | 변화 | 최근 커밋 |
|---|---|---|---|---|---|
| 2026-08-13 | `docs/backlog-audit-3rd` | #1175 OPEN | 1 | 5 files changed, 870 insertions(+), 1022 deletions(-) | audit(backlog): 3회차 전수 판정 — 좀비 11건 닫고 사람 시간을 절반으로 |

## 삭제 명령 (사람이 실행)

아래는 **내용이 main에 있음이 확인된 판정만** 담았다 — `머지후고아`·`살아있음`은 확인 전에는 넣지 않는다.
일괄 삭제는 되돌리기 어려우므로 사람이 훑고 한 번에 실행한다.

```bash
git push origin --delete chore/book-gen-profiler   # 죽은대상 — 건드리는 파일 1개가 지금 main에 없다 — 살릴 대상이 사라졌다
git push origin --delete fix/companion-sense-question-dedup   # 안전삭제 — main과 내용이 같다(커밋+되돌림 등)
git push origin --delete feat/book-landscape-clean   # 이후재작업 — 머지 후 커밋 1개가 남았지만, main이 그 뒤 같은 파일을 510번 손댔다 — 낡은 판본이다
git push origin --delete feat/companion-closing-adventure   # 이후재작업 — 머지 후 커밋 2개가 남았지만, main이 그 뒤 같은 파일을 106번 손댔다 — 낡은 판본이다
git push origin --delete feat/game-difficulty-t15   # 이후재작업 — 머지 후 커밋 4개가 남았지만, main이 그 뒤 같은 파일을 7번 손댔다 — 낡은 판본이다
git push origin --delete docs/game-roadmap-sync   # 죽은대상 — 건드리는 파일 1개가 지금 main에 없다 — 살릴 대상이 사라졌다
git push origin --delete docs/game-frame-audit   # 이후재작업 — 머지 후 커밋 1개가 남았지만, main이 그 뒤 같은 파일을 19번 손댔다 — 낡은 판본이다
git push origin --delete feat/goal-reflected-backdrop   # 이후재작업 — 머지 후 커밋 2개가 남았지만, main이 그 뒤 같은 파일을 15번 손댔다 — 낡은 판본이다
git push origin --delete feat/chat-sound-notice   # 이후재작업 — 머지 후 커밋 1개가 남았지만, main이 그 뒤 같은 파일을 52번 손댔다 — 낡은 판본이다
git push origin --delete feat/dodge-onboarding   # 이후재작업 — 머지 후 커밋 2개가 남았지만, main이 그 뒤 같은 파일을 239번 손댔다 — 낡은 판본이다
git push origin --delete feat/game-st-c-rhythm   # 이후재작업 — 머지 후 커밋 1개가 남았지만, main이 그 뒤 같은 파일을 2번 손댔다 — 낡은 판본이다
git push origin --delete feat/lure-onboarding   # 이후재작업 — 머지 후 커밋 2개가 남았지만, main이 그 뒤 같은 파일을 224번 손댔다 — 낡은 판본이다
git push origin --delete feat/preview-offer-after-q4   # 화석 — PR이 머지 없이 닫혔다 — 하지 않기로 한 것
git push origin --delete feat/preview-teaser-scenespec   # 이후재작업 — 머지 후 커밋 1개가 남았지만, main이 그 뒤 같은 파일을 227번 손댔다 — 낡은 판본이다
git push origin --delete feat/spark-skill   # 머지전잔재 — 남은 커밋 2개가 전부 머지 이전 — 스쿼시/리베이스로 해시만 다르다
git push origin --delete fix/family-workbook-round4   # 이후재작업 — 머지 후 커밋 1개가 남았지만, main이 그 뒤 같은 파일을 75번 손댔다 — 낡은 판본이다
git push origin --delete fix/finale-double-typing-indicator   # 이후재작업 — 머지 후 커밋 2개가 남았지만, main이 그 뒤 같은 파일을 122번 손댔다 — 낡은 판본이다
git push origin --delete fix/nature-workbook-apply   # 이후재작업 — 머지 후 커밋 2개가 남았지만, main이 그 뒤 같은 파일을 299번 손댔다 — 낡은 판본이다
git push origin --delete fix/preview-p4-recovery   # 이후재작업 — 머지 후 커밋 2개가 남았지만, main이 그 뒤 같은 파일을 347번 손댔다 — 낡은 판본이다
git push origin --delete feat/games-24-final   # 화석 — PR이 머지 없이 닫혔다 — 하지 않기로 한 것
git push origin --delete feat/games-catch-leaf   # 이후재작업 — 머지 후 커밋 2개가 남았지만, main이 그 뒤 같은 파일을 83번 손댔다 — 낡은 판본이다
git push origin --delete feat/games-st-g-differentiation   # 이후재작업 — 머지 후 커밋 2개가 남았지만, main이 그 뒤 같은 파일을 48번 손댔다 — 낡은 판본이다
git push origin --delete feat/games-st-g-rest   # 이후재작업 — 머지 후 커밋 4개가 남았지만, main이 그 뒤 같은 파일을 47번 손댔다 — 낡은 판본이다
git push origin --delete feat/preview-teaser-deterministic-prose   # 머지전잔재 — 남은 커밋 2개가 전부 머지 이전 — 스쿼시/리베이스로 해시만 다르다
git push origin --delete fix/bg-cut-diversity-round2   # 이후재작업 — 머지 후 커밋 2개가 남았지만, main이 그 뒤 같은 파일을 3번 손댔다 — 낡은 판본이다
git push origin --delete fix/bg-shot-spec-camera-diversity   # 이후재작업 — 머지 후 커밋 4개가 남았지만, main이 그 뒤 같은 파일을 51번 손댔다 — 낡은 판본이다
git push origin --delete design/phase5-preview   # 이후재작업 — 머지 후 커밋 1개가 남았지만, main이 그 뒤 같은 파일을 160번 손댔다 — 낡은 판본이다
git push origin --delete docs/payment-account-flow-decision   # 이후재작업 — 머지 후 커밋 1개가 남았지만, main이 그 뒤 같은 파일을 4번 손댔다 — 낡은 판본이다
git push origin --delete feat/clear-hold-tap-continue   # 이후재작업 — 머지 후 커밋 2개가 남았지만, main이 그 뒤 같은 파일을 205번 손댔다 — 낡은 판본이다
git push origin --delete feat/portrait-tap-reveal   # 이후재작업 — 머지 후 커밋 1개가 남았지만, main이 그 뒤 같은 파일을 81번 손댔다 — 낡은 판본이다
git push origin --delete feat/preview-sound   # 이후재작업 — 머지 후 커밋 1개가 남았지만, main이 그 뒤 같은 파일을 118번 손댔다 — 낡은 판본이다
git push origin --delete feat/reveal-tap-hint   # 이후재작업 — 머지 후 커밋 2개가 남았지만, main이 그 뒤 같은 파일을 6번 손댔다 — 낡은 판본이다
git push origin --delete fix/consumer-error-copy   # 이후재작업 — 머지 후 커밋 1개가 남았지만, main이 그 뒤 같은 파일을 183번 손댔다 — 낡은 판본이다
git push origin --delete fix/s19-radius-monotonic   # 이후재작업 — 머지 후 커밋 1개가 남았지만, main이 그 뒤 같은 파일을 10번 손댔다 — 낡은 판본이다
git push origin --delete feat/launch-dashboard   # 이후재작업 — 머지 후 커밋 1개가 남았지만, main이 그 뒤 같은 파일을 195번 손댔다 — 낡은 판본이다
git push origin --delete feat/book-reading-immersion   # 이후재작업 — 머지 후 커밋 1개가 남았지만, main이 그 뒤 같은 파일을 75번 손댔다 — 낡은 판본이다
git push origin --delete docs/adr-anonymous-removal   # 이후재작업 — 머지 후 커밋 3개가 남았지만, main이 그 뒤 같은 파일을 78번 손댔다 — 낡은 판본이다
git push origin --delete audit/backlog-2026-08-03   # 이후재작업 — 머지 후 커밋 1개가 남았지만, main이 그 뒤 같은 파일을 1번 손댔다 — 낡은 판본이다
git push origin --delete docs/anon-census-zero   # 이후재작업 — 머지 후 커밋 1개가 남았지만, main이 그 뒤 같은 파일을 80번 손댔다 — 낡은 판본이다
git push origin --delete docs/anon-count-measured   # 화석 — PR이 머지 없이 닫혔다 — 하지 않기로 한 것
git push origin --delete docs/mail-verify-address   # 이후재작업 — 머지 후 커밋 1개가 남았지만, main이 그 뒤 같은 파일을 72번 손댔다 — 낡은 판본이다
git push origin --delete chore/appendix-remaining-system   # 이후재작업 — 머지 후 커밋 1개가 남았지만, main이 그 뒤 같은 파일을 16번 손댔다 — 낡은 판본이다
git push origin --delete content/p13-recovery   # 이후재작업 — 머지 후 커밋 1개가 남았지만, main이 그 뒤 같은 파일을 31번 손댔다 — 낡은 판본이다
git push origin --delete docs/chat-rewrite-closed   # 이후재작업 — 머지 후 커밋 1개가 남았지만, main이 그 뒤 같은 파일을 50번 손댔다 — 낡은 판본이다
git push origin --delete feat/book-prose-gate   # 이후재작업 — 머지 후 커밋 1개가 남았지만, main이 그 뒤 같은 파일을 14번 손댔다 — 낡은 판본이다
git push origin --delete feat/share-og-card   # 이후재작업 — 머지 후 커밋 1개가 남았지만, main이 그 뒤 같은 파일을 1번 손댔다 — 낡은 판본이다
git push origin --delete fix/admin-rpc-ambiguous   # 이후재작업 — 머지 후 커밋 3개가 남았지만, main이 그 뒤 같은 파일을 8번 손댔다 — 낡은 판본이다
git push origin --delete content/book-titles-k-criteria   # 이후재작업 — 머지 후 커밋 1개가 남았지만, main이 그 뒤 같은 파일을 23번 손댔다 — 낡은 판본이다
git push origin --delete feat/shot-by-page   # 이후재작업 — 머지 후 커밋 1개가 남았지만, main이 그 뒤 같은 파일을 6번 손댔다 — 낡은 판본이다
git push origin --delete fix/teaser-prose-shorter   # 이후재작업 — 머지 후 커밋 1개가 남았지만, main이 그 뒤 같은 파일을 2번 손댔다 — 낡은 판본이다
git push origin --delete design/appendix-demo-pass2   # 이후재작업 — 머지 후 커밋 1개가 남았지만, main이 그 뒤 같은 파일을 15번 손댔다 — 낡은 판본이다
git push origin --delete docs/monitor-ping-live   # 이후재작업 — 머지 후 커밋 1개가 남았지만, main이 그 뒤 같은 파일을 1번 손댔다 — 낡은 판본이다
git push origin --delete fix/landing-anchor-scroll   # 화석 — PR이 머지 없이 닫혔다 — 하지 않기로 한 것
git push origin --delete fix/preview-cover-persist-before-payment   # 이후재작업 — 머지 후 커밋 1개가 남았지만, main이 그 뒤 같은 파일을 4번 손댔다 — 낡은 판본이다
```

실행하면 미머지 잔존이 67 → **13개**가 된다.
BACKLOG 항목의 성공기준은 ≤10이므로, 나머지 13개는 `머지후고아`·`살아있음`이라 **사람이 하나씩 봐야** 도달한다 — 그게 이 표를 만든 이유다.
