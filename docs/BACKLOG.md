# BACKLOG — 남은 작업 (단일 소스)

> **이 파일 = "남은 일"의 유일 소스.** 완료된 것은 여기서 삭제하고 git/`history/SPRINT-LOG.md`로 보낸다. finishing 단계에서 수동 갱신(자동 아님).
> 각 항목의 **`[확인법]`** = 비개발자도 10초에 대조(믿지 말고 확인).
> **마지막 전수검증: 2026-07-18** (코드 grep·git 4-way 병렬 대조, `origin/main` 기준). 우선순위 렌즈 = **전환율**.
> **2026-07-18 정합**: 직전 전수검증(07-09) 이후 main에 499커밋 → **완료 14건 삭제 · 폐기 전제 4건 삭제 · 서술 오류 5건 교정 · 🟣 섹션 들여쓰기 복구 · 분산된 "실플레이 QA 잔여" 6건을 🔴 단일 게이트로 통합.**
> ⚠️ **판정 근거는 코드 체인까지 따라간다** — 이번에 "async 경로 책 품질 미검증"이 백로그 서술을 검증 없이 승계한 유령 항목으로 드러났다(🧹 async flag 항목 참조). 항목을 승계할 때 전제가 아직 성립하는지 확인할 것.
> **영속 문서는 untracked 파일(`.superpowers/sdd/`)을 참조하지 않는다 — 새 클론에 없다.**

---

## 🧭 현재 이니셔티브 — sprout 신뢰성 로드맵 (Phase 0→3)

> 상세·근거·성공기준 = `docs/superpowers/specs/2026-07-09-sprout-reliability-layered-roadmap.md`. **컨텍스트가 날아가도 이 표 → 스펙으로 복원.**

