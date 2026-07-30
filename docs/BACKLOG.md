# BACKLOG — 남은 작업 (단일 소스)

> **유입 규칙 (Definition of Ready)** — 못 채우면 여기 못 들어온다: ① 제목 = `[영역] …동사` 한 문장(≤60자) ② `[확인법]` 1개(비개발자 10초 대조) ③ 크기 S/M/L(XL은 계획서 파일로 분리) ④ 중복 grep 1회 ⑤ **진행 서사 금지** — "~했다/머지됨"은 `docs/history/sprint-log/README.md` 규칙대로 조각 파일 1개로.
> **상한**: NOW 5 · NEXT 15 · LATER 30 — LATER 초과 시 신규 1 = 기존 1 DROP. **[x] 잔존 금지** — 닫으면 즉시 삭제 + `docs/history/sprint-log/` 조각 파일 1개(PR 링크 필수).
> **리듬**: 주 1회 NOW 재설정 · 월 1회 NEXT 검토 · 분기 1회 전수 판정(각 항목 확인법 전수 실행).
> **계층**: 감사·이니셔티브 서브태스크의 진실 = 계획서 파일. 여기엔 **포인터 1행 + 다음 배치**만.
> 마지막 전수 판정: **2026-07-30** — `docs/audits/2026-07-30-backlog.md`(61항목 전수 · 좀비 14 닫음 · DROP 4). 닫힌 항목·지식 = `docs/history/BACKLOG-ARCHIVE-2026-07-30.md`.

## 🧭 이니셔티브 현황 (컨텍스트 복원용)

| 이니셔티브 | 상태 | 진실 |
|---|---|---|
| sprout 신뢰성 P0 거버넌스 / P1 책 신뢰성 | 완료 (사람 게이트 통과 2026-07-30) | `docs/superpowers/specs/2026-07-09-sprout-reliability-layered-roadmap.md` |
| P2 이미지 일관성 (SceneSpec) | 진행 — 잔여 = NEXT 8 | 동 spec + `2026-07-17-scene-spec-image-pipeline-design.md` |
| P3 strong 확장 | ❌ 폐기 (ADR-0018 — 재개 없음) | `docs/decisions/0018-strong-retired-sprout-unified.md` |
| 보안 remediation 1~10단계 | 1~8 완료 · 잔여 = NOW 2·NEXT 4 | `docs/audits/2026-07-28-security-remediation-plan.md` |
| Experience Audit S1~S20 | S1~S20(배치1·2) 완료·머지 · 잔여 = 배치3(모바일 스와이프 넘김 — 무료 구간 허용+경계 페이월 설계 선행) | `docs/audits/2026-07-26-experience-audit-plan.md` |
| Marketing 감사 F1~F13·P1·P2 | P0·F 대부분 완료 · 잔여 = DEFER(F9·F11)·LATER(P2) | `docs/audits/2026-07-29-marketing-growth-audit.md` |
| 게임 8종→24슬롯 | 코드 완료 · 아이 판정 통과(2026-07-30) · 잔여 = NEXT 9 | `docs/superpowers/specs/2026-07-20-game-8-roster.md` |
| 감사킷 P0 (privacy·monetization·analytics) | 11건 중 2건 닫힘 · 잔여 9 = NOW 2 + 계획서 배치 3~6 | `docs/audits/2026-07-31-audit-p0-plan.md` |

## 🔥 NOW (≤5 — 이번 주, 담당 명시)

- [ ] **[품질] 질문 워크북 잔여 2테마(friendship·nature)를 편집장이 검수한다** (사용자=엑셀 편집 **진행 중** / AI=apply·배포·실측) — 잔여 테마 상충은 실측 종결(2026-07-30): v5 최종 반영 커밋 `fb45ed4f`의 팔레트 diff에 friendship·nature 블록 훅 0건(adventure·magic·family·growth만 반영 — 문서·메모리 양쪽 부분 오기였다). 검수본 = `~/dev/wonder-words-ai/workbooks-v6/friendship-v6.xlsx`·`nature-v6.xlsx`(현행 팔레트 재생성분 — 이전 워크북 편집 금지, friendship 7/24 위기 비트 재작성 포함). 편집 후 AI가 `apply_workbook.ts` 적용 + Edge 3종 재배포. Edge 3종 현행 배포·라이브 문구 대조는 완료 상태(SPRINT-LOG 2026-07-30). `[확인법]` friendship·nature apply 커밋 존재 + 라이브 카드 문구 1건 대조. (M)

