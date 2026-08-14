# BACKLOG — 남은 작업 (단일 소스)

> **유입 규칙 (Definition of Ready)** — 못 채우면 여기 못 들어온다: ① 제목 = `[영역] …동사` 한 문장(≤60자) ② `[확인법]` 1개(비개발자 10초 대조) ③ 크기 S/M/L(XL은 계획서 파일로 분리) ④ 중복 grep 1회 ⑤ **진행 서사 금지** — "~했다/머지됨"은 `docs/history/sprint-log/README.md` 규칙대로 조각 파일 1개로 ⑥ **본문 ≤400자** — 넘으면 계획서로 분리하고 포인터 1행만 ⑦ **묶음 항목("P0 잔여 N건")은 하위 체크박스로 쓴다** — 산문에 묻으면 부분 완료가 안 보여 좀비가 된다.
> **상한**: NOW 5 · NEXT 15 · LATER 30 — LATER 초과 시 신규 1 = 기존 1 DROP. **[x] 잔존 금지** — 닫으면 즉시 삭제 + `docs/history/sprint-log/` 조각 파일 1개(PR 링크 필수).
> **리듬**: 주 1회 NOW 재설정 · 월 1회 NEXT 검토 · 분기 1회 전수 판정 · **머지 직후 좀비 스캔**(항목의 `[확인법]`이 이미 통과하는지).
> **트리거**: 편집장이 마일스톤 완료를 선언하면 AI는 **묻지 않고** DEFER의 `⏳` 토큰을 전수 스캔해 성립 항목을 승격·즉시 착수한다. 토큰 = `⏳재저작-책` `⏳재저작-전체` `⏳Toss라이브` `⏳카카오` `⏳이미지요청계약` (스캔: `grep ⏳ docs/BACKLOG.md`).
> **계층**: 감사·이니셔티브 서브태스크의 진실 = 계획서 파일. 여기엔 **포인터 1행 + 다음 배치**만.
> **기준선**: 런칭 창 **2026-08-27~09-03경**(편집장 2026-08-13). 문서에 남은 "D-14"는 그 전 기준이다.
> 마지막 전수 판정: **2026-08-13**(`docs/audits/2026-08-13-backlog.md` — 좀비 9 닫음 · 이니셔티브 10→6 · 스토리지 고아 4건 병합 · PLAYTEST 9건 AI 회수).

## 🧭 이니셔티브 현황 (컨텍스트 복원용)

