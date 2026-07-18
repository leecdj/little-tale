# BACKLOG — 남은 작업 (단일 소스)

> **이 파일 = "남은 일"의 유일 소스.** 완료된 것은 여기서 삭제하고 git/`history/SPRINT-LOG.md`로 보낸다. finishing 단계에서 수동 갱신(자동 아님).
> 각 항목의 **`[확인법]`** = 비개발자도 10초에 대조(믿지 말고 확인).
> **마지막 전수검증: 2026-07-09** (코드 grep·파일 read 4-way 병렬 대조). 우선순위 렌즈 = **전환율**.
> **2026-07-10 정합**: PR #107(sprout 결정론 북, `feat/sprout-deterministic-prose`) `origin/main` 머지 확인 → Phase 1(1a #103·1b #107) 코드 완료 반영, 완료 서사 슬림(git이 기록), 잔여만 유지. 머지가 만든 중복 항목 dedup.
> **2026-07-15 갱신**: 이미지 자동생성 버그 원인 규명(`VITE_PREVIEW_ASYNC_FLOW` ON flip이 옛 경로 버그 우회 → 라이브 해소, "여러 번 생성"=재시도폭풍 자연소멸) · 몰입 S5b(fly-to #193/#196)·S5c(배경 2K #189) 완료 반영 · 신규 등재=async 경로 책품질 미검증 리스크(🟢) + async 프리뷰 후속 4건(🧹).
> **영속 문서는 untracked 파일(`.superpowers/sdd/`)을 참조하지 않는다 — 새 클론에 없다.**

---

## 🧭 현재 이니셔티브 — sprout 신뢰성 로드맵 (Phase 0→3)

> 이 세션 진단(2026-07-09) 기반 우선순위. 상세·근거·성공기준 = `docs/superpowers/specs/2026-07-09-sprout-reliability-layered-roadmap.md`. **컨텍스트가 날아가도 이 표 → 스펙으로 복원.**

| Phase | 목표 | 성공기준(요약) | 상태 |
|---|---|---|---|
| **0 거버넌스** | 목표+성공기준 룰·교훈·문서 정합 | docs-lint 통과·룰 반영 | 진행 |
| **1 · Layer0 — sprout 책 신뢰성+결정론** | 완주 시 항상 표지+미리보기2+CTA+(결제)18장, book-md대로, freeze 0 | 완주 20장 100%·CTA 3장째·결제후 전달 | 1a #103·1b #107 머지✅ (코드 완료) · 잔여=배포후 실플레이 QA |
| **2 · Layer1 — 일관성** | 20p 화풍 동일·글자 0·주인공+주요조연 외형 일관 | 글자≤1/20·화풍불일치≤2/20 | 대기(아래 🟣가 이 일부) |
| **3 · Layer2 — strong 확장** | 6-8세 질문+책을 안정화 sprout 미러로 | 구조 동형·책 신뢰성 sprout 기준 통과 | 대기(sprout 견고 후) |

> ⚠️ 순서 근거: strong(P3)은 sprout를 미러 → sprout(P1)가 견고해야 시작. **P1이 진짜 1번.**

---

## 🔴 런칭 차단 (돈 받으려면 필수)

- [ ] **법정 페이지 + Footer 전역 배선** — 개인정보처리방침·이용약관 페이지 없으면 판매 불가. Footer(사업자정보)도 `HomePage`에만 배선 — StoryStudio·PreviewStory·Login 등엔 없음. **두 작업 한 덩어리·무의존·반나절**. `[확인법]` `ls src/pages/ | grep -iE "privacy|terms"` → 없음 · `grep -rln "<Footer" src/pages/` → HomePage만.
- [ ] **콘텐츠 안전성 육안 전수 검수 (런칭 전)** — 키워드 스캔(2,341 문자열 × 8버킷, 2026-07-17)은 통과(발판 1건 수정)했으나 "문맥상 이상한 질문"류는 키워드로 못 잡음 → 부모 신뢰 관점 육안 전수 필요: judge를 **안전성 렌즈로 테마당 1개 순차**(시트 8경로×6테마 ≈480턴 정독 — 위험 행동 모방·열·낙하·섭취·동물 취급·정서(놀림/배제)·낯선 사람) + 확립 기준을 `companion-copy-review` 스킬 P15로 추가. `[확인법]` 테마별 judge 리포트 6건 + 스킬 P15 존재.
- [ ] **Toss 실결제** (Phase 3D) — **사전 준비 완료(브랜치 `feat/payment-prep-toss`)**: 결제 게이트웨이 추상화(`src/lib/payments.ts` `requestPayment` 단일 진입점, `VITE_TOSS_CLIENT_KEY`·`loadTossPayments` seam) · 확정 플로우(익명=계정→결제 2단계, 로그인=결제만) · 서버측 승인 유일화(`confirm-payment` Edge, service role, `TOSS_SECRET_KEY`→`/v1/payments/confirm` 스텁) · 서버측 결제강제 P1(`generate-images` 유료 페이지 402 fail-closed + RLS `REVOKE UPDATE(payment_status)`). **"키만 꽂으면" 되는 구조.** `[대기]` 사업자 등록증·Toss 심사→키 발급. `[잔여 구멍]` mock 단계는 confirm-payment가 소유권만 검증(결제 실검증 X) → 진짜 강제는 `TOSS_SECRET_KEY` 주입 시 완성. `[확인법]` `grep -in toss package.json` → 아직 SDK 미설치(seam만).
- [ ] **TTS Phase3D 하드닝** — 책읽기(유료) TTS `verify_jwt=false` + 결제검증 0 → 유료 음성 무단호출 가능. `[확인법]` `grep -A1 generate-tts supabase/config.toml` → verify_jwt=false. (질문TTS 비용가드는 완료.)
- [ ] **sprout 책 2장 freeze — 배포후 실런타임 검증만 잔여** — 코드상 해소·머지 완료(1a 지혈 PR #103 + 1b 결정론 저작 PR #107, `origin/main`). 근본원인은 미저작 테마(friendship)만 GPT-4o 백그라운드로 빠져 150s↔260s 타임아웃에 걸린 것 → 6테마 48경로×20p storyText 전수 저작으로 GPT-4o 미도달·freeze 트리거 소멸(프론트 `authoredPagesInRange`가 storyText 있으면 우회, 불변식 게이트 `1555f8b`로 잠금). **잔여 = 배포후 실플레이 QA**(완주→20장 100%·CTA 3장째·결제후 전달을 라이브에서 육안 확인). 실런타임 재현되면 매출차단으로 재승격. `[확인법]` `PreviewStory.tsx:906,951-955,965-971` + 배포 프리뷰 실완주.

## 🟡 전환율 레버 (최우선 직결)

- [ ] **인터뷰 게임화 → 콘텐츠 교체×에셋 로드맵** ⭐ — 게임화 1·2단계+피벗+실플레이 픽스 전부 main 머지(카드 UI·무대 배경·SFX·BGM·저장 UX·TTS 시퀀싱). 현행 = 통합 로드맵 Phase A(스타일 마스터+마스코트, 진행 중)·Phase B(질문·힌트 엑셀 전면 교체 — 사용자 엑셀 대기)·Phase C(카드 전량+배경 30, 콘텐츠 프리즈 후). 단일 소스 = `docs/superpowers/specs/2026-07-12-content-asset-replacement-roadmap.md`. `[확인법]` 로드맵 문서 Phase 표 + `ls public/assets/choice-cards/`(현재 폴백 동작 중).
- [ ] **질문 플로우 몰입 스프린트 (S1~S7)** ⭐ — 3-페르소나 UX 감사+감각 리서치 기반, S1 자동복원 머지(#170) · S3 뒤로가기 가드 머지(#171) · S6 피치 변주 머지(#172) · S2 카드 라벨 낭독 기각(사용자 결정 2026-07-14 — 음성 낭독 안 함) · S4 수집음 기각(`2aee8d9` 존중) · S7 에러 in-world화 구현(`feat/error-inworld-retry`) · S5a 씬별 배경 진화 구현(`feat/scene-backdrop-evolution`, **ADR-0008 확정** — B안 재오픈 2026-07-14) · **S5b 장면완성 연출 구현·머지**(조각 fly-to+강도 경사+'반짝' 수집음 #193 · fly-to 1.7초+각 조각 슬롯별 정확 박힘=위치측정 #196 OPEN·리뷰PASS) · **S5c 배경 에셋 완료**(씬 30장 + 데스크탑 2K 2752×1536 교체 #189 · 반응형 모바일3:4/데스크탑16:9 · 씬-우선). **잔여 = Q6 반환점 콜아웃(구현 여부 미확인) + #196 머지.** 단일 소스 = `docs/superpowers/specs/2026-07-14-question-flow-immersion-sprint.md`.
- [ ] **companion 챗 카피 간결화 — 배포·실플레이 QA만 잔여** — 코어 전부 main 머지(PR #201 간결화·다이어트 / #213 Q2 질문 / #222 편집원칙 P1~P14·전환어 22건 / #223 피날레 순서·거절 버블). 편집 원칙 단일 소스 = `.claude/skills/companion-copy-review`. **잔여**: ① `supabase functions deploy story-questions`(챗 카피는 Edge 번들 — 미배포면 라이브 미반영) ② 실플레이 QA 3종: Q10 풀스크린→닫힌 뒤 마무리 멘트→제목 팝업 순서 · 미리보기 거절 시 버블 없이 진행 · 읽어주기 청음(버블 통짜 낭독, 4-5세는 카드 낭독 없음 유의) ③ 후속 후보: 워크북/codegen에 `*Chat` 열 반영(ADR-0010 — 미반영 시 재생성이 오버라이드 덮어씀) · Q9 질문 꼬리 다양화 · `seed_tts_corpus` 시딩 단위(문장) vs 런타임 키(버블) 불일치 확인 · orphan 정리(helperIntroBubble·splitIntoBalancedPair — 런칭 후). `[확인법]` 시트 시드0A Q4/Q5/Q10 + `node --test supabase/functions/_shared/prompts/companionAuthoredRun.test.ts` 간결 가드 3건.
- [ ] **미결제 완주 재개→결제 + 로그인 진행중 탭 DB 소스화** ⭐ — 한 덩어리. `MyLibrary.tsx` 진행중 탭이 localStorage(`getSavedStories`)만 소비 → ① 미결제 완주 이탈자가 재방문해도 미리보기→결제 직행 경로 없음(재방문 결제 회수 상실) ② 로그인 유저가 다른 기기 진행분 못 봄. **DB엔 이미 데이터 있음**(`storyPersistence.ts` `loadInProgress()` status='in-progress' — MyLibrary 미사용). 전환율 직결. `[확인법]` `MyLibrary.tsx:38-48` — DB 쿼리가 status='completed'만.
- [ ] **로딩 속도 (3~4분 대기 단축)** — 완주 직전 이탈 방지. 미착수.
- [ ] **STT (음성 답변)** — 4-6세 혼자 완주. Voice V2 다음 라운드, 유아 발음 인식률 검증 후(defer). (질문 읽어주기 TTS는 라이브.)
- [ ] **페이월 낭독 티저 — 미리보기 1p 낭독 재생만 잔여** — 게이트 본체는 구현 완료(PR `feat/paywall-conversion-ui`): 블러 18p 썸네일(스켈레톤만 — 결말 노출 0)+왼쪽 캐릭터 초상+말풍선 "{이름} 작가님!"+표지 제목+부모 프레임 subcopy, 데스크톱·모바일 양쪽. ⚠️ 경계 유지: 호칭 문구는 UI 레이어 전용(`src/lib/paywallCopy.ts`) — 책 본문 유입 금지. 잔여 = ①낭독 재생 티저 ②라이브 육안 확인(실플레이 QA 편입). `[확인법]` 미결제 3장째 게이트 화면.
- [ ] **리퍼럴 "친구 결제 완주 시 무료 1권"** — `[대기]` Toss. 악용 가드 필수: 보상 트리거 = 친구의 **결제 완주**(가입·무료 아님), 자기추천·중복계정 dedupe. 성장 주 레버(가격 인하 아님 — PRODUCT.md 가격 결정).
- [ ] **런칭프로모 6,900 기간한정 배선** — `[대기]` Toss. 만료 카운터 노출 필수(영구 저가 굳음 방지). 상시 얼리버드 4,900 폐기.

### 머지 후속 (코어 완료 — 배포·검증만 잔여)
- [ ] **sprout 결정론 북 — 최종 검수 플래그 잔여 (Phase 1b)** — **본체 머지 완료 = PR #107**(`origin/main` f42efca): 6테마 48권(4배경×A/B) 20p 결정론 프로즈 전수 저작 + 아이 선택(목표·조력자·아이템·해결방법) 반영(불변식 D 조력자-중립·E `%SOL_ACT%` 슬롯)·friendship 신규 저작·불변식 게이트(`1555f8b`)·5축 종단 감사(배선·선택반영·결정론·이미지·무료유료 전부 sound). 감사 대시보드 https://claude.ai/code/artifact/79214cec-2bfc-4cf3-be40-39b47f46021b (48권 https://claude.ai/code/artifact/1e0d4b04-52eb-4842-aa1e-d128a5b70966 · friendship https://claude.ai/code/artifact/d6218406-4b31-449d-9554-1e8d8f6150e8). **잔여 = 최종검수 플래그만**: P1 서버측 결제강제(Toss/Phase 3D 전 필수) · P2 이미지 대사스트립(22.5%)·legacy테마 경계검증 · P3 자가치유 이미지 결제게이팅·`%SOL_ACT%` 존댓말 가드 · P4 폴리시(친구/아이 호칭·magic premise·p17 축하디테일·growth 상상안경·검수시트 beat렌더). `[확인법]` 대시보드 아티팩트 + PR #107 diff.
- [ ] **companion 저작 — 실플레이 QA 잔여** — 코어 머지 완료(`abb281f`). Edge 배포 **완료(2026-07-09, 편집장이 전 함수 deploy)**. 과거 실측 결함 ① 책 2장 freeze ② 산문이 `companion-book-*.md`와 다름(설계상 LLM 재창작)은 **둘 다 Phase 1b 결정론화(PR #107)로 해소** — 산문은 이제 저작본 그대로(GPT-4o 재창작 우회), 근거 = LLM 재창작 개인화 기여 0/60p 실측(스펙 §측정 결과). **잔여 = 배포후 실플레이 QA만**(위 🔴 freeze 검증과 동일 게이트). `[확인법]` `node --test supabase/functions/_shared/prompts/companionAuthoredRun.test.ts` · 실측 하네스 `scripts/gen_book_preview.ts`.
- [ ] **미리보기 세션 quota 잔여** — 코어 머지 완료. 잔여 = 프로덕션 E2E · Vercel env 정리(VITE_SUPABASE_* 누락 주의). (후속 cleanup 4건은 🧹 참조.)
- [ ] **모바일 오디오(BGM 볼륨) — 실기기 검증 잔여 + 읽어주기 원인 미확정** — `fix/bgm-ios-volume-gainnode`(PR #247, `fix/mobile-bgm-mute-volume` 후속): iOS Safari가 `<audio>.volume` 세터를 무시(하드웨어 볼륨만 따름)한다는 게 **추정→확정** — 그래서 `BGM_BASE_VOLUME_MOBILE`(0.18)이 아이폰에서 한 번도 적용된 적 없이 사실상 100%로 재생돼 왔음. 수정 = `useBgm.ts`를 Web Audio `GainNode` 경유로 전환(iOS도 gain은 존중), `AudioContext` 실패 시 `audio.volume` 폴백. `bgmCore` 무수정. 리팩터 중 언뮤트 재시도-재무장 회귀는 reviewer(PR #247)가 잡아 복원 + ctx 독립 재개 방어 추가. **데스크톱 크롬 실측 통과, iOS/Android 실기기 미검증**. 별개로 **모바일에서 읽어주기(TTS) 자체가 안 나온다는 사용자 리포트**는 원인 미확정(오토플레이 제스처 정책 후보, 확신도 45%) — 코드 수정 안 함. `[확인법]` 실기기(iOS Safari + Android Chrome)에서 무대모드(sprout+companion) 진입 후 ①배경음 볼륨이 데스크톱보다 확실히 작게 들리는지 ②뮤트→언뮤트 반복 후에도 소리가 계속 복구되는지 ③읽어주기 토글이 실제로 재생되는지 확인.
- [ ] **[원인 규명·라이브 해소] PreviewStory 첫2장 이미지 자동생성 — async flag flip으로 우회됨** — **원인(2026-07-15 diag 캡처로 확정)**: 이건 **옛 경로(`VITE_PREVIEW_ASYNC_FLOW` OFF)의 미해결 버그**였음. 그새 **Vercel에서 이 flag가 ON으로 켜져** 새 경로(`generateTextPagesAsync`)로 전환 → 자동생성 정상 작동(실측 `[preview-img-diag] asyncFlowFlag:true … succeeded:2, failed:0`, 요청 2개·반복 없음). "여러 번 생성"(①)도 옛 경로 항상실패의 재시도폭풍이었어 성공하니 자연소멸. **라이브 활성버그 해소.** childName 누수가드는 async base에 배선 검증됨(안전). **잔여 = 옛 경로(flag OFF) 잠복버그** — flag 되끄면 재발하므로 나중에 옛 경로 제거(🧹 cleanup) 또는 flag 영구화. `[확인법]` 프리뷰 콘솔 `[preview-img-diag]`에 `asyncFlowFlag:true` + `succeeded` 카운트.
- [ ] **질문 TTS Typecast 전환 — 배포·실측 잔여** — ⚠️ **2026-07-11 실측 인시던트**: 배포 직후 Typecast 403 `UNUSUAL_ACTIVITY_DETECTED`(무료 계정 이상행동 감지, 크레딧 3,826/30,000=13%라 쿼터 아님·행동 기반) — **책 읽어주기 포함 계정 전체 합성 차단**. 해제 = 유료 플랜 구독(무료는 commercial license도 없어 런칭 불가). 재발 방지(순차 합성+ttsCircuit 회로차단) = `fix/tts-burst-circuit`. **2차 인시던트(같은 날)**: 무음 지속 — 근본원인 = 스토리 저장 전 `"anon"` 공유 rate 버킷(`story:anon` 누적·무리셋)이 운영 한도(secret `TTS_Q_STORY_MAX`=60) 초과 → 전 유저 신규 스토리 영구 429 → 회로차단이 세션 잠금. 실측: 동일 IP에서 anon=429·새 storyId=200. 수정 = 세션별 UUID 버킷 + 기본 한도 200(`fix/tts-anon-bucket`) + secret 200 정렬. 코어 = PR #112(질문/버블 Typecast child 통일 + `q2/{hash}` 글로벌 캐시 + 버블 reveal-오디오 동기화). 잔여 = ① main 머지 후 `supabase functions deploy generate-tts` ② 배포 후 실플레이: Typecast 음성·`q2/` 경로·겹침 0 확인 ③ 첫 버블 대기 실측(거슬리면 spec §4.4 B 다음턴 선합성 레버) ④ Typecast 비용 대시보드 실측 ⑤ `COMPANION_LLM` 운영값 확인 — **레이턴시 개선(2026-07-11)**: 코퍼스 씨딩 스크립트(`scripts/seed_tts_corpus.ts`, 버블 통짜 튜플 1,372건/41k자 — ADR-0011)+Q1 선주문(`q1VoicePrefetch`) 구현. 씨딩 --run은 **보이스 확정 후 1회** 실행(교체 시 캐시 전체 무효화 — **q9 현행**(2026-07-16: 5차 보이스 tc_632a759503f3cb7b9c8a717b+tempo 1.0+pitch 0 6후보 청음 확정(q8) 위에 **합성정책 v2** — 3방식 청음(현행/강도/smart)으로 "기본=smart 문맥 연기, whisper 신호만 preset+강도 1.3" 하이브리드 확정, 캐시 해시가 smart면 (prev,text,next) 튜플. 페이지 읽어주기 캐시(`ttsCacheKey`)도 child만 `-v2` 버전 세그먼트 추가 — 구 목소리 페이지 mp3 영구 서빙 갭 해소, 구 `*-child.mp3`는 orphan(🧹 ⑦과 함께 정리). **씨딩 = 2026-07-18 완료·전수 검증됨** — 최종 `합성 556 · 캐시히트 816 · 실패 0 / 1372`, 직후 재실행 전수 확인 `캐시히트 1372/1372`(=100% 커버, 재합성 0). 실행 교훈 2건이 씨더에 반영됨: ⓐ 유휴 keep-alive 소켓 끊김 → `fetchWithRetry`(1차 패스 실패 643건의 근본원인, 재시도 후 실패 0) ⓑ 캐시 히트는 rate-limit 미집계 → 페이싱 생략(재개 실행 2배 단축, PR #248). **크레딧 과금 규칙 확정(2026-07-18 실측 — ADR-0011의 미확인 해소)**: smart의 `previous_text`/`next_text`도 **과금 대상**. 근거 = 대시보드 99,335 vs 코퍼스 계산 본문만 41,616 / 문맥 포함 93,142(차이 ~6k = 목소리비교·청음샘플·스모크). ⇒ **유저 완주 1회 = 약 474크레딧**(실측: 총 30버블 중 24건은 씨딩된 글로벌 캐시로 0원, 이름 포함 6건만 합성 — 단 이 6건도 캐시 키가 글로벌 텍스트 해시라 **동일 (아이이름, 주인공이름, 선택경로) 조합이면 다음 유저도 0원**. 474는 조합이 매번 새로울 때의 상한) → **월 200k 플랜 = 약 420회 완주**(이번 달은 씨딩 9.3만 소진해 잔여 ~210회). 월 400권 이상 판매 시 플랜 상향 필요 — 권당 원가 기여는 ~45원으로 마진 영향은 미미. 재계산 하네스: 이 항목 근거 스크립트는 일회성(scratchpad), 필요 시 `seed_tts_corpus.ts` 열거 로직 재사용) — 씨딩은 최종 보이스 확정 후 1회만(~25k크레딧, sad/whisper 스모크 테스트 선행). 로컬 A/B 비교 도구: `scripts/compare_voices.ts <actorId...> [--tempo N] [--emotion E]` → `littletale-evals/voice-compare/<actorId>/`(gitignore)에 실서비스 대표문장 mp3 저장) ⑥ **질문 캐시 해시 폭 확장 — 완료(2026-07-16)**: 32-bit FNV → SHA-256 prefix 64-bit(16-hex). q9 첫 배포 전 교체라 범프·재씨딩 불필요 ⑦ `GOOGLE_TTS_API_KEY` 운영 env 제거 + 구 `q-*` 스토리지 잔재 정리. spec `docs/superpowers/specs/2026-07-10-question-tts-typecast-sync-design.md`.

## 🟢 이야기 품질

- [ ] **⚠️ async 프리뷰 경로 책 품질 미검증 (flag ON 라이브 리스크)** — `VITE_PREVIEW_ASYNC_FLOW`가 Vercel에서 **ON으로 켜져 라이브**(2026-07-15 확인). 이미지 자동생성은 정상이나, 메모리 `preview-async-2page-flow`상 flag ON엔 **책 품질 게이트(N=4 평균≥5.4 judge)** 도 선행조건이었는데 이게 통과됐는지 **미확정**(코드로 확인 불가·judge 필요). async 경로 = 첫2장 포그라운드 + 18장 백그라운드 텍스트라 과거 품질 스윙(beat-enrich fail-open, 3.6↔6.1↔4.0) 이력 있음(fail-open은 수정 배포됨 `beat-enrich-failopen-timeout`). **flag를 켠 주체가 이 게이트를 확인했는지 먼저 확인**, 미검증이면 async 실책 N=4 채점. `[확인법]` `book-gen-judge`로 async 경로(flag ON) 실생성 책 4권 채점 평균 ≥5.4.
- [ ] **동화책 생성 v2 (`STORY_GEN_V2`) 잔여 병목** — 머지·라이브(judge ~4.2→4.3). 남은 병목 3: ① 측정 신뢰도 ② Writer 순응도 ③ conflict 구체성 검증기 갭. 상세 `docs/superpowers/plans/2026-07-03-*`. (v2 defer: B7·B8·tool schema v2 분기.)
- [ ] **동화 코퍼스 평가 러너 (littletale-evals) — 케이스 확장 잔여** — 러너 머지됨(렌더→A체크→Gemini 채점→report, 서비스 결합 0). 잔여 = 케이스 작성(주은: 48권 전수/이름 변형), 채점자 신뢰도 대조(10케이스 80%), A5 밴드 정책(p13 1문장 발견), README TODO 5건. `[확인법]` `python3 littletale-evals/run_eval.py --label smoke`.
- [ ] **TTS 문장 타임스탬프 → ReadAloud 하이라이트 실동기 (Voice V2)** — `generate-tts`가 `audioUrl`만 반환(타임스탬프 필드 없음). Decision C defer.

## 🟣 이미지 일관성 (조연 배선 라이브 + SceneSpec Step1~6 — 잔여 = 하얀엣지·Step7 확산, 절대룰 #8)

- [ ] **⭐ 실플레이 QA 발견 3건 (2026-07-11, 편집장 육안 — 프로덕션 friendship 1권)** — 이미지 스택 전체 머지·배포 후 첫 라이브 검증에서 발견. 착수 시 **측정 먼저**(하네스 재사용: `scripts/poc_side_char_consistency.ts`·`measure_render_baseline.ts`), 픽스는 별도 브랜치.
  - **① friendship 친구(helpee) 일관성 실패 — 페이지마다 계속 바뀜.** 3참조 배선(#124/#126)이 라이브에서 효과 없음. 용의선상(검증 순서대로): ⓐ friendship은 이름이 범용("친구")이라 `pages` 힌트 판정인데 실제 등장 페이지와 힌트(`[4,5,15,16,17,18]`) 불일치 → 힌트 밖 페이지는 참조 미첨부 ⓑ helpee 초상 생성 실패가 조용히 null 폴백(`generateHelperPortrait` 실패=현행 폴백 설계) → 전 페이지 텍스트-only ⓒ 참조는 붙는데 격한 포즈 드리프트(PoC 알려진 캐비엇의 확대). `[확인법]` 브라우저 Network에서 generate-images 요청 body에 `helpeeReferenceImage*` 포함 여부 + helper-portrait 생성 요청 성공 여부.
- [x] **SceneSpec 결정론 장면 구조화 — Step 1~6 완료, 육안 게이트 통과 (PR #249, 리뷰 대기)** — 이미지 소스를 산문 beat → SceneSpec(cast 매니페스트·서술형 action·place·crowd·emotion)으로 교체. **전 변경 옵셔널 순수 추가**(sceneSpec 부재 시 현행 동작·폴백 무회귀). 설계 = `docs/superpowers/specs/2026-07-17-scene-spec-image-pipeline-design.md`. 파일럿 = friendship s0 A/B 40장 3회 렌더, **결함 11건 → 1건**(잔존 = B권 p15 표정 경미). 위 QA **①·③ 해소**. 렌더 하네스 = `scripts/pilot_scene_spec_render.ts`(`--dry` 무비용 조립검증·`--no-spec` 폴백대조·`--pages=`) ⚠️ 출력 경로가 회차마다 같아 재렌더 전 백업 필수.
  - **실측으로 확정된 인과 4건**(재발 방지 — 이미지 프롬프트 저작 시 참조): ⓐ **무생물에 붙은 의성어는 글자로 그려진다**("끼익끼익"→"kii-eek" 3건). 같은 문장의 "훌쩍훌쩍"은 유출 안 됨 = 얼굴로 표현되는 소리는 글자가 안 된다 → `sceneSafe()`가 순수 의성어만 스트립, 의태어(시각 정보)는 유지. ⓑ **참조 초상은 정체 참조지 무드 참조가 아니다** — helpee **이름**에 감정이 있으면("속상한 친구") 초상이 그 표정으로 굳어 전 페이지를 덮는다. trait 감정어만 지워선 안 풀리고 초상 프롬프트에 표정 중립 명시가 정답(`src/lib/helperPortrait.ts`). ⓒ **금지만 강화하면 과잉 적용된다** — crowd 금지 강화가 없던 cast 부재를 2/40 유발 → 배제 범위를 "목록 밖"으로 한정 + "목록 인물은 반드시 그려라" 양성 지시를 쌍으로. ⓓ **주객전도** = action 산문의 주체가 문법으로만 표시돼 참조 앵커 센 주인공에게 사건이 옮겨감 → `SceneCastMember.action`에 SUBJECT LOCK(역할 구조만 고정, 내용 하드코딩 없음 → 테마 확산에도 성립). C안(48경로 전수 저작) 승격 불필요.
- [ ] **⭐ Step 7 — helpee 저작 6테마 확산 + 구 등장판정 cleanup** — friendship goal.0/1 `traitByWorld` 패턴을 나머지 5테마로. ⚠️ **traitByWorld = 정체(불변 외형)만, 감정어 금지**(위 ⓑ). 구 판정(pages 힌트·이름추론) 제거는 cast 단일소스 안정 확인 후.
- [ ] **앵커 충돌 — 동물 주인공 신체 부위 중복 (프로덕션 잠재, 미해결)** — 텍스트 앵커와 Vision 추출이 **셀 수 있는 부위**를 다르게 서술하면 모델이 고르지 않고 **더한다**(파일럿 실측: "long rounded ears" vs "long, floppy ears" → 귀 4개). 사람은 머리카락이 셀 수 없어 안 터지고 동물만 터짐. dual-anchor 경로(절대룰 #8)라 **커스텀 캐릭터 설명에 사용자가 귀·꼬리를 쓰면 재현 가능**. 프리셋(`PRESET_WORLD`)은 종만 넘겨 기본 경로 노출은 작음. `[확인법]` 동물 프리셋 + 귀 언급 커스텀 설명으로 1권 렌더.
  - **② 하얀 엣지(테두리 여백)** — 일부 페이지에서 이미지 가장자리 흰 띠. full-bleed 크롭 가드(`imageFullBleedCrop.ts`, PR #115~#116)가 못 잡는 케이스 존재. `[확인법]` 재현 이미지 원본 vs 크롭 후 픽셀 검사(가드의 감지 임계 미달 흰띠인지, 크롭 미적용 경로인지).
  - **③ 그림 속 말풍선·한국어 글자 오염** — 기존 P2 "이미지 대사스트립(22.5%)"의 라이브 재확인. **편집장 가설: sceneDescription에 따옴표 대사가 남아 들어가 모델이 말풍선/글자를 그림** → 이미지 프롬프트로 가는 장면 텍스트에서 인용 대사를 전부 서술형 문장으로 변환(strip이 아니라 rewrite)하는 방향. `[확인법]` `grep -n "따옴표\|dialogue\|stripDialogue" supabase/functions/_shared/prompts/image.ts` + 오염 페이지의 실제 sceneDescription에 따옴표 존재 대조.

> **진단(2026-07-09): 주인공 일관성 두 구멍.** ① 초상(1024×1792)이 4.5MB 상한(인라인·원격 fetch 양쪽)에 걸려 참조 null → 상시 실패 가능. ② 프론트 글루가 Vision `appearance`를 버려 텍스트 LOCK 사멸. spec `docs/superpowers/specs/2026-07-09-main-character-lock-revival-design.md`.
- [x] **텍스트 LOCK 관통 (구멍②) 완료** — `generatePortrait`가 appearance 반환 → `visualAnchor.appearance` 병합 → 프리뷰 slim 보존 → 배포된 `buildPageLockSection` 방출. 양경로(프리뷰·본책) 배선·테스트. **(PR `feat/image-char-lock-revival`)**
- [x] **참조 다운스케일 (구멍①) — 조사 결과 non-issue** — 초상 실측 9장 max 1.24MB(4.5MB 초과 0/9) → https 참조 정상 첨부. 4장면 실생성으로 일관성 유지 확인(풀 참조 + prong-2 LOCK). "크기 초과→참조 드롭" 전제 거짓 → 다운스케일 미구현(revert). 진짜 비효율(엣지가 페이지마다 초상 재fetch+char-by-char base64)은 다운스케일 아닌 캐싱/효율 base64로 별도. 상세: `docs/superpowers/specs/2026-07-09-prong1-reference-downscale-before-upload-design.md`.
- [x] **사이드 B+ 프로덕션 배선 완료 — helper(#122)·helpee(#124/#126) 머지·라이브** — orphan `sideCharacterRegistry.ts` 배선(`image.ts:10` 락블록+2/3번째 참조 노트), 초상 1회 생성(`src/lib/helperPortrait.ts`, `generate-character-images` 재사용)+등장 페이지 판정(`PreviewStory.tsx:793` 이름포함 OR `appearancePages` 힌트). C3.3 흡수. 결정·근거 = `docs/superpowers/specs/2026-07-09-side-character-consistency-poc-design.md`·`2026-07-11-helper-consistency-production-design.md`. **잔여 = 위 ⭐QA 3건**(라이브 검증에서 helpee 실패 발견 — 원인규명 중).
- [ ] **다중 조연 2명+ (가족책 동생·엄마·할머니 동시 등장)** — 4참조(주인공+조연3) 희석 리스크 **미검증** — helper/helpee 라이브 안정(위 QA ①) 후 착수.
- [ ] **C3.5 world 이미지 앵커** — 미배선(텍스트 world-building 블록만 존재).

## 💰 원가 절감 (수익성 — 소형·직교, 런칭 전후 무방)

> 재열람 비용은 이미 ~0(코드 검증 2026-07-11): TTS `storyId/page` 캐시·질문 글로벌 해시·이미지 `imageUrl` 있으면 스킵. 반복비용 아님 — 아래는 신규 생성·서빙 원가. 고정비(~6만/월)는 바닥, 손대지 말 것.

- [ ] **이미지 PNG→WebP 변환** ⭐최대 레버 — 책당 30~40MB→4~6MB(5~10배). 스토리지·이그레스 동시 절감, 생성 시 1회 변환. `[확인법]` `uploadPortrait.ts:30` portrait-N.png.
- [ ] **immutable 경로 + CDN max-age 3600→장기** — 현 1시간 제한 원인 = 재사용 경로 덮어쓰기(PR #97 캐시버스트 경위). 경로를 생성마다 새로 파면 장기 캐시로 재열람 이그레스를 CDN이 흡수.
- [ ] **무료이탈 원가 270→~150원** — 미리보기 이미지 3장을 더 높은 인텐트 뒤로 지연 + 초상 스타일 선택 1종만 생성. 저가 프로모 성립 조건(손익분기 전환율 직결 — 가격 분석 2026-07-11).
- [ ] **미전환 무료 자산 수명주기** — 미결제 세션의 초상·미리보기 N일 후 삭제(유료 책장은 영구 약속 유지). 누적 스토리지 증가 감시와 한 쌍.

## ⏸️ 외부 승인 대기 (손 못 댐)

- [ ] **카카오 3B-2** — `[대기]` 비즈심사.

## 🔵 포스트-카카오 대형 (지금 착수 금지)

- [ ] **프롬프트 몰입도 최적화** — 메모리 `post-kakao-roadmap`.
- [ ] **UI 전면 개편** (디자인 시스템 + 에이전트). **지금 폴리시 과투자 금지.** 아래 세부 UI 폴리시 잔여는 이 개편에서 일괄 처리 — 개별 착수 금지.
  - 세부 잔여(참고): PreviewStory 모바일 스프레드 1장 개편 · 아이콘/raw button(HomePage SVG·MyLibrary 탭·Login 카카오) · IllustrationPlaceholder 라디얼 · ImageGenLoader halftone · StoryStudio preview-offer ChatBubble 미통일·로딩 UI·stageBackgrounds orange 잔존(2026-07-05 기준, 재확인 필요) · PreviewStory 쪽수/공유 CTA/작가귀속.
  - 아동 가독성 스케일업(사용자 지시 2026-07-17): **①②③ 전부 완료** — ①폰트/중앙정렬/선택확대/데스크탑 칼럼(PR #237) ②③가로모드: `short` 스크린 컴팩트 힌트 카드 + `computeSquareFlipDims` vh 캡 + RotateHintOverlay(§7.13, 가로폭≥768 기기만 유도). 잔여 = iOS Safari 실기기 확인(실플레이 QA 편입) · 가로폭<768 소형 폰 가로 스프레드 미최적(유도 안 하므로 비차단).

## 🧹 cleanup / Known Bugs (런칭 후)

- [ ] **companion 책 choice-consistency 전수 감사 (growth 등 미확인 테마)** — 2026-07-15 감사(PR #176 계기)가 friendship 돗자리 버그를 잡고 고쳤으나, **6테마 96개 crisisSingle 중 ~12개만 결과-타입 이질성 대조**(전수 아님). 위험 패턴 = "동료별로 해결책 결과 종류가 갈리는"(오리=물체회수/강아지=경로추적류) 위기에서 위기해결 이후 고정 프로즈(p14~p16·p19)가 특정 결과를 가정. growth 및 나머지 crisisSingle 미대조. `[확인법]` 각 crisisSingle의 4해결책 result 타입 대조 + 해당 goal p14~p19 고정문장 렌더(하네스 `scratchpad/verify_choice_consistency.mjs` 패턴).
- [ ] **choice-consistency 자동 게이트 부재** — companion(sprout) 로컬조립 경로(`authoredPagesInRange`)가 `generate-story-pages` postProcessor 검증(`v2Validators.ts` 등)을 **전혀 안 거침** → 위 클래스 버그를 잡는 테스트 0건(`companionBookProse.test.ts` grep 확인). 후보: 각 goal×해결책 조합으로 책 렌더 후 "위기해결 이후 페이지가 안 고른 해결책의 오브젝트명을 언급하지 않음"을 검사하는 게이트.
- [ ] **async 프리뷰 후속 4건 (2026-07-15 이미지 진단 부산물, 비차단)** — ① **이미지 재시도 중복제거(dedup)**: `generateAllImages` 3층 재시도(페이지별 4회 + 8/16초 지연 pass×2 + 수동 '다시 그리기' `retryPageImage`)가 서로 "이미 생성 중"을 확인 안 해 진짜 Gemini 503 시 **같은 페이지 동시 중복생성** 가능. 가드 = `retryPageImage`에 `isGeneratingImage` 무시 + `generateAllImages` 타겟에서 생성중 제외(재시도 자체는 유지 → 전환무해). `PreviewStory.tsx:869,898`. ② **page2 imagePrompt 11자**: authored 템플릿 page2 장면설명이 짧아 그림 품질 저하 소지(page1=56자). ③ **이미지 응답 ~6MB·생성 ~14초**: 6MB는 💰 WebP 레버(위)로 해소, 14초 latency는 별도. ④ **childName 누수가드 wiring 회귀테스트 부재**: base에 childName 포함(가드 활성)을 지키는 테스트 0건 — `stripCompanionAddress` 유닛만 있고 handoff base 리팩터 시 조용히 깨질 수 있음. `[확인법]` `grep -n childName src/pages/PreviewStory.tsx src/lib/sessionHandoff.ts`.
- [ ] **미머지 브랜치 정리** — merged-but-undeleted 110+개, 미머지 stale ~20개. `[확인법]` `git branch --merged main | wc -l`.
- [ ] **책장 in-progress 중복 생성 레이스 (R8)** — in-progress UNIQUE 제약 없음(TOCTOU). `[확인법]` `grep -rin UNIQUE supabase/migrations/` → 0건.
- [ ] **세션 quota 후속 cleanup 4건** — visualAnchor strip 3중복 통합(`sessionHandoff.stripVisualAnchorDataUrl` 공용화, `StoryStudio.tsx` 수제 `startsWith("data:")` 3곳) · uploadPortrait 재시도 `uploadStoryImage` 코어와 공용화 · 티저 업로드 백그라운드화(`StoryStudio.tsx:783` 동기 blocking) · generate-images가 URL 직접 반환(현재 base64 data URL, edge 배포 필요).
- [ ] **edge function `any` 14곳** (6파일). **보류**. `[확인법]` `grep -rn ": any\|as any" supabase/functions/`.
- [ ] **companion 북 연동 잔여 Minor** — StoryStudio 레거시 dbCompleteStory 결제 전 호출(의미론) · 잠금 클라이언트-only(Phase3 서버강제) · authorName Input maxLength 무제한(`maxLength={100}`) · 22P02(불량 UUID)가 transient 문구+재시도 버튼 없음 · optionId 죽은 페이로드 제거.
- [ ] **Strong+companion OFF 자유입력 제거됨** — `StoryStudio.tsx` chat Input 제거(선택지 카드가 유일 입력). **제품 결정 이슈**(UI 폴리시와 별도).
- [ ] **읽어주기/미리보기 리뷰 잔여 (2026-07-11 비차단 묶음)** — ① 미리보기 '계속하기'(PR fix/preview-continue-tap): companion OFF 모드에서 answers 폴백이 `source/optionId` 추가 필드 포함(백엔드 무시 추정 — OFF 경로 라이브면 실측 1회) · flushPendingQ4/onContinue 회귀 자동테스트 없음(다음 수정 시 1개 추가) ② useBubbleSequencer.ts:16 JSDoc stale(`revealedCount` 표기) · `revealTextOnly`에 advancedThis 가드 대칭 · decideBubbleMode 테스트 조합 4/8 ③ Q1 선주문/본류 동시 캐시미스 시 중복 합성(씨딩 후 이름 버블만 잔존 — 무해) ④ 구 `q-*`/`q2/`/`q3/` 스토리지 잔재 + `GOOGLE_TTS_API_KEY` 운영 env 제거(코드 참조 0). `[확인법]` 각 리뷰 리포트 = 세션 기록, 코드 주석에 인시던트 날짜 표기.
- [ ] **잔버그** — cross-turn 중복 힌트 dedup(client plumbing) · hint 후속(regex·hintType·maxChars, UI 버튼폭 확인 후) · hint-theme-v2 dead export·sprout 폴백 문장.
