# BACKLOG — 남은 작업 (단일 소스)

> **유입 규칙 (Definition of Ready)** — 못 채우면 여기 못 들어온다: ① 제목 = `[영역] …동사` 한 문장(≤60자) ② `[확인법]` 1개(비개발자 10초 대조) ③ 크기 S/M/L(XL은 계획서 파일로 분리) ④ 중복 grep 1회 ⑤ **진행 서사 금지** — "~했다/머지됨"은 `docs/history/sprint-log/README.md` 규칙대로 조각 파일 1개로.
> **상한**: NOW 5 · NEXT 15 · LATER 30 — LATER 초과 시 신규 1 = 기존 1 DROP. **[x] 잔존 금지** — 닫으면 즉시 삭제 + `docs/history/sprint-log/` 조각 파일 1개(PR 링크 필수).
> **리듬**: 주 1회 NOW 재설정 · 월 1회 NEXT 검토 · 분기 1회 전수 판정(각 항목 확인법 전수 실행).
> **계층**: 감사·이니셔티브 서브태스크의 진실 = 계획서 파일. 여기엔 **포인터 1행 + 다음 배치**만.
> 마지막 전수 판정: **2026-07-30** — `docs/audits/2026-07-30-backlog.md`(61항목 전수 · 좀비 14 닫음 · DROP 4). 닫힌 항목·지식 = `docs/history/BACKLOG-ARCHIVE-2026-07-30.md`.

## 🧭 이니셔티브 현황 (컨텍스트 복원용)

| 이니셔티브 | 상태 | 진실 |
|---|---|---|
| sprout 신뢰성 P0 거버넌스 / P1 책 신뢰성 | 완료 (P1 잔여 = NOW 3 사람 게이트) | `docs/superpowers/specs/2026-07-09-sprout-reliability-layered-roadmap.md` |
| P2 이미지 일관성 (SceneSpec) | 진행 — 잔여 = NEXT 8 | 동 spec + `2026-07-17-scene-spec-image-pipeline-design.md` |
| P3 strong 확장 | ❌ 폐기 (ADR-0018 — 재개 없음) | `docs/decisions/0018-strong-retired-sprout-unified.md` |
| 보안 remediation 1~10단계 | 1~8 완료 · 잔여 = NOW 2·NEXT 4 | `docs/audits/2026-07-28-security-remediation-plan.md` |
| Experience Audit S1~S20 | S1~S19 완료(머지) · S20 배치1 완료·배치2 PR 검수 대기 · 잔여 = 배치3(모바일 스와이프 넘김 — 무료 구간 허용+경계 페이월 설계 선행) | `docs/audits/2026-07-26-experience-audit-plan.md` |
| Marketing 감사 F1~F13·P1·P2 | P0·F 대부분 완료 · 잔여 = DEFER(F9·F11)·LATER(P2) | `docs/audits/2026-07-29-marketing-growth-audit.md` |
| 게임 8종→24슬롯 | 코드 완료 · 잔여 = NOW 3 아이 판정 + NEXT 9 | `docs/superpowers/specs/2026-07-20-game-8-roster.md` |

## 🔥 NOW (≤5 — 이번 주, 담당 명시)

