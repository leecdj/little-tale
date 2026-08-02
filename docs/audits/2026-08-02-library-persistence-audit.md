# 책장 저장/복원 체계 전수 감사 + 실행 계획 · 2026-08-02

> **성격**: 감사 기록 + ②③ 배치 계획서(BACKLOG 계층 규칙의 "진실" 문서). 코드 상수·구조는 코드가 진실.
> **촉발**: CEO 실기기 관측 2건 — ①무료 미리보기 4장 열람 후 책장에서 그 상태로 복원 안 됨 ②익명 상태 폰에 과거 책 전부 노출.
> **방법**: 3-Layer(프런트·Edge·DB/RLS) 코드 경로 추적(병렬 3에이전트 + 본감사). 실기기 재현 미수행 — 각 결함은 `file:line` 근거. 재감사 금지, 후속은 이 문서 기준.

## A. 확정 결정 (2026-08-02 CEO)

| 결정 | 내용 |
|---|---|
| 챗 앞 로그인 게이트 | **유지 확정**. 게이트·책장을 방해하는 요소는 §F-② 체크리스트로 전수 디버깅 |
| 익명 잔재 | **제거 확정**([ADR-0031](../decisions/0031-anonymous-removed-db-single-source.md) — "런칭 전 백지에서 시작", 게이트 OFF 롤백 포기 수용). 실행은 ③-A |
| 수정 순서 | ① P0-1 핫픽스(PR #812) → ② 상태모델 계약 + 재진입 구멍 → ③-A 익명 제거·DB 단일화 → ③-B 마무리. ⚠️ ②↔③-A 순서는 자유이나 **③-A의 선행 2개**(`track-funnel` 세션 비의존 · row 재사용 폐기=②-3)는 절대 선행 |
| 이메일 검증 | **어디서도 강제하지 않는다** — 가입 확인은 게이트를 깨고(세션 미발급), 결제 확인은 가장 비싼 자리에 마찰을 만든다. 결제 화면엔 계정 주소를 **표시만**(재입력 없음) 해 오타를 잡는다. 인프라는 재설정·영수증 때문에 필요 |
| 상태 모델 | 책 생애주기 상태를 ADR로 확정, "재진입 경로 없는 상태"는 CI 소스 불변식으로 차단 |
| 타사 BM 추가 리서치 | 지금 안 함 — 결함 원인이 내부 상태기계라 리서치 무효. 가격/구독 재설계 시점(카카오 후)으로 이연 |

## B. 상태 매트릭스 (전수)

| # | 상태 | 저장 위치 | 책장 표시 | 재진입 | 소실 위험 |
|---|---|---|---|---|---|
| 1 | 캐릭터+테마 선택 (챗 전) | session `pending_story_start` TTL 15분 (`src/lib/pendingStoryStart.ts:23`) | 없음 | 15분 내 복귀만 | 소멸 = 의도된 설계 |
| 2 | 챗 Q1 (첫 답변 전) | 없음 (`StoryStudio.tsx` 디바운스가 `messages.length>1` 가드) | 없음 | 처음부터 | 이탈 시 전체 소실 |
| 3 | 챗 Q2~10 | localStorage + DB (상태변화 1s 디바운스) | 진행 중 카드 | ✅ 이어하기 정상 | 마지막 1턴 유실 가능(이탈 flush 없음) |
| 4 | 챗 완주(10/10) 제목 미확정 | 상동 — **완료 마커 없음**, `current_question=10` 고정 | 진행 중 "10/10" | 🔴 죽은 챗 (P0-3) | 확정 제목은 session에만 |
| 5 | 무료 미리보기 4장 열람 | session(본문·제목) + DB pages(**삽화 업로드 성공 시만**, `PreviewStory.tsx:2125`) | #4와 동일 | 🔴 재진입 경로 0 (P1-1) | 삽화 전량 실패 시 텍스트 미영속 |
| 6 | 결제 시작(체크아웃 직전) | DB 풀백업 (`PreviewStory.tsx` backupPagesBeforeCheckout) | — | ✅ 원장 복원 | 낮음 |
| 7 | paid + in-progress (배달 중) | DB | "만드는 중" 슬롯 | ✅ 그 카드 1개 | 카드 놓치면 고착 |
| 8 | completed | DB | 완성 탭 | ✅ | 낮음 |
| 9 | 익명 시절 책 | 옛 익명 프로필 DB + local | 익명 상태에서만 | 기존 계정 로그인 시 경고 없이 비노출(`anonymousLossWarning.ts` gateEnabled 분기 — 의도 수용) | 승계는 결제순간 1권용(`claim-story`)만 |
| 10 | 삭제 | 진행중=로컬만 / 완성=전체 | — | — | unpaid 30d purge는 cron 미배선(수동) |

**촉발 증상 판정**: 증상① = 상태 4→5 설계 공백(데이터는 DB에 있고 `/preview/:id`가 렌더 가능 — 카드만 없음, §F-②가 해소). 증상② = 의도된 설계(localStorage 프로필 키 + 익명 세션 지속) — 정리 방향 확정, 실행 ③.

## C. 결함 목록

### P0
1. ~~세션 소실 미리보기 = 플레이스홀더 책 + 결제 가능~~ **핫픽스 완료(PR #812)** — `/story-studio/preview` 세션 부재/파싱 실패 시 "용의 비밀 정원" 20장 렌더 + 결제 모달 생존, 체크아웃 백업이 진짜 row 본문·제목 덮어씀. 두 분기 책장 리다이렉트로 대체, `previewSessionLossGuard.test.ts` 가드.
2. **새 이야기 시작 = 최신 unpaid in-progress row 재사용·덮어쓰기** — `storyPersistence.ts` getOrCreateInProgressStory. 게이트 왕복 후에도 동일(프로필 교체 뒤 그 계정의 최신 row를 새 Q1로 덮어씀). DB UNIQUE 제약 0 — 멀티탭 레이스 시 row 증식도 가능. 미리보기까지 간 최고 구매의도 리드의 책이 소멸.
3. **완주 챗 이어하기 = 죽은 화면** — 복원 시 카드 0장(전 질문 응답 완료라 `resolveRestoreChoicePrompt`=null), 자유입력 제거 상태, 제목 다이얼로그 재진입 경로 0(finale ref 전용), 미리보기 이동 0. 복원 직후 디바운스가 죽은 row의 `last_saved_at`을 갱신해 **P0-2 덮어쓰기 1순위 타깃으로 고정**되는 악순환.

### P1
1. 미결제+텍스트 row를 `/preview/:id`가 완벽 렌더(미결제 가드 없음 — 4장 표시+잠금 페이지+페이월 CTA 생존 실측)하는데 **링크 주는 UI 0** — 책장 카드는 완성/paid슬롯/챗 이어하기 3종뿐
2. `hasPaid` 세션 오염 — 책장 이어하기가 `clearPerStorySession` 미호출, `/preview/:id` sync effect는 단조 상승(내리는 코드 없음)
3. 무료 4장 텍스트 영속이 "삽화 업로드 성공"에 종속 — 전량 실패(예: Gemini 429) 시 미영속
4. 확정 제목이 결제 전 DB 부재 — 이탈 시 그 책은 영원히 '새 이야기'
5. 이탈 시 저장 flush 없음 — beforeunload/pagehide/unmount 핸들러 0, 디바운스는 취소됨
6. PaymentSuccess confirm 실패 화면 = 재시도 버튼만(auth 401이면 영구 dead-end)
7. mock confirm(`TOSS_SECRET_KEY` 부재 환경)이 세션 소실 시 "프로필 최신 in-progress row"를 paid 마킹 — 서버 resolver가 `payment_status` 필터 없음(클라와 상이)

### P2
진행 카드 완주/미완주 구분 불가(둘 다 "10/10") · `sessionStorage['storyInProgress']` 읽기만 존재(결제복귀 재개 분기 도달 불가 死코드) · `fact_pack`/`outline_20` 자동저장마다 null 덮어쓰기(소비자 실재 여부 미확인 💡) · 미완 유료책 자동복구가 paidInProgress 카드 1개 의존 · purge cron 미배선 · stories RLS 4정책 `TO` 절 없음(public — grant로 보완 중, 명시 권장) · 생성 타입 `claimed_from_user_id` 누락 · 마이그레이션 prefix 중복(20260801000000 ×2) · `generatedStorybook` storyId 표식을 세션 경로만 미대조 · 무료 삽화 재진입 시 전량 재생성(imageUrl 미저장) · PRODUCT.md 익명 문구 모순(본 PR에서 정정)

## D. 가입 벽 3세대 유물 (부조화의 구조적 원인)

① 완전 익명 시대: `useAnonAuth` 자동 익명 세션(`App.tsx`)·PRODUCT.md 마케팅 문구 → ② 결제 시점 가입 시대: `claim-story`(1권 승계)·`kakaoAccount`(결제 연결) → ③ 챗 앞 게이트 시대: `chatEntryGate.ts`(2026-07-31 결정). 각 세대 장치가 정리 없이 공존 — ③ 배치에서 일괄 정리.

## E. DB/RLS 계층 요지

- `stories` 소유 경계 = `child_profile_id → child_profiles.parent_id = auth.uid()` 단일. `payment_status`는 컬럼 grant 화이트리스트 제외 + INSERT 트리거 강제 unpaid + 서버(confirm-payment·toss-webhook)만 write — 견고.
- `merge_story_pages` RPC = SECURITY DEFINER + 소유권 검사 + FOR UPDATE 행잠금 — 견고.
- 공유 링크(`story_shares`) = 토큰 + paid+completed 재검사, 소유자 이탈과 무관하게 생존 — 의도대로.
- 구멍: in-progress 다중 row 방지 제약 0 · purge 스케줄 미배선 · 익명 auth.users 삭제 경로 0.

## F. 실행 계획

### ② 배치 — 상태모델 계약 + 재진입 구멍 (한 스프린, 브랜치 분리)

> **개정 2026-08-02 (design-reviewer 위험 14건 반영)**. 원안 대비 바뀐 판단은 굵게 — 근거는 검토 리포트(심각 1~5·경고 6~13·참고 14).

0. ✅ **완료(PR #816)** — 선행: `hasPaid` 세션 오염 제거(P1-2 → ② 전제로 승격). 새 카드가 미결제 책의 `/preview/:id` 진입로를 신설하는데, 오염 상태에선 그 책이 **통째로 무료 개방**된다(sync effect 단조 상승 + `clearPerStorySession` 호출부 1곳뿐). 카드보다 먼저 닫았다. `dbStoryId`도 정리 목록에 추가.
1. ✅ **완료(PR #817 — ADR-0030 + `libraryCardKind` 분기 전수 테스트)** — 상태모델 ADR. **CI 불변식은 소스 문자열 검사가 아니라 순수 카드 판정 함수의 분기 전수 테스트로**(문자열 검사 = 프록시·Goodhart 기각).
2. ✅ **완료(PR #817)** — **미리보기 재진입 카드 — 판정 기준 = "DB pages ≥ 1"** (완주 마커·answers 완주 판정·신규 컬럼 전부 **기각** — answers는 빈 답변 제거·재시도 축소로 완주를 탐지 못하고, 마커 컬럼은 이 리포에서 가장 비싼 경로인 마이그레이션 필요. pages 기준이면 "빈 책 화면 + 결제 버튼"이 구조적으로 불가능). 동반 보강: ⑴ 무료 텍스트 영속을 삽화 업로드 성공과 분리(P1-3) — **4장만**(유료 본문 미결제 상주 금지), **imageUrl 포함**(카드 탭마다 삽화 재생성 방지 — 변동비 85%가 이미지) ⑵ 확정 제목을 **`title`+`final_title` 동시** write(한 책 두 이름 방지) ⑶ 체크섬 게이트(freePagesMatch) 영향은 배포 전후 `funnel_stages`(book_authored vs llm_fallback) 비율로 실측 — LLM 폴백 강등이 늘면 대조 정책 재조정.
3. ✅ **완료(PR #817 가드 → PR #835 근본 해소)** — row 덮어쓰기 방지(P0-2): pages ≥ 1 row는 `getOrCreateInProgressStory` 재사용 제외(검수 실증: 1·2만 선출시하면 "새 제목+헌 내용" 오염 카드 노출면이 생겨 같은 PR에 포함). ~~잔여 = 휴리스틱 5곳 id 기반 정리~~ **전부 닫힘**: `loadInProgress(storyId?)`(PR#822) · `resolveOwnedStoryId`의 `fallbackPaymentStatus` 필수 인자화(PR#824 — 결제 대상이 이미 산 책을 고르던 창) · **재사용 자체 폐기**(PR#835 — 필터로는 "빈 진행중 책 두 권"을 못 막는다는 것이 요점).
4. ✅ **완료(PR #819 — 개정 승인 = 머지)** — 죽은 챗 탈출구(P0-3). **[개정 2026-08-02 2차 — 검수 지적으로 원안의 순환 공백 발견]** 원안은 "forward는 `/preview/:id` 단일, 제목 단계 챗 회귀 기각(근거: fact_pack 소실), pages=0 완주 책은 카드 없음"이었는데 이는 **pages=0 완주본에게 탈출구를 하나도 주지 않는다**(ADR-0030 Consequences는 "4번이 담당"이라 적어 서로를 가리키는 순환). 개정: ⑴ pages≥1 완주본 = #817이 구조 해결(preview-ready 카드 + 로컬 카드 필터) ⑵ **pages=0 완주본 = 복원 시 제목 다이얼로그 재개**(결정론 제목 폴백) — 기각 근거였던 fact_pack 소실은 **전제 3종**으로 해소한다: 자동저장 null 덮어쓰기 제거(undefined=보존) + 복원 시 DB row의 `fact_pack`/`outline_20`을 상태로 재적재(무료 미리보기 저작 경로 보존) + outline20은 length 판정(빈 배열 truthy 함정). null 덮어쓰기의 소비자 실재 확정 — `generate-story-pages:184`가 세션 소실 폴백으로 읽는다(P2 → ② 승격). **반전 승인 = 해당 PR 머지(편집장)** — PR 본문에 이 개정을 명시한다.
5. ✅ **완료(2026-08-03 재검 — 결함 2건 발견·수정 + 전수 테스트)** — 카드 분할 완전성. 재검 결과: ⑴ **결함: paid+로컬매핑 = 두 카드** — 제외 집합(`completedIds`)이 완성·preview-ready만 담아, 결제 완료 책이 진행 중 탭 "이어하기"(끝난 챗)와 완성 탭 "그림 만드는 중"에 동시에 떴다(`dbRowToSavedStory`의 paid 거부는 채택 경로만 막고 기존 로컬 기록은 못 막음) → paidInProgress id를 제외 집합에 추가. ⑵ **결함: 완성 탭 뱃지·헤더 CTA가 paid 슬롯 미반영** — "그림 만드는 중" 카드만 있으면 뱃지 0 + `currentTabEmpty`가 참이 되어 헤더 CTA 숨김(빈 상태 CTA도 없어 "새 동화책" 진입로 실종) → `completedCount`에 합산. ⑶ 상호배제 전수 = `libraryCardPartition.test.ts` 신설 — (상태×결제×pages×로컬매핑) 16조합 전부 카드 1장 + fail-closed 예외(복원 불가 chat 행) 명시 + 글루 소스 계약 3종. ⑷ `waitForValue` 대칭 = ②-2에서 이미 반영 확인(`MyLibrary` 진행 중 태스크가 완성 탭과 같은 대기). ⑸ **purge 30일 정합 판정**: 현행 purge(`purgePlan.ts` `ABANDONED_AFTER_DAYS=30`)는 방치 미완성 이야기의 **TTS 스토리지 캐시만** 지운다 — 책 row·pages는 안 지우므로 카드의 재개 약속과 모순 없음(낭독만 재생성). ⚠️ ③-B가 **계정 단위 purge**를 붙이는 순간 이 판정은 무효 — 그때 카드에 보존 기간 문구를 함께 도입할 것(③-B 항목에 명시).
6. ✅ **완료(체크리스트 전수 처분)** — 게이트·책장 방해요소: **구현 3건** = 이탈 flush(P1-5, pagehide/hidden 로컬 동기 저장) · PaymentSuccess dead-end 책장 출구(P1-6) · `storyInProgress` 死코드 제거(도달 불가 결제복귀 분기 ~120줄). **처분 3건** = 가입 왕복 TTL: 라이브 실측에서 가입→챗 복귀 ~1분(15분 여유 충분, 종결) · mock confirm 오마킹(P1-7): 프로덕션은 Toss 라이브 키라 휴면 경로 — ③-A(row 재사용 폐기)와 한 몸으로 이관 · 진행 카드 완주 표기: SQL ①=0건(완주+pages=0 실수요 0)으로 **기각(YAGNI)**.
7. ✅ **완료(2026-08-02 밤, 사용자 실행)** — 진단 SQL 결과: ① 완주+미결제+pages=0 = **0건**(죽은 챗 실수요 0 — #819는 순수 안전망) ② 답변 분포 = 완주 10/10 ×2권(모두 pages 저장됨) + 진행 중 4권 전부 answers=current-1 정상 패턴 · **strong(>10) 잔존 0 · 부분답변 이상치 0** — 설계검토 심각 2·3의 실발생 빈도 0 확정.

**②-3 백엔드 판정(2026-08-02 밤)**: `resolveOwnedStoryId`의 최신-row 폴백은 **`create-payment-order`의 409 already_paid 가드(#651)가 그 의미에 기대고 있어** 임의로 unpaid 필터를 넣으면 이중과금 가드를 조용히 우회한다(다른 unpaid row를 집어 결제 진행). 클라이언트가 storyId를 항상 실어 보내는 현행에서 폴백 도달은 레거시뿐 — 단독 수정 대신 **③-A(row 재사용 폐기)와 한 배치로 이관**(그때 폴백 자체의 존폐를 재설계).

### ③-A 배치 — 익명 제거 + DB 단일 소스 ([ADR-0031](../decisions/0031-anonymous-removed-db-single-source.md))

> 익명 자동 세션의 **존폐는 더 이상 열린 질문이 아니다** — ADR-0031이 **제거**로 확정했다
> (CEO 2026-08-02 "런칭 전 백지에서 시작"). ②와의 순서는 자유이나 **아래 의존 2개는 반드시 선행**이다.

1. ✅ **완료(PR #827 — 머지·배포·실측)** — `track-funnel`을 세션 없이 받게 한다.
   `getUser()` 요구를 `enforceRateLimit("funnel")`로 대체(세션 있으면 계정 축, 없으면 IP 축).
   **`config.toml`은 안 건드렸다** — 실측으로 `verify_jwt=true`가 publishable key만으로 통과함을
   확인(에러 *형식*으로 플랫폼/함수 게이트를 구분), 키 없는 호출은 여전히 플랫폼이 막는다.
   방문자 식별자는 **도입하지 않았다**(일자×단계 합계라 불필요 + PII 0 계약).
   실측: publishable key만 + 잘못된 stage → 401 → **400 `unknown stage`**(카운터 무오염 프로브 —
   레이트리밋 통과·화이트리스트 생존까지 한 번에 증명). 되돌림 방지 가드 2건 신설.
2. ✅ **완료(PR #835)** — row 재사용 폐기. **Edge 쪽은 닫혔다(PR #824, 감사 ②-3 위험 1위)**:
   `resolveOwnedStoryId`가 `payment_status`를 안 봐 **paid + in-progress가 결제 대상 후보로 섞이던
   창**(mock confirm = 현 프로덕션)을 닫았다 — 판정을 함수에 고정하지 않고 `fallbackPaymentStatus`
   **필수 인자**로 호출부에 넘겨(`generate-story-pages`는 `"any"` 유지 — `"paid"`로 좁히면 페이월이
   402→404로 바뀐다), 테스트 0건이던 파일에 6건 신설(음성 대조 포함). 프런트 복원 경로도
   id 고정 완료(PR #822, 타 세션).
   **잔여 = "최신 in-progress" 휴리스틱을 id 기반으로 좁히는 나머지**(`getOrCreateInProgressStory`의
   unpaid+pages=0 다중 row 선택 · `loadInProgress` 시그니처 · `MyLibrary` 카드). 이것이 닫혀야
   4번(DB 단일 소스)이 성립한다.
3. ✅ **완료(PR #833·#836 + 2026-08-03 잔여 3건)** — 익명 제거. `useAnonAuth` 폐지 · 이메일 가입을 `upgradeToEmailAccount`(`updateUser`)→`signUp`
   (✅ 안전 실측 = `mailer_autoconfirm: true` / ⚠️ `emailSignupWiring.test.ts:26-30`이 "`signUp` 쓰면
   실패"를 계약으로 잠가 둬 함께 뒤집어야 함).

   **[개정 2026-08-03 — 설계검토가 원안의 판단 2개를 반증]**
   ⑴ **게이트 플래그 제거는 "롤백 창 소멸"이 아니었다** — `isChatLoginGateEnabled()`는 이미
      `return true` 하드코딩이고 환경변수를 안 읽었다(PR#833). 남은 건 항상 `true`가 흐르는
      죽은 인자였고, 삭제는 **런타임 변화 0**. 테스트 계약 2건(상수 확인·OFF 분기 고정)은
      "어떤 입력으로도 비로그인이 통과 못 한다" 전수 검사로 **대체**했다 — 옛 계약을 살려 두면
      "끄는 경로"를 되살리는 부작용이 있었다.
   ⑵ **`isAnonymous` 분기는 "제거"가 아니라 "fail-closed 교체"가 맞았다** — `useAuth.ts:30`의
      `isAnonymous`는 `user=null`에서 `false`라, 옛 판정이 **무세션 방문자를 checkout으로
      통과시키고 있었다**(원안이 "유일한 방어"라 부른 그 분기에 처음부터 구멍). 도달 경로 실재
      (`/preview/:id`에 로그인 가드 0). 판정을 `wait → account → login → checkout` 네 갈래로
      바꿔 그 구멍을 닫았다. ⚠️ `account`를 `login`보다 **먼저** 본다 — 익명은 `isLoggedIn`이
      `false`라 순서를 뒤집으면 레거시 익명이 `claim-story` 승계를 잃는다.
   ⑶ 따라서 **결제 시트 `account` 단계 UI 제거는 ③-B로 이관**(편집장 판정 2026-08-03).
      지금 지우면 살아 있는 레거시 익명 세션이 계정 생성 없이 결제까지 간다(ADR-0024 §2 one-way).
      함께 이관: `claim-story` 배포 처분 · `account_created` 퍼널 단계 대체 · ADR-0026 §2
      이메일 1필드의 새 자리(카카오 OFF라 해당자 0).

   **끝에 사람 2건(순서 고정)**: ① SQL로 잔존 익명 계정·세션 수 실측 → ② 대시보드
   Anonymous sign-ins 끄기. ①이 먼저인 이유 = 그 수가 ③-B 착수 시점을 정한다.
   ⚠️ 끄기는 **신규 익명 가입만** 막는다 — 기존 세션을 죽이는지는 미검증이고, 실제로 죽이는
   확실한 수단은 ③-B의 `auth.users` 삭제(CASCADE)뿐이다. 절차 = `docs/PLAYTEST-QUEUE.md`.
4. ✅ **완료(PR #842)** — 책장 DB 단일 소스. "다른 기기에서 만들던 이야기" 카드와 "채택" 단계 소멸(localStorage가 주   저장소이던 1세대 구조의 잔재 — 로그인 전제에선 계정에 붙은 책은 어느 기기든 그냥 내 책이다).
   10건 캡·브라우저 청소·기기 교체가 "책이 사라졌다"로 나타나는 경로가 닫힌다.
   ✅ **완료(2026-08-03)**. ~~스키마 확장 동반~~ → **마이그레이션 불필요로 판명**(ADR-0031 §4 정정):
   세 필드 모두 기존 폴백이 이미 커버한다(sprout 단일 폴백 · `storyBible.visualAnchor` 초상 ·
   이어하기의 초상 재생성 스킵). 채택 폐지의 유일한 실제 결손은 `SavedStory.id`(타입 제약)였고
   `restoreFromSavedStory`의 조건문 하나로 해소했다.

### ③-B 배치 — 마무리 (③-A 후) · **지금 착수하지 않는다(2026-08-03 판정)**

**⑴ purge cron 배선 — 런칭 게이트로 미룬다.** `purge-storage`는 `stories` row까지 지우므로
(`index.ts:140`) ③-A가 늘린 "버려진 빈 초안"을 이미 커버한다. 다만 그 함수는 **기본이 dry-run**이고
(`{"apply": true}` 명시 필요) 주석이 그 이유를 못박는다 — *"삭제는 되돌릴 수 없다. 먼저 dry-run
리포트를 사람이 보고, 숫자가 납득되면 그때 apply한다."* **자동 apply 크론은 그 사람 게이트를 없애는
것**이라 설계 의도와 충돌한다. 그리고 지금은 사전 런칭이라 회수할 초안이 사실상 0이다.
→ **트리거**: 실사용자가 생기는 시점(런칭). 그때 "dry-run 크론 + 리포트 통지 → 사람이 apply"로
설계한다. 지금 만들면 검증할 데이터가 없어 크론이 도는지조차 확인이 안 된다.

**⑵ 레거시 익명 데이터 폐기 — 파괴적 작업이라 사람 승인이 선행.** ADR-0026의 "실고객 0" 실측은
2026-07-31 기준이고 **폐기 직전 재확인이 필수**다(그 판단이 뒤집히면 재로그인 불가라 영구 소멸).
삭제 순서는 ADR-0024 §3(storage→DB). → 실행은 사람 확인 후.

**⑶ 문서 정합** — 이 문서·BACKLOG는 ③-A 종결과 함께 갱신 완료.

**③-A에서 이관된 4건**(익명 계정이 0이 된 뒤에만 안전 — 2026-08-03):
⑴ 결제 시트 `account` 단계 UI 제거(승계 입력 포함)
⑵ `claim-story` 처분 — 호출부가 0이 되면 배포된 채 남는다(`supabase functions list`에 ACTIVE).
   코드 존치 vs `functions delete` 판단. "배포목록 ≠ 리포" 사각의 전형
⑶ `account_created` 퍼널 단계 대체 — 발화 2곳→1곳이라 `paywall_shown`↔`payment_started` 사이가
   빈다. `clientFunnelWiring.test.ts`가 3단계를 계약으로 잠가 뒀으니 **테스트를 고치기 전에**
   대체 단계를 정할 것(고치는 순간 계약이 조용히 바뀐다)
⑷ ADR-0026 §2 "무이메일 계정은 결제 시점 이메일 1필드"의 새 자리 — 현재 유일한 입력이
   `account` 단계 안에 있다(`PreviewStory.tsx` `payEmail`). 카카오가 OFF(`VITE_KAKAO_LOGIN`)라
   오늘 해당자 0 → `⏳카카오`와 커플링

**닫음 기록 규칙**: 각 항목 종결 시 이 문서 체크 표시 + `docs/history/sprint-log/` 조각 1개(PR 링크).
