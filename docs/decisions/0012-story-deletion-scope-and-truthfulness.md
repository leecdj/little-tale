---
adr: 0012
status: accepted
date: 2026-07-18
topic: privacy
supersedes:
superseded-by:
---

# ADR-0012: 스토리 삭제의 범위와 정직성 계약

## Context

`MyLibrary`의 삭제 버튼이 `deleteSavedStory`(localStorage 배열 필터)만 호출하면서 **"삭제되었습니다" 토스트를 띄우고 있었다.** DB `stories` row와 Storage 객체는 그대로 남았다. 리포 전체에서 `.delete()` 0건 · `storage.remove()` 0건 · 회원 탈퇴 0건 · 자동 만료 0건이었다(2026-07-18 전수 확인). 게다가 **'완성됨' 탭에는 삭제 수단이 아예 없어**, 결제한 책을 지울 방법이 없었다.

이는 법정 문서 이전에 **사용자에게 사실과 다른 상태를 보여주는 버그**이고, 동시에 개인정보처리방침에 *"이용자는 언제든 삭제할 수 있습니다"* 를 쓸 수 있느냐의 전제였다(설계 `2026-07-18-legal-pages-and-storage-access-design.md` §6 대조표).

삭제는 되돌릴 수 없고, 잘못 지우면 **다른 이용자의 자산까지 파괴**할 수 있다 — `story-tts/q9/`는 전역 텍스트해시 TTS 캐시로 전 유저가 공유하며, 한 명의 삭제가 씨딩 코퍼스 1,372건을 파괴한다.

## Decision

**1. 삭제 대상 계산을 I/O에서 분리하고 테스트로 잠근다.**
`buildStoryDeletionPlan`(`src/lib/storyDeletionPlan.ts`)은 순수 함수다. 불변식:
- 🚫 `story-tts/q9/`(및 구 `q2/`·`q3/`·`q-*`)는 **어떤 경로로도 대상에 들어가지 않는다**
- 정보가 불완전하면 대상을 비운다(**fail-closed**) — 불완전한 프리픽스로 지우느니 안 지운다
- id는 `^[A-Za-z0-9-]+$`만 통과(경로 조작 차단)

**2. 삭제 범위 — 탭에 따라 다르다 (⚠️ 재검수로 축소된 결정)**

**진행중 탭 = 로컬 기록만 지운다. DB row는 건드리지 않는다.**

`getOrCreateInProgressStory`는 프로필의 **최신 in-progress row를 무조건 재사용**하고, 새 이야기를 시작해도 이전 row를 닫지 않는다. 반면 로컬은 여러 기록을 갖는다(`MAX_SAVED_STORIES`). 따라서 **여러 로컬 기록이 같은 DB row를 가리킬 수 있다**:

> A 진행(row R 생성) → 이탈 → B 시작 → B의 첫 자동저장이 **R을 재사용** → A 삭제 시 **B의 내용·그림이 함께 소멸**

row 공유는 기존 결함이나, 여기에 파괴적 삭제를 붙이면 **조용한 덮어쓰기가 비가역 데이터 손실로 승격**된다. 그래서 진행중 삭제는 로컬 전용으로 되돌린다. 다이얼로그도 *"이 기기에서만 지워져요"* 로 분기해 실제 범위만 약속한다.
포기하는 것: 중도 이탈자가 자기 DB row를 직접 지우는 기능. **단 그 row는 다음 이야기가 덮어써 누적되지 않으므로** 노출은 1행으로 제한된다. 완전 해결은 `getOrCreateInProgressStory`의 row 공유를 고친 뒤에 가능하다(별건).

**완성됨 탭 = 완전 삭제.** 완성 시 `status='completed'`가 되어 다음 이야기는 새 row를 만들므로 **완성책은 row가 1:1로 고유**하다 → 공유 위험이 없다.

| 대상 | 처리 | 근거 |
|---|---|---|
| `stories` row | 삭제 (**완성책만**) | row가 고유. 참조 FK는 ↓ 갱신 참조 |
| `story-images/{userId}/{storyId}/` | 삭제 (클라) | 소유자 범위 SELECT·DELETE 정책 존재 |
| `story-tts/{storyId}/` | **보류(server)** | `storage.objects` 정책 0건이라 브라우저가 list·delete 불가. 경로에 userId가 없어 소유자 범위 정책도 못 만든다 → service_role 엣지 몫 |
| `story-tts/q9/` | 🚫 **영구 금지** | 전역 공유 자산 |
| `character-portraits/**` | 범위 밖 | `{userId}/{characterUuid}/`라 storyId 매핑이 없어 열거 불가 |