| Phase | 목표 | 성공기준(요약) | 상태 |
|---|---|---|---|
| **0 거버넌스** | 목표+성공기준 룰·교훈·문서 정합 | docs-lint 통과·룰 반영 | 진행 |
| **1 · Layer0 — sprout 책 신뢰성+결정론** | 완주 시 항상 표지+미리보기2+CTA+(결제)18장, book-md대로, freeze 0 | 완주 20장 100%·CTA 3장째·결제후 전달 | 코드 완료(#103·#107) · **잔여 = 아래 🔴 실플레이 QA 게이트** |
| **2 · Layer1 — 일관성** | 20p 화풍 동일·글자 0·주인공+주요조연 외형 일관 | 글자≤1/20·화풍불일치≤2/20 | 진행 — SceneSpec Step1~7 머지(#249·#253·#260), 잔여=아래 🟣 |
| **3 · Layer2 — strong 확장** | 6-8세 질문+책(안정화 sprout 미러) | 구조 동형·책 신뢰성 sprout 기준 통과 | ⏸️ **park** — ADR-0013(레벨 구분 폐지·4~8세 sprout 단일). 재개 시 새 ADR |

> ⚠️ 순서 근거: **P1(sprout 견고화)이 진짜 1번.** **P3(strong)은 ADR-0013으로 park**(제품이 sprout 단일 → strong은 백엔드 코드 잔재·UI 비노출). 활성 로드맵 = P0·P1(코드 완료)·**P2(진행 중)**.

---

## 🔴 런칭 차단 (돈 받으려면 필수)

- [ ] **⭐ 배포후 실플레이 QA 1권 완주 — 통합 게이트** — 여러 항목이 각자 "실플레이 QA 잔여"로 흩어져 있던 것을 **한 번의 완주로 동시 검증**하도록 통합. 라이브(배포 프리뷰)에서 sprout+companion 1권 완주하며 아래를 육안 확인:
  - ① **freeze 0 · 20장 100%** (Phase 1 게이트 — 실런타임 재현 시 매출차단으로 재승격) · **CTA 3장째** · **결제후 전달**
  - ② **companion 산문이 저작본 그대로** (LLM 재창작 우회 확인)
  - ③ **챗 카피 3종**: Q10 풀스크린→닫힌 뒤 마무리 멘트→제목 팝업 순서 · 미리보기 거절 시 버블 없이 진행 · 읽어주기 청음(버블 통짜 낭독, 4-5세는 카드 낭독 없음)
  - ④ **페이월 게이트 라이브 육안** (미결제 3장째 화면)
  - ⑤ **모바일 실기기(iOS Safari + Android Chrome)**: BGM 볼륨이 데스크톱보다 작게 들리는지 · 뮤트→언뮤트 반복 후 복구되는지 · **읽어주기 토글이 실제 재생되는지**(모바일 TTS 무음 리포트 = 원인 미확정, 오토플레이 제스처 정책 후보 확신도 45%)
  - ⑥ **iOS Safari 가로모드** 스프레드·RotateHintOverlay
  - `[확인법]` 위 6개 항목 체크 + `PreviewStory.tsx:906,951-955,965-971`
  - `[선행]` `supabase functions deploy story-questions`(챗 카피는 Edge 번들 — 미배포면 라이브 미반영) · `supabase functions deploy chat-summary-titles`(`e5ae12a` 명시) · `supabase functions deploy generate-tts`
- [x] **🔒 Storage 객체 열거 노출 — ✅ 해소 (적용·S1·S2 전부 통과, 2026-07-18)** — 3개 버킷 SELECT 정책이 `TO public`이라 **프론트 번들의 anon publishable 키만으로 전 이용자 폴더 열거가 가능**했다(2026-07-18 실측: `story-images`·`character-portraits` 루트→userId→storyId 트래버스 성공). 아동 창작물·초상이 대상. 해법 = 버킷 `public=true` 유지(엣지 참조 초상 raw fetch 보존 — 절대룰 #8)하고 anon SELECT만 소유자 범위로 축소. PR #268 머지 + **2026-07-18 대시보드 SQL Editor로 프로덕션 적용 완료**.
  - ✅ **S1 열거 차단 통과** — 3개 버킷 + 하위 트래버스 전부 `[]` 재실측
  - ✅ **S2 엔드포인트** — 공개 읽기가 인증 거부 아닌 `{"statusCode":"404","error":"not_found"}`(객체 조회 도달) → RLS 우회 경로 정상
  - ✅ **S2 읽기 유지 통과 (실객체 검증)** — 프로덕션 실제 페이지 이미지를 **인증 헤더 없이** 요청 → `HTTP 200 · 40,504 bytes · image/webp`, 유효한 WebP 파일 수신. 이는 엣지가 참조 초상을 당길 때와 **동일 조건**(`referenceImageForGemini.ts:37-41`의 인증 없는 raw fetch)이므로 절대룰 #8 경로가 온전함을 실증한다. `character-portraits`도 없는 객체에 권한거부가 아닌 `not_found` 반환(객체 조회 도달) — 동일 변경을 받았으므로 같은 결론.
  - 💡 **검증 설계 교훈**: 처음엔 "신규 1권 생성 → 캐릭터 일관성 육안"을 요구했으나, 엣지가 쓰는 것도 결국 **인증 없는 공개 URL fetch**라 **실제 URL 1건이 무인증 200을 주면 그것으로 증명된다.** 비싼 검증(책 1권 생성)을 싼 검증(curl 1회)으로 대체 가능했다. 다음에도 "그 경로가 실제로 무엇을 하는가"를 먼저 보고 검증을 설계할 것
  - 🔍 **부수 발견 — 마이그레이션 드리프트**: `Anyone can view story tts` 정책이 **프로덕션에 처음부터 없었다**(story-tts 관련 정책 0건). 리포의 `20260630000000_create_story_tts_bucket.sql`은 이를 만들게 돼 있는데 프로덕션엔 미반영 — 버킷 자체는 존재(TTS 씨딩 1372건 성공). 정책 0건이라도 동작하는 이유 = 쓰기는 service_role·읽기는 공개 URL 둘 다 RLS 우회. **지금 문제는 아니나 리포↔프로덕션 스키마 신뢰도가 100%가 아니라는 증거**
  - ⚠️ **대시보드 직접 실행이라 `supabase_migrations` 이력에 미기록** — 나중에 `db push`가 재실행을 시도하면 `CREATE POLICY` 중복 에러. CLI 인증(현재 `permission denied to alter role`로 막힘) 복구 시 정리할 것
- [ ] **⚠️ 마이그레이션 배포 자동화·알림 부재 (이번 사고의 구조적 원인)** — CI(`.github/workflows/ci.yml`)는 `npm test`/`typecheck`만 돌고 supabase CLI를 호출하지 않으며, `deploy-reminder.yml:25-28`은 `supabase/functions/` 경로만 감시해 **마이그레이션 변경엔 리마인더조차 안 뜬다**. 실제로 PR #268을 머지한 뒤 "닫혔다"고 오인했다가 열거가 그대로인 것을 재측정으로 발견했다(2026-07-18). **최소 조치 = `deploy-reminder.yml` 감시 경로에 `supabase/migrations/` 추가.** `[확인법]` `grep -n "paths:" -A5 .github/workflows/deploy-reminder.yml`.
- [ ] **⚠️ in-progress DB row 공유 결함 (진행중 DB 삭제를 막는 근본 원인)** — `getOrCreateInProgressStory`(`storyPersistence.ts:28-37`)가 프로필의 **최신 in-progress row를 무조건 재사용**하고, 새 이야기를 시작해도 이전 row를 닫지 않는다(`status` 전이는 `completeStory`뿐). 반면 로컬은 여러 기록을 갖는다(`MAX_SAVED_STORIES`) → **여러 로컬 이야기가 같은 DB row를 가리킨다.** 재현: A 진행(row R) → 이탈 → B 시작 → B 첫 자동저장이 R 재사용 → **A를 지우면 B의 내용·그림이 함께 소멸**. 이 때문에 진행중 탭 삭제를 로컬 전용으로 축소했다(ADR-0012 §2 개정). **이걸 고쳐야 중도 이탈자가 자기 DB row를 지울 수 있다.** 후보 = 새 이야기 시작 시 이전 row를 닫기(status 전이 신설) 또는 로컬 기록별 row 분리. ⚠️ 백로그 🧹 "책장 in-progress 중복 생성 레이스(R8)"와 같은 뿌리 — **함께 설계할 것**. `[확인법]` `grep -n "eq('status', 'in-progress')" src/lib/storyPersistence.ts` + 새 이야기 시작 시 이전 row를 닫는 코드 0건.
- [ ] **🗑️ 삭제 잔여 — story-tts 음성 + 고아 자산 GC** — 삭제 진실화 본체는 완료(ADR-0012). `MyLibrary` 삭제가 이제 DB row + `story-images/{userId}/{storyId}/`를 실제로 지우고, 실패는 사용자에게 알린다. **잔여 = 클라이언트 권한으로 도달 불가한 것들**: ① **`story-tts/{storyId}/` 읽어주기 음성** — `storage.objects` 정책 0건이라 브라우저가 list·delete 불가, 경로에 userId가 없어 소유자 범위 정책도 못 만듦 → **service_role 엣지 필요**. `deleteStoryEverywhere`의 `deferredToServer` 반환값이 그 접점(현재 소비부 0건). 🚫 같은 버킷의 **`q9/` 전역 캐시는 절대 삭제 금지**(전 유저 공유, 씨딩 코퍼스 1372건 파괴) ② **`character-portraits/**` 고아** — `{userId}/{characterUuid}/`라 storyId 매핑이 없고 조연 초상은 `crypto.randomUUID()`(`helperPortrait.ts`)라 어디에도 기록 안 됨 ③ **DB 행 생성 실패 시 `{userId}/{portraitUuid}/` 잔여물** — 측정 결과 티저는 Q4·앵커는 완주 직전이라 자동저장이 이미 여러 번 돈 뒤이고, 이 경로는 프로필 id 부재로 DB 행 자체가 없을 때만 발생(그땐 지울 행도 없어 fail-closed로 일관) → **좁은 케이스, 코드 변경 대신 GC 대상으로 등재**. 처리방침엔 *"일부 생성 자산은 즉시 파기되지 않을 수 있음"*으로 기재. `[확인법]` `grep -rn deferredToServer src/` → 소비부 0건 · `ls supabase/functions/ | grep -i 'delet\|purge\|cleanup'` → 없음.
- [x] **법정 페이지 + Footer 전역 배선** — 브랜치 `feat/legal-pages-footer`(설계 §3-1~§3-4b). `/privacy`·`/terms` 신규 + 정보성 8페이지 Footer(몰입 페이지 제외) + 동의 체크박스 실링크 + 환불 고지(전상법 17조 6항 요건 1) + 로그인 유저 동의 게이트 신설.
  - 🔴 **동의 게이트 결함 수정** — `payments.ts`의 `isAnonymous` 조기 반환 때문에 **로그인 유저는 약관 동의를 아예 안 거치고 결제**했다(설계 §1-5 결함 3). 약관 검사를 분기 밖으로 빼고, 이미 동의한 유저는 `profiles.terms_agreed_at`+버전 일치 시 건너뛴다(재동의 강요 = 전환율 손실). 회귀 테스트가 **구 동작을 단언하던 기존 테스트를 대체**한다(`payments.test.ts`).
  - 🧪 **법정 문구 정적 가드 신설**(`src/lib/legalDocs.test.ts`, 14 테스트) — 약관·처리방침은 문구 자체가 산출물이라 typecheck·렌더가 다 통과해도 **법적으로만 틀릴** 수 있다. 금지 문장(법정대리인 동의·미열람 7일 환불)과 🔒 미리보기 수량 불변식을 CI에 못박음.
  - ✅ **마이그레이션 적용 완료 + S5 실측 통과**(2026-07-19, SQL Editor 직접 실행). 적용 전 드리프트 0(`terms%` 컬럼 0행), 적용 후 컬럼 2개·기존 **191행 보존**. `profiles`는 이번이 최초 소비처라 트리거·RLS가 실측된 적 없었으나 **전부 실증**: `on_auth_user_created` 활성(191행이 그 산물) · 익명 유저도 `role=authenticated`라 `TO authenticated` 정책이 동일 적용 · **upsert 반환 1행**(조용한 0행 유실 없음, `updated_at` 갱신이 실쓰기 증거) · 읽기 경로 정상. 검증 후 `terms_*` NULL 복원해 동의 테이블 청결 유지.
  - 💡 **검증 설계 교훈(B0에 이어 재적용)**: 초안 계획은 "두 경로 각각 1회 실결제"(책 2권 생성)였으나, 미지수는 **"인증 클라이언트의 profiles upsert가 RLS를 통과해 행을 되받는가"** 하나뿐이었다. 같은 PostgREST 경로를 **curl 1회**로 때려 동일하게 증명 — 책 생성 0권. UI 배선은 정적 가드 14건 + 모달 육안(결제 완료 불필요)으로 분리 검증. **"그 경로가 실제로 무엇을 하는가"를 먼저 보고 검증을 설계하면 비싼 검증이 대개 불필요해진다.**
  - 💡 **부수 발견**: 처리방침 초안이 *"삭제 시 삽화·음성 파일이 삭제된다"* 고 적었으나 **거짓** — `story-tts`는 `deferredToServer`에 쌓일 뿐 소비부 0건(위 🗑️ 항목). 문구를 "음성은 함께 삭제되지 않고 남습니다"로 정정. **§6 대조표가 실제로 거짓 문장을 잡아낸 사례.**
  - ⚠️ **자기 정정**: 초안 리포트는 `/checkout`을 "동의 게이트를 추가해야 할 두 번째 결제 경로"로 등재했으나 **틀렸다.** 진입점을 추적하니 `/cart`·`/checkout`·`/order-tracking`은 **BookShop·GoodsShop(=실물상품, `ENABLE_PHYSICAL_GOODS` 뒤라 라우트 미등록)에서만** 도달 가능한 죽은 체인이었다. 고칠 대상이 아니라 **지울 대상**이다(아래 🧹 재등재). 겸: **설계 §3-2에서 Footer 대상에 Cart·Checkout을 넣을 때 도달 가능성을 묻지 않았고**, 리뷰어의 Checkout 레이아웃 지적도 그대로 수용해 **도달 불가 페이지의 레이아웃을 고쳤다**(무해하나 낭비). ⇒ **교훈: 어떤 페이지를 고치거나 배선하기 전에 "여기 어떻게 들어오는가"(진입점 grep)를 먼저 묻는다.** 리뷰 지적도 그 질문을 통과한 뒤에 수용한다.
- [ ] **콘텐츠 안전성 육안 전수 검수 (런칭 전)** — 키워드 스캔(2,341 문자열 × 8버킷, 2026-07-17)은 통과(발판 1건 수정)했으나 "문맥상 이상한 질문"류는 키워드로 못 잡음 → 부모 신뢰 관점 육안 전수 필요: judge를 **안전성 렌즈로 테마당 1개 순차**(시트 8경로×6테마 ≈480턴 정독 — 위험 행동 모방·열·낙하·섭취·동물 취급·정서(놀림/배제)·낯선 사람) + 확립 기준을 `companion-copy-review` 스킬 P15로 추가. `[확인법]` 테마별 judge 리포트 6건 + 스킬에 P15 존재(현재 P1~P14).
- [ ] **TTS Phase3D 하드닝** — 책읽기(유료) TTS `verify_jwt=false` + 결제검증 0 → 유료 음성 무단호출 가능. `[확인법]` `grep -A1 generate-tts supabase/config.toml` → verify_jwt=false · `grep -n "payment" supabase/functions/generate-tts/index.ts` → 0건. (질문TTS 비용가드는 완료.)
- [ ] **Toss 실결제** (Phase 3D) — **사전 준비 완료(브랜치 `feat/payment-prep-toss`)**: 결제 게이트웨이 추상화(`src/lib/payments.ts` `requestPayment` 단일 진입점, `VITE_TOSS_CLIENT_KEY`·`loadTossPayments` seam) · 확정 플로우(익명=계정→결제 2단계, 로그인=결제만) · 서버측 승인 유일화(`confirm-payment` Edge, service role, `TOSS_SECRET_KEY`→`/v1/payments/confirm` 스텁) · **서버측 결제강제 완료**(`_shared/paymentGate.ts` + `generate-images/index.ts:87-113` 402 fail-closed + RLS `REVOKE UPDATE(payment_status)`). **"키만 꽂으면" 되는 구조.** `[대기]` 사업자 등록증·Toss 심사→키 발급. `[잔여 구멍]` mock 단계는 confirm-payment가 소유권만 검증(결제 실검증 X) → 진짜 강제는 `TOSS_SECRET_KEY` 주입 시 완성. `[확인법]` `grep -in toss package.json` → 아직 SDK 미설치(seam만).

## 🟡 전환율 레버 (최우선 직결)

- [ ] **미결제 완주 재개→결제 + 로그인 진행중 탭 DB 소스화** ⭐ — 한 덩어리. `MyLibrary.tsx` 진행중 탭이 localStorage(`getSavedStories`)만 소비 → ① 미결제 완주 이탈자가 재방문해도 미리보기→결제 직행 경로 없음(재방문 결제 회수 상실) ② 로그인 유저가 다른 기기 진행분 못 봄. **DB엔 이미 데이터 있음**(`storyPersistence.ts:160` `loadInProgress()` — MyLibrary 미참조). 전환율 직결. `[확인법]` `MyLibrary.tsx:11,38,48` — localStorage import + `.eq('status','completed')`만.
- [ ] **페이월 낭독 티저 — 미리보기 1p 낭독 재생만 잔여** — 게이트 본체 구현 완료(PR `feat/paywall-conversion-ui`): 블러 18p 썸네일(스켈레톤만 — 결말 노출 0)+왼쪽 캐릭터 초상+말풍선 "{이름} 작가님!"+표지 제목+부모 프레임 subcopy, 데스크톱·모바일 양쪽. ⚠️ 경계 유지: 호칭 문구는 UI 레이어 전용(`src/lib/paywallCopy.ts`) — 책 본문 유입 금지. `[확인법]` `PaywallGate.tsx`에 `audio|play|낭독` 0건. (라이브 육안은 🔴 QA ④로 이관.)
- [x] **무료 미리보기 2장 → 4장** — 완료(`feat/free-preview-4-pages`). 상수 2곳(`storyConstants.ts`·`_shared/paymentGate.ts`) + 게이트 경계 테스트 갱신. **⚖️ 충돌 처리 결정(2026-07-19)**: 아래 "무료이탈 원가 270→150원"과 정면 충돌하는 건이라 함께 판단했고, **4장을 택하고 원가 항목을 4장 전제로 재정의**하기로 했다. 근거 = ①프리런칭이라 A/B 트래픽이 없어 "감으로 정하지 말 것"이 실행 불가 ②무료 이탈자 수 자체가 아직 적어 원가 노출이 작다 ③우선순위 ②(전환율 시그널)가 원가 최적화보다 앞선다 ④전상법 17조 6항 요건 2 강화(환불 제한 근거)는 4장 쪽 이득. **재검토 트리거 = 실사용 전환율 데이터 확보 시점.** 아래 원문 유지(판단 근거였으므로): `storyConstants.ts:35` `FREE_PREVIEW_PAGES` 상수 변경이 코어. **⚖️ 부수 효과: 전상법 17조 6항 요건 2("시험 사용 상품 제공")가 강해져 환불 제한 근거가 단단해진다** — 설계 `docs/superpowers/specs/2026-07-18-legal-pages-and-storage-access-design.md` §7-A L1. ⚠️ **트레이드오프 2건**: ① 💰 "무료이탈 원가 270→150원" 항목과 **정면 충돌**(미리보기 이미지 2장 추가 생성 = 무료 이탈자 원가 상승) — 두 항목은 반드시 같이 결정할 것 ② 전환율 방향 불명(더 보여주면 결제 이유가 줄 수도, 늘 수도) → **A/B 없이 감으로 정하지 말 것**. 🔒 **약관·스펙에 페이지 수를 숫자로 박지 않는다** — 박으면 상수 변경이 약관 개정·`terms_version` 상승·전 유저 재동의를 유발한다. `[확인법]` `grep -n FREE_PREVIEW_PAGES src/lib/storyConstants.ts`.
- [ ] **콘텐츠 교체×에셋 로드맵 — Phase A·B·C 배치 완료, 문서 마커만 미갱신** — 게임화 1·2단계+피벗+실플레이 픽스 전부 main 머지. **에셋 실측: 힌트카드 `public/assets/choice-cards/` 631장 · 씬 배경 `public/assets/scenes/` 66개(6테마×5씬×반응형 + 테마 6) = Phase C1·C2 배치 완료**, 골든템플릿 v2 이관(Phase B)도 6테마 전량 머지. **잔여 = 로드맵 문서에 Phase별 완료 마커 반영**(문서 `docs/superpowers/specs/2026-07-12-content-asset-replacement-roadmap.md`에 완료 표기가 아예 없어 stale) + 재편집 라운드 발생 시 ⚠️팔레트-워크북 역동기화 주의. `[확인법]` `ls public/assets/choice-cards/ | wc -l` → 631.
- [ ] **아이의 Q1 선택이 책에 반영되는 시드가 24개 중 9개뿐** — `companionBookProse.ts`의 `PLAY_PROSE`에서 `%PLAY_ACT%`(Q1 출발 카드 주입 슬롯)를 쓰는 배경이 **adventure 4시드 전부 + 나머지 5테마는 시드0 하나씩** = 9시드. 나머지 **15시드는 아이가 뭘 골라도 책 p2가 고정 문장**이다. "아이가 공동 저자" 차별점과 직결. 같은 구조가 `%APPROACH_ACT%`·`%OBSTACLE_ACT%`·`%MID_ACT%`·`%CELEBRATE_ACT%`에도 있는지 미확인. `[확인법]` `PLAY_PROSE` 블록에서 배경별 `%PLAY_ACT%` 유무 대조 (2026-07-20 PR #295 검수 중 발견 — 그 PR의 bookFrag 10장은 이 구조 때문에 현재 no-op).
- [ ] **companion 챗 카피 간결화 — `*Chat` 열 반영만 잔여** — 코어 전부 main 머지(PR #201 간결화 / #213 Q2 질문 / #222 편집원칙 P1~P14·전환어 22건 / #223 피날레 순서·거절 버블). 편집 원칙 단일 소스 = `.claude/skills/companion-copy-review`. **잔여**: ① 워크북/codegen에 `*Chat` 열 반영(ADR-0010 — 미반영 시 재생성이 오버라이드 덮어씀. 현재 `scripts/gen_chat_overrides_snapshot.ts` + 가드 테스트 `companionChatOverrides.test.ts`가 CI에서 덮어쓰기를 잡으므로 **리스크는 완화됨**) ② Q9 질문 꼬리 다양화 ③ `seed_tts_corpus` 시딩 단위(문장) vs 런타임 키(버블) 불일치 확인. (배포·실플레이 QA는 🔴 게이트로 이관.) `[확인법]` `node --test supabase/functions/_shared/prompts/companionAuthoredRun.test.ts` 간결 가드 3건.
- [ ] **로딩 속도 (3~4분 대기 단축)** — 완주 직전 이탈 방지. 미착수.
- [ ] **STT (음성 답변)** — 4-6세 혼자 완주. Voice V2 다음 라운드, 유아 발음 인식률 검증 후(defer). (질문 읽어주기 TTS는 라이브.)
- [ ] **리퍼럴 "친구 결제 완주 시 무료 1권"** — `[대기]` Toss. 악용 가드 필수: 보상 트리거 = 친구의 **결제 완주**(가입·무료 아님), 자기추천·중복계정 dedupe. 성장 주 레버(가격 인하 아님 — PRODUCT.md 가격 결정). `[확인법]` `grep -rn "referral|추천인" src/ supabase/` → 0건.
- [ ] **런칭프로모 6,900 기간한정 배선** — `[대기]` Toss. 만료 카운터 노출 필수(영구 저가 굳음 방지). 상시 얼리버드 4,900 폐기. `[확인법]` `src/lib/checkoutProduct.ts:6` price 9900 고정.

### 머지 후속 (코어 완료 — 배포·검증만 잔여)
- [ ] **sprout 결정론 북 — 최종 검수 플래그 P2~P4 (Phase 1b)** — 본체 머지 완료 = PR #107(6테마 48권 20p 결정론 프로즈 전수 저작 + 아이 선택 반영 · 불변식 게이트 `1555f8b` · 5축 종단 감사). **P1 서버측 결제강제는 완료**(`_shared/paymentGate.ts`, 🔴 Toss 항목 참조). **잔여 = P2 이미지 대사스트립·legacy테마 경계검증 · P3 자가치유 이미지 결제게이팅·`%SOL_ACT%` 존댓말 가드 · P4 폴리시**(친구/아이 호칭·magic premise·p17 축하디테일·growth 상상안경·검수시트 beat렌더). 감사 대시보드 https://claude.ai/code/artifact/79214cec-2bfc-4cf3-be40-39b47f46021b
- [ ] **미리보기 세션 quota 잔여** — 코어 머지 완료. 잔여 = 프로덕션 E2E · Vercel env 정리(VITE_SUPABASE_* 누락 주의). (후속 cleanup 3건은 🧹 참조.)
- [ ] **질문 TTS Typecast — 운영 실측 잔여** — 코어 = PR #112(질문/버블 Typecast child 통일 + `q2/{hash}` 글로벌 캐시 + 버블 reveal-오디오 동기화). 보이스 확정 = q9(`tc_632a759503f3cb7b9c8a717b`, tempo 1.0·pitch 0) + **합성정책 v2**(기본=smart 문맥 연기, whisper 신호만 preset+강도 1.3 / 캐시 해시는 (prev,text,next) 튜플). 페이지 읽어주기 캐시도 child만 `-v2` 세그먼트 추가. **코퍼스 씨딩 완료(2026-07-18)** — 전수 검증 `캐시히트 1372/1372`(100% 커버·재합성 0).
  - **잔여**: ① 배포 후 실플레이에서 Typecast 음성·`q2/` 경로·겹침 0 확인(🔴 QA와 함께) ② 첫 버블 대기 실측(거슬리면 spec §4.4 B 다음턴 선합성 레버) ③ Typecast 비용 대시보드 실측 ④ `COMPANION_LLM` 운영값 확인 ⑤ 구 `q-*`/`q2/`/`q3/` 스토리지 잔재 + 구 `*-child.mp3` orphan 정리(🧹와 함께)
  - **원가 확정(2026-07-18 실측 — ADR-0011 미확인 해소)**: smart의 `previous_text`/`next_text`도 **과금 대상**(대시보드 99,335 vs 본문만 41,616 / 문맥 포함 93,142). ⇒ **유저 완주 1회 ≈ 474크레딧 상한**(30버블 중 24건은 씨딩 캐시로 0원, 이름 포함 6건만 합성 — 이 6건도 동일 (아이이름,주인공이름,경로) 조합이면 다음 유저도 0원) → **월 200k 플랜 ≈ 420회 완주**(이번 달 잔여 ~210회). 월 400권 이상 판매 시 플랜 상향, 권당 원가 기여 ~45원으로 마진 영향은 미미.
  - ⚠️ **인시던트 이력(재발 방지)**: ⓐ Typecast 403 `UNUSUAL_ACTIVITY_DETECTED` — 무료 계정 이상행동 감지(쿼터 아님·행동 기반)로 **계정 전체 합성 차단**, 해제=유료 플랜(무료는 commercial license 없어 런칭 불가). 대응=순차 합성+`ttsCircuit` 회로차단 ⓑ `"anon"` 공유 rate 버킷 누적으로 전 유저 신규 스토리 영구 429 → 세션별 UUID 버킷 + 한도 200. spec `docs/superpowers/specs/2026-07-10-question-tts-typecast-sync-design.md`.

## 🟢 이야기 품질

- [ ] **질문 전수 정리 → 일괄 문법 교정** (2026-07-10 결정) — **왕복 도구 라이브, 6테마 편집 라운드 반영 완료**(adventure #351·family #355·nature #362 머지 + magic #367 검수 PASS / friendship·growth 검수 클린 무변경). 착수 전 실측 완결: 챗 질문·버블은 **100% 결정론**(`renderAuthoredTurn` — LLM 0콜, garnish flag만 예외)이라 전 경로 트리 추출 가능. 도구 = `gen_workbook.ts`(팔레트→xlsx, 80행×5칸) / `apply_workbook.ts`(xlsx→팔레트, TS AST 치환). 🟡챗전용·🟠책공용 색 구분은 `companionBook.ts` 소비 필드 전수 실측 기반(화이트리스트 — 미등재 필드는 안전하게 🟠). **잔여**: ①머지된 카피 배포(story-questions·generate-preview-pages·chat-summary-titles) ②ro 12칸/테마(조립문·팔레트 미저작 프레임)은 편집 불가 — 필요 시 팔레트 materialize 별건. `[확인법]` `node --test scripts/workbook_map.test.ts` (맵↔렌더러 드리프트 가드).
- [ ] **[Phase 2 이후] 동화책 20p 심화 + quality agent** (2026-07-10 결정) — 위 "sprout 결정론 북 최종 검수 플래그"에 더해: 책이 채팅 전 내용·선택지를 담되 **채팅 순서대로 끼워넣기가 아니라 전체 흐름 재배치 + 부수 내용 보강**으로 시중 동화책 수준으로 꽉 채움. 사용자 권당 수작업 + **동화책 quality agent** 구축. 결정론 저작 구조(ADR-0006) 위에서 진행.
- [ ] **동화 코퍼스 평가 러너 (littletale-evals) — 케이스 확장 잔여** — 러너 머지됨(렌더→A체크→Gemini 채점→report, 서비스 결합 0). **잔여 규모 실측: 케이스 3건 / 목표 48권 전수** — 사실상 미착수. 그 외 채점자 신뢰도 대조(10케이스 80%), A5 밴드 정책(p13 1문장 발견), README 미체크 5건. `[확인법]` `wc -l littletale-evals/evals/cases.jsonl` → 3 · `python3 littletale-evals/run_eval.py --label smoke`.
- [ ] **동화책 생성 v2 (`STORY_GEN_V2`) 잔여 병목** — 남은 병목 3: ① 측정 신뢰도 ② Writer 순응도 ③ conflict 구체성 검증기 갭. 상세 `docs/superpowers/plans/2026-07-03-*`. (v2 defer: B7·B8·tool schema v2 분기.) ⚠️ flag 기본값은 **OFF**(`_shared/featureFlags.ts:28`) — 라이브 ON 여부는 코드로 확인 불가, 응답 필드로만(`docs/DEV-LESSONS.md:71`).
- [ ] **TTS 문장 타임스탬프 → ReadAloud 하이라이트 실동기 (Voice V2)** — `generate-tts`가 `audioUrl`만 반환(타임스탬프 필드 0건). Decision C defer.
- [ ] **선택 반영 배경 (ADR-0014) — adventure·growth 잔여(base 씬 선행)** — 배경이 아이가 Q3에 고른 **목표**를 반영(seed×goal×act 4축, `docs/decisions/0014-goal-reflected-backdrop.md`). Phase 1 배선=머지(PR#336). **Phase 0(데스크탑 flash 전환)·Phase 2(4테마 전량)=머지(PR#342·#345).** ⚠️#345는 마지막 커밋(손잡기 뒷모습) 푸시가 머지 클릭과 경합해 머지에서 빠짐 → PR#348에 체리픽 복구. magic·family·friendship·nature **16시드×8 = 128장 배포**(모바일 flash 3:4 / 데스크탑 flash 16:9 2×업스케일). `SEEDS_WITH_GOAL_BG`·`GOAL_PAIR`에 16시드 전량, 드리프트가드가 백엔드 `goalPairForSeed`와 대조. 파이프라인=`scripts/bg-pipeline/`(콘티 단일소스, 리포 커밋). **base 씬 결손 해소(2026-07-21)**: adventure 초록언덕(씬6)·growth 4곳(도서관·무대·미술교실·자전거동산=씬6~9) 저작·배포, 6테마 전량 `SEED_SCENE_MAP` 매핑(콘티=`scripts/bg-pipeline/bg_base_scenes.mjs`, 씬6+는 문자열 키로 1~5 클램프 우회, 에셋 실존 가드 테스트 추가). **adventure·growth 목표 배경도 완결(2026-07-21)**: SHOT_SPEC 8시드 콘티 저작 → 64파일 생성·육안 QA(재롤 13+6, 로프귀·참조복사·완성형 함정) → 옵트인 — **6테마 × 4시드 × 목표 2 × 막 2 전량(192파일) 배포, 이니셔티브 종료.** `[확인법]` `ls public/assets/scenes/*-s[0-3]-g[01]-a[23]*.webp | wc -l` → 192. friendship 사람 필요 목표 5종(손잡기·친구 웃게·세번째 친구·팀 껴주기·간식 나누기)은 순수 뒷모습(얼굴 0)으로 직접 표현 — 상징·사물 표현을 대체(사용자 재확정, PR#348 리뷰 대기), 사물·동물 목표(모래성·다친 새·돗자리)는 유지. magic 요정은 humanoid helpee. `[확인법]` `node --test src/lib/backgroundSlots.test.ts`(드리프트 가드) · `ls public/assets/scenes/*-s[0-3]-g[01]-a[23]*.webp | wc -l`(=128).

## 🎮 게임 8종 로스터 (런칭 전, 비차단 — 킬스위치 §5)

> 상세·순서·근거 = `docs/superpowers/specs/2026-07-20-game-8-roster.md`. 사용자 결정 "8종 다 안전하게"(2026-07-20).
> ⚠️ **비차단** — 로스터 §5 킬스위치: 완주율 시그널이 게임무관이면 이 투자는 재평가 대상.

- [ ] **게임 — 최종 목표 = "매 이야기 무조건 1회·선택을 플레이한다"(로스터 §11, 2026-07-21 사용자 확정)** — 게임 3종 라이브(sparkle·dodge·lure, §10 폴리시 4건 완료 #340/#341/#343). 이제 §11 로드맵이 인수:
  - [x] **P0 카드 변형 아키텍처** — 구현·검증 완료(2026-07-22, PR #358): `GameSlot.variants[cardIdx]`+`resolveGameSlot`(폴백=기본 카피), cardIdx=`branchHintOptions` 인덱스, 6경로(magic.2 blow variant · friendship.0-A/1-A **카드 원문+그림 재저작** — 달려넘기·꽃잎), §10 잔여 3픽스(먹구름3·dodge 스케일·lure 고스트 힌트) 흡수, dev 시드 오버라이드 + 인스토리 E2E(실챗 magic.2 카드B→blow, `.game-verify/p0/`). ⚠️ 머지 후 **`story-questions` + `chat-summary-titles` 동시 배포** 필요(팔레트 재저작이 챗·책 양쪽에 흐름) — 배포 전까지 라이브는 옛 카드(안 깨짐, 인덱스 기반).
  - [x] **P1 아동게임 딥리서치 → game-design 스킬 v2** — 종결(2026-07-22): 확정 21·반박 1·미검증 ~13(리포트 `2026-07-21-kids-game-research.md`) → 스킬 v2에 수치 기준 반영(타깃 ≥18mm·정밀드래그 금지·동시 발화·무언어·무벌). 오디오 축은 미검증 잔존 — 병목되면 그 축만 재조사.
  - [x] **P2 게이트 강제** — 완료(2026-07-22): reviewer 항목 8 신설(게임 파일 변경 PR에 스킬 v2 체크(감정 5줄·수치 기준·브라우저 증거) 없으면 FAIL, 소규모는 해당 항목만) + game-design 스킬에 PR 게이트 절.
  - [x] **R3 실플레이 폴리시(P0 라이브 직후, 사용자 판정 6결함)** — 완료(2026-07-22, PR #363): lure 피날레 완결(allGathered 종료조건+rAF 정지 버그) · 스테이크 도입(dodge 피격/sparkle 먹구름 = 칸 -1, ADR-0015 스테이크≠벌) · 먹구름 방울 추적(난이도↑) · ComboBadge · blow 원근 강화 · 점프 원형 썸 버튼. 재발방지 = 스킬 v2.1 **셀프 플레이 5축** 승격 + reviewer 항목 8 ④(spec §12).
  - [x] **R4(R3 라이브 직후, 사용자 판정 2건)** — 완료(2026-07-22): lure 성공 문구 중복 → 셸 오버레이 하나로 통합 · sparkle **끝판 교착**(먹구름이 마지막 방울에 수렴, 실패해야 재스폰되는 역설) → 남은 방울 ≤2 추적 OFF + 근접 조향 컷오프. 완주 E2E 실증(spec §12.3, 5축 서술 보강).
  - [x] **P4 아이 테스트** — 통과(2026-07-22, 사용자): 아이들 실플레이 "재밌다" → §5 킬스위치 열림, P3 착수 확정.
  - [ ] **P3 24조합 커버리지 저작(7종: +G5·G6·G7·G8 신규, 사용자 확정 A안)** — 진행 중(2026-07-22). 실행 계획 = 로스터 spec §13 + 배정표 spec(24행, 반증 2R 통과, #368). 진행: ST-A ✅(#368) · ST-B 배치1 adventure 3조합 ✅(#369 머지, **6/24** — 구르기 프로토는 사용자 라이브 판정 "좋다"로 게이트 통과) · R6 위험물 테마 스킨(복어·벌)+vivid 배경 v2 ✅(#370) · R6c 물보라 피날레 아치 ✅(#373) · **ST-B 배치2 magic.1/3·family.2/3**(미끄럼 slide 프로토·젤리·물줄기+무지개 궤적·깃털+알람시계+별빛 피날레, 재저작 1+카드 그림 1, 스킬 축 0 '스킨 4요소 정합' 신설·선적용) ✅(#375 머지) · **ST-B 배치3 friendship.2·growth.0/1/3·nature.1**(물줄기 재사용·첫 풀 dodge 책수레(숙이기)·커튼+빙글·자갈·홀씨 재사용, 재저작 2+그림 2, 책수레 크로마키 갇힌초록 후처리 레시피 확립) ✅(#379·#381 머지, **15/24 — ST-B 종결**) · **ST-C G6 리듬/스텝 1호 magic.0**(신규 엔진 rhythmEngine 순수+테스트 10, 전면 탭 타이밍 판정·발판 접근=타이밍 큐·미스 -1칸 스테이크·음계 상승, 버섯 발판+마법 숲 vivid, 카드 A/B 카피 변형) AI 구현·E2E 완료 — 사용자 검수·머지 대기(**16/24**). ⚠️ 신규 종 = **아이 판정 게이트**(§13 — 2연속 실패 시 동결·기존 종 스킨 대체). 남은 것 → ST-C 잔여 4스킨(family.0/1·growth.2·nature.0) → ST-D G5·G7 → ST-E G8×2 → ST-F 검증.
  - 완료 이력: S1 §8(#331) · S2 시소(#332) · S3 프레임감사 §9(#334) · G3 lure(#337) · §10 폴리시(#339·#340·#341·#343).
  - `[확인법]` `grep -cE 'game: "' src/lib/gameSlots.ts`(슬롯 수, 목표 24) · `grep -c variants src/lib/gameSlots.ts`(P0 후 >0).

## 🟣 이미지 일관성 (SceneSpec Step1~7 라이브 — 잔여 = 아래 4건, 절대룰 #8)

> **재추적 금지(결론 난 것)**: 주인공 텍스트 LOCK 관통 완료 · 참조 다운스케일은 non-issue(초상 실측 max 1.24MB, 4.5MB 초과 0/9) · 사이드 B+ 배선 라이브(helper #122 · helpee #124/#126) · helper 세계관 불일치(동물 세계의 "엄마") 해소(`4caa9fa` humanForm kin/peer) · helpee `traitByWorld` 6테마 확산은 **확산 대상 실측 0건으로 폐기**(`5c37aac` — growth=helpee 없음, nature=프로즈 직접지칭, 나머지는 구조상 2벌 불필요. friendship 2건이 최종 상태).

- [ ] **⭐ 실플레이 QA 발견 3건 (2026-07-11, 편집장 육안 — 프로덕션 friendship 1권)** — 착수 시 **측정 먼저**(하네스 재사용: `scripts/poc_side_char_consistency.ts`·`measure_render_baseline.ts`), 픽스는 별도 브랜치.
  - **① friendship helpee 일관성 — 원인 ⓐ만 해소, ⓑⓒ 잔존.** ⓐ `pages` 힌트가 위기 구간을 미커버해 참조 미첨부되던 근본원인 = **해소**(`_shared/prompts/companionPalette.ts:2490,2495` `[3,4,5,10~18,20]`로 확장 + `_shared/prompts/companionSceneSpec.ts` cast 프리셋 경유). ⓑ **helpee 초상 생성 실패가 조용히 null 폴백** → 전 페이지 텍스트-only = **미해소**(`PreviewStory.tsx:819` `.catch(() => null)`). ⓒ 격한 포즈 드리프트는 SceneSpec으로 완화됐다는 **파일럿 근거만 있고 라이브 재검증 0**. `[확인법]` 브라우저 Network에서 generate-images body에 `helpeeReferenceImage*` 포함 여부 + helper-portrait 요청 성공 여부.
  - **② 하얀 엣지(테두리 여백)** — 일부 페이지에서 이미지 가장자리 흰 띠. full-bleed 크롭 가드(`imageFullBleedCrop.ts`, `generate-images/index.ts:289` insetRatio 0.07)가 못 잡는 케이스 존재. **QA 등록 이후 이 파일을 손댄 커밋 0건.** `[확인법]` 재현 이미지 원본 vs 크롭 후 픽셀 검사(감지 임계 미달 흰띠인지, 크롭 미적용 경로인지).
  - **③ 그림 속 말풍선·한국어 글자 오염 — 저작 경로만 해소.** 저작(SceneSpec) 경로는 `sceneSafe()`(`_shared/prompts/companionSceneSpec.ts:86`)가 인용부호·순수 의성어 제거(테스트 `companionSceneSpec.test.ts`) + `NO_TEXT_BLOCK` 전역 방출(`image.ts:181,421`). **잔존 = LLM 생성 경로** — `sceneSafe`는 `companionSceneSpec.ts` 밖에서 안 쓰이고 `image.ts`에 dialogue/strip 로직 0건이라, 비저작 sceneDescription은 따옴표 rewrite 없이 프롬프트 텍스트 가드에만 의존. `[확인법]` `grep -rn "sceneSafe" supabase/functions/_shared/` → 소비처 1파일.
- [ ] **앵커 충돌 — 동물 주인공 신체 부위 중복 (프로덕션 잠재, 미해결)** — 텍스트 앵커와 Vision 추출이 **셀 수 있는 부위**를 다르게 서술하면 모델이 고르지 않고 **더한다**(파일럿 실측: "long rounded ears" vs "long, floppy ears" → 귀 4개). 사람은 머리카락이 셀 수 없어 안 터지고 동물만 터짐. dual-anchor 경로(절대룰 #8)라 **커스텀 캐릭터 설명에 사용자가 귀·꼬리를 쓰면 재현 가능**. 프리셋(`PRESET_WORLD`)은 종만 넘겨 기본 경로 노출은 작음. **프로덕션 가드·테스트 0건**(흔적은 `scripts/pilot_scene_spec_render.ts:104` 주석 1줄뿐). `[확인법]` 동물 프리셋 + 귀 언급 커스텀 설명으로 1권 렌더.
- [ ] **다중 조연 2명+ (가족책 동생·엄마·할머니 동시 등장)** — 4참조(주인공+조연3) 희석 리스크 **미검증**. 현재 `PreviewStory.tsx:563,571`이 helper/helpee **각 1명만** find — 3번째 조연 배선 0건. 위 QA ① 안정 후 착수.
- [ ] **C3.5 world 이미지 앵커** — ⚠️ 기존 "미배선" 서술은 **부정확**: 텍스트 world-building 블록은 이미 이미지 프롬프트에 방출 중(`image.ts:351` `buildWorldBuildingPromptBlock` → `:419`, 커버는 `:285→:319`)이고 조력자 초상까지 world 주입됨(`4caa9fa`). **잔여 = world를 참조 *이미지*로 앵커하는 것**(텍스트 아님).

> **SceneSpec 실측 인과 4건 (이미지 프롬프트 저작 시 참조 — 재발 방지)**: ⓐ **무생물에 붙은 의성어는 글자로 그려진다**("끼익끼익"→"kii-eek"). 같은 문장의 "훌쩍훌쩍"은 유출 안 됨 = 얼굴로 표현되는 소리는 글자가 안 된다 → `sceneSafe()`가 순수 의성어만 스트립, 의태어(시각 정보)는 유지. ⓑ **참조 초상은 정체 참조지 무드 참조가 아니다** — helpee **이름**에 감정이 있으면("속상한 친구") 초상이 그 표정으로 굳어 전 페이지를 덮는다. trait 감정어만 지워선 안 풀리고 초상 프롬프트에 표정 중립 명시가 정답(`src/lib/helperPortrait.ts`). ⓒ **금지만 강화하면 과잉 적용된다** — crowd 금지 강화가 없던 cast 부재를 2/40 유발 → 배제 범위를 "목록 밖"으로 한정 + "목록 인물은 반드시 그려라" 양성 지시를 쌍으로. ⓓ **주객전도** = action 산문의 주체가 문법으로만 표시돼 참조 앵커 센 주인공에게 사건이 옮겨감 → `SceneCastMember.action`에 SUBJECT LOCK. 설계 = `docs/superpowers/specs/2026-07-17-scene-spec-image-pipeline-design.md` · 렌더 하네스 = `scripts/pilot_scene_spec_render.ts`(⚠️ 출력 경로가 회차마다 같아 재렌더 전 백업 필수).

## 💰 원가 절감 (수익성 — 소형·직교, 런칭 전후 무방)

> 재열람 비용은 이미 ~0: TTS `storyId/page` 캐시·질문 글로벌 해시·이미지 `imageUrl` 스킵 + **WebP 재인코딩(`src/lib/imageEncode.ts`, `f54d54f`)** + **immutable 경로 & CDN 장기캐시(`uploadStoryImage.ts:80,92` max-age 31536000, `203e75c`)** 완료. 고정비(~6만/월)는 바닥, 손대지 말 것. 아래는 신규 생성 원가만 남음.

- [ ] **무료이탈 원가 재설계 (4장 전제)** — 초상 스타일 선택 1종만 생성 + 미리보기 이미지를 더 높은 인텐트 뒤로 지연. 저가 프로모 성립 조건(손익분기 전환율 직결 — 가격 분석 2026-07-11). ⚠️ **전제 변경(2026-07-19)**: 무료 미리보기가 **4장으로 확정**되어 기준 원가가 270원보다 올라갔다(+2장 ≈ +70~140원). 구 목표 "270→150원"은 2장 전제라 **무효** — 재산정 필요. **이 항목을 착수할 때 무료 장수를 되돌리지 말 것**(위 항목에서 4장을 명시적으로 선택했다). 줄일 여지는 장수가 아니라 ①초상 스타일 1종화 ②지연 생성 ③이미지 단가(WebP·모델)에서 찾는다.
- [ ] **미전환 무료 자산 수명주기** — 미결제 세션의 초상·미리보기 N일 후 삭제(유료 책장은 영구 약속 유지). 누적 스토리지 증가 감시와 한 쌍.

## ⏸️ 외부 승인 대기 (손 못 댐)

- [ ] **카카오 3B-2** — `[대기]` 비즈심사.

## 🔵 포스트-카카오 대형 (지금 착수 금지)

- [ ] **프롬프트 몰입도 최적화** — 메모리 `post-kakao-roadmap`.
- [ ] **UI 전면 개편** (디자인 시스템 + 에이전트). **지금 폴리시 과투자 금지.** 아래 세부 UI 폴리시 잔여는 이 개편에서 일괄 처리 — 개별 착수 금지.
  - 세부 잔여(참고): PreviewStory 모바일 스프레드 1장 개편 · 아이콘/raw button(HomePage SVG·MyLibrary 탭·Login 카카오) · IllustrationPlaceholder 라디얼 · ImageGenLoader halftone · StoryStudio preview-offer ChatBubble 미통일·로딩 UI·stageBackgrounds orange 잔존(2026-07-05 기준, 재확인 필요) · PreviewStory 쪽수/공유 CTA/작가귀속.
  - 아동 가독성 스케일업: ①②③ 전부 완료(#237 · `computeSquareFlipDims` · `RotateHintOverlay`). 잔여 = 가로폭<768 소형 폰 가로 스프레드 미최적(유도 안 하므로 비차단). iOS 실기기 확인은 🔴 QA ⑥.

## 🧹 cleanup / Known Bugs (런칭 후)

- [x] **🗑️ 죽은 실물상품 결제 경로 제거 — ✅ 해소 (PR #282, 2026-07-19)** — `/checkout`이 단순 dead code가 아니라 **작동하는 결제 경로**였다: `hasPaid` 설정 + `confirmPayment()`를 부르면서 **약관 동의 검사 0건·동의 기록 0건·환불 고지 0건**(= `PreviewStory`에서 고친 §1-5/§3-4b 결함의 사본). 게다가 라우트가 `ENABLE_PHYSICAL_GOODS`와 **무관하게 항상 등록**돼 있어 URL 직접 입력으로 살아났다. mock 결제 단계라 무해했으나 Toss 배선 시 실구멍이 될 자리였다.
  - **삭제**: `pages/Checkout.tsx`(185) · `pages/OrderTracking.tsx`(89) · `storyPersistence.markInProgressPaid`(@deprecated·호출부 0건·RLS REVOKE로 동작 불가) · `App.tsx` 라우트 2개.
  - **보존 + 플래그 통일**: `Cart`·`CartContext`·`BookShop`·`GoodsShop`은 v2 실사용 자산이라 남기고, **`/cart` 라우트를 `ENABLE_PHYSICAL_GOODS` 뒤로** 옮겨 체인 전체를 플래그로 통일했다. `Cart` 결제 버튼은 죽은 링크 대신 **disabled seam**(v2에서 배송지·POD를 붙일 자리, 주석 고정).
  - 🚫 **`checkoutProduct.ts`는 삭제 금지** — 이름이 checkout이라 함께 지우기 쉬우나 `PaywallGate`·`PreviewStory`가 쓰는 **실사용 가격 소스**다.
  - 💡 **왜 "게이트 추가"가 아니라 삭제였나**: `Checkout`은 이메일만 받는 **디지털 전용**이라 실물엔 애초에 못 쓴다(주소·배송 필드 0). Model C 인라인 결제가 대체한 구식 경로지 v2 스캐폴딩이 아니었다. ⚠️ 이 오진단은 초안에서 "동의 게이트를 추가할 두 번째 결제 경로"로 등재됐다가 **"우리 실물 안 파는데 cart가 뭐냐"는 질문으로 뒤집혔다** — 진입점을 안 물으면 처방이 통째로 틀린다.
  - ⏭️ **v2 착수 시 판단**: 남긴 장바구니 체인을 재사용할지 새로 짤지. 실물 결제는 배송지·POD가 필요해 `Checkout`은 어차피 신규 작성이다.
  - `[확인법]` `ls src/pages/ | grep -iE "checkout|ordertracking"` → 없음 · `grep -n 'path="/cart"' src/App.tsx` → `ENABLE_PHYSICAL_GOODS &&` 안에 있음.
- [ ] **companion 책 choice-consistency 전수 감사 (growth 등 미확인 테마)** — 2026-07-15 감사(PR #176 계기)가 friendship 돗자리 버그를 잡고 고쳤으나, **6테마 96개 crisisSingle 중 ~12개만 결과-타입 이질성 대조**(전수 아님). 위험 패턴 = "동료별로 해결책 결과 종류가 갈리는"(오리=물체회수/강아지=경로추적류) 위기에서 위기해결 이후 고정 프로즈(p14~p16·p19)가 특정 결과를 가정. `[확인법]` 각 crisisSingle의 4해결책 result 타입 대조 + 해당 goal p14~p19 고정문장 렌더.
- [ ] **choice-consistency 자동 게이트 부재** — companion(sprout) 로컬조립 경로(`authoredPagesInRange`)가 `generate-story-pages` postProcessor 검증(`v2Validators.ts` 등)을 **전혀 안 거침** → 위 클래스 버그를 잡는 테스트 0건. 후보: 각 goal×해결책 조합으로 책 렌더 후 "위기해결 이후 페이지가 안 고른 해결책의 오브젝트명을 언급하지 않음"을 검사하는 게이트.
- [ ] **async 프리뷰 후속 3건 (비차단)** — ① **이미지 재시도 중복제거(dedup)**: `generateAllImages` 3층 재시도(페이지별 4회 + 8/16초 지연 pass×2 + 수동 '다시 그리기' `retryPageImage`)가 서로 "이미 생성 중"을 확인 안 해 진짜 Gemini 503 시 **같은 페이지 동시 중복생성** 가능. 가드 = `retryPageImage`에 `isGeneratingImage` 무시 + `generateAllImages` 타겟에서 생성중 제외. `PreviewStory.tsx:894-913`. ② **page2 imagePrompt 11자**: authored 템플릿 page2 장면설명이 짧아 그림 품질 저하 소지(page1=56자). ③ **childName 누수가드 wiring 회귀테스트 부재**: base에 childName 포함(가드 활성)을 지키는 테스트 0건 — `stripCompanionAddress` 유닛만 있고 handoff base 리팩터 시 조용히 깨질 수 있음. (④ 이미지 응답 6MB는 💰 WebP로 해소됨.)
- [x] **`VITE_PREVIEW_ASYNC_FLOW` 영구화 + 옛 경로(OFF 분기) 제거** — 완료(`refactor/remove-preview-async-flag`). `isPreviewAsyncFlowEnabled` + 소비처 5곳 + OFF 전용 레거시 108줄(StoryStudio 동기 20장 생성) 삭제, async 흐름이 유일 경로. **착수 계기로 Vercel env 실측**: Production엔 `"on"`이 있으나 **Preview 환경엔 키 자체가 없어** 프리뷰 QA가 프로덕션과 다른 코드 경로를 타고 있었다(#114·#115 Preview-only 사고와 동류) — flag 제거로 소멸. 잔여 flag 6개 인벤토리는 아래 별도 항목.
  - ⚠️ **"async 경로 책 품질 미검증(judge N=4)"은 삭제됨 — 전제 소멸.** sprout 산문은 48경로 전수 저작본이고 CI 게이트(`1555f8b`)가 20p 전부 `storyText` 존재를 강제 → `authoredPagesInRange`가 null을 못 내므로 `PreviewStory.tsx:1094`의 `bgAuthored ?? callGenerateStoryPages(...)`에서 **GPT-4o 폴백이 실행되지 않는다**(게이트 커밋 문구: "GPT-4o 0콜"). 백그라운드 18장 = LLM 생성이 아니라 저작본 로컬 조립. **잴 LLM 산문이 없으므로 judge 채점 불필요** — 산문 품질은 저작본 검수가 담당. 이 경로를 품질 리스크로 재등재하지 말 것.
- [ ] **미리보기 지연 개선 — 잔여 P3 + 실측** — 설계·실측: `docs/superpowers/specs/2026-07-20-preview-latency-design.md`. 병목은 이미지 모델이 아니라 **이미지 생성 2번 직렬**(조연 초상 ~18s → 조연 등장 페이지 ~18s = ~36s)이었다. ✅P0 조사 ✅P1 초상 데드라인(무한 대기 차단) ✅P2 초상 선생성(Q8~). ✅**배포 후 실측 통과**(2026-07-20 프로덕션 전체 워크스루 — 미리보기 중 초상 콜 **0건**, 조연 페이지 fetch **102ms**, 총 **18.06초**. 설계문서 §8). ✅**P3 Q3 티저 프리페치 완료**(오퍼 표시 시점 선생성, generate·skip dedup, 비용 0 — 설계문서 §9). **남은 것**: ① 남은 18초는 페이지 이미지 생성 자체라 더 줄이려면 모델·해상도 검토 ② P3 배포 후 실측(오퍼 표시 후 세션당 preview 콜 1회, 탭 시 즉시/짧은 대기). ② **P3 로딩 UI 정직화** — 현재 진행바는 가짜(`StoryStudio.tsx` 700ms 크롤 55→88). ③ ✅**S2 근본원인 확정·수정**(`fix/preview-image-generating-flag`): 초상 대기(§6-C 75% 추정)가 아니라 **`runBackgroundText`가 stale ref로 병합해 생성 중 페이지의 `isGeneratingImage:true`를 덮어써** 로더 대신 "다시 그리기"가 뜨던 것 — 1·2p는 조연이 없어도 떴던 게 이걸로 설명(초상 대기론으로는 1·2p 미설명이었다). 라이브 state(prev)에 병합하도록 수정. ④ **[방어·후속]** `generateAllImages:974`가 `isGeneratingImage:true`를 state에만 세팅하고 `storyPagesRef`는 fetch 성공(:994) 후에야 갱신 → ref가 잠시 stale. 현재 소비처(`retryBackgroundText`·`handlePayment`)는 긴 await/클릭 뒤라 무해하나, ref를 즉시 읽는 코드가 추가되면 취약. 근본쪽에서 ref 동기 대입하면 소멸(리뷰어 권고).
- [ ] **잔여 기능 flag 6개 정리 (전수 인벤토리 2026-07-19)** — `VITE_PREVIEW_ASYNC_FLOW`·`VITE_STORY_GAME` 제거 후 남은 것. ⚠️ **"flag 제거 = 전부 ON"이 아니라 "현재 프로덕션이 실제로 밟는 값으로 고정"** — 아래 C등급은 실측 전 ON 고정 시 미검증 경로가 열린다.
  - **B등급(제거하되 재작성 필요)**: `VITE_COMPANION_CHAT`(프론트, 소비처 30곳) · `COMPANION_CHAT`(edge, `_shared/featureFlags.ts:44`). 🔴 **단순 `true` 고정 금지** — `companionNative = companionOn && storyLevel==='sprout'`이라 OFF 분기(`story-questions/index.ts:184-367`, 183줄)는 flag OFF뿐 아니라 **`storyLevel==='strong'`일 때도 실행**된다(절대룰 #5 park 대상). 올바른 방향 = 조건을 `storyLevel==='sprout'`로 재작성.
  - **C등급(실측 선행)**: `STORY_GEN_V2`·`DIALOGUE_ENRICHMENT`·`COMPANION_LLM`·`BEAT_ENRICH_ENABLED`. 넷 다 프로덕션 실값 미확인(이 문서 §`STORY_GEN_V2` 항목이 "라이브 ON 여부 코드로 확인 불가"라고 이미 자백). `[확인법]` Supabase 대시보드 secret 조회가 선행조건.
  - 공통 지뢰: `companionFlag.ts:2`·`gameSlots.ts:78`은 `import.meta.env`를 가드 없이 접근 → Node 테스트에서 호출 시 throw(현재는 호출부 0건이라 잠복). 함수를 지우고 호출부를 상수로 치환하면 동시 해소. **React 컴포넌트 테스트 0건**이라 프론트 flag OFF 분기 커버리지는 0% — 제거해도 테스트가 안 깨지므로 수동 QA가 유일한 안전망.
- [ ] **React 컴포넌트 테스트 인프라 부재 = 반복되는 검증 갭 (런칭 후 우선순위 판단)** — 2026-07-20 하루에만 **세 번 연속** "이 레포는 컴포넌트/상태 타이밍 버그를 유닛으로 못 잡는다"고 한계를 기록했다(P1 초상 데드라인·Q3 프리페치·"다시 그리기" 오표시=S2). `test`=`node --test`뿐이고 jsdom/RTL/vitest가 없어 `PreviewStory`·`StoryStudio` 같은 **핵심 결제 퍼널 컴포넌트의 상태 전이가 자동 커버리지 0%**. 매번 순수 로직만 뽑아 테스트하고 실제 배선은 주석+수동 QA로 방어 중 — S2가 프로덕션까지 샌 게 이 갭의 대가다. `[결정]` 런칭 후 vitest+RTL(또는 jsdom) 도입 vs 계속 수동 QA. 도입 시 우선 대상 = `PreviewStory` 이미지 상태 전이·페이월 경계. `[확인법]` `ls node_modules | grep -E "vitest|testing-library|jsdom"` = 현재 0.
- [ ] **미머지 브랜치 정리** — **실측 2026-07-18: merged-but-undeleted 234개, 미머지 stale 23개.** `[확인법]` `git branch -r --merged origin/main | wc -l`.
- [ ] **책장 in-progress 중복 생성 레이스 (R8)** — in-progress UNIQUE 제약 없음(TOCTOU). `[확인법]` `grep -rin UNIQUE supabase/migrations/` → 0건.
- [ ] **세션 quota 후속 cleanup 3건** — `StoryStudio.tsx` 수제 `startsWith("data:")` 5곳을 `sessionHandoff.stripVisualAnchorDataUrl`(:50, 이미 공용화됨)로 통합 · uploadPortrait 재시도 `uploadStoryImage` 코어와 공용화 · 티저 업로드 백그라운드화(`StoryStudio.tsx:783` 동기 blocking). (generate-images URL 직접 반환은 별건.)
- [ ] **edge function `any` — 실측 22곳** (기재 14 → 증가). **보류**. `[확인법]` `grep -rn ": any\|as any" supabase/functions/ | wc -l`.
- [ ] **companion 북 연동 잔여 Minor** — ~~StoryStudio 레거시 dbCompleteStory 결제 전 호출~~(해소: 레거시 분기 자체가 `VITE_PREVIEW_ASYNC_FLOW` 제거와 함께 삭제됨) · 잠금 클라이언트-only(Phase3 서버강제) · 22P02(불량 UUID)가 transient 문구+재시도 버튼 없음 · optionId 죽은 페이로드 제거.
- [ ] **Strong+companion OFF 자유입력 제거됨** — `StoryStudio.tsx:2457` chat Input 제거 완료(선택지 카드가 유일 입력). **남은 건 코드가 아니라 제품 결정**(되돌릴지 여부).
- [ ] **읽어주기/미리보기 리뷰 잔여 (2026-07-11 비차단 묶음)** — ① 미리보기 '계속하기': companion OFF 모드에서 answers 폴백이 `source/optionId` 추가 필드 포함(백엔드 무시 추정 — OFF 경로 라이브면 실측 1회) · flushPendingQ4/onContinue 회귀 자동테스트 없음 ② `useBubbleSequencer.ts:17` JSDoc stale(`revealedCount` 표기, 실제 미반환) · `revealTextOnly`에 advancedThis 가드 대칭 · decideBubbleMode 테스트 조합 4/8 ③ Q1 선주문/본류 동시 캐시미스 시 중복 합성(씨딩 후 이름 버블만 잔존 — 무해) ④ 구 `q-*`/`q2/`/`q3/` 스토리지 잔재 정리(`GOOGLE_TTS_API_KEY`는 **코드 참조 0건 = 제거 완료**, 운영 env만 확인).
- [ ] **잔버그** — cross-turn 중복 힌트 dedup(client plumbing) · hint 후속(regex·hintType·maxChars, UI 버튼폭 확인 후) · hint-theme-v2 dead export·sprout 폴백 문장.