- [ ] **[결제] 결제 flow 잔여 실측 2건을 사람이 확인한다** (사용자 몫 — AI 대행 불가) — **목표**: 자동 검증이 닿지 못한 마지막 구간을 사람 눈으로 닫는다. ①**승계 UI 왕복**: 시크릿 창에서 이야기를 만들다 결제 → 이미 가입한 이메일 입력 → 비밀번호 넣고 "이야기 옮기고 결제하기" → 결제 완료까지. API 왕복과 화면 렌더는 각각 실측했으나(#678·라이브) **둘을 이은 실사용은 미검증**이고 실제 돈이 걸린 구간이다. ②**슬롯 라이브 노출**: 결제 후 완성 전 상태에서 책장 완성 탭에 "결제 완료 · 그림을 만들고 있어요" 카드가 뜨는지(#681 — 하네스·유닛으로만 확인). ③**실기기 완성 화면 스크롤**(#677): 폰(iOS Safari·Android Chrome)에서 결제 완료 후 책 아래로 쓸어내려 "내 책장에서 보기/PDF/공유"가 보이고 눌리는지 + 스크롤 중 책이 안 흔들리는지 — 에뮬레이션은 주소창 **높이 변화**까지만 재현한다. ④**Toss 취소 왕복**(#671): 결제창에서 취소하고 돌아왔을 때 삽화가 **아까 그 그림 그대로**인지(재생성되면 실패 — DevTools Network `generate-images` 0건). 클라 키 없이는 그 코드 경로 자체가 안 돌아 AI 대행 불가. 함께: 테스트 잔여 계정 삭제(Authentication > Users에서 `lt-duptest-`·`lt-claim-target-` 검색). `[확인법]` 네 경로 각 1회 통과 보고. (S)
- [ ] **[결제] 인증 메일용 커스텀 SMTP 도입을 결정한다** (사용자 결정 / AI 배선) — **목표**: 이메일 기반 복구·알림을 설계에 넣을 수 있게. **실측 종결(2026-07-30)**: 비밀번호 재설정 메일은 **실제로 온다**. 그러나 Supabase 내장 메일러는 **시간당 2건**이고 공식적으로 프로덕션 비권장이라, 매직링크·복구 링크를 이메일에 의존하면 런칭 트래픽에서 즉시 죽는다. 커스텀 SMTP는 30건/시간부터 시작해 상향 가능. **이 결정 전까지 복구 수단은 화면 복구 코드뿐**이고, 게스트 체크아웃(ADR-0024 4종 세트)의 복구 항목이 막힌다. 함께 처리할 것 = 발신자명·템플릿 커스터마이징(현재 Supabase 기본값이라 브랜드 부재). `[확인법]` 대시보드 Auth > SMTP Settings에 커스텀 호스트 존재 + 재설정 메일 발신 주소가 littletale 도메인. (S)

- [ ] **[법률] 수집 최소성이 PIPA 22조의2 동의 의무를 면제하는지 확정한다** (사용자=변호사 문의 / AI=질문지 작성 완료) — **목표**: 이 제품 최대 단일 법적 리스크를 "미검증"에서 "판정됨"으로. 4~8세에게 **이름 1개만** 받고(사진·음성·나이 미수집, `child_profiles.age`는 마이그레이션으로 삭제됨) 법정대리인 동의·확인 절차가 **0건**인데, 처리방침이 그 부재를 스스로 기술하고 있다(`PrivacyPolicy.tsx:11`). ⚠️ **리드타임이 가장 길어 가장 먼저 던져야 한다** — 답을 기다리는 동안 나머지 P0는 진행된다. 무효 판정이면 무료 구간 구조(미인증 아동이 이름 입력 후 챗 10턴)를 재설계한다. 질문지 = `docs/audits/2026-07-31-audit-p0-plan.md` §3-1. `[확인법]` 판정 결과가 ADR 1건으로 기록됨. (S)
- [ ] **[감사] P0 확인 2건을 닫는다 (409 가드 · OpenAI 학습 옵트아웃)** (사용자 실행 / AI 명령 제공) — **목표**: 코드 0줄로 P0를 9→7로 줄인다. ①이중과금 가드(409 `already_paid`)가 라이브에서 한 번도 발동한 적 없다 — 정상 경로에선 결제 버튼이 안 떠 가드에 도달 불가라 **결제 완료 계정 JWT로 `create-payment-order`를 직접 호출**해야 한다. 라이브 키 전환 순간부터 같은 상황이 실제 이중 청구다. ②아이 이름이 OpenAI·Typecast로 실제 전송되는데 학습 미사용 계약 근거가 미확인(refs §8-7). `[확인법]` 409 응답 로그 1건 + 학습 비활성 캡처가 `docs/`에 존재. (S)

## ⏭️ NEXT (≤15 — 다음 2~4주, 정의 완료)

- [ ] **[전환] 페이월에 미리보기 1p 낭독 재생을 넣는다** — 게이트 본체 완료, 낭독만 잔여. 호칭 문구는 UI 전용(`src/lib/paywallCopy.ts`) — 책 본문 유입 금지. `[확인법]` `grep -cE "audio|play|낭독" src/components/PaywallGate.tsx` ≥1. (S)
- [ ] **[XP] 미리보기 넘김음·결제 완료 차임을 넣는다 (S5④ 잔여)** — 현재 미리보기 SFX는 scene-complete 1건뿐(`PreviewStory.tsx:625`), `sfxCore.ts`에 flip cue 0건. 뮤트 연동 필수. `[확인법]` flip cue grep ≥1 + 뮤트 시 발화 0. (S)
- [ ] **[결제] generate-tts에 결제 검증을 넣는다** — `verify_jwt=false` + payment 검증 0건 = 유료 음성 무단호출 가능. 무료 경계는 ADR-0019가 확정(무료 4장+표지 무검증). ⚠️ **순서가 이 작업의 본체다**: 프런트 TTS 호출부 4곳이 세션 JWT가 아니라 publishable key를 보내므로(`ReadAloudPlayer.tsx:17`·`useQuestionAudio.ts:51`·`q1VoicePrefetch.ts:39`·`useBubbleSequencer.ts:142`) 게이트를 먼저 켜면 **결제 고객 낭독이 402로 죽는다**. ①프런트 `buildEdgeHeaders` 전환 **완료(#675 — 페이지 낭독 1곳)** → ②세션 JWT 도달률 관측(열린 탭·캐시 번들 soak) → ③게이트. 게이트 판정은 `requiresPaidGate` **재사용**(직접 `> 4` 비교 금지 — `pageNumber:"preview"`가 스키마상 허용이라 우회된다). 오염 축은 별건으로 닫힘(ADR-0025). 이 항목은 **예산 소진을 막지 못한다**(공격자가 무료 구간으로 미스 유지 가능 — per-user 축이 답). **성공기준**: 무료 구간·질문 TTS 영향 0 · 5장 이상 미결제 402 · 남의 JWT로 남의 paid 책 402. `[확인법]` 미결제 curl로 5장째 낭독 402 + `pageNumber:"preview"`·`"7x"` 우회 불가. (M)
- [ ] **[데이터] in-progress row 공유 결함과 UNIQUE 레이스를 한 설계로 고친다** — `storyPersistence.ts:32`가 최신 in-progress row를 무조건 재사용 → 여러 로컬 이야기가 한 DB row를 가리킴(A 삭제 시 B 소멸 — ADR-0012 §2의 근본 원인) + in-progress UNIQUE 제약 0(TOCTOU 중복 생성). ⚠️ **노출 확대**: NEXT 1(책장 DB 이어하기)이 타기기 동시 이어쓰기를 실사용으로 초대 — last-write-wins 덮어쓰기 리스크가 커졌다(채택 재개는 dbStoryIdRef 고정으로 완화, 근본은 여기서). 후보 = 새 이야기 시작 시 이전 row 상태 전이 or 기록별 row 분리. `[확인법]` 이전 row 닫는 전이 코드 존재 + `grep -rin UNIQUE supabase/migrations/` ≥1. (L)
- [ ] **[데이터] story-tts 삭제 GC 엣지를 만든다** — 클라 권한으로 도달 불가(`deferredToServer`는 수집·로깅까지만, 소비 엣지 0). 🚫 같은 버킷 `q9/` 전역 캐시 삭제 절대 금지(씨딩 코퍼스 1372건 — 아카이브 참조). `[확인법]` `ls supabase/functions/ | grep -i purge` 1건 + 삭제 실측. (M)
- [ ] **[안전] 콘텐츠 안전성 judge를 테마당 1회 돌린다 (6테마)** — 키워드 스캔은 통과했으나 문맥 위험은 못 잡음. 기준(P15)은 `companion-copy-review` 스킬에 반영 완료 — 실행만 잔여(시트 8경로×6테마 ≈480턴: 위험 모방·열·낙하·섭취·동물 취급·정서·낯선 사람). `[확인법]` 테마별 judge 리포트 6건. (L)
- [ ] **[이미지] 🟣 실플레이 QA 3건을 측정부터 재개한다** — ⓑ helpee 초상 실패가 조용한 null 폴백(`PreviewStory.tsx:980`) ⓒ 포즈 드리프트 라이브 재검증 0 · 하얀 엣지(크롭 가드 미커버 케이스) · 그림 속 글자(LLM 경로 — `sceneSafe` 소비가 저작 경로 1파일뿐). 측정 하네스 재사용(`scripts/poc_side_char_consistency.ts` 등), 픽스는 별도 브랜치. `[확인법]` 측정 리포트 존재. (M)
- [ ] **[이미지] uncast 생물 helpee 승격 2차 — 젤리곰·요정 교차·nature 위기 생물** — 1차(adventure 토끼 4 + family 댕댕이·무당벌레)는 팔레트 helpee 배정으로 완료(pages는 전 답변 분기 합집합으로 실측 — 단일 경로 실측은 mid 분기 등장을 놓친다). 잔여: ①magic s3A 젤리곰 — **goal.3이 s2B(반짝 연못 문)와 공유**라 helpee를 붙이면 연못 에피소드까지 오염(2026-07-30 실측, GOAL_PAIR_INDEX 부재로 회전 매핑) → goal 분리(신규 goal + magic GOAL_PAIR_INDEX 명시) 설계 필요, 표정도 override 필요 ②magic 요정/아기별 교차 등장 — helpee 슬롯이 goal당 1개라 구조 한계(어미 새·엄마 부엉이 동일) ③미러 회수 카메오(nature 형제 분기 p18 등) 잔여 uncast — 드리프트 관측 시 별도 건. `[확인법]` 대상 에피소드 dry-run cast 등장 + 실렌더 육안. (M)
- [ ] **[결제] Toss 선배선 후속 3건 + 이중과금 가드 실경로 검증을 닫는다** — 후속 3건 = 퍼널 언더카운트 엣지 · webhook failed 복구 사각 · webhook 레이트리밋 (PR#566 검수 잔여).
  **추가(2026-07-31): 이중과금 가드(409 `already_paid`)가 라이브에서 한 번도 발동하지 않았다.** 편집장이 이미 산 책을 열어 봤으나 **결제 버튼 자체가 안 뜬다** — DB 로드가 `hasPaidDigital`을 세팅하므로 정상 경로에선 가드에 도달할 수 없다(즉 평상시엔 안전하다는 뜻이기도 하다). 가드는 "화면 상태가 꼬였을 때"의 안전망인데 그 꼬인 상태를 UI로 재현할 방법이 없었다. **라이브 키 전환 전에는 반드시 검증한다** — 그때부터 같은 상황이 실제 이중 청구다. **검증 방법(UI로는 불가)**: 결제 완료 계정의 JWT로 `create-payment-order`를 직접 호출 → 409 + `storyId` 응답 확인. `[확인법]` PR#566 본문 후속 3건 대조 + 409 응답 로그 1건. (M)
- [ ] **[정리] 미머지 잔존 브랜치 70개를 판정한다** (사용자 판정 / AI 실행) — 머지분 491개는 삭제 완료(→0)하고 재발은 `delete_branch_on_merge`+push hook이 막는다(DEV-LESSONS M1). **남은 것 = main에 없는 커밋을 담은 70개** — 삭제하면 그 작업이 사라지므로 일괄 금지. 분류 실측: **PR 없는 실험 14** · **PR MERGED인데 커밋 잔존 56**(고아 화석 — 대부분 revert·중복이나 `docs/scene-spec-design`처럼 유실 후보 포함). **성공기준**: 56개 중 main에 없는 커밋이 "살릴 가치 있음"으로 판정된 것은 cherry-pick 복구, 나머지는 삭제 → 미머지 잔존 ≤10. `[확인법]` `git branch -r --no-merged origin/main | wc -l` ≤10. (M)
- [ ] **[XP] Experience S20 배치3(모바일 스와이프 넘김)을 착수한다** — S9~S20 배치1·2는 종결(실행 기록 = `docs/history/sprint-log/2026-07-31-experience-audit-s9-s22.md`). **선행 조건**: 스와이프 넘김은 무료 구간에서 어디까지 넘길 수 있는지(경계 페이월)를 먼저 정해야 한다 — 설계 없이 붙이면 아이가 유료 페이지로 밀고 들어간다. **성공기준**: 무료 구간 스와이프 가능 + 경계에서 페이월 시트, 유료 페이지 선행 노출 0. 서브태스크 진실 = `docs/audits/2026-07-26-experience-audit-plan.md`. (M)
- [ ] **[XP] 초상 탭-공개를 아이가 알아보는지 확인한다 (사람 게이트 — 어른 판정은 통과)** — ADR-0022로 "시스템이 알리지 않고 아이가 연다"를 택했다. **편집장 실사용 판정은 통과(2026-07-31)** — 디자인 재론은 닫는다. **여전히 미검증인 것 = 4~8세가 어포던스를 "누를 수 있다"로 읽는가.** ⚠️ 어른이 알아보는 것과 아이가 알아보는 것은 다른 질문이다 — 어른 승인을 아이 게이트 통과로 적지 않는다. 어포던스는 링 펄스 + **도착 후광**(첫 6초)이다. 게임식 손가락 튜토리얼도 붙여 봤으나 편집장 판정으로 제거(2026-07-31) — 재도입 시 말풍선 침범·모션 4중 문제를 먼저 풀어야 한다(AvatarPortrait.tsx 주석). **확인은 여전히 실아동 관찰뿐**이다. 못 읽으면 초상은 영원히 안 열리는데 **조용한 실패라 로그에도 안 남는다**. **성공기준**: 실아동 관찰에서 안내 없이 탭 발생 · 실패 시 폴백 A(다음 장면 경계에서 무대 등장)로 전환. `[확인법]` 아이 관찰 기록 1건. (S)
- [ ] **[정리] 8/1 Actions 리셋 후 CI·deploy-reminder 재가동을 확인한다** — **목표**: 원격 안전망(CI 하드게이트 + 마이그레이션 리마인더) 복구 — 지금은 러너 미배정으로 전면 다운이고 로컬 `npm run verify`가 유일 게이트다. **성공기준**: `gh run list --limit 3` 전부 conclusion=success + 러너 배정 확인(`jobs[0].runner_name` 비어 있지 않음). 사용자 결정 = 한도 상향 없이 리셋 대기(2026-07-30). 러너 미배정 판별법 = job의 `steps` 0개·`runner_name` 빈값(코드 실패와 구분). AIW 후속 3건(커널 교체·플러그인 제거·hook 패치)은 실행 완료 — `docs/audits/2026-07-30-ai-workflow.md` §후속 실행 기록. (S)
- [ ] **[정리] Cursor 사용 여부를 확정하고 지시 자산을 정합화한다** (사용자 확답 1줄) — **목표**: 커널 작업 원칙 1이 Cursor Agent에 역할을 배정하는데 리포에 Cursor 규칙 파일이 0개 = Cursor 세션은 무규칙으로 돈다(절대룰을 모른다). **성공기준**: 쓴다면 `AGENTS.md` 1장(커널 요약+절대룰 9개) 신설 후 Cursor에서 로드 확인 · 안 쓴다면 커널 작업 원칙 1에서 Cursor 배정 삭제. 근거 = `docs/audits/2026-07-30-ai-workflow.md` §A 도구별 커버리지 구멍(현 판정 "미사용 추정"). `[확인법]` `ls AGENTS.md .cursorrules .cursor 2>/dev/null` 결과가 결정과 일치. (S)

- [ ] **[접근성] `variant="default"` 버튼 대비를 AA(4.5:1)로 올린다** — **목표**: 기본 버튼이 앱 어디서 쓰이든 글자가 읽힌다. **근거(실측 2026-07-31)**: `--primary`(hsl 12 80% 62%) 위에 `--primary-foreground`(순백)이라 대비 **3.0:1** — 16px semibold는 large text가 아니라 4.5:1이 필요하다. 서베이 제출 버튼은 `text-hero-ink`로 덮어 4.86:1로 개별 해소했으나(PR#623) **토큰 자체는 그대로**라 나머지 호출부는 미달이다. **성공기준**: `default` 호출부 전수에서 대비 ≥4.5 · hero/cute 등 다른 variant 회귀 0. 후보 = `--primary-foreground`를 짙은 잉크로 바꾸거나 `--primary` 명도를 낮춤(브랜드 색 변경이라 편집장 판정 필요). `[확인법]` 브라우저에서 `default` 버튼 하나의 계산된 색으로 대비 계산 ≥4.5. (M)

## 🧊 LATER (≤30 — 할 의사 있음, 런칭 후/정의 미완)

- [ ] **[품질] companion 챗 카피 후속** — Q9 질문 꼬리 다양화 · `seed_tts_corpus` 씨딩 단위(문장) vs 런타임 키(버블) 불일치 확인. (*Chat 열 미반영 리스크는 스냅샷 가드가 완화 중.) (S)
- [ ] **[품질] sprout 북 폴리시 P2~P4** — 이미지 대사스트립·legacy 경계·자가치유 게이팅·존댓말 가드·호칭/premise/축하 디테일. (M)
- [ ] **[품질] choice-consistency 전수 감사 + 자동 게이트** — 6테마 96 crisisSingle 중 ~12개만 대조됨. 로컬조립 경로가 postProcessor 검증을 안 거침 → 게이트 후보 = goal×해결책 렌더 후 미선택 오브젝트 언급 검사. (L)
- [ ] **[정리] async 프리뷰 후속 2건** — page2 imagePrompt 11자 · childName 누수가드 배선 회귀테스트 부재. (**이미지 재시도 dedup은 PR#654로 분리·해소** — 페이지 단위 in-flight 가드를 3층이 공유. 잔여 관찰 = 배포 후 콘솔 `[preview-img-diag] page N skip` 로그로 중복 미발생 확인.) ⚠️ 별건으로 남은 위험: `subj:img:{storyId}` 버킷이 **만료 없음** → 재시도 폭주로 60 소진 시 그 책 영구 429(운영자 수동 복구뿐). 일 단위화는 청구 천장 약화 트레이드오프라 별도 결정 필요. 실측 = `SELECT bucket,count FROM tts_usage WHERE bucket LIKE 'subj:img:%'`(기대치 무료4·유료20 초과분 = 재시도량). (M)
- [ ] **[정리] 익명 데이터 lifecycle 정리 잡을 만든다** — 정리 루틴 0건인데 무료 4장 이미지 조기 저장(PR#647)으로 적재가 가속된다. **성공기준**: 방치 익명(결제 0 + 최종 접속 30일 초과)의 stories·storage 삭제 · 결제 이력 있는 유저는 절대 미포함. ⚠️ **삭제 순서 계약**: storage 파일 목록화 → 파일 삭제 → DB 삭제(auth.users→stories는 CASCADE지만 **storage는 cascade 없음** — 역순이면 경로를 잃어 영구 고아). `[확인법]` 잡 실행 후 고아 객체 수 감소 확인. (M)
- [ ] **[정리] 기능 flag 6개 정리** — B등급(`VITE_COMPANION_CHAT`·`COMPANION_CHAT`): 🔴 true 고정 금지, `storyLevel==='sprout'` 조건 재작성 필수(OFF 분기 183줄이 strong 경로와 공유). C등급 4종: 프로덕션 secret 실값 실측 선행. `import.meta.env` 가드 없는 2파일 동시 해소. (M)
- [ ] **[정리] 페이지 레벨 결제 상태 전이에 테스트를 붙인다 (패널 경계는 완료)** — 인프라와 **패널 경계 3전이**(미결제 노출·결제 후 잔재 0·삽화 실패 시 가짜 미생성)는 `PaywallGate.test.tsx`로 고정됐다(돌연변이 3종 검출 확인). **남은 것 = `PreviewStory` 페이지 레벨** — `hasPaidDigital` 상태가 실제로 잠금을 풀고 배달을 트리거하는 전이는 여전히 커버리지 0이다. S2 사고가 난 층이 여기다. **선행 장애물**: `PreviewStory`는 2700줄 + supabase·router·sessionStorage 의존이라 그대로는 렌더 불가 — 상태 전이부를 훅/순수함수로 추출하거나 의존을 주입 가능하게 만드는 리팩터가 먼저다(그 리팩터 자체가 위험하므로 별도 판단). **성공기준**: 미결제→잠김 · `hasPaid` 세팅→해금+배달 호출 · 배달 실패→재시도 UI, 3전이가 테스트로 고정되고 각각 돌연변이로 검출된다. `[확인법]` `PreviewStory` 상태 전이를 다루는 테스트 파일 1건 존재. (L)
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

- [ ] **[결제] 승계 후속 — storage 이관과 삭제 계획 확장** — 인라인 승계(#678)는 `child_profile_id`만 옮기고 **파일은 옛 익명 uid 경로에 남긴다**(지우면 결제 직전 `backupPagesBeforeCheckout`이 옛 URL을 다시 써넣어 유료 책 앞 4장·표지가 404 — 설계검토 위험 1). 지금은 `claimed_from_user_id`에 옛 소유자만 기록해 둔 상태다. 잔여 = ①`buildStoryDeletionPlan`이 **두 프리픽스**를 계산하도록 확장(현재 1개라 승계된 책의 옛 파일이 삭제 계획 밖 = ADR-0012 "삭제됐다고 말하며 남는다") ②선택적으로 service role 복사. `[확인법]` 승계된 story 삭제 시 옛 프리픽스 객체도 0이 되는지. (M)
- [ ] **[결제] 결제 flow P2 묶음 6건** — 감사 §B P2. 회원 탈퇴 기능 0건(처리방침이 "준비 중"이라 자인) · `PaymentSuccess` confirm 실패 화면에 **탈출구 없음**(재시도 버튼 외 링크 0) · Toss 성공 경로엔 축하 연출·차임·토스트가 없음(mock 분기에만 존재) · `pending`/`failed` 주문 무제한 누적(정리 루틴 없음) · `PaymentFail`이 원장을 취소로 전이시키지 않음 · `storyInProgress` 데드 리드. 진실 = `docs/audits/2026-07-30-payment-account-flow.md` §B P2. (M)
- [ ] **[데이터] `character-portraits` 영구 고아를 회수한다** — 조연 초상은 `crypto.randomUUID()`로 경로를 만들어 **어디에도 기록되지 않는다**(`helperPortrait.ts`). 스토리 삭제로도 계정 삭제로도 안 지워지고, 삭제 계획이 이를 자인한다(`storyDeletionPlan.ts:13-16`). 자동 정리 루틴 0건과 겹쳐 무기한 누적된다(감사 §B P1-3·P1-4). 선행 = 경로를 story에 기록하거나 GC 배치 설계. `[확인법]` 스토리 삭제 후 그 캐릭터 초상 객체 0. (M)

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
- [ ] **가입 벽 위치를 데이터로 결정한다** — 조건: 퍼널 3단계(`paywall_shown`/`account_created`/`payment_started`)에 **판단 가능한 표본**이 쌓일 것. 계측은 라이브(#649)이고 실사용 발화까지 확인됐다. ⚠️ 카운터는 **일자×단계 합계**지 유니크 유저가 아니다 — 비율의 **추세**로 읽는다. 전환 영향은 **방향조차 불확실**하므로(마찰↓ vs "영구 보관" 신뢰 신호↓) 추정으로 정하지 않는다. 진실 = `docs/audits/2026-07-30-payment-account-flow.md` §D·§E.
- [ ] **게스트 체크아웃(계정 없이 결제) A/B** — 조건: **①커스텀 SMTP 선행**(복구 수단 없이는 4종 세트가 성립하지 않는다 — 내장 메일러 2건/시간) **②퍼널 데이터 확보 ③4종 세트 동반**(ADR-0024 — 결제후 계정완성·복구수단·승계RPC·ParentalGate 배선). 승계는 #678로 **이미 있다**(재사용 가능). 백엔드는 이미 지원한다(Edge에 `is_anonymous` 검사 0건, Toss `customerKey: ANONYMOUS`) — 막는 건 프런트 분기 한 줄(`PreviewStory.tsx:1210`). 🔴 **부분 도입 금지** — 코드는 flag로 롤백되지만 이메일 없는 유료 계정은 one-way(세션 유실 = 산 책 영구 상실, 복구 수단 0). 채택 시 처리방침 제2조·제8조 개정 필요하며 **CI 가드가 이 변경을 못 잡는다**(수집 항목이 늘지 않아서). 전환 방향조차 불확실 — 마찰↓ vs "영구 보관" 신뢰 신호↓.
- [ ] **카카오 3B-2** — 조건: 비즈심사 통과. (열리면 게스트 체크아웃의 CS 위험이 크게 준다 — 복구 수단이 생긴다.)
- [ ] **프롬프트 몰입도 최적화** — 조건: 카카오 후 (메모리 `post-kakao-roadmap`).
- [ ] **UI 잔여 화면 개편 (캐릭터/StoryStudio/Preview)** — 조건: 카카오 후. 파운데이션·랜딩·토큰은 머지됨. 세부 폴리시 개별 착수 금지(개편에서 일괄 — 세부 목록은 아카이브 원문). 소형 폰(<768) 가로 스프레드·`ChatSoundNotice`/`PersonaPicker` 오버플로 의심 2건은 재현 시에만.
- [ ] **카드↔게임 배경 화풍 격차 근본 해결** — 조건: Phase4 파문 라이브 후에도 격차 체감(아이/편집장 판정). 방향 = 게임 풀배경 13종을 카드 계열로 재생성.
- [ ] **앵커 충돌 가드 (동물 부위 중복)** — 조건: 커스텀 설명 경유 재현 1건 실증(프리셋 경로 노출 작음). 재현법 = 동물 프리셋 + 귀 언급 커스텀 설명 1권 렌더.
- [ ] **다중 조연 2명+ (helper·helpee 외 3번째)** — 조건: 🟣 QA 3건(NEXT 8) 종결. 4참조 희석 리스크 미검증.
- [ ] **C3.5 world 이미지 앵커** — 조건: 세계관 시각 불일치 실증(텍스트 world 블록은 이미 프롬프트 방출 중).
- [ ] **remediation-plan W3·W5 잔여 (에러추적·shadow 안전검증기·per-user 신원)** — 조건: 다음 보안/관측 배치 착수 시 계획서 재대조. 진실 = `docs/audits/2026-07-26-remediation-plan.md`. ⚠️ 이 계획서는 이번 감사 전까지 BACKLOG에 포인터가 없던 고아였다.
- [ ] **StoryMemory M4~M6 (이야기 기억판 확장, AI 메모리에서 승격)** — 조건: R1(힌트 콜백) 라이브 성과 확인 후 재개 결정. M1~M3 토대·R1-A는 라이브, B(질문 콜백)는 발달 충돌로 접음(재론 금지).
