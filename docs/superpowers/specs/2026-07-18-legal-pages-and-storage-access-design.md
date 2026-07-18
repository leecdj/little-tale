# 법정 페이지 + 스토리지 접근통제 설계 (2026-07-18)

> **발단**: BACKLOG 🔴 "법정 페이지 + Footer 전역 배선 — 반나절". 착수 전 조사에서 **그 견적이 틀렸음**이 드러났다. 법정 문서에 사실대로 쓰려면 코드가 먼저 움직여야 하고, 조사 중 **스토리지 열거 노출**이 실측으로 확인됐다.

## 0. 목표와 성공기준

**목표**: 유료 판매가 가능한 법적 상태를 만든다 — 문서가 존재하고, **그 문서에 적힌 내용이 코드와 일치**한다.

**성공기준** (전부 기계 검증 또는 육안 대조 가능):
| # | 기준 | 검증법 |
|---|---|---|
| S1 | anon 키로 스토리지 **열거 불가** | `list` curl → `[]` |
| S2 | 열거 차단 후에도 **책 삽화·표지가 보인다** | 배포 프리뷰 실열람 |
| S3 | 법정 페이지 2종이 라우팅되고 Footer가 전역 노출 | `/privacy`·`/terms` 접근 + 전 페이지 Footer |
| S4 | 결제 동의 체크박스가 **실제 문서로 링크** | 결제 모달에서 클릭 |
| S5 | 동의 이력이 DB에 **남는다** + **로그인 유저도 동의 게이트를 거친다** | 결제 후 row 확인 · 로그인 경로 실행 |
| S6 | 삭제 버튼이 **실제로 지운다** (DB row + Storage) | 삭제 후 재조회 0건 |
| S7 | 처리방침 기재 내용 ↔ 코드 **불일치 0** | 아래 §6 대조표 |

**비목표(이번 범위 밖)**: 완전 비공개+서명 URL 전환(B2), 법정대리인 동의 흐름(C안), 법률 검토.

---

## 1. 조사로 확정된 사실

### 1-1. 수집하는 개인정보 — 실측

| 항목 | 수집 | 근거 |
|---|---|---|
| 이메일·비밀번호 | ✅ | `PreviewStory.tsx:2107,2119` · `Login.tsx:78,89` |
| **아이 이름(작가명)** | ✅ | `BookCreationCard.tsx:138` — 표지 "작가: OO"가 됨(`:135` 주석) |
| 주인공 이름·캐릭터 설명 | ✅ (창작물) | `BookCreationCard.tsx:167,183,232` |
| IP 주소 | ✅ | `tts_usage.bucket`에 문자열 저장(`20260701000000:4,9`) |
| **아이 사진** | ❌ 0건 | `type="file"` 0건, 카메라/마이크 0건 → **생체정보 미해당** |
| **나이·생년월일** | ❌ 0건 | `sprout`는 콘텐츠 난이도(`HomePage.tsx:31-32`), 연령 아님 |
| 자유 텍스트 입력 | ❌ 0건 | 선택지 버튼이 유일 입력(`StoryStudio.tsx:2459`) |
| 분석·트래킹 SDK | ❌ 0건 | GA/Sentry/Amplitude 등 `package.json` 부재 |

**⇒ 아이 개인정보 중 실질 수집은 "이름" 하나.** 이 최소성이 이 서비스의 규제 부담을 크게 낮춘다.

### 1-2. 국외 이전 — 실측

| 수신자 | 데이터 | 아이 이름 | 근거 |
|---|---|---|---|
| OpenAI (미국) | 선택지 답변·아웃라인 | **포함** (companion 경로) | `companionQuestion.ts:60` `아이 이름: ${childName}` · 게이트 `VITE_COMPANION_CHAT="on"` |
| Google (미국) | 생성 초상 + 영문 장면 프롬프트 | 미포함 | `generativelanguage.googleapis.com` |
| Typecast | 대화 버블·본문 텍스트 | **포함** | `typecastAdapter.ts:14-16,32` |
| Supabase (**인도 뭄바이**) | DB·Storage 전량 | 포함 | `CLAUDE.md:126` |

기본 경로는 이름을 적극 제거하나(`companionChat.ts:17-28` `clean()`), **companion 경로는 의도적으로 이름을 넘긴다**(호명이 제품 가치).

### 1-3. 🔴 스토리지 열거 노출 — **실측 확정**

