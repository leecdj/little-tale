# BACKLOG — 남은 작업 (단일 소스)

> **유입 규칙 (Definition of Ready)** — 못 채우면 여기 못 들어온다: ① 제목 = `[영역] …동사` 한 문장(≤60자) ② `[확인법]` 1개(비개발자 10초 대조) ③ 크기 S/M/L(XL은 계획서 파일로 분리) ④ 중복 grep 1회 ⑤ **진행 서사 금지** — "~했다/머지됨"은 `docs/history/sprint-log/README.md` 규칙대로 조각 파일 1개로.
> **상한**: NOW 5 · NEXT 15 · LATER 30 — LATER 초과 시 신규 1 = 기존 1 DROP. **[x] 잔존 금지** — 닫으면 즉시 삭제 + `docs/history/sprint-log/` 조각 파일 1개(PR 링크 필수).
> **리듬**: 주 1회 NOW 재설정 · 월 1회 NEXT 검토 · 분기 1회 전수 판정(각 항목 확인법 전수 실행).
> **트리거**: 편집장이 마일스톤 완료를 선언하면(예: "챗 재저작 끝") AI는 **묻지 않고** DEFER의 `⏳` 토큰을 전수 스캔해 성립 항목을 승격·즉시 착수한다. 토큰 = `⏳재저작-챗` `⏳재저작-책` `⏳재저작-전체` `⏳Toss라이브` `⏳카카오` (스캔: `grep ⏳ docs/BACKLOG.md`).
> **계층**: 감사·이니셔티브 서브태스크의 진실 = 계획서 파일. 여기엔 **포인터 1행 + 다음 배치**만.
> 마지막 전수 판정: **2026-07-30**(`docs/audits/2026-07-30-backlog.md`) · 리프레시: **2026-08-03**(`docs/audits/2026-08-03-backlog.md` — 좀비 2 닫음 · NEXT 22→11 · 재저작 이니셔티브 등재).

## 🧭 이니셔티브 현황 (컨텍스트 복원용)