- [ ] **[결제] Toss 테스트 결제를 카드 승인까지 완주한다** (사용자=결제창에서 테스트 카드 진행 / AI=원장·복귀 실측) — **테스트 모드가 프로덕션에서 살아 있다(2026-07-31 실측)**: 프런트 번들에 `test_ck_…` 박힘(`PreviewStory-*.js` 청크) + 서버 `TOSS_SECRET_KEY`(테스트) 주입 → 라이브에서 **실제 Toss 결제창 오픈 확인**(상품명·9,900원·'실제 결제가 안되는 테스트' 배지). 잔여 = 결제창에서 카드 선택→승인까지 진행해 ①`payment_orders`가 pending→confirmed ②successUrl 복귀 후 **책이 비어 있지 않은지**(**R4 = 2026-07-31 실결제로 재현·수정 완료**: 결제 전 DB 백업 + 같은 책 대조 세션 폴백 + 로드 게이트 걸린 정직한 복구 화면. 브랜치 `fix/paid-book-empty-after-toss` — 배포 후 실결제로 최종 확인만 남음) ③같은 paymentKey 재사용 거부. `[확인법]` `payment_orders`에 confirmed 1행 + 결제 후 20p 열람. (M)
- [ ] **[결제] 텍스트 페이월 C안을 구현한다 (보안 9단계)** — 결정은 **끝났다**(ADR-0019 C안 accepted, 2026-07-30 사장님 — 이 항목은 결정이 아니라 실행). **목표**: 결제 전 20장 전문이 브라우저로 배달되는 것을 서버에서 막되 **결제 후 대기는 0으로 유지**(선생성은 그대로, 결과를 `stories.pages`에만 저장·결제 확인 후 배달). **성공기준**: ① 무료 4장+표지는 무검증 그대로(절대룰 #6) ② 미결제 세션의 `sessionStorage`·응답 본문에 5장 이상 텍스트 0건 ③ 무인증 `generate-story-pages` 호출로 5장 이상 획득 불가 ④ 결제 직후 열람 대기 체감 증가 0. ⚠️ **FULL lane** — 착수 전 design-reviewer로 blast radius + 무료/유료 회귀 시나리오 못박기(ADR §착수 전 조건). `[확인법]` 미결제 브라우저에서 sessionStorage 덤프 → 5장 이상 없음. (L)
- [ ] **[QA] 사람 게이트 일괄 — 실기기·청음·아이 판정** (사용자) — 한 세션으로: ②companion 산문↔팔레트 원문 대조 ③Q10 피날레 순서·낭독 청음 ⑤모바일 실기기(BGM 볼륨·뮤트 복구·읽어주기 재생 — iOS 무음 원인 3건 확정·수정 PR(fix/tts-silence-recovery): 회로 영구개방→half-open 복구, 콜드 첫버블 늦은오디오 버림→합류. 실기기 재생 10회 연속이 이 수정의 최종 게이트) ⑥iOS 가로모드 스프레드 ⑦게임 클리어 연타 안전 + **게임 아이 판정**(24종 재미·rhythm 첫5초) + **Phase4 파문 청취 2건**(챗곡 겹침 0·도착=게임곡 첫 박). 통로 = `/play` 인덱스 + 완주 1회. AI 완주 1회(①④ 통과) 기록 = 아카이브. `[선행]` 해소(2026-07-30) — Edge 3종 배포·라이브 문구 실측 완료(SPRINT-LOG). `[확인법]` 축별 통과/실패가 이 항목에 갱신됨. (M)
- [ ] **[품질] 질문 워크북 잔여 2테마(friendship·nature)를 편집장이 검수한다** (사용자=엑셀 편집 / AI=apply·배포·실측) — 잔여 테마 상충은 실측 종결(2026-07-30): v5 최종 반영 커밋 `fb45ed4f`의 팔레트 diff에 friendship·nature 블록 훅 0건(adventure·magic·family·growth만 반영 — 문서·메모리 양쪽 부분 오기였다). 검수본 = `~/dev/wonder-words-ai/workbooks-v6/friendship-v6.xlsx`·`nature-v6.xlsx`(현행 팔레트 재생성분 — 이전 워크북 편집 금지, friendship 7/24 위기 비트 재작성 포함). 편집 후 AI가 `apply_workbook.ts` 적용 + Edge 3종 재배포. Edge 3종 현행 배포·라이브 문구 대조는 완료 상태(SPRINT-LOG 2026-07-30). `[확인법]` friendship·nature apply 커밋 존재 + 라이브 카드 문구 1건 대조. (M)

## ⏭️ NEXT (≤15 — 다음 2~4주, 정의 완료)

- [ ] **[전환] 페이월에 미리보기 1p 낭독 재생을 넣는다** — 게이트 본체 완료, 낭독만 잔여. 호칭 문구는 UI 전용(`src/lib/paywallCopy.ts`) — 책 본문 유입 금지. `[확인법]` `grep -cE "audio|play|낭독" src/components/PaywallGate.tsx` ≥1. (S)
- [ ] **[XP] 미리보기 넘김음·결제 완료 차임을 넣는다 (S5④ 잔여)** — 현재 미리보기 SFX는 scene-complete 1건뿐(`PreviewStory.tsx:625`), `sfxCore.ts`에 flip cue 0건. 뮤트 연동 필수. `[확인법]` flip cue grep ≥1 + 뮤트 시 발화 0. (S)
- [ ] **[결제] generate-tts에 결제 검증을 넣는다** — `verify_jwt=false` + payment 검증 0건 = 유료 음성 무단호출 가능. **선행 해소됨** — 무료 범위는 ADR-0019가 확정(무료 4장+표지 무검증, 그 이상 유료)이라 같은 경계를 TTS에 적용하면 된다. **성공기준**: 무료 구간 페이지 낭독은 그대로 · 5장 이상 TTS는 미결제 시 402 · 질문 TTS(무료 후크)는 영향 0. `[확인법]` `grep -c payment supabase/functions/generate-tts/index.ts` ≥1 + 미결제 curl로 5장째 낭독 402. (M)
- [ ] **[데이터] in-progress row 공유 결함과 UNIQUE 레이스를 한 설계로 고친다** — `storyPersistence.ts:32`가 최신 in-progress row를 무조건 재사용 → 여러 로컬 이야기가 한 DB row를 가리킴(A 삭제 시 B 소멸 — ADR-0012 §2의 근본 원인) + in-progress UNIQUE 제약 0(TOCTOU 중복 생성). ⚠️ **노출 확대**: NEXT 1(책장 DB 이어하기)이 타기기 동시 이어쓰기를 실사용으로 초대 — last-write-wins 덮어쓰기 리스크가 커졌다(채택 재개는 dbStoryIdRef 고정으로 완화, 근본은 여기서). 후보 = 새 이야기 시작 시 이전 row 상태 전이 or 기록별 row 분리. `[확인법]` 이전 row 닫는 전이 코드 존재 + `grep -rin UNIQUE supabase/migrations/` ≥1. (L)
- [ ] **[데이터] story-tts 삭제 GC 엣지를 만든다** — 클라 권한으로 도달 불가(`deferredToServer`는 수집·로깅까지만, 소비 엣지 0). 🚫 같은 버킷 `q9/` 전역 캐시 삭제 절대 금지(씨딩 코퍼스 1372건 — 아카이브 참조). `[확인법]` `ls supabase/functions/ | grep -i purge` 1건 + 삭제 실측. (M)
- [ ] **[안전] 콘텐츠 안전성 judge를 테마당 1회 돌린다 (6테마)** — 키워드 스캔은 통과했으나 문맥 위험은 못 잡음. 기준(P15)은 `companion-copy-review` 스킬에 반영 완료 — 실행만 잔여(시트 8경로×6테마 ≈480턴: 위험 모방·열·낙하·섭취·동물 취급·정서·낯선 사람). `[확인법]` 테마별 judge 리포트 6건. (L)
- [ ] **[이미지] 🟣 실플레이 QA 3건을 측정부터 재개한다** — ⓑ helpee 초상 실패가 조용한 null 폴백(`PreviewStory.tsx:980`) ⓒ 포즈 드리프트 라이브 재검증 0 · 하얀 엣지(크롭 가드 미커버 케이스) · 그림 속 글자(LLM 경로 — `sceneSafe` 소비가 저작 경로 1파일뿐). 측정 하네스 재사용(`scripts/poc_side_char_consistency.ts` 등), 픽스는 별도 브랜치. `[확인법]` 측정 리포트 존재. (M)
- [ ] **[이미지] uncast 생물 helpee 승격 2차 — 젤리곰·요정 교차·nature 위기 생물** — 1차(adventure 토끼 4 + family 댕댕이·무당벌레)는 팔레트 helpee 배정으로 완료(pages는 전 답변 분기 합집합으로 실측 — 단일 경로 실측은 mid 분기 등장을 놓친다). 잔여: ①magic s3A 젤리곰 — HELPEE_EXPRESSION_BY_PAGE(구출형 곡선)가 위협자 서사와 반대라 goal별 표정 override 설계 필요 ②magic 요정/아기별 교차 등장 — helpee 슬롯이 goal당 1개라 구조 한계 ③nature 위기 생물 5건 — 8편 전부 helpee 미배정, trait 신규 저작 + 초상 비용 검토 ④서프라이즈형 서사(family s0A)의 표정 곡선 부정합(p4 sad·p8) 개선. `[확인법]` 대상 에피소드 dry-run cast 등장 + 실렌더 육안. (M)
- [ ] **[결제] Toss 선배선 후속 3건을 닫는다** — 퍼널 언더카운트 엣지 · webhook failed 복구 사각 · webhook 레이트리밋 (PR#566 검수 잔여). `[확인법]` PR#566 본문 후속 3건 대조. (M)
- [ ] **[정리] 미머지 잔존 브랜치 70개를 판정한다** (사용자 판정 / AI 실행) — 머지분 491개는 삭제 완료(→0)하고 재발은 `delete_branch_on_merge`+push hook이 막는다(DEV-LESSONS M1). **남은 것 = main에 없는 커밋을 담은 70개** — 삭제하면 그 작업이 사라지므로 일괄 금지. 분류 실측: **PR 없는 실험 14** · **PR MERGED인데 커밋 잔존 56**(고아 화석 — 대부분 revert·중복이나 `docs/scene-spec-design`처럼 유실 후보 포함). **성공기준**: 56개 중 main에 없는 커밋이 "살릴 가치 있음"으로 판정된 것은 cherry-pick 복구, 나머지는 삭제 → 미머지 잔존 ≤10. `[확인법]` `git branch -r --no-merged origin/main | wc -l` ≤10. (M)
- [ ] **[XP] Experience S9~S20 다음 배치를 착수한다 (S9 Q10 대기 충전부터)** — 서브태스크 진실 = `docs/audits/2026-07-26-experience-audit-plan.md`. 태스크당 1브랜치·1PR. (배치별 S~M)
- [ ] **[정리] 8/1 Actions 리셋 후 CI·deploy-reminder 재가동을 확인한다** — **목표**: 원격 안전망(CI 하드게이트 + 마이그레이션 리마인더) 복구 — 지금은 러너 미배정으로 전면 다운이고 로컬 `npm run verify`가 유일 게이트다. **성공기준**: `gh run list --limit 3` 전부 conclusion=success + 러너 배정 확인(`jobs[0].runner_name` 비어 있지 않음). 사용자 결정 = 한도 상향 없이 리셋 대기(2026-07-30). 러너 미배정 판별법 = job의 `steps` 0개·`runner_name` 빈값(코드 실패와 구분). AIW 후속 3건(커널 교체·플러그인 제거·hook 패치)은 실행 완료 — `docs/audits/2026-07-30-ai-workflow.md` §후속 실행 기록. (S)
- [ ] **[정리] Cursor 사용 여부를 확정하고 지시 자산을 정합화한다** (사용자 확답 1줄) — **목표**: 커널 작업 원칙 1이 Cursor Agent에 역할을 배정하는데 리포에 Cursor 규칙 파일이 0개 = Cursor 세션은 무규칙으로 돈다(절대룰을 모른다). **성공기준**: 쓴다면 `AGENTS.md` 1장(커널 요약+절대룰 9개) 신설 후 Cursor에서 로드 확인 · 안 쓴다면 커널 작업 원칙 1에서 Cursor 배정 삭제. 근거 = `docs/audits/2026-07-30-ai-workflow.md` §A 도구별 커버리지 구멍(현 판정 "미사용 추정"). `[확인법]` `ls AGENTS.md .cursorrules .cursor 2>/dev/null` 결과가 결정과 일치. (S)

- [ ] **[접근성] `variant="default"` 버튼 대비를 AA(4.5:1)로 올린다** — **목표**: 기본 버튼이 앱 어디서 쓰이든 글자가 읽힌다. **근거(실측 2026-07-31)**: `--primary`(hsl 12 80% 62%) 위에 `--primary-foreground`(순백)이라 대비 **3.0:1** — 16px semibold는 large text가 아니라 4.5:1이 필요하다. 서베이 제출 버튼은 `text-hero-ink`로 덮어 4.86:1로 개별 해소했으나(PR#623) **토큰 자체는 그대로**라 나머지 호출부는 미달이다. **성공기준**: `default` 호출부 전수에서 대비 ≥4.5 · hero/cute 등 다른 variant 회귀 0. 후보 = `--primary-foreground`를 짙은 잉크로 바꾸거나 `--primary` 명도를 낮춤(브랜드 색 변경이라 편집장 판정 필요). `[확인법]` 브라우저에서 `default` 버튼 하나의 계산된 색으로 대비 계산 ≥4.5. (M)

## 🧊 LATER (≤30 — 할 의사 있음, 런칭 후/정의 미완)

- [ ] **[품질] companion 챗 카피 후속** — Q9 질문 꼬리 다양화 · `seed_tts_corpus` 씨딩 단위(문장) vs 런타임 키(버블) 불일치 확인. (*Chat 열 미반영 리스크는 스냅샷 가드가 완화 중.) (S)
- [ ] **[품질] sprout 북 폴리시 P2~P4** — 이미지 대사스트립·legacy 경계·자가치유 게이팅·존댓말 가드·호칭/premise/축하 디테일. (M)
- [ ] **[품질] choice-consistency 전수 감사 + 자동 게이트** — 6테마 96 crisisSingle 중 ~12개만 대조됨. 로컬조립 경로가 postProcessor 검증을 안 거침 → 게이트 후보 = goal×해결책 렌더 후 미선택 오브젝트 언급 검사. (L)
- [ ] **[정리] async 프리뷰 후속 3건** — 이미지 재시도 dedup(3층 재시도가 서로 "생성 중"을 확인 안 함 — `PreviewStory.tsx:1053` retryPageImage · `:1081-1160` generateAllImages · `:1193-1200` 8초 고정 지연×2) · page2 imagePrompt 11자 · childName 누수가드 배선 회귀테스트 부재. (M)
- [ ] **[정리] 기능 flag 6개 정리** — B등급(`VITE_COMPANION_CHAT`·`COMPANION_CHAT`): 🔴 true 고정 금지, `storyLevel==='sprout'` 조건 재작성 필수(OFF 분기 183줄이 strong 경로와 공유). C등급 4종: 프로덕션 secret 실값 실측 선행. `import.meta.env` 가드 없는 2파일 동시 해소. (M)
- [ ] **[정리] React 컴포넌트 테스트 인프라 도입을 결정한다** — vitest+RTL/jsdom 현 0. 결제 퍼널 컴포넌트 상태 전이 자동 커버리지 0%가 S2 사고의 대가. 도입 시 1순위 = `PreviewStory` 이미지 상태·페이월 경계. `[확인법]` `ls node_modules | grep -cE "vitest|testing-library|jsdom"` (현 0). (결정)
- [ ] **[정리] 세션 quota 후속 3건 + Vercel env 정리** — `startsWith("data:")` 5곳 공용화 · uploadPortrait 재시도 공용화 · 티저 업로드 백그라운드화 + Preview 환경 `VITE_SUPABASE_*` 누락 주의. (S)
- [ ] **[정리] edge function `any` 정리** — 실측 21곳. `[확인법]` `grep -rn ": any\|as any" supabase/functions/ | wc -l`. (S)
- [ ] **[정리] 구 TTS 스토리지 잔재 정리** — `q-*`/`q2/`/`q3/` 구 경로 + `*-child.mp3` orphan (🚫 `q9/`는 현행 캐시 — 건드리지 않음). (S)
- [ ] **[정리] 미리보기 S2 방어 후속** — `generateAllImages`가 `isGeneratingImage`를 state엔 즉시(`PreviewStory.tsx:1119`), `storyPagesRef`엔 fetch 성공 후(`:1136`)에야 반영 — ref 동기 대입으로 시차 소멸(리뷰어 권고, 현 소비처는 무해). (S)
- [ ] **[정리] companion 북 연동 Minor** — 잠금 클라이언트-only(Phase3 서버강제) · 22P02 transient 문구·재시도 버튼 · optionId 죽은 페이로드. (S)
- [ ] **[정리] 읽어주기/미리보기 리뷰 잔여 묶음** — OFF 경로 answers 폴백 실측 · flushPendingQ4 회귀테스트 · `useBubbleSequencer` JSDoc stale·가드 대칭·테스트 조합 · Q1 중복 합성(무해). (S)
- [ ] **[정리] 잔버그 묶음** — cross-turn 힌트 dedup · hint 후속(regex·hintType·maxChars) · hint-theme-v2 dead export·sprout 폴백 문장 · **dodge 홀드 중 수집 무음 +1**(jumpOnly+collect = growth.1 유일, 창 <1s — 엔진 tick에 cleared 전달로 원천 차단). (S)
- [ ] **[XP] 이미지 대기 구간 진행 속도를 실소요와 맞춘다** — **목표**: 진행바가 "멈춘 것처럼" 보이지 않게. 실단계 경계는 정직해졌으나(PR#605·`previewProgress.ts`) 이미지 구간(55→90)은 크롤이 ~4.8초에 천장 도달 후 남은 시간(실측 ~18초)을 90에서 대기한다 — 거짓은 아니지만 체감상 정지. **성공기준**: 이미지 구간 크롤이 실측 소요(≈18s)에 걸쳐 90에 도달(브라우저 계측으로 도달 시각 ≥12s) + 사용자가 "멈춤" 인상을 보고하지 않음. ⚠️ Edge 진행 스트리밍(근본해결)은 비용 대비 과함 — step 상수 조정으로 먼저. `[확인법]` 계측 스크립트 재실행 시 90 도달 시각. (S)
- [ ] **[게임] ST-G 게임필 2차 패스** — dodge 패턴/수집/아치 · sparkle 거동/2단팡 (5항목 = 각 1 PR·각 아이 판정). 착수 조건: ST-F 종결 또는 아이 지루함 반증. (M)
- [ ] **[마케팅] Marketing 감사 P2 잔여 배치** — 진실 = `docs/audits/2026-07-29-marketing-growth-audit.md` §D. (배치)
- [ ] **[이미지] 힌트 이미지 적합성 감사를 재개한다 (AI 메모리에서 승격)** — 2026-07-23 세션 한도로 중단. 부분 발견: adventure.explore.3.a 배경 틀림(HIGH)·magic 요정 색 불일치·nature goal.2 빨간모자. growth/friendship/family 미착수. (M)
- [ ] **[이미지] 캐릭터 초상 후속 3건 (AI 메모리에서 승격, 검증됨·비긴급)** — 커버=첫페이지지 초상 아님 · 죽은 hasPaid 경로 · 미리보기 mutation 취약 (PR#7 검수 시 발견). (S)

## ⏸️ DEFER (조건 성립 전 착수 금지 — 조건 없는 DEFER는 DROP이다)

- [ ] **Toss 라이브 전환 — 키 2개 교체만 남았다** — 조건: **가맹 심사 통과(라이브 키 수령)**. 테스트 키로 전 구간 배선·검증 완료(2026-07-31) → 전환은 **키 교체 + 프런트 재배포**가 전부다: ①Supabase 시크릿 `TOSS_SECRET_KEY`를 `live_sk_…`로 ②Vercel 환경변수 `VITE_TOSS_CLIENT_KEY`를 `live_ck_…`로 ③**프런트 재배포**(⚠️ `VITE_` 값은 빌드 시 번들에 박히므로 env만 바꾸면 반영 0 — 커밋 푸시나 Redeploy 필요) ④결제 1건 실측. ⚠️ **한쪽만 바꾸면 결제가 전부 402로 죽는다**(2026-07-31 실제 발생 — `docs/DEV-LESSONS.md` D3). mock 잔여 구멍(confirm이 소유권만 검증)은 키 주입 시 소멸. 🔴 **`TOSS_SECRET_KEY`만 먼저 넣으면 프로덕션 결제가 전부 402로 죽는다 — 2026-07-31 실제 발생·복구**(프론트 클라 키 부재 시 mock 경로가 paymentKey 없이 confirm을 부름). 서버 시크릿 + `VITE_TOSS_CLIENT_KEY`(Vercel) + 프론트 재배포를 **한 창에서** 하고 결제 1건 즉시 실측. 복구 = `supabase secrets unset TOSS_SECRET_KEY`. 사고·룰 = `docs/DEV-LESSONS.md` D3, 절차 = `docs/WORKFLOW.md` §8. 선배선(주문 원장·실검증·webhook)은 배포·실측 완료(#566). `[확인법]` `grep -n "payments/confirm" supabase/functions/confirm-payment/index.ts` 실호출 존재(완료).
- [ ] **리퍼럴 "친구 결제 완주 시 무료 1권"** — 조건: Toss 라이브. 보상 트리거 = 결제 완주(가입·무료 아님) + 자기추천·중복계정 dedupe 필수. 성장 주 레버(가격 인하 아님).
- [ ] **런칭프로모 6,900 기간한정** — 조건: Toss 라이브. 만료 카운터 노출 필수(영구 저가 굳음 방지). 상시 얼리버드 4,900 폐기.
- [ ] **F11 오퍼** — 조건: Toss 라이브.
- [ ] **F4 Q1 카드 책 반영 비일관** — 조건: 편집장이 "Q1=챗 워밍업, 책 미반영" 결정(문서화 = `companionBook.ts`)을 뒤집을 때. 쟁점은 adventure만 4/4인 비일관.
- [ ] **STT 음성 답변** — 조건: Voice V2 착수 + 유아 발음 인식률 검증 통과.
- [ ] **TTS 문장 타임스탬프 → 하이라이트 실동기** — 조건: Voice V2 (Decision C defer).
- [ ] **동화책 20p 심화 + quality agent** — 조건: 전환 데이터 확보 후 재평가 (Phase 2 이후 결정 유지).
- [ ] **littletale-evals 48권 전수 확장** — 조건: full-book judge 파킹 해제 결정. 현 3케이스 + 채점자 신뢰도 대조 잔여. `[확인법]` `wc -l littletale-evals/evals/cases.jsonl`.
- [ ] **무료이탈 원가 재설계 (4장 전제)** — 조건: 실전환 데이터 확보. 🔒 무료 장수 되돌리기 금지(4장 확정 결정 — 아카이브 참조). 여지 = 초상 스타일 1종화·지연 생성·이미지 단가.
- [ ] **미전환 무료 자산 수명주기(N일 후 삭제)** — 조건: 스토리지 증가 실측이 경보 수준 도달. 유료 책장 영구 약속은 유지.
- [ ] **카카오 3B-2** — 조건: 비즈심사 통과.
- [ ] **프롬프트 몰입도 최적화** — 조건: 카카오 후 (메모리 `post-kakao-roadmap`).
- [ ] **UI 잔여 화면 개편 (캐릭터/StoryStudio/Preview)** — 조건: 카카오 후. 파운데이션·랜딩·토큰은 머지됨. 세부 폴리시 개별 착수 금지(개편에서 일괄 — 세부 목록은 아카이브 원문). 소형 폰(<768) 가로 스프레드·`ChatSoundNotice`/`PersonaPicker` 오버플로 의심 2건은 재현 시에만.
- [ ] **카드↔게임 배경 화풍 격차 근본 해결** — 조건: Phase4 파문 라이브 후에도 격차 체감(아이/편집장 판정). 방향 = 게임 풀배경 13종을 카드 계열로 재생성.
- [ ] **앵커 충돌 가드 (동물 부위 중복)** — 조건: 커스텀 설명 경유 재현 1건 실증(프리셋 경로 노출 작음). 재현법 = 동물 프리셋 + 귀 언급 커스텀 설명 1권 렌더.
- [ ] **다중 조연 2명+ (helper·helpee 외 3번째)** — 조건: 🟣 QA 3건(NEXT 8) 종결. 4참조 희석 리스크 미검증.
- [ ] **C3.5 world 이미지 앵커** — 조건: 세계관 시각 불일치 실증(텍스트 world 블록은 이미 프롬프트 방출 중).
- [ ] **remediation-plan W3·W5 잔여 (에러추적·shadow 안전검증기·per-user 신원)** — 조건: 다음 보안/관측 배치 착수 시 계획서 재대조. 진실 = `docs/audits/2026-07-26-remediation-plan.md`. ⚠️ 이 계획서는 이번 감사 전까지 BACKLOG에 포인터가 없던 고아였다.
- [ ] **StoryMemory M4~M6 (이야기 기억판 확장, AI 메모리에서 승격)** — 조건: R1(힌트 콜백) 라이브 성과 확인 후 재개 결정. M1~M3 토대·R1-A는 라이브, B(질문 콜백)는 발달 충돌로 접음(재론 금지).