정책이 `storage.objects` 행 자체에 SELECT를 열어준다:
```sql
CREATE POLICY "Anyone can view story images"
  ON storage.objects FOR SELECT
  TO public
  USING (bucket_id = 'story-images');
```

**anon publishable 키만으로 트래버스 성공**(2026-07-18 실측):
- `story-images` 루트 → userId 폴더 목록 ✅
- `story-images/{userId}/` → storyId 폴더 ✅
- `character-portraits` 루트 → userId 폴더 목록 ✅
- `story-tts` → `[]` (열거 안 됨 — 원인 미확정, 아이 이름 발화 음성이 여기라 다행)

경로 스킴이 알려져 있어(`{userId}/{storyId}/page-N-{uploadId}.webp`) 파일명까지 도달 가능.

**완화 요인**: pre-launch — 실유저 데이터 없음. 통지 의무 상황 아님. 단 **런칭 전 반드시 닫아야 한다.**

### 1-4. 🔴 파기 수단 부재 + 삭제 버튼이 거짓말

| 항목 | 실측 |
|---|---|
| `.delete()` 호출 | **0건** |
| `storage.remove()` | **0건** |
| 회원 탈퇴 | **0건** |
| 자동 만료/cron | **0건** |

`MyLibrary`의 삭제 버튼(`:59-63`)은 `deleteSavedStory`(`storyStorage.ts:110-120`)를 부르는데 이건 **localStorage 배열 필터가 전부**다. DB row·Storage 객체는 그대로 남는다. 게다가 이 버튼은 **'진행 중' 탭에만** 있고 **'완성됨' 탭엔 삭제 UI가 아예 없다**.

**⇒ 법 이전에 버그다.** "삭제했습니다" 토스트를 띄우면서 안 지운다.

### 1-5. 동의 — 결함 3건

체크박스 `agreedTerms`는 `useState`로만 존재(`PreviewStory.tsx:1274`), 소비는 폼 검증뿐(`:1302`).

1. **동의 일시·버전이 DB에 0건** → 분쟁 시 입증 불가
2. **링크 없는 맨 `<span>`**(`:2143`) → 동의 대상 문서를 볼 수 없다
3. 🔴 **로그인 유저는 동의 게이트를 아예 안 탄다** — `payments.ts:82`가
   ```js
   if (!input.isAnonymous) return { ok: true };   // ← agreedTerms 검사(:87) 앞에서 조기 반환
   ```
   즉 **익명 유저만 동의하고, 로그인 유저는 동의 없이 결제한다.** 이번 조사에서 새로 발견.

---

## 2. B0 — 열거 차단 (긴급, 마이그레이션 1개)

### 2-1. 핵심 통찰: 열거와 읽기는 다른 권한

| 사실 | 근거 |
|---|---|
| `getPublicUrl()`은 **클라이언트 문자열 조립** — API 미호출 | `uploadStoryImage.ts:98` |
| `/object/public/...`는 `bucket.public=true`면 **RLS 우회** | Supabase 동작 |
| `list()`는 `storage.objects` SELECT **필요** | §1-3 실측이 증거 |
| 프론트 `list()` **0건** | grep |
| edge `list()`는 `generate-tts` 하나뿐, **service_role** | `generate-tts/index.ts:44,61,126` |

**⇒ anon SELECT만 좁히면 열거는 막히고 읽기는 유지된다. 코드 변경 0, URL 리팩터 0, 절대룰 #8 리스크 0.**

⚠️ 공개 읽기는 **의도된 설계**다 — `20260508120000:10` 주석 *"Public read enabled (Gemini fetches via HTTPS URL during page generation)"*. 엣지가 참조 초상을 인증 없이 raw fetch(`referenceImageForGemini.ts:35-59`)하므로 이 경로를 깨면 안 된다. B0는 이를 보존한다.

### 2-2. 변경 내용

신규 마이그레이션 `supabase/migrations/20260718000000_restrict_storage_object_listing.sql`:

**① `character-portraits`·`story-images`** — public SELECT를 **소유자 범위**로 교체:
```sql
DROP POLICY "Anyone can view character portraits" ON storage.objects;
CREATE POLICY "Users can list own character portraits"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'character-portraits'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );
```
(`story-images` 동일 패턴 — 둘 다 `{userId}/` 프리픽스라 성립)

소유자 범위로 **남겨두는** 이유: `upload(..., {upsert:true})`(`uploadPortrait.ts:56`·`uploadStoryImage.ts:91`)가 내부적으로 행 가시성을 요구할 수 있어, 소유자에겐 현행 동작을 그대로 보장한다.