**3. 정직성 계약 — 조용한 성공 표시를 금지한다.**
- DB 삭제는 `.select('id')`로 **반환 행을 실측**한다. Supabase는 RLS가 행을 걸러내면 `error=null` + 0행을 주므로, 에러 부재를 성공으로 읽으면 안 된다(`src/lib/auth.ts`에 이미 기록된 함정).
- **0행은 재조회로 구분한다** — ①이미 지워짐(멱등 성공) vs ②RLS 차단(실패). 목록 자체가 같은 RLS로 걸러지므로 "목록에 보였다 = 우리에게 보이는 행"이고, 지금 안 보이면 실제로 사라진 것이다. 이 구분이 없으면 스토리지만 실패한 재시도에서 0행이 영구 에러가 되어 **사용자가 항목을 영영 못 지운다**.
- Storage 삭제 수는 `remove()`가 돌려주는 **실제 삭제 목록 길이**로 센다(요청 수 아님). 위 DB 함정의 스토리지판이며, 요청보다 적게 지워졌으면 오류로 보고한다.
- Storage 목록은 **소진할 때까지 페이지네이션**한다. 업로드 경로가 `uploadId`로 매번 새로 생겨(PR#97 캐시버스트 경위) 한 폴더가 한 페이지를 넘을 수 있다.
- **실패하면 목록에서 제거하지 않는다** — 제거하면 사용자가 재시도할 유일한 핸들을 잃는다.
- **UI는 실제로 지우는 것만 약속한다** — 확인 다이얼로그가 읽어주기 음성은 나중에 정리됨을 명시한다.

**4. 로컬 기록 ↔ DB row 매핑(`SavedStory.dbStoryId`)은 사후 보정한다.**
호출부가 `saveProgress(); void saveProgressToDb();` 순이고 dbStoryId를 채우는 건 후자뿐이라 첫 저장엔 매핑이 없다. **순서를 뒤집지 않고** `saveProgressToDb`가 id 확보 후 `updateSavedStory`로 보정한다 — 로컬 저장이 네트워크를 기다리면 오프라인·저속 회선에서 복원력이 깨지기 때문.

## Consequences

**좋음**
- 삭제가 실제로 지운다. 처리방침의 삭제 문구를 쓸 수 있는 전제가 성립한다.
- q9 오삭제는 3중 방어(정규식·`isSafeToDelete`·서버 정책 0건)로 차단되고 테스트로 잠겼다.
- 실패가 사용자에게 보인다.

**받아들인 비용**
- `story-tts/{storyId}/` 음성은 **당분간 남는다.** UI가 이를 명시하므로 거짓말은 아니지만, 완전 파기는 아니다. 처리방침에도 *"일부 생성 자산은 즉시 파기되지 않을 수 있음"* 으로 기재한다.
- `character-portraits` 고아, 그리고 DB 행 생성이 실패한 경우의 `{userId}/{portraitUuid}/` 잔여물은 어떤 삭제 루틴으로도 도달 불가 → **GC 배치가 필요**하다(별건).
- 매핑 사후 보정의 자동 테스트가 없다 — `storyStorage.ts`가 확장자 없는 상대 import를 써서 `node --test`로 로드되지 않는다. 검증은 typecheck·reviewer·수동에 의존한다.
- **`SavedStory.dbStoryId`는 당장 소비되지 않는다** — 진행중 삭제가 로컬 전용이 되면서 이 매핑을 쓰는 곳은 완성책 삭제 시 대응 로컬 기록을 찾는 용도뿐이다. row 공유를 고친 뒤 진행중 DB 삭제를 되살릴 때의 발판으로 남긴다.

## Alternatives considered

- **버킷을 private로 전환하고 서명 URL 사용** — 근본적이지만 URL이 5개 저장소에 영속돼 있고 엣지 참조 fetch가 silent-null이라 절대룰 #8 무증상 열화 위험이 있다. 별도 설계로 분리(설계 문서 §4 B2).
- **삭제를 전부 service_role 엣지로** — story-tts까지 한 번에 지울 수 있으나 엣지 신설·인증 설계가 필요해 이번 범위를 넘는다. `deferredToServer` 반환값이 그 소비부의 접점으로 남는다.
- **`saveProgress`/`saveProgressToDb` 순서 뒤집기** — 매핑은 즉시 붙지만 로컬 저장이 네트워크에 묶여 복원력이 떨어진다. 기각.

## 갱신 (2026-07-31 · F9 공유 링크)

**"참조 FK 0건"은 더 이상 사실이 아니다.** `story_shares.story_id`가 `stories(id)`를 참조하는 첫 FK다(`20260731000000_create_story_shares.sql`).

이 결정(완성책 row 삭제)을 유지하기 위해 그 FK는 **`ON DELETE CASCADE`로 정의했다.** CASCADE가 없으면 클라이언트 삭제가 FK 위반으로 영구 실패하고, 위 §3 정직성 계약대로 사용자는 "삭제 실패"만 계속 보게 된다 — 즉 이 ADR의 삭제 약속이 깨진다.

**앞으로 `stories`를 참조하는 테이블을 추가할 때의 계약**: `ON DELETE CASCADE`이거나(생명주기 종속), FK 없이 독립 보존이어야 한다(`payment_orders`가 후자 — 결제 증빙은 법정 5년 보존이라 스토리 삭제와 무관해야 한다). **`RESTRICT`/`NO ACTION`은 이 ADR 위반**이다.

공유 링크는 CASCADE로 함께 사라지므로 삭제 = 링크 무효화다. 단 **이미 열람된 이미지 공개 URL은 회수되지 않는다**(버킷 `public=true`) — 이 한계는 F9 설계 §9-2와 공유 UI 고지에 명시돼 있다.