| 이니셔티브 | 상태 | 진실 |
|---|---|---|
| **6테마 재저작 (챗→책 20p→미리보기)** | **챗 재저작 진행 중(편집장)** — 완료 시 커플링 3종 갱신(`companionCoverArt`·`companionCoverCrisis`·`previewTeaserProse`) + DEFER 재유입(조연 43장·helper 지시서·uncast 2차·안전 judge·표지 저작 갱신) | `docs/superpowers/specs/2026-08-03-six-theme-rewrite-plan.md` |
| P2 이미지 일관성 (SceneSpec) | 진행 — 잔여 = LATER(QA 3건·후반 붕괴 원인 축) | `docs/superpowers/specs/2026-07-09-sprout-reliability-layered-roadmap.md` + `2026-07-17-scene-spec-image-pipeline-design.md` |
| P3 strong 확장 | ❌ 폐기 (ADR-0018 — 재개 없음) | `docs/decisions/0018-strong-retired-sprout-unified.md` |
| 보안 remediation 1~10단계 | 1~8 완료 · 잔여 = NEXT(tts 결제 검증·레이트리밋 계정 축)·DEFER(W3·W5) | `docs/audits/2026-07-28-security-remediation-plan.md` |
| Experience Audit S1~S20 | 배치1·2 완료 · 잔여 = LATER(배치3 스와이프 — 경계 페이월 설계 선행) | `docs/audits/2026-07-26-experience-audit-plan.md` |
| Marketing 감사 F1~F13·P1·P2 | P0·F 대부분 완료 · 잔여 = DEFER(F9·F11)·LATER(P2) | `docs/audits/2026-07-29-marketing-growth-audit.md` |
| 게임 8종→24슬롯 | 코드 완료 · 아이 판정 통과(2026-07-30) · 잔여 = LATER(ST-G 2차 패스) | `docs/superpowers/specs/2026-07-20-game-8-roster.md` |
| 감사킷 P0 (privacy·monetization·analytics) | 11건 중 3건 닫힘(이미지 예산 PR#811 포함) · 잔여 = NOW 5(사람 실측 묶음) + 계획서 배치 | `docs/audits/2026-07-31-audit-p0-plan.md` |
| 책장 영속성 감사 (상태모델·재진입) | **② 배치 완료(2026-08-03 — ②-5 재검·전수 테스트로 종결)** · ③-A = NOW · ③-B = NEXT | `docs/audits/2026-08-02-library-persistence-audit.md` |

## 🔥 NOW (≤5 — 이번 주, 담당 명시. 구성 = 재저작 지원 2 + 런칭 P0 3, 편집장 확정 2026-08-03)

- [ ] **[재저작] 질문 워크북 잔여 2테마(friendship·nature)를 검수·적용한다** (사용자=엑셀 편집 **진행 중** / AI=apply·배포·실측) — 검수본 = `~/dev/wonder-words-ai/workbooks-v6/friendship-v6.xlsx`·`nature-v6.xlsx`(현행 팔레트 재생성분 — 이전 워크북 편집 금지, friendship 7/24 위기 비트 재작성 포함). 편집 후 AI가 `apply_workbook.ts` 적용 + Edge 3종 재배포 + 라이브 문구 대조. 이 작업이 챗 재저작 이니셔티브의 현재 배치다. `[확인법]` friendship·nature apply 커밋 존재 + 라이브 카드 문구 1건 대조. (M)

- [ ] **[계정] 익명을 제거하고 책장을 DB 단일 소스로 만든다 (③-A)** (AI 실행 / 사람 몫 = 맨 끝 대시보드 1회) — 존폐는 **ADR-0031이 제거로 확정**(CEO "런칭 전 백지에서 시작"). 선행 ①은 닫혔고(track-funnel 세션 비의존) 선행 ②는 절반(잔여 = "최신 in-progress" 휴리스틱을 id로 좁히는 나머지: `getOrCreateInProgressStory`의 unpaid+pages=0 다중 선택·`loadInProgress` 시그니처·`MyLibrary` 카드). 본체 = `useAnonAuth` 폐지·`signUp` 전환(`mailer_autoconfirm: true` 실측으로 안전 / `emailSignupWiring.test.ts:26-30` 잠금 계약 함께 뒤집기)·게이트 플래그 분기 제거·"다른 기기" 카드와 채택 단계 소멸·스키마 확장(`story_level`·`avatarImageUrl`·`selectedArtStyleVariantIndex`). 32파일이나 동작 변화 4군데. **사람 몫(맨 끝)**: 배포 후 대시보드에서 Anonymous sign-ins 끄기(순서 뒤집으면 롤백 창 소멸). ⚠️ in-progress row 공유·UNIQUE 레이스(NEXT)와 교차 — 설계 시 함께 본다. 진실 = `docs/audits/2026-08-02-library-persistence-audit.md` §F-③A. `[확인법]` 브라우저 저장소를 비워도 진행 중 목록이 그대로 + 비로그인 방문자가 세션을 갖지 않는다. (L)
- [ ] **[재저작] 6테마 재저작 계획서를 작성한다** (AI 실행 / 편집장 승인) — **목표**: 이니셔티브의 진실 파일을 만든다. 담을 것 = ①범위·순서(챗→책 20p→미리보기) ②커플링 3종 갱신 절차(`companionCoverArt`·`companionCoverCrisis`(ADR-0033 원칙: 화자 제거·상태 아닌 행동·눈물 허용/공포 금지)·`previewTeaserProse`(내레이터 계약 — 테스트가 보고체 회귀를 차단)) ③재유입 목록(조연 43장·helper 지시서·uncast 2차·안전 judge 🔴·표지 미등재 6건 재판정) ④검수 파이프라인(워크북 왕복·검수 시트·렌더 하네스 — ⚠️ 렌더 하네스는 `traitByWorld.human` 선택 필수). `[확인법]` `docs/superpowers/specs/` 계획서 1건 + 이니셔티브 표가 그 파일을 가리킴. (S)
- [ ] **[책장] ②-5 카드 분할 완전성을 재검해 ② 배치를 닫는다** (AI 실행) — 신설 카드의 상호배제 조건 명시(`shouldOfferDbResume`·`excludeCompleted`·paidInProgress — 한 책 두 카드 금지) · 빈 상태/카운트/헤더 CTA 반영 · 프로필 키 `waitForValue` 대칭 · purge 30일 정합(카드 문구 = 보관 약속). 진실 = `docs/audits/2026-08-02-library-persistence-audit.md` §F-② 5번. `[확인법]` 한 책이 책장에서 카드 2장으로 뜨는 조합 0(분할 조건 전수 테스트). (S)

- [ ] **[계정] 익명을 제거하고 책장을 DB 단일 소스로 만든다 (③-A)** (AI 실행 / 사람 몫 = 맨 끝 대시보드 1회) — 존폐는 **ADR-0031이 제거로 확정**(CEO "런칭 전 백지에서 시작"). 선행 ①은 닫혔고(track-funnel 세션 비의존) 선행 ②는 절반(잔여 = "최신 in-progress" 휴리스틱을 id로 좁히는 나머지: `getOrCreateInProgressStory`의 unpaid+pages=0 다중 선택·`loadInProgress` 시그니처·`MyLibrary` 카드). 본체 = `useAnonAuth` 폐지·`signUp` 전환(`mailer_autoconfirm: true` 실측으로 안전 / `emailSignupWiring.test.ts:26-30` 잠금 계약 함께 뒤집기)·게이트 플래그 분기 제거·"다른 기기" 카드와 채택 단계 소멸. ⚠️ **스키마 확장은 불필요로 판명**(ADR-0031 §4 정정 — 세 필드 모두 기존 폴백이 커버). 32파일이나 동작 변화 4군데. **사람 몫(맨 끝)**: 배포 후 대시보드에서 Anonymous sign-ins 끄기(순서 뒤집으면 롤백 창 소멸). ⚠️ in-progress row 공유·UNIQUE 레이스(NEXT)와 교차 — 설계 시 함께 본다. 진실 = `docs/audits/2026-08-02-library-persistence-audit.md` §F-③A. `[확인법]` 브라우저 저장소를 비워도 진행 중 목록이 그대로 + 비로그인 방문자가 세션을 갖지 않는다. (L)

- [ ] **[결제·감사] 사람 실측 묶음을 닫는다 — 결제 4경로 + 409 + OpenAI 옵트아웃** (사용자 실행 / AI 명령·시나리오 제공) — ①승계 UI 왕복(시크릿 창 → 기가입 이메일 → "이야기 옮기고 결제하기" → 완료) ②슬롯 라이브 노출(결제 후 완성 전 "그림을 만들고 있어요" 카드) ③실기기 완성 화면 스크롤(iOS Safari·Android Chrome — 주소창 높이 변화는 에뮬레이션 불가) ④Toss 취소 왕복(복귀 시 삽화 재생성 0 — DevTools `generate-images` 0건) ⑤이중과금 409(결제 완료 계정 JWT로 `create-payment-order` 직접 호출 — 정상 UI로는 가드 도달 불가) ⑥OpenAI·Typecast 학습 미사용 계약 캡처를 `docs/`에 보관. 함께: 테스트 계정 삭제(`lt-duptest-`·`lt-claim-target-`). `[확인법]` ①~④ 각 1회 통과 보고 + 409 응답 로그 1건 + 캡처 파일 존재. (S)

## ⏭️ NEXT (≤15 — 다음 2~4주, 정의 완료)

- [ ] **[계정] 메일 발송 인프라를 배선한다 (런칭 선행)** — **목표**: 산 책을 잃는 경로를 없앤다. 근거(실측 2026-08-02): `mailer_autoconfirm: true` — 아무 주소로나 가입되고 검증 0. 오타 주소 가입자가 비밀번호를 잊으면 재설정 메일이 안 닿아 **결제한 책을 영구히 잃는다**(ADR-0024 §2). ⚠️ 확인 메일 강제는 답이 아니다(가입 시 = 게이트 차단, 결제 시 = 최고가 자리 마찰 — ADR-0031 §이메일 검증). 오타는 결제 화면에 계정 주소 표시로 잡는다. 진짜 필요한 것 = 비밀번호 재설정·영수증. Supabase 기본 SMTP는 상한이 낮아 프로덕션 부적합. `[확인법]` 재설정 메일 1통 실수신 + 발송 로그 1건. (M)
- [ ] **[계정] 익명 정리의 마무리를 닫는다 (③-B)** — 레거시 익명 데이터 폐기(⚠️ "실고객 0" 실측은 2026-07-31 기준 — 폐기 직전 재확인 필수, 삭제 순서 ADR-0024 §3 storage→DB) · **방치 익명 purge cron 배선**(결제 0 + 최종 접속 30일 초과, 결제 이력 유저 절대 미포함 — 구 LATER "lifecycle 정리 잡"을 여기로 병합) · **책장 카드 보존 기간 문구 동반**(계정 단위 purge가 생기는 순간 "기다리고 있어요" 약속과 충돌 — ②-5 판정, 감사 §F-② 5번 ⑸) · 문서 정합. 선행 = ③-A·② 완료. `[확인법]` purge가 스케줄로 실행된 로그 1건. (S)
- [ ] **[데이터] in-progress row 공유 결함과 UNIQUE 레이스를 한 설계로 고친다** — `storyPersistence.ts:32`가 최신 in-progress row를 무조건 재사용 → 여러 로컬 이야기가 한 DB row를 가리킴(A 삭제 시 B 소멸 — ADR-0012 §2 근본 원인) + in-progress UNIQUE 제약 0(TOCTOU 중복 생성). ⚠️ ③-A(NOW)의 "휴리스틱을 id로 좁히기"와 교차 — ③-A 설계에 합류시키되 row 상태 전이·UNIQUE는 이 항목이 담당. 후보 = 새 이야기 시작 시 이전 row 상태 전이 or 기록별 row 분리. `[확인법]` 이전 row 닫는 전이 코드 존재 + `grep -rin UNIQUE supabase/migrations/` ≥1. (L)
- [ ] **[결제] generate-tts에 결제 검증을 넣는다** — `verify_jwt=false` + payment 검증 0건(실측 2026-08-03 grep 0 재확인) = 유료 음성 무단호출 가능. ⚠️ 순서가 본체: 프런트 TTS 호출부 4곳이 publishable key를 보내므로(`ReadAloudPlayer.tsx:17`·`useQuestionAudio.ts:51`·`q1VoicePrefetch.ts:39`·`useBubbleSequencer.ts:142`) 게이트 먼저 켜면 결제 고객 낭독이 402로 죽는다. ①프런트 `buildEdgeHeaders` 전환(#675로 1곳 완료) → ②세션 JWT 도달률 관측 → ③게이트(`requiresPaidGate` 재사용 — 직접 `> 4` 비교 금지). 예산 소진 방어는 별건(per-user 축). **성공기준**: 무료 구간·질문 TTS 영향 0 · 5장 이상 미결제 402 · 남의 JWT로 남의 paid 책 402. `[확인법]` 미결제 curl로 5장째 낭독 402 + `pageNumber:"preview"`·`"7x"` 우회 불가. (M)
- [ ] **[안정] 레이트리밋 계정 축을 남은 scope(llm-chat·llm-book 2개·tts)까지 넓힌다** — **목표**: CGNAT(한국 모바일) 뒤 무고한 사용자가 남의 사용량으로 막히는 경로 0. 가드 본체는 계정 축 전환 완료(PR#707) — 남은 원인은 프런트가 publishable key를 실어 IP 축 폴백(실측 2026-08-03: 대상 호출부 6곳 잔존 — `StoryStudio.tsx`·`HomePage.tsx:97`·`q1VoicePrefetch.ts:39`·`useQuestionAudio.ts:55`·`useBubbleSequencer.ts:142`). `llm-chat` 10분 창 60 vs 챗 1세션 15~25콜 = 같은 IP 3명째부터 막힘. 조치 = `buildEdgeHeaders()` 이관(선례 `PreviewStory.tsx:708`). 세션 없는 warmup 경로는 정상 동작 유지. TTS는 자체 가드라 별도 배선(위 tts 결제 검증과 선행 동일). `[확인법]` 대상 호출부에 publishable key Authorization grep 0건 + 429 로그 `second=` 키가 `usr:` 시작. (M)
- [ ] **[결제] Toss 선배선 후속 3건을 닫는다** — 퍼널 언더카운트 엣지 · webhook failed 복구 사각 · webhook 레이트리밋 (PR#566 검수 잔여). 409 가드 실경로 검증은 NOW 5 묶음으로 이동(중복 제거). `[확인법]` PR#566 본문 후속 3건 대조. (M)
- [ ] **[전환] 페이월에 미리보기 1p 낭독 재생을 넣는다** — 게이트 본체 완료, 낭독만 잔여(실측 2026-08-03 grep 0 재확인). 호칭 문구는 UI 전용(`src/lib/paywallCopy.ts`) — 책 본문 유입 금지. `[확인법]` `grep -cE "audio|play|낭독" src/components/PaywallGate.tsx` ≥1. (S)
- [ ] **[XP] SFX 팔레트 10곳을 배선한다 (S5④ 흡수 · 편집장 청취 확정 2026-08-03)** — 아이 손이 닿는 모든 곳이 소리로 대답한다(경험 품질 기준). 확정 팔레트·우선순위 = `docs/DESIGN.md` §12, 청취 원형 = `scripts/sound_board.html`. 현행 기반 = `sfxCore.ts`(mp3 5큐)·`paperFlipSfx.ts`·무대 합성인데 미리보기 flip cue는 여전히 0건(`PreviewStory.tsx:625`는 scene-complete뿐, 실측 재확인). ⚠️ 기존 확정(2026-07-12 card-select 단일 샘플)을 **대체하는 결정**임을 스프린에서 명시 기록. 뮤트 연동 필수 · 첫 터치 후 시작(브라우저 정책). 1순위 = 챗·책·완료(전환 직결) 7곳 → 2순위 = 입장·책장. `[확인법]` flip cue grep ≥1 + 뮤트 시 발화 0 + 1순위 7곳 배선. (M)
- [ ] **[XP] 초상 탭-공개를 아이가 알아보는지 확인한다 (사람 게이트 — 어른 판정은 통과)** — ADR-0022 "시스템이 알리지 않고 아이가 연다". 편집장 실사용 판정 통과(2026-07-31) — 디자인 재론 닫힘. 미검증 = 4~8세가 어포던스(링 펄스 + 도착 후광 6초)를 "누를 수 있다"로 읽는가 — 못 읽으면 조용한 실패(로그 0). **성공기준**: 실아동 관찰에서 안내 없이 탭 발생 · 실패 시 폴백 A(다음 장면 경계 무대 등장) 전환. `[확인법]` 아이 관찰 기록 1건. (S)
- [ ] **[접근성] `variant="default"` 버튼 대비를 AA(4.5:1)로 올린다** — `--primary`(hsl 12 80% 62%) 위 순백 = 3.0:1(16px semibold는 4.5:1 필요). 서베이 버튼만 개별 해소(PR#623), 토큰은 그대로. 후보 = `--primary-foreground` 짙은 잉크화 or `--primary` 명도 하향(브랜드 색 = 편집장 판정 필요). **성공기준**: default 호출부 전수 대비 ≥4.5 · 타 variant 회귀 0. `[확인법]` 브라우저 계산 색 대비 ≥4.5. (M)

## 🧊 LATER (≤30 — 할 의사 있음, 런칭 후/정의 미완)

- [ ] **[이미지] 후반 페이지 조연 붕괴 — 원인 축을 다시 찾는다** — 첫 5~10장은 참조대로, 이후 조연 제멋대로. 3참조 인과는 실험에서 기각(12장 — 조건 간 차이 < 페이지 간 분산), 미앵커도 3%뿐이라 원인 아님. 남은 축 = 장면 인물 수(후반 평균 2.4)·표정/동작 지시 강도·모델 분산. **근본원인 전 수정 금지.** `[확인법]` 축별 대조 실험 리포트 1건. (M)
- [ ] **[데이터] story-tts 삭제 GC 엣지를 만든다** — 클라 권한으로 도달 불가(`deferredToServer`는 수집·로깅까지). 🚫 `q9/` 전역 캐시 삭제 절대 금지(씨딩 코퍼스 1372건). `[확인법]` `ls supabase/functions/ | grep -i purge` 1건 + 삭제 실측. (M)
- [ ] **[이미지] 🟣 실플레이 QA 3건을 측정부터 재개한다** — ⓑ helpee 초상 실패 조용한 null 폴백(`PreviewStory.tsx:980`) ⓒ 포즈 드리프트 · 하얀 엣지 · 그림 속 글자(LLM 경로). 측정 하네스 재사용(`scripts/poc_side_char_consistency.ts`), 픽스는 별도 브랜치. `[확인법]` 측정 리포트 존재. (M)
- [ ] **[정리] 미머지 잔존 브랜치 47개를 판정한다** (사용자 판정 / AI 실행) — 2026-08-03 실측 70→47(8/2 머지 소화). PR 없는 실험 + MERGED 고아 화석 혼재 — 삭제하면 작업이 사라지므로 일괄 금지, 살릴 것은 cherry-pick. **성공기준**: 미머지 잔존 ≤10. `[확인법]` `git branch -r --no-merged origin/main | wc -l` ≤10. (M)
- [ ] **[XP] Experience S20 배치3(모바일 스와이프 넘김)을 설계부터 착수한다** — **선행 = 경계 페이월 설계**(무료 구간에서 어디까지 넘기나 — 설계 없이 붙이면 아이가 유료 페이지로 밀고 들어간다). **성공기준**: 무료 구간 스와이프 + 경계 페이월 시트, 유료 선행 노출 0. 진실 = `docs/audits/2026-07-26-experience-audit-plan.md`. (M)
- [ ] **[XP] Q1 실패 재시도 버튼을 실기기에서 확인한다 (사람 게이트)** — 본체 라이브(PR#809). 헤드리스엔 신뢰된 제스처가 없어 iOS Safari에서 버튼 탭 후 Q1 **음성 재생**이 미검증 — 무음이면 "눌렀는데 아무 일도 안 났다". 재현: 비행기모드 진입→실패→해제→탭. `[확인법]` 실기기 1회 관찰. (S)
- [ ] **[품질] companion 챗 카피 후속** — Q9 꼬리 다양화 · `seed_tts_corpus` 씨딩 단위 vs 런타임 키 불일치 확인. (S)
- [ ] **[품질] sprout 북 폴리시 P2~P4** — 이미지 대사스트립·legacy 경계·자가치유 게이팅·존댓말 가드·호칭/premise/축하 디테일. (M)
- [ ] **[품질] choice-consistency 전수 감사 + 자동 게이트** — 96 crisisSingle 중 ~12개만 대조됨. 게이트 후보 = goal×해결책 렌더 후 미선택 오브젝트 언급 검사. (L)
- [ ] **[정리] async 프리뷰 후속 2건** — page2 imagePrompt 11자 · childName 누수가드 회귀테스트 부재. (이미지 재시도 dedup은 PR#654로 해소 — 잔여 관찰 = 콘솔 `[preview-img-diag]` 중복 미발생.) (M)
- [ ] **[결제] 결제 화면 소셜 재가입자 승계** — 결제 시트 카카오 `link` 고정이라 기가입 카카오에 반드시 실패, 이메일 승계는 소셜 가입자에 비밀번호가 없어 막힘 → 막히는 사람이 재구매 고객. 승계 자체는 있다(`claim-story` ACTIVE) — 남은 일 = 소셜 왕복에 붙이기. 설계 판단 1건: 티켓 TTL 180초(`_shared/claimToken.ts:25`) vs 소셜 왕복 시간 → TTL 상향 vs 복귀 후 재발급. 현재 도달 경로는 URL 직접 입력 정도(PR#761이 익명 누수 닫음). **런칭 전에는 닫는다.** `[확인법]` 소셜 가입 계정으로 익명 책 결제 → 카카오 → 책 유지 + 결제 완료. (M)
- [ ] **[안전] 소실 판정이 localStorage만 본다** — `anonymousLossWarning`이 `getSavedStories().length`만 보고 서버측 in-progress row를 안 봄 — quota 실패 뒤라면 "잃을 것 없음" 오판으로 세션 교체가 서버 진행분을 고아로. **성공기준**: 로컬+서버 양쪽 신호 판정. `[확인법]` localStorage 비운 채 익명 진행 → 로그인 시도 → 경고 노출. (M)
- [ ] **[정리] `branchHintType` 죽은 state 잔여 1줄을 제거한다** — 세터 정리는 진행됨(실측 2026-08-03: `StoryStudio.tsx:681` useState 1건 잔존). ⚠️ `BranchHintType` 타입·`resolveBranchChoices`·story-hints 응답 계약을 함께 본다 — state만 지우면 다음 사람이 재배선. `[확인법]` `rg branchHintType src/` 0건. (S)
- [ ] **[정리] 기능 flag 6개 정리** — B등급(`VITE_COMPANION_CHAT`): 🔴 true 고정 금지, `storyLevel==='sprout'` 조건 재작성 필수(OFF 분기 183줄이 strong 경로와 공유). C등급 4종: 프로덕션 secret 실값 실측 선행. (M)
- [ ] **[정리] 페이지 레벨 결제 상태 전이에 테스트를 붙인다 (패널 경계는 완료)** — 잔여 = `PreviewStory` 페이지 레벨(`hasPaidDigital` 해금·배달 전이 커버리지 0 — S2 사고 층). 선행 장애물 = 2700줄+의존이라 전이부 추출 리팩터가 먼저(그 리팩터 자체가 위험 — 별도 판단). **성공기준**: 3전이 테스트 고정 + 돌연변이 검출. `[확인법]` 전이 테스트 파일 1건. (L)
- [ ] **[정리] 세션 quota 후속 3건 + Vercel env 정리** — `startsWith("data:")` 5곳 공용화 · uploadPortrait 재시도 공용화 · 티저 업로드 백그라운드화 + Preview 환경 `VITE_SUPABASE_*` 누락 주의. (S)
- [ ] **[정리] North Star 삭제 후보 4건을 한 배치로 정리한다** (런칭 후 — 편집장 결정 2026-07-31 실행 금지 유지) — ①굿즈 3종 894줄 → `_v2/` 강등 ②`/play` → 의도 주석/dev 가드 ③`PopGame`·`popEngine` → 순수 삭제 ④`/game-demo` → DEV 가드. 진실 = `docs/audits/2026-07-31-north-star.md` §C. `[확인법]` PopGame grep 0건 + `/goods-shop`이 `_v2/`에서 import. (M)
- [ ] **[정리] edge function `any` 정리** — 실측 21곳. `[확인법]` `grep -rn ": any\|as any" supabase/functions/ | wc -l`. (S)
- [ ] **[정리] 구 TTS 스토리지 잔재 정리** — `q-*`/`q2/`/`q3/` 구 경로 + `*-child.mp3` orphan (🚫 `q9/`는 현행 캐시). (S)
- [ ] **[정리] 미리보기 S2 방어 후속** — `generateAllImages`의 state/ref 시차를 ref 동기 대입으로 소멸(현 소비처는 무해). (S)
- [ ] **[정리] companion 북 연동 Minor** — 잠금 클라이언트-only(Phase3 서버강제) · 22P02 transient 문구·재시도 · optionId 죽은 페이로드. (S)
- [ ] **[정리] 읽어주기/미리보기 리뷰 잔여 묶음** — OFF 경로 answers 폴백 실측 · flushPendingQ4 회귀테스트 · `useBubbleSequencer` JSDoc stale·가드 대칭 · Q1 중복 합성(무해). (S)
- [ ] **[정리] 잔버그 묶음** — cross-turn 힌트 dedup · hint 후속(regex·hintType·maxChars) · hint-theme-v2 dead export·sprout 폴백 문장 · dodge 홀드 중 수집 무음 +1(엔진 tick에 cleared 전달로 원천 차단). (S)
- [ ] **[XP] 이미지 대기 구간 진행 속도를 실소요와 맞춘다** — 이미지 구간(55→90) 크롤이 ~4.8초에 천장 도달 후 ~18초를 90에서 대기 — 체감 정지. step 상수 조정 먼저(Edge 스트리밍은 과함). **성공기준**: 90 도달 시각 ≥12s + "멈춤" 인상 보고 0. `[확인법]` 계측 스크립트 재실행 시 90 도달 시각. (S)
- [ ] **[게임] ST-G 게임필 2차 패스** — dodge 패턴/수집/아치 · sparkle 거동/2단팡 (각 1 PR·각 아이 판정). 착수 조건: ST-F 종결 또는 아이 지루함 반증. (M)
- [ ] **[마케팅] Marketing 감사 P2 잔여 배치** — 진실 = `docs/audits/2026-07-29-marketing-growth-audit.md` §D. (배치)
- [ ] **[이미지] 힌트 이미지 적합성 감사를 재개한다** — 부분 발견: adventure.explore.3.a 배경 틀림(HIGH)·magic 요정 색·nature goal.2 빨간모자. growth/friendship/family 미착수. (M)
- [ ] **[이미지] 캐릭터 초상 후속 3건 (검증됨·비긴급)** — 커버=첫페이지지 초상 아님 · 죽은 hasPaid 경로 · 미리보기 mutation 취약. (S)
- [ ] **[결제] 승계 후속 — storage 이관과 삭제 계획 확장** — 인라인 승계(#678)는 `child_profile_id`만 옮기고 파일은 옛 uid 경로에 남는다(지우면 결제 직전 4장·표지 404). 잔여 = `buildStoryDeletionPlan` 두 프리픽스 확장(현 1개 = 승계 책의 옛 파일이 삭제 계획 밖). `[확인법]` 승계된 story 삭제 시 옛 프리픽스 객체 0. (M)
- [ ] **[결제] 결제 flow P2 묶음 4건** — 회원 탈퇴 0건(처리방침 "준비 중" 자인) · Toss 성공 축하 연출 부재(mock 분기에만 존재) · `pending`/`failed` 주문 무제한 누적 · `PaymentFail` 원장 미전이. 진실 = `docs/audits/2026-07-30-payment-account-flow.md` §B P2. (M)
- [ ] **[데이터] `character-portraits` 영구 고아를 회수한다** — 조연 초상 경로가 어디에도 기록 안 됨(`helperPortrait.ts` — `storyDeletionPlan.ts:13-16`이 자인). 선행 = 경로를 story에 기록 or GC 배치 설계. `[확인법]` 스토리 삭제 후 그 초상 객체 0. (M)

## ⏸️ DEFER (조건 성립 전 착수 금지 — 조건 없는 DEFER는 DROP이다)

- [ ] **🔴 [안전] 콘텐츠 안전성 judge를 테마당 1회 돌린다 (6테마·런칭 전 필수)** — 조건: `⏳재저작-챗` **완료 선언 직후 자동 착수**(지금 돌리면 재저작으로 두 번 돈다). 키워드 스캔은 통과, 문맥 위험(모방·열·낙하·섭취·동물 취급·정서·낯선 사람) 미검증. 기준(P15)은 `companion-copy-review` 스킬 반영 완료 — 실행만 잔여(시트 8경로×6테마 ≈480턴). `[확인법]` 테마별 judge 리포트 6건. (L)
- [ ] **[이미지] 조연 초상 43장을 사전 저작한다** — 조건: `⏳재저작-전체`(helpee는 goal에 매달림 — 2026-08-03 편집장 확정으로 NEXT→DEFER). 판정 완료 상태: "굽지 않는" 안 기각(시그니처 소실 실측)·규모 43장(스타일 1종). 착수 조건 3(팔레트 `castId`·외형 해시 매니페스트+CI·dataURL 참조 전달)은 유효. **성공기준**: 룩업 미스 시 런타임 폴백(회귀 0) · 무료 1건 초상 호출 3→1. `[확인법]` 매니페스트 해시 테스트 + 육안 검수표. (L)
- [ ] **[이미지] helper 미술 지시서 21종을 저작한다 ("엄마가 공주로" 방지)** — 조건: `⏳재저작-전체`(같은 팔레트 저작 단위). 원인 확정 상태: helper `trait`이 미술 지시가 아니라 카드 문구(`companionCast.ts:73`), helper 21종은 팔레트에 `trait` 필드 자체가 없음. **성공기준**: 어른 호칭 helper가 어른 체구·복장 · kin은 주인공 종. `[확인법]` family 전 시드 렌더 육안. (M)
- [ ] **[이미지] uncast 생물 helpee 승격 2차** — 조건: `⏳재저작-전체`(goal 분리·`GOAL_PAIR_INDEX` 변경이 재저작과 정면 충돌). 잔여: magic s3A 젤리곰(goal.3 공유 오염) · 요정/아기별 교차(helpee 슬롯 구조 한계) · 미러 카메오. `[확인법]` 대상 에피소드 dry-run cast + 실렌더 육안. (M)
- [ ] **[이미지] 표지 목표 반영 저작을 재저작본에 맞춰 갱신한다** — 조건: `⏳재저작-책`(계획서 §2-③의 본체 — 책 완료 선언 시 자동 착수). 저작 테이블 = `companionCoverArt.ts` + `companionCoverCrisis.ts`(ADR-0033) + `previewTeaserProse.ts`(내레이터 계약 — 2026-08-03 커플링 추가). 재저작이 목표 카드·무대·시드를 건드리면 셋 다 갱신(두 번 일 — 수용된 비용). 잔여 3건: ①CI 지목 항목 갱신 ②바뀐 목표 이미지 재검증(색 대비 > 크기) ③미등재 6건 재판정(`friendship.goal.6`은 곤경 표지 cover-only로 이미 열림 — 본편 등장만 결정). 🔴 불변식: 참조 초상 없이 조연을 표지에 그리지 않는다. `[확인법]` `npm run verify`가 표지 가드에서 실패하지 않는다. (M)
- [ ] **Toss 라이브 전환 — 키 2개 교체만 남았다** — 조건: `⏳Toss라이브` 가맹 심사 통과(라이브 키 수령). 전환 = ①Supabase `TOSS_SECRET_KEY` ②Vercel `VITE_TOSS_CLIENT_KEY` ③프런트 재배포(`VITE_`는 번들에 박힘) ④결제 1건 실측 — **한 창에서**. 🔴 한쪽만 바꾸면 결제 전면 402(2026-07-31 실제 발생 — `docs/DEV-LESSONS.md` D3). 복구 = `supabase secrets unset TOSS_SECRET_KEY`. `[확인법]` `grep -n "payments/confirm" supabase/functions/confirm-payment/index.ts` 실호출 존재(완료).
- [ ] **리퍼럴 "친구 결제 완주 시 무료 1권"** — 조건: `⏳Toss라이브`. 보상 트리거 = 결제 완주 + dedupe 필수. ⚠️ 실효가 4,950원 = 실질 할인 — 광고 CAC 대비로만 정당화.
- [ ] **F11 오퍼** — 조건: `⏳Toss라이브`.
- [ ] **F4 Q1 카드 책 반영 비일관** — 조건: "Q1=챗 워밍업, 책 미반영" 결정(`companionBook.ts` 문서화)을 편집장이 뒤집을 때.
- [ ] **STT 음성 답변** — 조건: Voice V2 착수 + 유아 발음 인식률 검증 통과.
- [ ] **TTS 문장 타임스탬프 → 하이라이트 실동기** — 조건: Voice V2 (Decision C defer).
- [ ] **동화책 20p 심화 + quality agent** — 조건: 전환 데이터 확보 후 재평가.
- [ ] **littletale-evals 48권 전수 확장** — 조건: full-book judge 파킹 해제 결정. `[확인법]` `wc -l littletale-evals/evals/cases.jsonl`.
- [ ] **무료이탈 원가 재설계 (4장 전제)** — 조건: 실전환 데이터 확보. 🔒 무료 장수 되돌리기 금지. ✅ 스타일 1종화는 실측 안전(2026-08-01 — ART STYLE 블록이 매체 단일 권위).
- [ ] **미전환 무료 자산 수명주기(N일 후 삭제)** — 조건: 스토리지 증가 실측이 경보 수준 도달. 유료 책장 영구 약속 유지.
- [ ] **가입 벽 위치를 데이터로 결정한다** — 조건: 퍼널 3단계 판단 가능 표본. ⚠️ 카운터는 일자×단계 합계 — 추세로만 읽기. 진실 = `docs/audits/2026-07-30-payment-account-flow.md` §D·§E.
- [ ] **게스트 체크아웃 A/B** — 조건: ①커스텀 SMTP 선행 ②퍼널 데이터 ③4종 세트 동반(ADR-0024). 🔴 부분 도입 금지(이메일 없는 유료 계정은 one-way). 채택 시 처리방침 개정 필요 + CI 가드 미탐지.
- [ ] **카카오 3B-2** — 조건: `⏳카카오` 비즈심사 통과. (열리면 게스트 체크아웃 CS 위험이 크게 준다.)
- [ ] **UI 잔여 화면 개편 (캐릭터/StoryStudio/Preview)** — 조건: `⏳카카오` 후. 파운데이션·랜딩·토큰은 완료. 세부 폴리시 개별 착수 금지(개편에서 일괄).
- [ ] **카드↔게임 배경 화풍 격차 근본 해결** — 조건: Phase4 파문 라이브 후에도 격차 체감(아이/편집장 판정). 방향 = 게임 풀배경 13종 카드 계열 재생성.
- [ ] **앵커 충돌 가드 (동물 부위 중복)** — 조건: 커스텀 설명 경유 재현 1건 실증. 재현법 = 동물 프리셋 + 귀 언급 커스텀 설명 1권 렌더.
- [ ] **다중 조연 2명+ (3번째 참조)** — 조건: 🟣 QA 3건(LATER) 종결. 4참조 희석 리스크 미검증.
- [ ] **C3.5 world 이미지 앵커** — 조건: 세계관 시각 불일치 실증(텍스트 world 블록은 이미 방출 중).
- [ ] **remediation-plan W3·W5 잔여 (에러추적·shadow 안전검증기·per-user 신원)** — 조건: 다음 보안/관측 배치 착수 시 계획서 재대조. 진실 = `docs/audits/2026-07-26-remediation-plan.md`.
- [ ] **StoryMemory M4~M6** — 조건: R1(힌트 콜백) 라이브 성과 확인 후 재개 결정. B(질문 콜백)는 발달 충돌로 접음(재론 금지).