**② `story-tts`** — public SELECT **드롭, 대체 없음**:
```sql
DROP POLICY "Anyone can view story tts" ON storage.objects;
```
경로가 `{storyId}/`·`q9/`라 userId 프리픽스가 없어 소유자 범위가 성립하지 않는다. 쓰기는 service_role(RLS 우회), 읽기는 `<audio src>` 공개 URL(RLS 우회)이라 대체 정책이 불필요하다.

### 2-3. 검증 (S1·S2)

전제 — "공개 버킷 읽기는 RLS를 우회한다" — 는 **내 이해이지 실측이 아니다.** 적용 후 **둘 다** 확인한다:

1. **S1** — §1-3의 curl 3종 재실행 → 전부 `[]`
2. **S2** — 배포 프리뷰에서 기존 책 열람 → 삽화·표지 정상 + 신규 1권 생성 → 캐릭터 일관성 유지(엣지 참조 fetch 성공)

**S2가 깨지면 즉시 롤백.** 마이그레이션 1개라 롤백도 1개다. 롤백 SQL을 같은 파일 주석에 병기한다.

⚠️ **S2는 마이그레이션 배포 후에만 검증 가능** — 로컬 typecheck/test로는 못 잡는다.

### 2-4. 🔴 운영 리스크 — 스테이징이 없다

`supabase/config.toml:1`에 프로젝트가 **하나뿐**(`your-project-ref`). 별도 스테이징 프로젝트가 없으므로 **이 마이그레이션은 프로덕션 DB를 직접 친다.** pre-launch라 실유저 피해는 없지만, 절차를 지킨다:

1. 롤백 SQL을 **먼저** 작성해 파일 주석에 병기 (원 정책 3개를 그대로 복원하는 `CREATE POLICY` 3문)
2. 적용 **직후** S1·S2를 연속 확인 — 사이에 다른 작업을 끼우지 않는다
3. S2 실패 시 롤백 SQL 즉시 실행. 판단 유예 없음
4. 적용은 **평일 낮**에 — 실패 시 대응 가능한 시간대

**대안 검토**: 별도 Supabase 스테이징 프로젝트를 만들어 먼저 검증하는 방법도 있으나, 프로젝트 신설·env 분기·시드 데이터 비용이 이 변경 1건보다 크다. **롤백이 1문장인 변경**이라 직접 적용이 합리적이다. (스테이징 도입 자체는 별건으로 백로그.)

---

## 3. B1 — 법정 페이지 + 진실화

### 3-1. 법정 페이지

- `src/pages/PrivacyPolicy.tsx` (`/privacy`) · `src/pages/Terms.tsx` (`/terms`) 신규
- `App.tsx` 라우트 2개 추가 — 기존 패턴(`:43-58`) 따름
- 본문은 **정적 마크업**. CMS·MDX 도입 안 함(YAGNI)
- 스타일은 `docs/DESIGN.md` 토큰만 — 하드코딩 hex/폰트 금지

**본문 조달 = 하이브리드**(사용자 확정):
- **개인정보처리방침**: §1-1·1-2 실측표를 그대로 근거로 내가 작성 — 코드가 진실이므로 정확도가 높다
- **이용약관·환불규정**: 표준 템플릿으로 골격, **정책값은 `TODO(주은 확정)` 주석으로 비워둠** — 환불 조건, 청약철회 예외(디지털 콘텐츠 즉시 이용), 보관기간
- **법률 검토는 범위 밖** — 이 문서는 초안이며 최종 책임은 사업자에게 있음을 스펙에 명시

### 3-2. Footer 전역 배선

현재 `HomePage`에만 있다. 전역화 방식은 **레이아웃 컴포넌트 신설이 아니라 라우트별 배치**:
- 이유: `StoryStudio`·`PreviewStory`는 **몰입형 전체화면**(무대 모드·플립북)이라 Footer가 들어가면 UX가 깨진다
- ⇒ Footer는 **정보성 페이지에만**: `HomePage`(기존)·`MyLibrary`·`Login`·`ResetPassword`·`Cart`·`Checkout`·`PrivacyPolicy`·`Terms`
- 몰입 페이지엔 대신 **법정 페이지 링크만 최소 노출**(결제 모달 동의 문구 링크로 충족 — §3-3)

### 3-3. 동의 체크박스 → 실제 링크