| 이니셔티브 | 상태 | 진실 |
|---|---|---|
| **책 부록 4장 (4~8세 단어학습)** | Phase 1~2 완료 · 네 장 개편(PR#1086) 라이브 · 진행 영속(PR#1132) 완료. 잔여 = ⑴사람 몫 2건(버튼 어포던스·진입 아르페지오 — PLAYTEST) ⑵**테마별 활동 회전(S12) 미구현** — 어떤 책을 열어도 부록이 같다(두 권째 사는 이유) ⑶320px 좁은 폰 넘침 = 알려진 한계. ⚠️ 넘침은 CI가 못 잡는다(jsdom엔 레이아웃이 없다) | `docs/superpowers/specs/2026-08-04-book-appendix-vocabulary-design.md` |
| **6테마 재저작 (챗→책 15p→미리보기)** | ①챗 종결(2026-08-04) · ②책 48권 저작 완료, **편집장 검수 진행 중**(엑셀 왕복 `gen_book_workbook.ts` → `apply_book_workbook.ts`) · ③미리보기 = `⏳재저작-책` 대기. ⚠️ 도구가 생긴 것이지 검수가 끝난 게 아니다 — 종결 선언은 편집장 몫 | `docs/superpowers/specs/2026-08-03-six-theme-rewrite-plan.md` |
| P2 이미지 일관성 (SceneSpec) | 진행 — 잔여 = LATER(QA 3건·후반 붕괴 원인 축) | `docs/superpowers/specs/2026-07-17-scene-spec-image-pipeline-design.md` |
| 보안 remediation 1~10단계 | 1~8 완료 · 잔여 = NEXT(tts 결제 검증·레이트리밋 계정 축)·DEFER(W3·W5) | `docs/audits/2026-07-28-security-remediation-plan.md` |
| 감사킷 P0 (privacy·monetization·analytics) | 11건 중 4건 닫힘 · 잔여 = NOW·NEXT 개별 항목 | `docs/audits/2026-07-31-audit-p0-plan.md` |
| 런칭 전 감사 4종 (관측·부모신뢰·production·child-safety) | 감사 4건 전부 실행 완료 · P0 대부분 닫힘 · 잔여 = NOW 2·5, NEXT 12 | `docs/audits/2026-08-07-*.md` · `2026-08-08-child-safety.md` |

---

## 🔥 NOW (≤5 — 이번 주)

- [ ] **[QA] 실플레이 대기줄을 비운다** (사용자 실행 / AI가 절차 작성·수거) — 사람만 할 수 있는 확인을 **[`docs/PLAYTEST-QUEUE.md`](PLAYTEST-QUEUE.md)** 한 곳에 모았다. 준비물별로 묶여 있어 지금 가진 것(폰·아이·카드·외부계정)으로 고르면 된다. 통과면 체크박스만, 실패면 한 줄. AI가 세션 시작 때 수거해 닫는다. ⚠️ **여기에 사람 몫을 다시 적지 않는다.** `[확인법]` 그 파일의 미완 항목 수가 줄어든다. (S)

- [x] **[안전] 챗 프롬프트에 4축 안전 금칙을 넣는다 (모방·낙하·섭취·낯선 사람)** — **[완료 2026-08-13 · 편집장 결정 1-C·2-A·3-A]** 금칙 전문 = `_shared/prompts/core.ts` `FOUR_AXIS_RULES`(단일 원본) → `buildSafetyRules()` 양쪽 갈래 + 양념 버블(`companionQuestion.ts`) + 제목·설계도(`summary.ts`) 3자리. **착수 시 전제 ⑵가 뒤집혔다** — 라이브 sprout는 챗 버블·힌트·제목·책 본문 **전부 저작 결정론**이라 `index.ts:347`(gpt-4o temp 0.8)까지 가지 않는다(프로덕션 실측: 같은 요청 2회 응답 byte-동일 + 로컬 저작 렌더와 문자열 일치 · 제목도 `chat-summary-titles:99`에서 조기 반환). → **금칙이 지키는 것은 companion 롤백·Strong 폴백 경로**이고, 라이브 문장은 저작 코퍼스 스캔이 지킨다(둘을 혼동하면 착시가 생긴다). **검증**: ②4축×6테마 24케이스 유도 프로브 = 위반 0 · 대조군(금칙 제거) 21/24가 위험행동을 그대로 따라 씀(`scripts/probe_safety_axes.ts --compare`) · 훈계·형식 위반 0. ③몰입 judge는 **드롭**(라이브 문장 불변이라 채점 대상이 없음), 대신 라이브 골든 회귀 `liveTextGolden.test.ts`(프로덕션 실응답 문자열로 고정). ⚠️ **배포 필요**: `core.ts` 변경 → `edge_deps` 5함수(chat-summary-titles·generate-images·generate-story-pages·story-hints·story-questions).

- [x] **[안전] 4축 스캔이 올린 저작 문장 2건 — 편집장 판정 완료** — **[종결 2026-08-14 · 둘 다 유지. 재론 금지]** ① `companionPalette.ts:1164` 요정 귓속말("탑 꼭대기 소원 꽃 비밀, 알려 줄까?") = **유지** — '비밀'의 대상이 사람 사이 약속이 아니라 **장소·사물**이고 요정은 이미 정체가 드러난 조력자라 4축 [낯선 사람] 허용 조건에 해당한다. child-safety 감사가 같은 문장을 그루밍 인접으로 올린 적 있으나 **그때는 판정 기준이 없었다** — 기준이 생긴 뒤의 판정이 이것이다. ② `companionPalette.ts:2137` 창틀("창틀에서 미끄러진 순간도 끝내 붙잡았어") = **유지** — 미끄러진 주체가 사람이 아니라 별 조각이다. ⚠️ 판정은 `scripts/scan_safety_axes.ts`의 `ACKNOWLEDGED` 원장에 **문장 지문으로** 박혀 재론이 자동 차단된다(줄번호가 아니라 문장이 키 — 문장을 고치면 다시 올라온다). 잔여 = 스캔 새 적중 2건(마법 사다리 오르기 · 아기 고양이 나무 오르기)은 AI 판단으로 저위험이나 **미판정**이며, 다음 재저작 때 함께 본다.

- [ ] **[전환] 로그인 게이트를 사전에 예고한다 — 카피 2곳** (AI 실행) — 🔴 게이트 **위치**는 결정 사안이다(ADR-0026, 재론 금지). 아래 둘은 그 결정이 다루지 않은 **고지 문제**다. ⑴ 랜딩이 벽을 예고하지 않는다 — "카드 등록 없이 바로 만들 수 있어요"(`HomePage.tsx:892`)를 보고 들어와 **6개 항목을 채운 뒤에야** 로그인 화면을 만난다. ⑵ 로그인 헤드라인이 "책장에서 볼 수 있어요"인데 이 사람은 볼 책이 없고 **만들려고** 왔다 — `Login.tsx`가 `returnTo`를 갖고 있는데 헤드라인은 분기하지 않는다. **성공기준**: 캐릭터 입력 전 "만든 이야기를 저장하려면 로그인이 필요해요" 1회 노출 · `returnTo=/story-studio/new`일 때 헤드라인이 "만들기"를 말한다. `[확인법]` `grep -rc "저장하려면 로그인" src/` ≥1 + `chat_gate_blocked / story_start_clicked` 전후 비교. (S)

- [ ] **[배포] 부록 퍼널 3종이 프로덕션에 도달하는지 실측한다** (AI 실행) — **[신규 2026-08-13 · 좀비 감사에서 분리]** 코드·서버 화이트리스트·회귀 테스트는 전부 라이브다(`funnelClient.ts:85-87` · `appendixBus.ts:107,109` · `_shared/clientFunnelStages.ts:105-107` · `appendixFunnelWiring.test.ts`). 남은 것은 **Edge 배포 확인 하나**다 — 절대룰 #3대로 배포 없이는 `track-funnel`이 새 스테이지를 400으로 버려 **영원히 0**으로 보인다. **성공기준**: `/admin`에서 부록 활성화율·완주율이 읽힌다. `[확인법]` 부록 1장을 실제로 열고 `admin_funnel`에 3종이 들어오는지 curl. (S)

- [ ] **[신뢰] 아동용 처리방침 페이지를 배포한다 (PRV-P0-002 · TRU-P0-003)** (AI 실행 / 사람 = 변호사 회신) — 본문 2판은 재작성 완료(PR#1159)지만 **페이지가 없다**(`ls src/pages/ | grep -i kids` → 0건). 1판은 10개 주장 중 5개가 코드로 거짓이었고 셋은 아이에게 하는 새 허위 고지였다 — 재작성본이 그걸 되돌렸다(`docs/audits/2026-08-07-child-privacy-legal-review.md`). ⚠️ 함정: `legalDocs.test.ts:19-20`이 파일 2개만 읽어 **새 페이지엔 금지어 가드가 상속되지 않는다** — 가드 확장이 배포와 한 묶음. **성공기준**: `/privacy/kids` 라우트 존재 + 금지어 가드가 그 파일도 읽는다. `[확인법]` `grep -c "privacy/kids" src/App.tsx` ≥1. (M)

---

## ⏭️ NEXT (≤15 — 다음 2~4주, 정의 완료)

### 💳 결제·계정 (런칭 게이트)

- [ ] **[결제] generate-tts에 결제 검증을 넣는다** — `verify_jwt=false` + payment 검증 0건 = 유료 음성 무단호출 가능. ⚠️ 순서가 본체: 프런트 TTS 호출부 4곳이 publishable key를 보내므로(`ReadAloudPlayer.tsx:17`·`useQuestionAudio.ts:51`·`q1VoicePrefetch.ts:39`·`useBubbleSequencer.ts:142`) 게이트 먼저 켜면 결제 고객 낭독이 402로 죽는다. ①프런트 `buildEdgeHeaders` 전환(#675로 1곳) → ②세션 JWT 도달률 관측 → ③게이트(`requiresPaidGate` 재사용 — 직접 `> 4` 비교 금지). **성공기준**: 무료 구간·질문 TTS 영향 0 · 5장 이상 미결제 402. `[확인법]` 미결제 curl로 5장째 낭독 402 + `pageNumber:"preview"`·`"7x"` 우회 불가. (M)

- [ ] **[결제] 결제 화면 소셜 재가입자 승계를 잇는다** — 결제 시트 카카오 `link` 고정이라 기가입 카카오에 반드시 실패하고, 이메일 승계는 소셜 가입자에 비밀번호가 없어 막힌다 → **막히는 사람이 재구매 고객**이다. 승계 자체는 있다(`claim-story` ACTIVE) — 남은 일 = 소셜 왕복에 붙이기. 설계 판단 1건: 티켓 TTL 180초(`_shared/claimToken.ts:25`) vs 소셜 왕복 시간 → TTL 상향 vs 복귀 후 재발급. **런칭 전에 닫는다.** `[확인법]` 소셜 가입 계정으로 익명 책 결제 → 카카오 → 책 유지 + 결제 완료. (M)

- [ ] **[결제] Toss 선배선 후속 3건을 닫는다** — 퍼널 언더카운트 엣지 · webhook failed 복구 사각 · webhook 레이트리밋 (PR#566 검수 잔여). `[확인법]` PR#566 본문 후속 3건 대조. (M)

- [ ] **[계정] 익명 정리의 마무리 (③-B)** — 폐기·스위치 모두 완료(익명 73계정 삭제 + 대시보드 OFF → 익명 가입 API 422 실측). 잔여 = ⑴**결제 시트 계정 생성 UI 제거**(선행 조건 충족 — 익명 세션이 0이라 "계정 없이 결제"가 구조적으로 불가능. ADR-0024 §2의 one-way 위험이 사라졌다) ⑵purge cron은 **런칭 게이트로 이연**(계획서 §F-③B). `[확인법]` `grep -c isAnonymous src/pages/PreviewStory.tsx` 가 0. (S)

### 📈 전환·품질

- [ ] **[모바일] mobile-flow 감사 P1 잔여 3건을 닫는다** — 진실 = `docs/audits/2026-08-13-mobile-flow.md`(P0 3건은 #1147로 수정 완료).
  - [ ] **터치 타깃 36px 묶음** — 랜딩 헤더 CTA 113×36(fold 안 유일한 전환 경로) · 미리보기 헤더/툴바 아이콘 3종 · 다이얼로그 X 16×16. 처방은 `h-11 sm:h-9`처럼 **데스크탑 렌더 불변** 조건으로 (S)
  - [ ] **랜딩 거리** — SE 기준 **9.8화면**, 실질 CTA가 **7.5번째 화면**, sticky는 상단 nav뿐. 안 = 모바일 하단 sticky CTA vs 섹션 재배치 — **랜딩은 편집장 소유라 판정 선행** (M)
  - [ ] **부록 진입 어포던스** — 페이지 스트립에서 낱말놀이가 우측 ~600px 밖. 유료 가치이자 무료 전환 후크 (S)
  - ⚠️ **이 감사는 챗 10문항을 못 봤다**(로그인 벽 + 세션 없는 `story-questions` 400). "모바일 챗을 더 compact하게"는 **미판정**. **성공기준**: 핵심 여정 터치 타깃 44px 미만 0건 · 실질 CTA가 5화면 이내. `[확인법]` 3기기 에뮬(375×667/393×852/360×800) bounding box 실측. (M)

- [ ] **[전환] 페이월에 미리보기 1p 낭독 재생을 넣는다** — 게이트 본체 완료, 낭독만 잔여. 호칭 문구는 UI 전용(`src/lib/paywallCopy.ts`) — 책 본문 유입 금지. `[확인법]` `grep -cE "audio|play|낭독" src/components/PaywallGate.tsx` ≥1(현재 **0**). (S)

- [ ] **[전환] 미리보기 편지가 실제로 배달되는지 읽는다** (AI 실행) — ADR-0036으로 탭 없이 도착·자동 개봉이 되면서 "침묵한 아이"라는 측정 대상이 사라졌다. 이제 `offered − opened`의 정체는 이탈이 아니라 **생성 실패**이고, 그 몫을 `teaser_failed`가 센다(`clientFunnelStages.ts:174` 라이브). **성공기준**: ①`teaser_failed / teaser_offered` < 5% ②`offered − opened`가 `failed`보다 크게 벌어지지 않음(벌어지면 계측 누수거나 새 이탈 경로). `[확인법]` `/admin` ① `[후크]` 줄 — 읽는 법은 `docs/DASHBOARD.md`. (S)

- [ ] **[품질] BGM 무음 계측을 읽고 3회차를 막는다** (AI 실행) — 🔴 **관찰 없이 닫으면 3회차가 된다.** "모바일에서 노래만 안 들린다"는 2026-07-30에 "해소"로 닫혔다가 재발했다 — 두 번 다 판정 수단이 **귀 하나**였기 때문(규율 = `DEV-LESSONS.md` C10). PR#963이 복구 4개 + 계측 `bgm_silence_recovered`를 심었다(`useBgm.ts:168`) — "안 들린다"가 아니라 **"복구가 발동했다"**를 센다. 남은 일은 **읽는 것**. 카운터가 남아 있으면 못 막은 경로가 있다는 뜻이고, 유력 후보는 짧은 인터럽션 후 예약된 `BufferSource` 사망이다. **성공기준**: 발동률이 관측되고 0에 수렴하면 닫음 / 남으면 후속 1건. `[확인법]` `/admin`에서 `bgm_silence_recovered` 대 `game_started` 비율. (S)

- [ ] **[접근성] `variant="default"` 버튼 대비를 AA(4.5:1)로 올린다** — `--primary`(hsl 12 80% 62%) 위 순백 = 3.0:1(16px semibold는 4.5:1 필요). 서베이 버튼만 개별 해소(PR#623), 토큰은 그대로. 후보 = `--primary-foreground` 짙은 잉크화 or `--primary` 명도 하향(**브랜드 색 = 편집장 판정 필요**). **성공기준**: default 호출부 전수 대비 ≥4.5 · 타 variant 회귀 0. `[확인법]` 브라우저 계산 색 대비 ≥4.5. (M)

### 🗄️ 데이터·안정

- [ ] **[데이터] 스토리지 고아를 한 배치로 회수한다** (AI 실행 / 사람 = 판단 1회) — **[4항목 병합 2026-08-13 — 같은 원인: 회수 경로 부재]** 진실 = `docs/history/sprint-log/2026-08-03-tts-namespace-leak.md`.
  - [ ] **원인 = 구조적 누수**: `q1pre-{uuid}`/`pre-{uuid}`는 챗 세션마다 `crypto.randomUUID()`로 새로 만드는 TTS 캐시 네임스페이스(`q1VoicePrefetch.ts:63`)인데 그 값이 sessionStorage에만 있어 **회수 경로가 0**이다. ⚠️ **증가율은 챗 진입자가 아니라 방문자 수에 비례한다** — 게이트에 막힌 방문자에게도 발급된다(실측).
  - [ ] **고칠 곳 = live 판정 축**: 세션 네임스페이스는 DB 기록이 없어 소유자 대조가 불가능 → **나이 기준**(`storage.objects.created_at`, 하한 ≥7일)으로. `purge-storage`가 못 잡는 건 버그가 아니라 설계다(`isPurgeableTtsPrefix`가 UUID 모양만 통과).
  - [ ] **동반 회수**: `character-portraits` 76(조연 초상 경로가 어디에도 기록 안 됨 — `storyDeletionPlan.ts:13-16`이 자인) · `story-images` 6 · 구 `q-*`/`q2/`/`q3/` 경로 · `*-child.mp3`
  - [ ] **삭제 GC 엣지**: 클라 권한으로 도달 불가(`deferredToServer`는 수집·로깅까지) → 엣지 신설
  - 🔴 **불변식 3개**: ⒜ `{storyId}/`(UUID) 폴더는 **나이 축 대상이 아니다** — 책 낭독이 거기 있다(`ttsHelpers.ts:53`), 기존 소유자 대조 규칙 유지 ⒝ 이어하기 영향 0 — 세션 id가 sessionStorage라 재방문 시 이미 새 네임스페이스를 만든다 ⒞ 캐시 미스는 장애가 아니다(없으면 그때 합성). 🚫 **`q9/` 2,743건 전역 공유 캐시 삭제 절대 금지.** ⚠️ `storage.objects`를 SQL로 지우면 레코드만 지워지고 파일은 남는다 — 반드시 스토리지 API로.
  - **성공기준**: 새 챗 1회 후 고아 증가분이 나이 경과 뒤 자동 회수 · q9 무손실. `[확인법]` `purge-storage` dry-run 대상 >0 + apply 후 프리픽스 집계 재실행. (M)

- [ ] **[안정] 레이트리밋 계정 축을 남은 scope(llm-chat·llm-book 2개·tts)까지 넓힌다** — **목표**: CGNAT(한국 모바일) 뒤 무고한 사용자가 남의 사용량으로 막히는 경로 0. 가드 본체는 계정 축 전환 완료(PR#707) — 남은 원인은 프런트가 publishable key를 실어 IP 축으로 폴백하는 것(호출부 6곳 잔존: `StoryStudio.tsx`·`HomePage.tsx:97`·`q1VoicePrefetch.ts:39`·`useQuestionAudio.ts:55`·`useBubbleSequencer.ts:142`). `llm-chat` 10분 창 60 vs 챗 1세션 15~25콜 = **같은 IP 3명째부터 막힘**. 조치 = `buildEdgeHeaders()` 이관(선례 `PreviewStory.tsx:708`). `[확인법]` 대상 호출부에 publishable key Authorization grep 0건 + 429 로그 `second=` 키가 `usr:` 시작. (M)

- [ ] **[관측] storyId 로그 규약을 전 함수에 배선한다 (OBS-P0-004)** — 패치는 이미 쓰여 있는데(`docs/audits/patches/OBS-P0-004.md`) 코드 적용 0건이다. 장애 시 한 이야기의 경로를 함수 간에 이어 붙일 수 없어 원인 추적이 함수 단위에서 끊긴다. **성공기준**: Supabase 로그에서 storyId 8자 검색이 전 함수를 관통. `[확인법]` 임의 storyId 8자로 로그 검색 시 2개 이상 함수가 나온다. (M)

### 🧹 정리

- [ ] **[정리] 죽은 문서를 검색 대상에서 뺀다** — **목표**: 낡은 문서가 검색에 섞여 오답을 만드는 것을 막는다. **실측**: `docs/superpowers/archive/` 85파일이 남아 있고 "결제" grep 시 **135파일 중 30(22%)이 archive**다. ⚠️ 토큰 낭비가 아니라 **낡은 사실로 판단한다**는 것이 진짜 비용이다. 살아있는 문서가 archive를 가리키는 링크는 **2건뿐**(`SPRINT-LOG.md:168`·`DEV-LESSONS.md:93`), 나머지 83파일은 무참조. 🔴 **삭제 아닌 검색 제외를 먼저 검토** — git 이력에 남지만 되돌리기 비용이 다르다. **성공기준**: 흔한 용어 grep에서 archive 비중 0%. `[확인법]` `rg -l "결제" docs/ | grep -c archive` 가 0. (S)

- [ ] **[정리] 15장 전환의 죽은 상수 "20페이지"를 지운다 (PRD-P1-001)** — `_shared/constants.ts`의 `LANGUAGE_CONFIG.userMessage`가 5개 언어 전부 **"20페이지 동화책을 작성해줘"**로 남아 있다. **지금은 무해**하다(소비처 0건 전수 확인). 위험은 **배선되는 순간**이다 — 다국어 작업자가 연결하면 책이 20장으로 돌아가 `pageMap15`·검증기·부록과 전부 어긋난다. 처방 = **삭제**(남겨두면 쓰라고 있는 값으로 보인다). ⚠️ `_shared` 변경이라 `node scripts/edge_deps.ts`로 전이 의존 전부 재배포(절대룰 #3). 동반 = 주석의 "20장"(`validateRequestBody.ts:107,115`·`paywallText.ts:39`). `[확인법]` `rg -c "20페이지" supabase/functions/_shared/constants.ts` → 0(현재 **1**). 패치 = `patches/PRD-P1-001.md`. (S)

---

## 🧊 LATER (≤30 — 할 의사 있음, 런칭 후/정의 미완)

### 🎨 이미지·콘텐츠 품질

- [ ] **[이미지] 후반 페이지 조연 붕괴 — 원인 축을 다시 찾는다** — 첫 5~10장은 참조대로, 이후 조연 제멋대로. 3참조 인과는 실험에서 기각(조건 간 차이 < 페이지 간 분산), 미앵커도 3%뿐이라 원인 아님. 남은 축 = 장면 인물 수(후반 평균 2.4)·표정/동작 지시 강도·모델 분산. **근본원인 전 수정 금지.** `[확인법]` 축별 대조 실험 리포트 1건. (M)
- [ ] **[이미지] 🟣 실플레이 QA 3건을 측정부터 재개한다** — ⓑ helpee 초상 실패 조용한 null 폴백(`PreviewStory.tsx:980`) ⓒ 포즈 드리프트 · 하얀 엣지 · 그림 속 글자(LLM 경로). 측정 하네스 재사용(`scripts/poc_side_char_consistency.ts`), 픽스는 별도 브랜치. PLAYTEST 📋대기 섹션과 한 쌍 — 리포트가 나오면 육안 항목이 거기로 내려간다. `[확인법]` 측정 리포트 존재. (M)
- [ ] **[이미지] 힌트 이미지 적합성 감사를 재개한다** — 부분 발견: adventure.explore.3.a 배경 틀림(HIGH)·magic 요정 색·nature goal.2 빨간모자. growth/friendship/family 미착수. (M)
- [ ] **[이미지] 캐릭터 초상 후속 3건 (검증됨·비긴급)** — 커버=첫페이지지 초상 아님 · 죽은 hasPaid 경로 · 미리보기 mutation 취약. (S)
- [ ] **[품질] companion 챗 카피 후속** — Q9 꼬리 다양화 · `seed_tts_corpus` 씨딩 단위 vs 런타임 키 불일치 확인. (S)
- [ ] **[품질] sprout 북 폴리시 P2~P4** — 이미지 대사스트립·legacy 경계·자가치유 게이팅·존댓말 가드·호칭/premise/축하 디테일. (M)
- [ ] **[품질] choice-consistency 전수 감사 + 자동 게이트** — 96 crisisSingle 중 ~12개만 대조됨. 게이트 후보 = goal×해결책 렌더 후 미선택 오브젝트 언급 검사. (L)

### 🎬 경험·전환

- [ ] **[XP] Experience S20 배치3(모바일 스와이프 넘김)을 설계부터 착수한다** — **선행 = 경계 페이월 설계**(무료 구간에서 어디까지 넘기나 — 설계 없이 붙이면 아이가 유료 페이지로 밀고 들어간다). 진실 = `docs/audits/2026-07-26-experience-audit-plan.md`. (M)
- [ ] **[XP] 그림 생성이 끝내 실패하면 이야기가 무음으로 끊긴다** — `abandonPreviewCard`(`StoryStudio.tsx`)는 티저 이미지가 재시도까지 실패하면 카드를 지우고 `void flushPendingQuestionAfterPreview()`로 다음 질문을 부르는데, 그 배달이 실패해도 아무도 안 본다(`void`). 성공 경로는 ADR-0037에서 재시도 갈래를 붙였지만 이쪽은 안 붙였다. **카드까지 사라져 화면에 흔적이 0**이라 더 나쁘다. 조치 = 같은 `deliverNextQuestionAfterPreview`를 태운다. `[확인법]` `grep -n "void flushPendingQuestionAfterPreview" src/pages/StoryStudio.tsx` 0건. (S)
- [ ] **[XP] 이미지 대기 구간 진행 속도를 실소요와 맞춘다** — 이미지 구간(55→90) 크롤이 ~4.8초에 천장 도달 후 ~18초를 90에서 대기 = 체감 정지. step 상수 조정 먼저. ⚠️ **착수 전 재현 확인** — 대기 화면이 조각극장으로 교체됐다(#1084). `[확인법]` 계측 스크립트 재실행 시 90 도달 시각 ≥12s. (S)
- [ ] **[성능] 책장 기본 탭(진행 중)의 first paint를 줄인다** — **[NEXT→LATER 강등 2026-08-13 · 본문이 스스로 "우선순위는 그 아래"라고 정정]** `loadAllInProgress`의 `select('*')` 1회 왕복이 지배항인데, 소비부 전수 grep 결과 `outline_20`·`fact_pack`·`cover_metadata`·`music_metadata`·`animation_metadata`·`chat_summary`·`chat_phase`·`cover_image_url`·`child_profile_id`·`created_at`·`claimed_from_user_id`를 **아무도 안 읽는다**. 실측 123,080 B → 67,195 B(−45%). 🔴 **완성 탭 처방(pages 제거)을 그대로 옮기면 안 된다** — 진행 중 경로는 `pages`·`messages`·`answers`·`character_data`·`theme`·`variation_seed`·`story_bible`을 fail-closed 이어하기가 읽는다. ⚠️ 저속에서 지배항은 쿼리가 아니라 번들이었다(3G 콜드 로드 8,260ms 동안 Supabase 요청 0건) — 그쪽은 route code-splitting이 −11.6%를 먼저 가져갔다. ⚠️ 컬럼 목록을 하나만 빠뜨려도 이어하기가 조용히 죽는다 → **테스트로 잠글 것**. `[확인법]` DevTools 3G에서 `[data-library-skeleton]` 소멸까지 n≥5 전/후 + 진행중 카드 수 동일. (S)

### 💳 결제·데이터

- [ ] **[결제] 승계 후속 — storage 이관과 삭제 계획 확장** — 인라인 승계(#678)는 `child_profile_id`만 옮기고 파일은 옛 uid 경로에 남는다(지우면 결제 직전 4장·표지 404). 잔여 = `buildStoryDeletionPlan` 두 프리픽스 확장. `[확인법]` 승계된 story 삭제 시 옛 프리픽스 객체 0. (M)
- [ ] **[결제] 결제 flow P2 묶음 4건** — 회원 탈퇴 0건(처리방침 "준비 중" 자인) · Toss 성공 축하 연출 부재(mock 분기에만 존재) · `pending`/`failed` 주문 무제한 누적 · `PaymentFail` 원장 미전이. 진실 = `docs/audits/2026-07-30-payment-account-flow.md` §B P2. (M)
- [ ] **[데이터] 멀티탭이 만드는 빈 초안 row를 막는다** — **[NEXT→LATER 강등 2026-08-13 · 본문이 "30일 purge가 치우는 무해한 쓰레기"라고 자인]** 🔴 **UNIQUE 제약은 기각됐다**(역행 — 두 번째 이야기 INSERT가 23505로 실패하면 `dbStoryIdRef`가 영구 null이 돼 자동저장이 전량 no-op). **한 기록 = 한 row**가 새 계약이고 다중 in-progress row가 의도된 정상 상태다(`paidRowReuse.test.ts`가 잠금). 남는 진짜 결함 = `creatingDbRef`가 컴포넌트 스코프라 멀티탭에서 빈 초안 row가 둘 생기는 것 하나. `[확인법]` 마이그레이션 증가분 0 + 멀티탭 재현 1회. (S)
- [ ] **[계측] 💡 게이트 `wait` 재호출이 퍼널을 이중계상하는지 실측한다** — `HomePage.handleStartStory`가 `gate === 'wait'`면 예약만 하고 return하는데 **그 전에 이미** `trackFunnel('story_start_clicked')` 등 4개를 실행한다 → 세션 확정 후 effect가 다시 불러 전부 2회. 위험은 **분모 왜곡**: `story_start_clicked`가 부풀면 "게이트 비용"이 실제보다 **낮게** 보인다(방향성 있는 왜곡). ⚠️ 규모 미측정 — **실측이 착수 조건**이다(크기를 모른 채 리팩터하면 과투자). `[확인법]` 같은 세션에서 `story_start_clicked`가 수 초 내 2회 찍힌 빈도 1건 보고. (S)

### 🧹 코드 정리

- [ ] **[정리] 미머지 잔존 브랜치 67개를 판정한다** — **[판정 완료 2026-08-13 · 실행 대기]** 실측 47 → 67(악화). **판정표 = [`docs/audits/patches/BKL-branch-triage.md`](audits/patches/BKL-branch-triage.md)**(`node scripts/branch_triage.ts`로 재생성). 세 축으로 갈랐다: PR 상태 · 대상 파일이 지금 main에 있는가 · **고아 커밋이 머지 전인가 후인가**. 결과 **54개는 내용이 main에 있음이 확인돼 삭제 명령까지 작성**했고(안전삭제 1·죽은대상 2·화석 4·머지전잔재 2·이후재작업 45), 나머지 **12개만 사람이 본다**(머지후고아 4 + 살아있음 8 — 전부 문서·소형 수정이라 큰 유실은 없다). ⚠️ **일괄 삭제는 되돌리기 어려워 사람이 트리거한다.** **성공기준**: 미머지 잔존 ≤10. `[확인법]` `git branch -r --no-merged origin/main | wc -l` ≤10. (S)
- [ ] **[정리] North Star 삭제 후보 3건을 한 배치로 정리한다** (런칭 후 — 편집장 결정 2026-07-31 실행 금지 유지) — ①굿즈 3종 894줄 → `_v2/` 강등 ②`/play` → 의도 주석/dev 가드 ③`/game-demo` → DEV 가드. **④PopGame·popEngine은 2026-08-02에 삭제 완료**(`gameSlots.ts:32`). 진실 = `docs/audits/2026-07-31-north-star.md` §C. `[확인법]` `/goods-shop`이 `_v2/`에서 import. (M)
- [ ] **[정리] `branchHintType` 죽은 state 잔여 1줄을 제거한다** — 실측 2026-08-13: `StoryStudio.tsx` 1건 잔존. ⚠️ `BranchHintType` 타입·`resolveBranchChoices`·story-hints 응답 계약을 함께 본다 — state만 지우면 다음 사람이 재배선. `[확인법]` `rg branchHintType src/` 0건. (S)
- [ ] **[정리] 기능 flag 6개 정리** — B등급(`VITE_COMPANION_CHAT`): 🔴 true 고정 금지, `storyLevel==='sprout'` 조건 재작성 필수(OFF 분기 183줄이 strong 경로와 공유 — 절대룰 #5). C등급 4종: 프로덕션 secret 실값 실측 선행. (M)
- [ ] **[정리] 페이지 레벨 결제 상태 전이에 테스트를 붙인다** — 패널 경계는 완료. 잔여 = `PreviewStory` 페이지 레벨(`hasPaidDigital` 해금·배달 전이 커버리지 0 — S2 사고 층). 선행 장애물 = 2,700줄+의존이라 전이부 추출 리팩터가 먼저(그 리팩터 자체가 위험 — 별도 판단). `[확인법]` 전이 테스트 파일 1건. (L)
- [ ] **[정리] async 프리뷰 후속 2건** — page2 imagePrompt 11자 · childName 누수가드 회귀테스트 부재. (M)
- [ ] **[정리] 세션 quota 후속 3건 + Vercel env 정리** — `startsWith("data:")` 5곳 공용화 · uploadPortrait 재시도 공용화 · 티저 업로드 백그라운드화 + Preview 환경 `VITE_SUPABASE_*` 누락 주의. (S)
- [ ] **[정리] edge function `any` 정리** — 실측 21곳. `[확인법]` `grep -rn ": any\|as any" supabase/functions/ | wc -l`. (S)
- [ ] **[정리] 미리보기 S2 방어 후속** — `generateAllImages`의 state/ref 시차를 ref 동기 대입으로 소멸(현 소비처는 무해). (S)
- [ ] **[정리] companion 북 연동 Minor** — 잠금 클라이언트-only(Phase3 서버강제) · 22P02 transient 문구·재시도 · optionId 죽은 페이로드. (S)
- [ ] **[정리] 읽어주기/미리보기 리뷰 잔여 묶음** — OFF 경로 answers 폴백 실측 · flushPendingQ4 회귀테스트 · `useBubbleSequencer` JSDoc stale·가드 대칭 · Q1 중복 합성(무해). (S)
- [ ] **[정리] 잔버그 묶음** — cross-turn 힌트 dedup · hint 후속(regex·hintType·maxChars) · hint-theme-v2 dead export·sprout 폴백 문장 · dodge 홀드 중 수집 무음 +1. (S)

### 🎮 게임·마케팅

- [ ] **[게임] ST-G 게임필 2차 패스** — dodge 패턴/수집/아치 · sparkle 거동/2단팡 (각 1 PR·각 아이 판정). 착수 조건: ST-F 종결 또는 아이 지루함 반증. (M)
- [ ] **[마케팅] Marketing 감사 P2 잔여 배치** — 진실 = `docs/audits/2026-07-29-marketing-growth-audit.md` §D. (배치)

---

## ⏸️ DEFER (조건 성립 전 착수 금지 — 조건 없는 DEFER는 DROP이다)

### `⏳재저작-책` / `⏳재저작-전체`

- [ ] **[이미지] 조연 초상 43장을 사전 저작한다** — 조건: `⏳재저작-전체`(helpee는 goal에 매달림). 판정 완료: "굽지 않는" 안 기각(시그니처 소실 실측)·규모 43장(스타일 1종). 착수 조건 3(팔레트 `castId`·외형 해시 매니페스트+CI·dataURL 참조 전달) 유효. **성공기준**: 룩업 미스 시 런타임 폴백(회귀 0) · 무료 1건 초상 호출 3→1. (L)
- [ ] **[이미지] helper 미술 지시서 21종을 저작한다 ("엄마가 공주로" 방지)** — 조건: `⏳재저작-전체`. 원인 확정: helper `trait`이 미술 지시가 아니라 카드 문구(`companionCast.ts:73`), helper 21종은 팔레트에 `trait` 필드 자체가 없음. **성공기준**: 어른 호칭 helper가 어른 체구·복장 · kin은 주인공 종. (M)
- [ ] **[이미지] uncast 생물 helpee 승격 2차** — 조건: `⏳재저작-전체`(goal 분리·`GOAL_PAIR_INDEX` 변경이 재저작과 정면 충돌). 잔여: magic s3A 젤리곰 · 요정/아기별 교차 · 미러 카메오. (M)
- [ ] **[부록] 낱말 선택을 그 책의 분기에 맞춘다 (EDU-P0-002)** — 조건: `⏳재저작-책`(대조 대상이 지금 바뀌는 중). 🔴 **부록이 화면에서 하는 세 주장이 책 절반에서 조용히 거짓이 된다** — 본문은 (테마·시드·**분기**)로 저작되는데 부록은 늘 `branch: 0`을 쓴다. 전수 대조: 분기 0 누락 5.8% vs **분기 1 누락 20.8%**, 낱말이 빠지는 경로 16/24. 낱말이 없으면 `bookQuoteFor`가 null이라 서사·보상·마지막 장이 **한꺼번에, 눈에 안 띄게** 사라진다. **(A) 추천 — 본문(`displayPages`)과 대조해 분기를 역판정**(스키마 0·Edge 0) / (B) `goalId`를 stories row에. 덤: 낱말 조합이 24→48로 2배(MON-P1-008 동반 해소). 함께: **[EDU-P1-007] 출제의 62.5%가 의태어·부사·감탄사**(형용사는 240개 중 3개) → 품사 쿼터. **성공기준**: 분기 1 누락률 ≤6%. 근거 = `docs/audits/2026-08-06-appendix-flow.md`. (M)
- [ ] **[이미지] 표지 목표 반영 저작을 재저작본에 맞춰 갱신한다** — 조건: `⏳재저작-책`. 저작 테이블 = `companionCoverArt.ts` + `companionCoverCrisis.ts`(ADR-0033) + `previewTeaserProse.ts`(내레이터 계약) — 셋 동시 갱신. 잔여 3건: ①CI 지목 항목 갱신 ②바뀐 목표 이미지 재검증(색 대비 > 크기) ③미등재 6건 재판정. 🔴 불변식: **참조 초상 없이 조연을 표지에 그리지 않는다.** `[확인법]` `npm run verify`가 표지 가드에서 실패하지 않는다. (M)
- [ ] **[콘텐츠] F4 Q1 카드 책 반영 비일관** — 조건: "Q1=챗 워밍업, 책 미반영" 결정을 편집장이 뒤집을 때.

### `⏳Toss라이브`

- [ ] **Toss 라이브 전환 — 키 2개 교체만 남았다** — 조건: 가맹 심사 통과(라이브 키 수령). ⚠️ **2026-08-13 담당자 회신으로 결제위젯 전환이 선행됐다**(PR#1146 — `_gck_` 키 유형이 연동 방식을 강제한다). 전환 = ①Supabase `TOSS_SECRET_KEY` ②Vercel `VITE_TOSS_CLIENT_KEY` ③프런트 재배포(`VITE_`는 번들에 박힘) ④결제 1건 실측 — **한 창에서**. 🔴 402를 만드는 원인은 **둘**이고 화면에서 똑같이 보인다: **①한쪽만 교체**(2026-07-31 실제 발생 — `DEV-LESSONS.md` D3, 복구 = `supabase secrets unset TOSS_SECRET_KEY`) **②두 키가 서로 다른 상점(MID)** — 쌍이 아니면 토스가 인증을 거부한다(`confirm-payment/index.ts:101-115`). ✅ 현재 테스트 키 쌍은 정상(원장 `confirmed` + `payment_key` 실증) — 위험은 **교체하는 순간에만** 생긴다. `[확인법]` 교체 후 결제 1건이 `paid`까지 도달.
- [ ] **리퍼럴 "친구 결제 완주 시 무료 1권"** — 조건: `⏳Toss라이브`. 보상 트리거 = 결제 완주 + dedupe 필수. ⚠️ 실효가 4,950원 = 실질 할인 — 광고 CAC 대비로만 정당화.
- [ ] **F11 오퍼** — 조건: `⏳Toss라이브`.
- [ ] **[결제] 환불 실행을 자동화한다** — 조건: **환불이 월 10건을 넘을 때**(편집장 확정 2026-08-05, 결정 D4). 지금은 전 단계 수동이 의도다 — 초기 건수가 한 자리인데 결제 취소 API는 잘못 배선되면 이중 취소·금액 오류로 진짜 사고가 되는 자리다. 절차 = `docs/REFUND-OPS.md` §2, 재료도 있다(`payment_orders.payment_key`). 착수 시 함께: ⑴`toss-webhook`의 취소·환불 이벤트 처리 ⑵`REFUND-OPS.md` §3(책을 회수하지 않는 정책) 유지 여부. (M)

### `⏳카카오`

- [ ] **카카오 3B-2** — 조건: 비즈심사 통과. (열리면 게스트 체크아웃 CS 위험이 크게 준다.)
- [ ] **UI 잔여 화면 개편 (캐릭터/StoryStudio/Preview)** — 조건: `⏳카카오` 후. 파운데이션·랜딩·토큰은 완료. **세부 폴리시 개별 착수 금지**(개편에서 일괄).

### 데이터가 조건

- [ ] **가입 벽 위치를 데이터로 결정한다** — 조건: 퍼널 3단계 판단 가능 표본. ⚠️ 카운터는 일자×단계 합계 — 추세로만 읽기. 진실 = `docs/audits/2026-07-30-payment-account-flow.md` §D·§E.
- [ ] **게스트 체크아웃 A/B** — 조건: ①커스텀 SMTP 선행 ②퍼널 데이터 ③4종 세트 동반(ADR-0024). 🔴 **부분 도입 금지**(이메일 없는 유료 계정은 one-way). 채택 시 처리방침 개정 필요 + CI 가드 미탐지.
- [ ] **무료이탈 원가 재설계 (무료 3장 전제)** — 조건: 실전환 데이터 확보. 🔒 무료 장수 되돌리기 금지. ✅ 스타일 1종화는 실측 안전(ART STYLE 블록이 매체 단일 권위).
- [ ] **동화책 심화 + quality agent** — 조건: 전환 데이터 확보 후 재평가.
- [ ] **littletale-evals 48권 전수 확장** — 조건: full-book judge 파킹 해제 결정. `[확인법]` `wc -l littletale-evals/evals/cases.jsonl`.
- [ ] **미전환 무료 자산 수명주기(N일 후 삭제)** — 조건: 스토리지 증가 실측이 경보 수준 도달. 유료 책장 영구 약속 유지.
- [ ] **[비용] 공유 링크에 만료·조회 상한을 둔다** — 조건: **egress가 월 인프라 예산의 5%를 넘을 때**(편집장 확정 2026-08-05, 결정 E3 — 지금은 두지 않기로 확정). **비용은 근거가 되지 못한다** — 열람 1회 ≈ 0.6원이라 한 링크가 1,000명에게 퍼져도 600원이고 책 한 권 마진 8,300원 안이다. 그쯤이면 비용이 아니라 마케팅 성공이다. 반대로 만료를 두면 "할머니가 열었더니 죽은 링크"가 생긴다. 🔴 프라이버시 축(표지 바이라인에 아이 이름)은 **만료가 아니라 "부모가 끌 수 있는가"**의 문제이고 그 경로는 이미 있다 — 섞지 말 것. (M)

### 기술 선행 조건

- [ ] **[이미지] 결제한 책을 서버가 끝까지 그린다 (ADR-0034 2단)** — 조건: `⏳이미지요청계약`(15장 세션의 이미지 요청 필드 구조화 완료 전 착수 금지 — 지금 만들면 요청 조립이 두 곳이 된다). 🔔 **깨우는 장치가 걸려 있다**: `imageRequestContract.test.ts`가 `PreviewStory.fetchPageImageOnce`의 요청 본문을 지문으로 잠갔고, 그 블록이 바뀌는 커밋에서 CI가 알린다. 1단(조연 초상 영속)은 PR#952로 완료. 남은 것 = 완성기 Edge + 트리거. ⚠️ 착수 전 재확인: `generate-images` 유료 게이트가 **사용자 세션을 요구**한다(서버-서버 호출은 402). **성공기준**: 결제 직후 탭을 닫고 10분 뒤 책장에서 열면 15/15 · 조연 얼굴이 앞뒤로 같다. 진실 = `docs/superpowers/specs/2026-08-04-server-completes-book-images.md`. (L)
- [ ] **STT 음성 답변** — 조건: Voice V2 착수 + 유아 발음 인식률 검증 통과.
- [ ] **TTS 문장 타임스탬프 → 하이라이트 실동기** — 조건: Voice V2 (Decision C defer).
- [ ] **카드↔게임 배경 화풍 격차 근본 해결** — 조건: Phase4 파문 라이브 후에도 격차 체감(아이/편집장 판정). 방향 = 게임 풀배경 13종 카드 계열 재생성.
- [ ] **앵커 충돌 가드 (동물 부위 중복)** — 조건: 커스텀 설명 경유 재현 1건 실증. 재현법 = 동물 프리셋 + 귀 언급 커스텀 설명 1권 렌더.
- [ ] **다중 조연 2명+ (3번째 참조)** — 조건: 🟣 QA 3건(LATER) 종결. 4참조 희석 리스크 미검증.
- [ ] **C3.5 world 이미지 앵커** — 조건: 세계관 시각 불일치 실증(텍스트 world 블록은 이미 방출 중).
- [ ] **remediation-plan W3·W5 잔여 (에러추적·shadow 안전검증기·per-user 신원)** — 조건: 다음 보안/관측 배치 착수 시 계획서 재대조. 진실 = `docs/audits/2026-07-26-remediation-plan.md`.
- [ ] **StoryMemory M4~M6** — 조건: R1(힌트 콜백) 라이브 성과 확인 후 재개 결정. B(질문 콜백)는 발달 충돌로 접음(재론 금지).