`PreviewStory.tsx:2143`의 맨 `<span>`을 링크로:
```
<span>
  <Link to="/terms" target="_blank">이용약관</Link> 및
  <Link to="/privacy" target="_blank">개인정보 처리방침</Link>에 동의합니다.
</span>
```
`target="_blank"` — 결제 플로우 이탈 방지(모달 안에서 이동하면 입력값 유실).

### 3-4. 동의 이력 저장 (S5)

마이그레이션: `stories`가 아니라 **`profiles`에 추가**(동의는 스토리가 아니라 이용자 단위):
```sql
ALTER TABLE profiles
  ADD COLUMN terms_agreed_at timestamptz,
  ADD COLUMN terms_version text;
```
- `terms_version`은 상수로 관리(`src/lib/legalVersion.ts` = `"2026-07-18"`). 약관 개정 시 이 값을 올리면 재동의 필요 판정이 가능해진다(이번엔 판정 로직까지는 안 만듦 — YAGNI)
- **기록 시점** = `upgradeToEmailAccount` **성공 직후**(`PreviewStory.tsx:1317` 이후 성공 분기). 검증 통과(`:1302`)가 아니라 계정이 실제로 생긴 시점이어야 한다 — 검증만 통과하고 업그레이드가 실패하면 동의 기록이 유령이 된다.
- 🔴 **로그인 유저 동의 게이트 신설**(§1-5 결함 3): `payments.ts:82`의 조기 반환 때문에 로그인 유저는 동의를 안 거친다. 수정 = `isAnonymous` 분기와 **무관하게** `agreedTerms`를 검사하도록 순서 교체. 단 로그인 유저는 이미 동의한 이력이 있을 수 있으므로 **`profiles.terms_agreed_at`이 현재 버전으로 존재하면 체크박스를 건너뛴다**(재동의 강요 방지 = 전환율 보호).

### 3-5. 삭제 진실화 (S6)

**지울 것 / 지우면 안 될 것**을 명확히 나눈다:

| 대상 | 처리 | 근거 |
|---|---|---|
| `stories` row | 삭제 | `stories(id)` 참조 FK 0건 → CASCADE 영향 없음 |
| `story-images/{userId}/{storyId}/` | 삭제 | storyId 프리픽스라 열거 가능 |
| `story-tts/{storyId}/` | 삭제 | 동일 |
| **`story-tts/q9/`** | 🚫 **절대 삭제 금지** | 전역 텍스트해시 캐시, 전 유저 공유(`generate-tts/index.ts:47-48`). 한 유저 삭제가 씨딩 코퍼스 1372건을 파괴 |
| `character-portraits/{userId}/{charUuid}/` | **이번 범위 밖** | story와 매핑이 없어 열거 불가(`uploadPortrait.ts:44`). 조연 초상은 `crypto.randomUUID()`(`helperPortrait.ts:47`)라 영구 고아 |

**UI**: '완성됨' 탭에도 삭제 버튼 신설(현재 부재). 삭제는 **확인 다이얼로그** 필수(되돌릴 수 없음).

**실행 주체**: 클라이언트에서 RLS 기반 delete. `stories` DELETE 정책(`20251116143812:64-71`)과 Storage DELETE 정책(`20260508120000:53-59` 등)이 이미 존재하므로 신규 정책 불필요.

⚠️ **고아 자산은 이번에 해결하지 않는다** — `character-portraits`와 storyKey 불일치 자산(`StoryStudio.tsx:911,1980`)은 어떤 삭제 루틴으로도 도달 불가. 처리방침에 *"일부 생성 자산은 즉시 파기되지 않을 수 있음"*으로 **사실대로 기재**하고, GC 배치는 B2로 미룬다.

---

## 4. B2 — 완전 비공개 + 서명 URL (백로그)

B0가 열거를 막으면 **UUID 추측 난이도에 의존하는 상태**로 돌아간다 — 업계 표준 수준이라 런칭 차단 아님. 제대로 하는 건 별도 프로젝트.

**B2가 풀어야 할 것**(영향도 분석 결과 — 착수 시 자체 스펙 필요):
1. URL이 **5개 저장소에 영속**: DB `pages[].imageUrl`·`cover_image_url`·`story_bible.visualAnchor.selectedImageUrl`·localStorage·sessionStorage → "URL 저장"에서 "경로 저장 + 조회 시 서명"으로 구조 변경
2. 🔴 **절대룰 #8 저촉 위험**: 엣지가 참조 초상을 인증 없이 raw fetch(`referenceImageForGemini.ts:35-59`) → 403 시 `null` 반환하고 **throw 없이 진행**(`:42-45`) → **캐릭터 일관성이 무증상 열화**. silent-null 정책을 에러로 승격할지 결정 필요
3. 서명 만료 vs 20페이지 생성 소요시간 — 생성용(장기)/표시용(단기) 분리 여부
4. `character-portraits` 경로에 storyId 부재 → 경로 스킴 변경 + 기존 객체 마이그레이션
5. PDF(`generateStoryPdf.ts:29,37-39`)가 실패를 삼켜 **회색 박스 PDF를 조용히 저장** — 실패 신호 승격 필요

---

## 5. 순서와 브랜치

절대룰 #9(한 브랜치=한 일) 준수. PR base는 항상 `main`(스택 금지).

| 순서 | 브랜치 | 산출물 | 검증 |
|---|---|---|---|
| 1 | `fix/storage-restrict-listing` | B0 마이그레이션 1개 | S1·S2 (**배포 후**) |
| 2 | `fix/story-delete-truthful` | B1 §3-5 삭제 진실화 | S6 |
| 3 | `feat/legal-pages-footer` | B1 §3-1~3-4 | S3·S4·S5·S7 |

2와 3을 분리하는 이유: 삭제 진실화는 **처리방침 문구의 전제**(§3-5 → §6 대조표)이므로 먼저 들어가야 하고, 성격도 버그 수정 대 신규 기능으로 다르다.

---

## 6. 처리방침 ↔ 코드 대조표 (S7)

방침에 쓸 문장과 그 근거를 1:1로 못박는다. **이 표를 통과하지 못하는 문장은 방침에 쓰지 않는다.**

| 방침 문장 | 코드 근거 | B0/B1 후 참인가 |
|---|---|---|
| "아동의 사진·음성을 수집하지 않습니다" | `type="file"` 0건, 마이크 0건 | ✅ 현재도 참 |
| "연령·생년월일을 수집하지 않습니다" | 입력 필드 0건 | ✅ 현재도 참 |
| "아동의 이름을 작가 표기 목적으로 수집합니다" | `BookCreationCard.tsx:138` | ✅ 현재도 참 |
| "OpenAI·Google·Typecast·Supabase(인도)로 국외 이전됩니다" | §1-2 | ✅ 현재도 참 |
| "IP 주소가 이용 제한 목적으로 처리됩니다" | `tts_usage`(`20260701000000:4,9`) | ✅ 현재도 참 |
| "이용자는 언제든 본인의 저작물을 삭제할 수 있습니다" | 삭제 배선 | ⚠️ **B1 §3-5 후에만 참** |
| "저장된 자료는 소유자만 조회할 수 있습니다" | storage 정책 | ⚠️ **B0 후에만 참** (열거 기준. 개별 URL 직접 접근은 B2까지 잔존) |
| "일부 생성 자산은 즉시 파기되지 않을 수 있습니다" | 고아 자산(§3-5) | ✅ 사실대로 기재 |
| "법정대리인의 동의를 받습니다" | — | ❌ **쓰지 않는다** (동의 흐름 0건. 대신 "계정 개설·결제는 보호자가 수행하는 것을 전제로 합니다"로 실제 구조를 기술) |

---

## 7. 열린 질문 (사용자 확정 필요)

| # | 질문 | 기본값(미응답 시) |
|---|---|---|
| Q1 | 환불 조건 — 디지털 콘텐츠 즉시 이용에 따른 청약철회 제한을 걸 것인가 | 전자상거래법 제17조 제2항 제5호 원용, 단 **미열람 시 7일 내 환불** |
| Q2 | 개인정보 보유기간 | 회원 탈퇴 시까지(탈퇴 기능은 미구현이므로 "삭제 요청 시"로 병기) |
| Q3 | 개인정보 보호책임자 — Footer의 이주은/이메일과 동일하게 기재할 것인가 | 동일 기재 |
| Q4 | `PRODUCT.md:38` stale 정정 — 통신판매업 신고 완료(`Footer.tsx:14`) 반영 | 이번 PR에 포함 |

---

## 8. 범위 밖(명시적 보류)

- **법정대리인 동의 흐름(C안)** — 나이 미수집, 계정·결제 주체가 보호자, 아이 사진·음성·자유입력 0건이라 근거 약함. **Toss 실결제 가동 후 재검토.**
- **법률 전문가 검토** — 이 문서의 산출물은 초안이다.
- **회원 탈퇴 기능** — 삭제(스토리 단위)와 별개. B2 이후.
- **고아 자산 GC 배치** — B2.
