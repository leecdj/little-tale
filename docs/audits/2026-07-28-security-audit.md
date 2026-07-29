# 보안 감사 2026-07-28 — Defense in Depth · 핵심 자산 보호

> **범위**: 저장소 전수(프런트 `src/` · Edge Function 10종 · 마이그레이션 15개 · CI/CD · 정적 자산) — 9개 도메인 병렬 감사
> **방법**: 정적 코드 분석 + 프로덕션 번들 실측 빌드 + 라이브 응답 헤더 실측. **라이브 Edge 호출·공격 실행 0건**(읽기 전용).
> **기준 커밋**: `origin/main` @ `844ec4be`
> **선행 문서**: [`2026-07-26-production-readiness-audit.md`](2026-07-26-production-readiness-audit.md) — 중복 항목은 `[기존감사]` 표기하고 재계상하지 않는다.

---

## 0. 결론 요약

**세 문장으로**:

1. **결제 게이트는 오늘 서버측에서 강제되지 않는다.** 자물쇠(`generate-images`의 402 fail-closed)는 잘 만들어졌는데, **열쇠를 아무나 0원에 발급받을 수 있다** — `REVOKE`가 `UPDATE`만 덮고 `INSERT`를 빠뜨려, 익명 사용자가 `payment_status:'paid'` row를 직접 삽입할 수 있다. 그리고 본문 텍스트는 게이트 자체가 없다.
2. **해자(moat)의 약 95%는 서버에 잘 지켜져 있다** — `_shared/` 22,447 LOC은 번들에 실리지 않는다. 그러나 **컴패니언 챗이 LLM 0콜 결정론 저작물**이라, 무인증 스크립트가 팔레트 저작 문구 전량을 **비용 $0·흔적 0으로** 덤프할 수 있다. 비용 알람이 울리지 않으므로 **털린 사실 자체를 알 수 없는** 유일한 경로다.
3. **가장 시급한 건 코드가 아니라 결제카드 한도다.** 무인증 유료 API가 텍스트·이미지·음성 3종 전부 열려 있고, 현재 손실 상한은 코드가 아니라 카드 한도다. **오늘 코드 0줄로 할 수 있는 조치(§7)가 코드 수정보다 우선한다.**

### 집계

| 등급 | 신규 | 기존감사 중복 | 합계 |
|---|---|---|---|
| **P0** (즉시) | 5 | 3 | 8 |
| **P1** (런칭 전) | 14 | 3 | 17 |
| **P2** (장기) | 12 | 2 | 14 |

### 사용자가 던진 7개 질문에 대한 직답

| 질문 | 답 | 근거 |
|---|---|---|
| 경쟁사가 무엇을 알아낼 수 있는가? | **약 95%를 개발자 1~2일 + $0에** | §4 |
| DevTools만으로 무엇이 보이는가? | 게임 설계 100% · 이미지 프롬프트 3종 원문 · 캐릭터 일관성 규칙 · 팔레트 goal 인덱스 · Freemium 상수 (~5,000 LOC) | §4-A |
| API 응답이 내부 구조를 노출하는가? | **예 — 심각하게.** 품질 루브릭·outline20 phase enum·factPack·storySpine이 통째로 반환됨 | M-1, M-3 |
| Prompt를 추출할 수 있는가? | **예** — `generate-preview-pages`의 `sceneDescription`이 자유 영문 필드라 반출 대역폭이 사실상 무제한 | L-4 |
| Story Palette를 복원할 수 있는가? | **예 — 무인증·무과금·무탐지.** 전수 ≤24,552 요청, 10~80분 | M-2 |
| 이미지 생성 Prompt를 알 수 있는가? | **일부는 클라 번들에 원문 그대로.** 나머지는 서버 보호됨 | §4-A |
| 반복 호출로 내부 로직을 재현할 수 있는가? | **예.** `variationSeed`가 0~3으로 못박혀 전 우주가 **24 에피소드**임이 스키마만으로 확정 | M-2 |

---

## 1. 위협 모델 — 누가 실제로 공격하는가

"100% 안전"을 전제하지 않는다. 현실적 위협 순으로:

| # | 위협 주체 | 동기 | 실현 가능성 | 이 감사에서의 비중 |
|---|---|---|---|---|
| 1 | **자동화 봇 / 스크립트 키디** | 무료 LLM·이미지·TTS 프록시 확보 | **매우 높음** — 무인증 엔드포인트는 스캐너에 자동 발견된다 | P0-2·P0-3·P1군 |
| 2 | **비용 절감형 사용자** | ₩9,900 안 내고 책 받기 | **높음** — DevTools 열면 보인다 | P0-1·P0-2·P1-1·P1-2 |
| 3 | **경쟁사 벤치마킹** | 설계 복제 | **중** — 번들 정독·자산 스크래핑은 "공격"이 아니라 신입의 반나절 업무 | §4 |
| 4 | **악의적 개인** | 아동 데이터 수집·콘텐츠 오염 | **낮으나 피해 회복 불가** | P0-4·P0-5 |
| 5 | 표적형 APT | — | **무시** | 해당 없음 |

**제외한 것 (정직 표기)**: 이 제품은 은행이 아니다. 국가급 공격자·물리 침투·내부자 위협은 모델에 넣지 않았다. 대신 **1~4번에 대해 비용 대비 효과가 가장 큰 방어**에 우선순위를 뒀다.

---

## 2. P0 — 즉시 수정

### P0-1 · `stories` INSERT로 `payment_status:'paid'` 자가 발급 — 결제 게이트 전면 우회 【신규】

**위험 설명**
[`20260711000000_revoke_client_payment_status_update.sql`](../../supabase/migrations/20260711000000_revoke_client_payment_status_update.sql)은 이름 그대로 **`UPDATE`만** 막았다. 저장소 전체에서 `stories`에 대한 권한 조작은 `:10`의 `REVOKE UPDATE` **단 한 줄**이다 — `REVOKE INSERT`는 어디에도 없다. RLS INSERT 정책은 `child_profile_id` 소유만 검사하고 `payment_status` 값은 보지 않으며, `BEFORE INSERT` 트리거도 없다.

**INSERT 권한이 실제로 존재한다는 증거(추정 아님)**: 앱 자신이 INSERT 시 이 컬럼을 명시적으로 쓴다 — [`storyPersistence.ts:51`](../../src/lib/storyPersistence.ts#L51) `payment_status: 'unpaid',`. 권한이 없다면 프로덕션에서 **모든 이야기 생성이 실패**한다.

**공격 시나리오** (계정·결제·`confirm-payment` 전부 불필요)
1. 앱 정상 방문 → 익명 세션 자동 발급([`useAnonAuth.ts:11`](../../src/hooks/useAnonAuth.ts#L11))
2. 브라우저 콘솔 한 줄:
   ```js
   await supabase.from('stories').insert({
     child_profile_id: localStorage.getItem('anon_child_profile_id'),
     title:'x', character_data:{}, messages:[], answers:[],
     payment_status:'paid'          // ← RLS도 GRANT도 막지 않는다
   }).select('id')
   ```
3. 반환된 `id`를 `generate-images`의 `storyId`로 사용 → 402 게이트가 `payment_status === 'paid'`를 보고 통과

**실제 영향**
`generate-images` 게이트는 `storyId`의 결제 상태만 보고 **호출자 소유권도, 페이지 내용의 출처도 대조하지 않는다**(P1-1). 따라서 위조 row **하나**가 모든 책·모든 사용자의 유료 이미지를 무한히 여는 **범용 게이트 토큰**이 된다.
결정적으로, 이건 **기존감사 P0-2(mock 승인)와 독립된 경로**다. Toss를 완벽히 배선하고 mock을 fail-closed로 뒤집어도 **이 구멍은 그대로 남는다.**

**코드 근거** · [`20260711000000...sql:10-34`](../../supabase/migrations/20260711000000_revoke_client_payment_status_update.sql#L10) · [`20251116143812...sql:46-53`](../../supabase/migrations/20251116143812_c7e17840-dfa5-4b04-98cd-e0b5469b1185.sql#L46) · [`generate-images/index.ts:104-116`](../../supabase/functions/generate-images/index.ts#L104) · [`storyPersistence.ts:51`](../../src/lib/storyPersistence.ts#L51)

**권장 대응** (①+③ 권장)
1. UPDATE와 **대칭으로** INSERT 컬럼 권한 회수:
   ```sql
   REVOKE INSERT ON public.stories FROM authenticated, anon;
   GRANT INSERT (child_profile_id, title, theme, language, character_data, messages,
                 answers, current_question, status, cover_image_url, final_title,
                 cover_metadata, pages, chat_phase, chat_summary, story_bible,
                 fact_pack, outline_20, last_saved_at) ON public.stories TO authenticated;
   ```
   ⚠️ **순서 주의**: [`storyPersistence.ts:51`](../../src/lib/storyPersistence.ts#L51)의 `payment_status:'unpaid'` 제거(DEFAULT가 이미 `'unpaid'`)를 **프런트 배포 → 마이그레이션** 순으로. 뒤집으면 모든 이야기 생성이 즉시 실패한다.
2. (더 견고) `BEFORE INSERT OR UPDATE` 트리거로 `NEW.payment_status := 'unpaid'` 강제 — 컬럼 GRANT 화이트리스트 관리 부담이 없다.
3. remediation-plan 검수 게이트 G2에 **"익명 세션으로 `payment_status:'paid'` 직접 INSERT → 실패"** 항목 추가. 현 G2는 `confirm-payment` 빈 바디만 검사해 **이 경로를 통과시킨다.**

**난이도** 하 (SQL 3줄 + 프런트 1줄) · **우선순위 1위** — 가장 싸고, 기존 remediation이 통째로 놓쳤다

---

### P0-2 · `generate-story-pages` 무인증·무게이트 — 20장 전문이 curl 1회 【기존감사 P1-1, 심각도 상향】

**위험 설명**
[`config.toml`](../../supabase/config.toml) `verify_jwt = false`이고, 함수 내부에 인증·결제 검증이 **0건**이다(전수 grep 결과 매치 2건은 업스트림 402 중계일 뿐, 게이트가 아니다 — 직접 확인). `pageRange`는 optional이라 미지정 시 **전체 20장**을 반환한다.

**공격 시나리오** — 둘 다 성립한다
- **① 결제 의사 없는 사용자**: 정식 흐름이 **미결제 상태에서 20장 전문을 브라우저로 배달한다** — [`PreviewStory.tsx:1199-1240`](../../src/pages/PreviewStory.tsx#L1199) `runBackgroundText` → `:1233` `sessionStorage.setItem("generatedStorybook", …)`. 잠금은 [`previewAsync.ts:29-31`](../../src/lib/previewAsync.ts#L29)의 **순수 클라 함수**뿐이고 렌더 조기 return일 뿐이다. DevTools → Application 탭이면 결말 포함 전문이 이미 거기 있다. 이건 우회 가능한 실험 경로가 아니라 **유일 경로**다([`previewAsync.ts:8`](../../src/lib/previewAsync.ts#L8) — 구 flag와 OFF 분기는 제거됨).
- **② 외부 공격자**: 인증 없이 POST 1회. 계정도 JWT도 불필요.

**실제 영향**
상품이 "글 + 그림"인데 **글은 회수 불가능하게 나간다.** 삽화만 유료가 되므로 ₩9,900의 가치 제안이 붕괴한다. 동시에 **무인증 gpt-4o 프록시**이며 `max_completion_tokens` 상한도 없다.
⚠️ **기존감사와의 차이**: 기존감사는 이를 `hasPaid` sticky 버그의 부작용으로 다뤘다. 그러나 **hasPaid를 완전히 고쳐도 텍스트 페이월은 여전히 무력**하다 — 엔드포인트가 열려 있고 정식 흐름이 미결제 클라에 전문을 배달하기 때문이다. 별도 결함이다.

**권장 대응**
- 근본: [`generate-images/index.ts:88-117`](../../supabase/functions/generate-images/index.ts#L88)의 **402 fail-closed 게이트를 그대로 이식**한다. 무료 구간(1~`FREE_PREVIEW_PAGES`)은 무검증 유지(절대룰 #6), 초과 범위는 `storyId` 필수 + 소유권 + `payment_status='paid'`.
- 완화(선행 가능): 미결제 상태에서 `runBackgroundText()` 미호출 — ①만 막고 ②는 안 막힌다.
- 대기시간 vs 텍스트 보호는 one-way 결정 → **ADR 권장**.

**난이도** 중 (참조 구현 있음) · 무료 퍼널 UX 재설계 동반

---

### P0-3 · `generate-character-images` — 무인증 + 프롬프트 전문 통제 = 오너 키로 도는 임의 이미지 생성기 【신규】

**위험 설명**
기존감사 P0-1은 이 함수를 "가장 비싼 표적"(요청당 ≈$0.12)으로 **비용** 관점에서 지목했다. 신규 증분은 **산출물 통제권**이다 — 공격자가 스팸만 하는 게 아니라 **프롬프트 본문을 자기가 쓴다.**

```ts
// generate-character-images/index.ts:295-298
} else if (characterDescription) {
    visualPrompt = `
Children's picture book illustration.
${characterDescription}          // ← 껍데기 3줄, 나머지는 공격자 텍스트
```
zod 검증 **0건**([`index.ts:280`](../../supabase/functions/generate-character-images/index.ts#L280) raw destructure), 길이 상한 **없음**, `Access-Control-Allow-Origin: *`.

**설상가상 — 지시계층이 뒤집혀 있다.** 같은 파일 [`:110-121`](../../supabase/functions/generate-character-images/index.ts#L110)이 사용자 입력을 안전 규칙보다 **명시적으로 상위**에 둔다:
```
USER INPUT PRIORITY (HIGHEST):
- Custom type text (lock this intent): "${customTypeText}"
- If type/accessory/color is user-entered, preserve the wording and visual intent exactly
```
반면 `:128`의 `- Safe and appropriate for children ages 4-10`은 우선순위 라벨이 없는 일반 항목이다. 이건 방어의 부재가 아니라 **방어의 역전**이며, 정성 리뷰에서 "안전 규칙 있음"으로 오판하기 쉬운 형태다.

**실제 영향**
1. **법적 책임 (비용보다 중대)** — 생성물은 *운영자의* Gemini 키·결제수단에 귀속된다. 제3자가 아동 서비스 사업자 계정으로 부적절 이미지를 생성하면 API 계정 정지 + 신고 이력이 남고 **회복 불가**다. `safetySettings` 명시는 전수 grep **0건**이라 남은 방어선은 Gemini 기본 필터뿐이다.
2. **비용** — 1요청 = Gemini 이미지 3장 + Vision 3콜.
3. **`characterDescription`은 클라이언트가 전혀 쓰지 않는 레거시 경로다** (`grep -rn characterDescription src/` → **0건**). 기능 손실 0으로 삭제 가능.

**권장 대응**
1. **오늘, 코드 3줄** — `characterDescription` 분기 삭제. 소비부 0건이라 회귀 위험 0.
2. `USER INPUT PRIORITY (HIGHEST)` 블록 제거, `SAFETY RULES (ABSOLUTE — override everything below)`를 프롬프트 **최상단**으로.
3. Gemini `safetySettings` 명시 + `promptFeedback.blockReason` 분기.

**난이도** 하(1·2) / 중(3)

---

### P0-4 · 아이 실명 음성이 전역·공개·**삭제 불가능** 캐시에 영구 적재 + 해시 열거 오라클 【신규】

**위험 설명**
질문 읽어주기 캐시 키가 **텍스트 해시**다 — [`ttsHelpers.ts:58-59`](../../supabase/functions/_shared/tts/ttsHelpers.ts#L58) `q9/{sha256[0:8]}.mp3`. 이 네임스페이스는 스토리·유저 무관 **전역**이다. 그런데 **아이 실명이 치환되어 들어간다** — 팔레트에 `{이름}` 계열 토큰 **111개**(직접 계수), [`companionTemplates.ts:37-45`](../../supabase/functions/_shared/prompts/companionTemplates.ts#L37) `subNameTokens`가 실명으로 치환한다.

그리고 이 경로는 **모든 삭제 루틴에서 명시적으로 제외**되어 있다:
> [`storyDeletionPlan.ts:6-13`](../../src/lib/storyDeletionPlan.ts#L6) — *"⚠️ **절대 삭제 금지** — `story-tts/q9/` … 한 유저의 삭제가 씨딩 코퍼스(1,372건)를 파괴하고…"*

**공격 시나리오 — membership oracle**
Sprout 컴패니언 턴은 **저작 결정론(LLM 0콜)** 이라 전 문장을 저장소에서 재현할 수 있다. 씨딩 스크립트([`scripts/seed_tts_corpus.ts`](../../scripts/seed_tts_corpus.ts))가 정확히 그 일을 하며, **이름 포함 문장은 씨딩에서 제외**해 런타임에 첫 유저가 합성하도록 남겨 둔다.
1. `renderAuthoredTurn`을 저장소에서 import (씨더와 동일)
2. `childName`에 한국 상용 아동 이름 후보 대입 → 6테마 × 4시드 × 문항 렌더
3. `normalizeTextForTts` → `hashTextForCache` (둘 다 저장소 공개 함수)
4. `GET .../storage/v1/object/public/story-tts/q9/{hash}.mp3`
5. **200 = "그 이름의 아이가 이 서비스를 썼다"가 확정** + 아이 이름을 부르는 육성 mp3 다운로드

인증 불필요(버킷 `public=true`), 열거 API 불필요(**키를 계산한다** — `20260718` 열거 차단이 이 경로에는 아무 효과가 없다), 레이트리밋 없음(스토리지 직접 GET). 이름당 ~144 요청, 이름 1,000개 사전이면 수 분.

**실제 영향**
- 만 4~8세 아동의 **이름 + 서비스 이용 사실**이 인증 없이 확인 가능. PIPA상 아동 개인정보 노출.
- 처리방침 "이용자의 삭제 요청 시까지 보유"([`PrivacyPolicy.tsx:87`](../../src/pages/PrivacyPolicy.tsx#L87))와 **코드가 정면 충돌**한다. `isSafeToDelete()`가 `q9/`를 구조적으로 삭제 불가로 만들어 두었으므로, 삭제 요청이 와도 **이행할 수단이 없다.** "미구현"이 아니라 **"설계상 불가"**다.

**권장 대응** (1번을 먼저 — 순서 중요)
1. **즉시(하)** — 이름 포함 문장을 전역 캐시에서 분리. 판별 로직이 **씨더에 이미 있다**. 이름 포함 시 `q9/` 대신 `{storyId}/…`로 라우팅 → 스토리 삭제로 회수 가능해지고 oracle도 사라진다. **신규 유입 차단이 먼저다.**
2. **(중)** 전역 캐시 키를 서버 보유 salt HMAC로 → 열거 자체 불가. ⚠️ 캐시 전량 무효화(1,372건 재합성 비용) → 반드시 1번 이후.
3. **(중)** `story-tts` 버킷 `public=false` + signed URL. **절대룰 #8(Gemini raw fetch)은 `character-portraits`에만 걸리므로 이 버킷은 전환에 걸림돌이 없다** — [`20260718000000...sql:104-109`](../../supabase/migrations/20260718000000_restrict_storage_object_listing.sql#L104)이 읽기 경로가 `<audio src>` 하나뿐임을 이미 확인해 뒀다.

**난이도** 하(1) / 중(2·3)

---

### P0-5 · 콘텐츠 안전 검증기 0건 + 전 경로 fail-open 【기존감사 P0-8 확인 + 신규 증거 3건】

기존 판정을 **확인(반증 아님)** 하고 새 증거를 추가한다. 검증기 12종 + 공유 validator 5종을 전수 정독한 결과, 폭력·성·자해·욕설·성인주제를 **기각하는 코드는 한 줄도 없다.** 유일한 단어 리스트는 전부 craft 품질용이다(`FANTASY_TOKENS`는 장르 필터, `lessonValidator`는 "말로 설명했다"를 감점하지 판단하지 않는다).

**신규 증거 ① — 점수 모델이 유출 텍스트에 구조적으로 눈이 멀다.**
[`pageWriter.ts:110-122`](../../supabase/functions/_shared/pipeline/pageWriter.ts#L110)의 감점 항목은 전부 한국어 craft 지표다. 시스템 프롬프트가 통째로 유출된 **영문** 페이지를 넣으면 한국어 정규식이 미매칭 → 감점 없음 → **통과 임계값 60을 넘길 수 있다.** 최대 길이 제한·한글 비율 검사 없음. [`registerChecker.ts:36`](../../supabase/functions/_shared/pipeline/postProcessors/registerChecker.ts#L36)은 영문 전용 출력에 `null`을 반환해 "판정 불가"로 **조용히 통과**시킨다.

**신규 증거 ② — `copyPasteChecker`가 정반대 방향을 본다.**
모델이 *아이 입력*을 베꼈는지 검사한다. 인젝션 페이로드가 에코되면 이 검사가 발화하는데, 처방은 **기각이 아니라 패러프레이즈**다([`generate-story-pages/index.ts:321`](../../supabase/functions/generate-story-pages/index.ts#L321)) — 페이로드를 **더 자연스럽게 다듬어 출고한다.**

**신규 증거 ③ — 2차 인젝션 경로.**
[`outlineRepair.ts:65-79`](../../supabase/functions/_shared/pipeline/postProcessors/outlineRepair.ts#L65)가 repair LLM 반환 문자열을 `.trim()` + truthy 검사만 거쳐 `factPack.storySpine.conflict` 등에 기입하고, 그 필드는 다음 단계 프롬프트에 `MUST FOLLOW EXACTLY`로 재주입된다. **LLM↔LLM 사이에 필터가 0이다.**

**권장 대응** — remediation W3-4 계획대로. 단 **우선순위 조정 제안**: 계획의 ②(텍스트 안전 검증기)보다 ③(Gemini `safetySettings` + `blockReason` 분기)를 **앞으로**. 텍스트는 최소한 부모가 읽지만 **이미지는 아이가 즉시 본다.**

---

### P0-6 · mock 결제 승인 — 빈 바디 1회로 `paid` 【기존감사 P0-2】
### P0-7 · Edge 10개 중 9개 무인증 + 레이트리밋 1곳 + CORS `*` 【기존감사 P0-1】
### P0-8 · `generate-tts` page 경로 무제한 【기존감사 P0-3 — 단, 처방 정정 필요 → P1-4】

기존 판정 전부 재확인. 상세는 선행 문서 참조. P0-7의 "11/12"는 deprecated 2함수 삭제(`aebc3cf4`) 후 **9/10**으로 갱신.

---

## 3. P1 — 런칭 전 수정

### 결제·권한

**P1-1 · `generate-images` 게이트에 호출자-리소스 결합 없음** 【신규】
게이트가 "이 호출자가 이 스토리의 주인인가"가 아니라 "**어떤 스토리든** 하나가 paid인가"만 묻는다([`index.ts:104-116`](../../supabase/functions/generate-images/index.ts#L104) — `.eq("id", storyId)` 후 소유권 조인 없음). 정직하게 1권 결제한 사용자가 그 UUID를 이후 모든 책에 재사용하면 **1회 결제 = 영구 무제한**. `/preview/:id` URL 공유로도 UUID가 유출된다. 팀은 올바른 패턴을 이미 갖고 있다 — [`confirm-payment/index.ts:51-78`](../../supabase/functions/confirm-payment/index.ts#L51)이 `child_profiles.parent_id`로 정확히 대조한다. **복사만 하면 된다.** · 난이도 하

**P1-2 · `pageNumber` 비숫자 → 결제 게이트 fail-open** 【신규】
[`paymentGate.ts:29-31`](../../supabase/functions/_shared/paymentGate.ts#L29) — `if (!Number.isFinite(n)) return false;` (직접 확인). `{"pageNumber":"7x"}`를 보내면 5~20페이지 삽화가 **결제 없이** 생성된다. `generate-images`는 truthy 검사만 한다. fail-open 사유("초상 오탐 방지")는 `type !== "page"`로 이미 걸러지므로 **실제로는 성립하지 않는다.** → `z.number().int().min(1).max(20)` + fail-**closed** · 난이도 하

**P1-3 · Toss 배선 설계가 클라 `amount`를 신뢰 + 주문 원장·webhook 부재** 【신규 · 런칭 전 필수】
오늘은 미활성(`requestPayment`가 스텁)이나, 배선된 설계 그대로 켜면: 클라가 `amount`를 만들고([`checkoutProduct.ts:6`](../../src/lib/checkoutProduct.ts#L6) — **가격이 클라 상수**) 서버가 그대로 Toss에 전달한다. **주문 원장 테이블이 존재하지 않아**(마이그레이션 전수: 테이블 5개 중 orders/payments 0건) 대조할 대상이 없다 → ₩9,900 상품을 ₩100에 구매 가능. `paymentKey` replay 방어도 0. webhook 핸들러 0건(`grep webhook` → 0) → **과금됐는데 책이 없는** 정합 구멍.
→ 결제창 호출 **전에** 서버가 `orders` row 발급(orderId·amount **서버 발급**), confirm 시 원장 + Toss `totalAmount` **양쪽** 대조, `payment_key` UNIQUE로 replay 차단. 가격 상수 서버 이관. · 난이도 중 · **Toss 오픈 시 P0**

**P1-4 · TTS 레이트리밋 3축 중 2축이 클라이언트 통제 — 기존감사 처방 정정** 【신규】
`storyKey(storyId)`의 `storyId`는 클라 본문 값이고 UUID 검증이 없다(`z.string().max(1000)`). IP는 `x-forwarded-for`의 **첫 항목**(=클라 주장 값)을 취한다([`generate-tts/index.ts:69`](../../supabase/functions/generate-tts/index.ts#L69)).
**결정적 근거**: [`q1VoicePrefetch.ts:38-39`](../../src/lib/q1VoicePrefetch.ts#L38) — `// rate-limit 버킷: 세션 고유` / `const bucketId = "q1pre-" + crypto.randomUUID()`. **앱 자신이 이미 매 세션 랜덤 storyId로 story 버킷을 무력화하고 있다.**
⚠️ **기존감사 P0-3 처방("레이트리밋 블록을 `kind` 분기 밖으로 이동 — 이 한 건이 출혈의 90% 차단")은 성립하지 않는다.** 옮겨도 `storyId`만 바꾸면 우회된다. 1주차 첫 항목이 이 전제 위에 있어 그대로 실행하면 **"고쳤다고 믿는데 안 고쳐진" 상태**가 된다.
→ 버킷 키를 클라 값에서 분리: `storyId: z.string().uuid()`, IP는 XFF **마지막** 항목 또는 플랫폼 신뢰값, 익명 JWT `sub` 축 추가, RPC 실패 시 fail-**closed**. 전역 버킷은 "차단"이 아니라 "경보"로(전역 차단은 그 자체가 DoS 스위치 — 공격자가 결제 고객 포함 전원의 읽어주기를 끌 수 있다). · 난이도 중

**P1-5 · `hasPaid` 세션 정리가 진입점 2개 중 1개만** 【기존감사 P0-5 잔여】
[`newStorySession.ts:17`](../../src/lib/newStorySession.ts#L17)이 "진입점이 둘(HomePage·MyLibrary)"이라 적어놓고 `clearPerStorySession` 호출부는 `HomePage.tsx:81` **하나뿐**이다. 결제 후 같은 탭에서 MyLibrary → 이어하기 → 20장 잠금해제 + 결제 모달 미표시. 근본 수정은 `hasPaid`를 **현재 story의 DB `payment_status`에서만** 파생시키는 것 — [`PreviewStory.tsx:781`](../../src/pages/PreviewStory.tsx#L781)이 재열람 경로에서 이미 그 정답 패턴을 쓴다. · 난이도 하(최소)/중(근본)

### 입력 검증 · LLM

**P1-6 · zod 검증 0건 함수 3개 + 명시적 12,000자 프롬프트 주입 상한** 【신규】
`generate-images`(직접 확인: zod 매치 **0**), `generate-character-images`, `generate-preview-pages`가 `await req.json()` 직접 구조분해다. 특히 [`generate-preview-pages/index.ts:164`](../../supabase/functions/generate-preview-pages/index.ts#L164)가 Q&A 3쌍 × 24,000자 = **72,000자**를 의도적으로 허용한다(`storyBible`만 4,500자로 제한 — 방어가 한 필드에만 있다). `_shared/validateRequestBody.ts`의 `REQUEST_MAX_STRING = 1000`과 정합되지 않는다. · 난이도 하~중

**P1-7 · 중간 산출물 클라 왕복 + `MUST FOLLOW EXACTLY` 재주입** 【신규】
파이프라인이 `storyBible`·`factPack`·`outline20`·`appearance`를 서버에 두지 않고 **클라에 반환했다가 다음 콜에서 되받는다.** 따라서 "저장된 텍스트"는 **매 호출 시 공격자가 자유롭게 교체 가능**하다. 그런데 재주입 시 붙는 프레이밍이 프롬프트 내 최고 권한 문구다 — `## 📝 OUTLINE20 [MUST FOLLOW EXACTLY]` / `## ⚡ CHARACTER LOCK (DO NOT CHANGE)` / `SETTING — SINGLE AUTHORITY`. **우리가 직접 공격자 텍스트에 최고 준수 압력을 부여한다.** 절대룰 #8의 핵심 메커니즘이 그대로 인젝션 벡터다.
→ `appearance`/`beat`/`action`/`setting` 필드별 200~400자 상한 + 제어문자 정규화, 사용자 파생 텍스트는 `MUST FOLLOW` 블록 밖 데이터 섹션으로 분리. 근본(중간 산출물을 `stories.story_bible`/`outline_20` 컬럼에서 서버가 읽기)은 one-way → ADR 대상. · 난이도 하(상한)/상(근본)

**P1-8 · `storyLevel:"strong"` 한 필드로 LLM 0콜 결정론 경로 우회** 【신규】
비용 안전성의 핵심인 companion 결정론 경로가 **클라 제출 값**에 걸려 있다([`story-questions/index.ts:113`](../../supabase/functions/story-questions/index.ts#L113) `storyLevel === "sprout"`). `"strong"` 한 줄로 `chat-summary-titles`가 0콜 → gpt-4o **최대 7콜**로 전환된다. 절대룰 #5는 strong을 "UI 비노출·park"로 규정하지만 **서버에서는 park되어 있지 않고 공격자가 선택 가능한 최대비용 경로**로 살아 있다. BACKLOG의 flag 정리 계획대로 조건을 재작성해도 **조건이 클라 입력인 한 우회는 남는다.** → 서버 상수 고정. · 난이도 하 (한 줄)

**P1-9 · SSRF — 참조 이미지 URL 호스트 검증 0** 【기존감사 P1-6 + 보강】
[`referenceImageForGemini.ts:89-101`](../../supabase/functions/_shared/referenceImageForGemini.ts#L89)이 스킴만 검사하고 임의 호스트를 fetch한다. **보강**: [`fetchWithTimeout.ts:24`](../../supabase/functions/_shared/fetchWithTimeout.ts#L24)가 `redirect` 옵션을 지정하지 않아 기본값 `follow`다 — **호스트 allowlist만 추가하면 허용 호스트의 302로 우회된다. `redirect: "manual"`을 함께 넣어야 한 줄 수정이 실제로 성립한다.** · 난이도 하

### 웹 · 인프라

**P1-10 · 보안 헤더 전무 → 클릭재킹으로 법적 동의 기록 오염** 【신규】
[`vercel.json`](../../vercel.json)에 `headers` 블록이 없다. 라이브 실측 결과 CSP·X-Frame-Options·X-Content-Type-Options·Referrer-Policy·Permissions-Policy **전부 부재**(HSTS는 Vercel 기본 주입으로 존재 — `max-age=63072000`, `includeSubDomains` 누락). JS 프레임버스팅도 0건.
클릭재킹 가치가 있는 타깃: **약관 동의 기록**([`legalConsent.ts:27-45`](../../src/lib/legalConsent.ts#L27) — 파일 주석이 스스로 *"분쟁 시 유일한 증거"*라 밝힌 그 레코드), 결제 확정, 되돌릴 수 없는 삭제.
오늘은 결제가 mock이라 금전 피해가 없다. **그러나 `VITE_TOSS_CLIENT_KEY`가 주입되는 순간 P0로 승격한다** — seam이 이미 배선 대기 중이다([`payments.ts:44-56`](../../src/lib/payments.ts#L44)). **헤더 하나가 없어서, 결제 붙이는 날 조용히 P0가 켜지는 구조다.** 권장 헤더 블록은 §6. · 난이도 하

**P1-11 · Deno 원격 import 미고정 + `deno.lock` 미추적** 【신규】
직접 확인: `https://deno.land/x/zod/mod.ts` — **버전 없음**. `esm.sh/@supabase/supabase-js@2` — **major만**(3함수, `confirm-payment` 포함). `.gitignore:50`이 `deno.lock`을 무시하고 추적 파일 **0건**.
`supabase functions deploy`는 로컬 파일을 번들하지만 **원격 모듈은 배포 시점에 네트워크에서 새로 해석된다.** 코드 한 줄 안 바꾸고 두 번 배포하면 서로 다른 zod가 들어갈 수 있다 — 이 프로젝트가 가장 두려워하는 "머지 ≠ 적용"의 정반대인 **"코드 그대로인데 배포본이 다름"**이다. 폭발 반경 실측(`node scripts/edge_deps.ts`): 미고정 zod = **5개 함수**, floating supabase-js = 3개 → **10개 중 8개**. 그 런타임에는 `SERVICE_ROLE_KEY`가 있다.
→ 정확 버전 고정 3곳 + `deno.lock` 커밋 + 8개 함수 재배포·curl 실측. · 난이도 하 (10~20분)

**P1-12 · `GEMINI_API_KEY`가 URL 쿼리스트링으로 전송 → 로그 평문 위험** 【신규】
[`characterLock.ts:30`](../../supabase/functions/_shared/pipeline/characterLock.ts#L30)만 `?key=${apiKey}`를 쓴다. 같은 저장소의 다른 Gemini 호출부 3곳은 전부 `x-goog-api-key` 헤더다. Deno 네트워크 오류 메시지는 URL 전문을 포함하고, [`generate-character-images/index.ts:321-323`](../../supabase/functions/generate-character-images/index.ts#L321)이 그 오류를 `console.error`로 찍는다 → **Edge 로그에 키 평문 잔존 가능**. → 헤더로 교체(한 줄) + 로테이션. · 난이도 하

**P1-13 · 아이 실명이 Edge 로그에 기록** 【신규】
[`story-questions/index.ts:194`](../../supabase/functions/story-questions/index.ts#L194)·`:375` `console.log("Generated question:", mapped.question)` — 이 문자열은 `subNameTokens`로 **아이 실명이 치환된 후**다. `story-hints/index.ts:370`도 질문 원문 100자를 기록한다.
이 프로젝트는 이미 정답 패턴을 갖고 있다 — `chat-summary-titles/index.ts:56`의 `console.log("childName present:", !!childName)`. **그 규칙을 2곳에 마저 적용하면 된다**(길이만 기록). · 난이도 하

**P1-14 · 삭제 이행 불가 (PIPA)** 【부분신규】
`deleteStoryEverywhere`가 `story-tts`를 `executor:'server'`로 `deferredToServer`에 쌓지만 **그것을 처리할 Edge Function이 존재하지 않는다** — 소비부는 `console.info` 하나뿐. 저장소 자신이 이를 인지한다([`legalDocs.test.ts:86`](../../src/lib/legalDocs.test.ts#L86)). 조연 초상은 `crypto.randomUUID()`로 생성되고 어디에도 기록되지 않는 **영구 고아**다. 회원 탈퇴 코드 0건(처리방침이 "준비 중"으로 자인).
정직한 프레이밍: 이건 **숨겨진 위반이 아니라 공개 선언된 미완 + 약속 이행 코드 0건**이다. · 난이도 중

**P1-15 · main 브랜치 보호가 이 저장소에서 설정 불가 (실측)** 【신규】
`gh api .../branches/main/protection` → **403 "Upgrade to GitHub Pro"**. private + Free 플랜이라 required status checks를 걸 수 없다 → **CI는 머지를 막지 못한다, 조언일 뿐이다.** 절대룰 #9를 강제하는 것은 `~/.claude/hooks/`(저장소 밖·이 기기·Claude Code 경유에만 유효)뿐이다. 이 프로젝트에는 "머지된 브랜치에 커밋해 고아" 3회, "PR 절반 머지" 1회 실사고가 있다 — **위협 모델은 적대자가 아니라 자기 자신과 AI 에이전트다.**
→ (무료) `.husky/pre-push`에 main 차단 3줄 — 저장소 안으로 들어와 모든 도구·모든 기기에 적용된다. 또는 GitHub Pro $4/월. · 난이도 하

**P1-16 · Dependabot 비활성 + 사용자 도달 취약점 1건** 【신규】
`gh api .../vulnerability-alerts` → **404 "disabled"**. `npm audit` = 22건(high 17). **actionable은 1건뿐**: `react-router-dom` ≤6.30.2 (GHSA-2w69-qvjg-hvjx, open redirect 경유 XSS) — **브라우저 번들에 출고된다**. 나머지는 빌드타임/devDep 전용이라 런타임 도달 경로가 없다.
→ `npm audit fix` (비파괴). **`--force` 금지** — `exceljs` 파괴적 다운그레이드 유발, 이득 0. Dependabot alerts ON(클릭 2번, 무료). · 난이도 하

**P1-17 · 관측성·비용 알림 0** 【기존감사 P1-2】
`sentry|posthog|datadog` 전수 0건. `health-check` 함수는 존재하는데 **호출부가 0건**(cron·CI·업타임 모니터 전무). P0-7과 결합하면 **비용 남용의 최초 신호가 신용카드 청구서**다.

---

## 4. 해자(Moat) 노출 분석 — 사용자 최대 관심사

### 4-A. CLIENT vs SERVER 분류 (프로덕션 번들 실측 빌드로 검증)

번들 실측: 메인 청크 1,045 kB. 주석은 minify로 제거되나 **문자열 데이터·프롬프트 원문은 100% 잔존**(각 문자열 1 hit 확인).

| moat 항목 | 위치 | 규모 | 노출 |
|---|---|---|---|
| **Story Palette (저작 대사·선택지)** | `_shared/prompts/companionPalette.ts` | 5,064 LOC / 486 KB | ❌ **번들 0 hit** (그러나 API로 회수 가능 → M-2) |
| **질문 로테이션 매트릭스** | `_shared/prompts/questions.ts` | 1,326 LOC | ❌ 없음 |
| **`_shared/` 전체** | 98 파일 | **22,447 LOC** | ❌ **문장 자체는 안전** |
| **게임 설계 (배치 + 8종 엔진)** | `src/lib/gameSlots.ts` 외 | 3,242 LOC | ✅ **100%** |
| **이미지 프롬프트 (조력자 초상)** | `src/lib/helperPortraitPrompt.ts:36-56` | 50 LOC | ✅ **원문 노출** |
| **이미지 프롬프트 (3화풍 스타일킷)** | `src/lib/bookTypes.ts:91-104` | — | ✅ **원문 노출** |
| **캐릭터 일관성 규칙 (내부 규칙)** | `src/lib/bookTypes.ts:196-220` | — | ✅ **원문 노출** |
| **팔레트 goal 인덱스 (서버 미러)** | `src/lib/backgroundSlots.ts:29-56` | 122 LOC | ✅ 43개 id 전량 |
| **Pixar Story Spine 10역할** | `src/lib/companionBranchFallback.ts:27-38` | 107 LOC | ✅ 8/8 검출 |
| **Freemium 경제학** | `src/lib/storyConstants.ts` | 75 LOC | ✅ 100% |
| **선택 카드 아트** | `public/assets/choice-cards/` | **823장 / 27 MB** | ✅ 무인증·완전 열거 |

**정직한 판정**: **서버 22,447 LOC가 지키는 건 "어떻게 쓰라고 지시했는가(문장)"이고, 유출되는 건 "무엇을 만들라고 했는가(구조·필드·판정기준)"다. 재현에는 후자가 더 중요하다.**

**잘 지켜진 경계** — `src/`에서 `supabase/functions`를 참조하는 import는 **단 1건이고 `import type`**이라 컴파일 시 소거된다([`companionBranchFallback.ts:22`](../../src/lib/companionBranchFallback.ts#L22)). 나머지 5건은 주석. **이건 되돌리면 안 된다.**

### 4-B. 추출 경로 TOP 5 — (공격자 비용) × (회수 moat)

| # | 경로 | 공격자 비용 | 회수 비중 |
|---|---|---|---|
| **1** | **컴패니언 챗 스크립트 덤프** (M-2) — 무인증·무레이트리밋·**LLM 0콜** | 개발 1일 + 10~80분, **$0, 무탐지** | **≈35%** |
| **2** | **번들 DevTools 정독** (§4-A) | **0** — 페이지 1회 로드 | **≈25%** |
| **3** | **책 1권 E2E + 응답 캡처** (M-1·M-3) | 20분 (또는 직접 호출 2분) | **≈20%** |
| **4** | **정적 자산 스크래핑** | wget 루프, ~60 MB | **≈15%** (재현 실비로는 최대) |
| **5** | `/play` 무게이트 라우트 | **0** | ≈5% (2번의 증폭기) |

**누적 ≈95%를 총 비용 $0 + 개발자 1~2일로 회수 가능.**

### 4-C. 개별 유출 항목

**M-1 · `generate-story-pages`가 내부 품질 루브릭을 통째로 반환 — 소비부 0건** 【신규 · P0급 IP 유출】
[`index.ts:478-482`](../../supabase/functions/generate-story-pages/index.ts#L478)가 `validationReport`를 응답에 싣는다. 여기엔 페이지별 `qualityScore`, 한국어 이슈 라벨(`'Quote 없음'`·`'짝수 페이지 hook 없음'`·`'추상 감정: X, Y'`), `globalIssues`가 들어간다. **차별점 #5 "validator로 강제 품질 보장"의 채점표 전문**이다.
응답 diff를 회귀하면 **감점 가중치(-15/-20/-15/-10)까지 복원**되고, `abstractEmotion.detected`는 금칙 추상어 사전을 한 단어씩 확인시켜 주는 오라클이다. 순수 TS 규칙이라 LLM 튜닝 없이 이식된다 — **원문 프롬프트보다 훔치기 쉽다.**
**`grep -rn "validationReport" src/` → 0건 (직접 확인).** 순수 낭비 유출.
→ **응답에서 삭제. 소비부 0이라 회귀 위험 0.** 난이도 **하**

**M-2 · 컴패니언 챗이 LLM 0콜 결정론 저작물 → 팔레트 전문이 무인증·무과금·무탐지 덤프** 【신규 · P0급】
[`story-questions/index.ts:139-141`](../../supabase/functions/story-questions/index.ts#L139) — *"[완전저작 spec] companion 턴 — 저작 팔레트 결정론 조립. 챗 턴 LLM 0콜"*. 응답의 `hints:[{display,value,id}]`가 **팔레트 원본 id를 그대로** 담는다.
`variationSeed`가 `z.number().int().min(0).max(3)`으로 못박혀 있어 **전 우주가 24개 에피소드**임이 스키마만으로 확정된다. `previousAnswers[].optionId`가 클라 입력이라 **상태를 직접 주입해 임의 분기로 점프** 가능 — 실제 플레이 불필요.
전수 DFS ≤ **24 × 1,023 = 24,552 요청**, 초당 5요청이면 **80분**, 병렬이면 10분.
**결정적**: 이 경로는 LLM 0콜이라 **소유자 비용도 $0** → OpenAI 청구서에 흔적이 남지 않는다. 관측성 0(P1-17)과 겹쳐 **털렸다는 사실 자체를 알 수 없는 구조**다.
→ `hints[].id`를 **세션 스코프 HMAC 별칭**으로 치환(카드 아트는 서버가 서명 URL로 해결) — id가 사라지면 823장 아트와 문구를 이어붙이는 작업이 급격히 비싸진다. **M-4와의 곱셈 효과를 끊는 단일 최대 레버.** 난이도 중

**M-3 · `chat-summary-titles`가 이야기 설계 방법론 전체를 한 번에 반환** 【신규】
`{...result, storyBible, storyAnalysis, enrichedPages, outlineValidation}` — `outline20[]`(비트 + **phase A–F enum** + `causalLink` + `nextPageHook`), `factPack`(`storySpine`·`conflictSeed`·`mustInclude[5]`), `consistencyChecks`, `storyBible`. **차별점 #3(5막 구조)·#4(PEER/CROWD)의 설계 계약**이 통째로 나간다. 프롬프트 문장은 안 나오지만, 필드명·enum·검증 지표가 나오면 재작성은 프롬프트 엔지니어 하루 일이다.
→ 프런트 실소비 필드만 화이트리스트(`storyAnalysis`·`enrichedPages`·`outlineValidation`은 소비 여부 재확인 후 제거 유력). `outline20`은 다음 호출에 재전송되므로 **불가피로 인정**. 난이도 중

**M-4 · `planOnly:true` — 요청 24회로 이야기 설계 스켈레톤 전부** 【신규】
[`story-questions/index.ts:129-133`](../../supabase/functions/story-questions/index.ts#L129) — 요청 1건이 (theme,seed) 하나의 **5장면 대본 전체**(장면 id S1–S5, 극작 역할 라벨, 무대·소품·mood·전환, `goalVariants`의 **위기 원문 인과 문장**)를 반환한다. 챗 플레이 1턴도 불필요.
**프로덕션 번들에 `planOnly` 0 hits, `src/` 소비부 0건 (직접 확인).** 순수하게 공격자 전용으로 남은 죽은 공격면.
→ **분기와 스키마 필드 삭제. 회귀 위험 0.** 난이도 **하**

**M-5 · `/play`·`/game-demo` 무게이트 프로덕션 노출** 【신규 · P2】
[`App.tsx:73-91`](../../src/App.tsx#L73) — `/_design`은 `import.meta.env.DEV` 게이트가 있는데 이 둘은 없다. **의도적이며 주석에 근거가 있다**("아이와 실기기에서 열어봐야 답이 나온다"). 노출 내용은 24게임 목록·조작 설명·기기 진단 패널뿐이고 **시크릿·사용자 데이터·쓰기 권한 0**이다.
→ 삭제 말고 빌드타임 플래그(`VITE_PLAY_INDEX`)로. Vercel Preview에만 변수를 넣으면 실기기 검증 워크플로가 유지된다.

**M-6 · 에러 응답이 원(raw) LLM 출력·업스트림 본문 반환** 【신규 · P2】
`generate-preview-pages:239`가 파싱 실패 시 `rawSnippet: raw.slice(0,500)`(LLM 원출력 500자)을 반환한다. Gemini/OpenAI/Typecast 에러 본문(모델명·쿼터·프로젝트 상태 포함)도 `error.message`로 그대로 나간다 → **소유자 계정의 쿼터 소진 여부를 원격 관측 가능한 오라클.**
→ 외부엔 일반화 메시지 + 요청 ID, 상세는 `console.error`만. 난이도 하

**M-7 · TTS 전역 캐시가 저작 문구 확인 오라클** 【P0-4와 동근】 · **M-8 · `public/` 1,206파일 65MB 무보호** 【P2】 · **M-9 · zod 에러가 API 스키마 자기문서화** 【P2】

### 4-D. 현실성 판정 — 경쟁사가 실제로 할까

- **할 가능성 높음**: 경로 **4(자산 스크래핑)·2(번들 정독)**. 이건 "공격"이 아니라 **경쟁사 신입이 반나절 벤치마킹하면 자연히 일어나는 일**이다. 823장 카드 아트는 Gemini 실비 + 육안 검수 수십 시간이 든 자산이라 카피 유인이 명확하다.
- **중간**: 경로 **3**. 제품 1회 완주 + Network 탭 캡처는 시장 진입 팀의 표준 작업이고, `validationReport`는 **의도치 않게 선물로 딸려 나간다.**
- **낮으나 피해 최대**: 경로 **1**. 스크립트 작성 문턱이 있지만 한 번 하면 최대 자산이 통째로 넘어가고 **탐지 불가**다. 비대칭이 크므로 우선순위를 높게 둘 가치가 있다.

**불가피(고칠 수 없음)로 인정할 것** — 클라이언트 렌더 앱의 구조적 한계: 게임 엔진 코드(브라우저에서 돌아야 함) · 카드/배경 이미지(아이에게 보여야 함) · `outline20` 클라 왕복(설계상) · 챗 문구 자체(그게 제품이다 — **다만 id는 숨길 수 있다**).
**이 항목들에 "클라이언트 비밀 유지"를 권하지 않는다.** 현실적 목표는 **문턱 높이기**(id 별칭·라우트 토큰·레이트리밋)다.

---

## 5. P2 — 장기 개선

| # | 항목 | 근거 |
|---|---|---|
| P2-1 | `anon` 롤이 `stories` UPDATE 보유 (현재 RLS로 익스플로잇 불가, P0-1 수정 시 동시 회수) | `20260711000000:10` |
| P2-2 | `profiles` DELETE 정책 부재 — 자기 프로필 행 삭제 불가 | `20251116134823:25-38` |
| P2-3 | `profiles.email` 클라 쓰기 가능 → 동의 증거 무결성 약화 | `legalConsent.ts:33-45` |
| P2-4 | `stories`·`emotion_journals` 정책에 `TO` 절 부재 → `anon`에도 평가 (심층방어) | `20251116143812` |
| P2-5 | 컬럼 GRANT 화이트리스트는 컬럼 추가 시 조용히 깨지는 지뢰 → 트리거 방식이 구조적으로 안전 | `20260711000000:12-34` |
| P2-6 | 서명 URL **0건** — 전 미디어 무기한 공개 permalink (`Cache-Control: 1년`). ⚠️ 전환 전 `referenceImageForGemini`의 fail-open(403→`null`→**무증상 품질 열화**)을 fail-loud로 먼저 승격할 것 | `uploadPortrait.ts:13,57` |
| P2-7 | 이미지 메타데이터 fail-open — 크롭 `catch`에서 원본 base64 반환, 캐릭터 초상은 스트리핑 경로 자체가 없음 | `imageFullBleedCrop.ts:19-22` |
| P2-8 | `generate-tts` `storyId` 폴백 상수 `"preview"` → 교차 유저 캐시 공유(정상 사용에서 발생) | `PreviewStory.tsx:2022` |
| P2-9 | `health-check` 토큰이 쿼리스트링 + 비상수시간 비교 + **호출 1건 = 실제 이미지 생성** | `health-check/index.ts:41-49,72` |
| P2-10 | pre-commit 시크릿 스캐닝 없음 — `.gitignore`는 "소스/문서에 키 붙여넣기"를 원리적으로 못 막는다 → gitleaks | `.husky/pre-commit:1-2` |
| P2-11 | 리뷰 게이트(`.claude/agents/reviewer.md`)가 자기 자신을 수정 가능 + 검증 테스트 0건 | `git ls-files .claude` |
| P2-12 | `bgm/sfx LICENSE.md`가 웹 루트 공개 — 내부 의사결정 서사 포함 → `docs/`로 이동 | `public/bgm/LICENSE.md` |
| P2-13 | `emotion_journals` 죽은 테이블 (앱 사용처 0건) — 런칭 후 cleanup | `types.ts:44` |
| P2-14 | `confirm-payment` 레이트리밋 0 + CORS `*` (JWT 필수라 직접 악용은 아니나 결제 엔드포인트 관례 위반) | `_shared/constants.ts:15-18` |

---

## 6. 권장 `vercel.json` 헤더 블록

실제 의존성(Supabase `your-project-ref`, Google Fonts, unsplash 샘플, Tailwind 인라인 스타일, jsPDF/html2canvas의 blob·data 이미지)을 근거로 작성. **CSP는 반드시 Report-Only로 먼저** — 앱을 깨는 CSP는 없느니만 못하다.

```json
{
  "$schema": "https://openapi.vercel.sh/vercel.json",
  "rewrites": [{ "source": "/(.*)", "destination": "/index.html" }],
  "headers": [
    {
      "source": "/(.*)",
      "headers": [
        { "key": "X-Frame-Options", "value": "DENY" },
        { "key": "X-Content-Type-Options", "value": "nosniff" },
        { "key": "Referrer-Policy", "value": "strict-origin-when-cross-origin" },
        { "key": "Permissions-Policy", "value": "camera=(), microphone=(), geolocation=(), payment=(), interest-cohort=()" },
        { "key": "Strict-Transport-Security", "value": "max-age=63072000; includeSubDomains" },
        {
          "key": "Content-Security-Policy-Report-Only",
          "value": "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; img-src 'self' data: blob: https://your-project-ref.supabase.co https://images.unsplash.com; media-src 'self' blob: https://your-project-ref.supabase.co; connect-src 'self' https://your-project-ref.supabase.co wss://your-project-ref.supabase.co; frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'"
        }
      ]
    }
  ]
}
```

**지시자별 근거**
- `style-src 'unsafe-inline'` — **제거 불가**. Tailwind 런타임 스타일 + `generateStoryPdf.ts:50-68`의 인라인 `style=` + `:91` `host.style.cssText`가 전부 의존한다. 빼면 PDF 다운로드가 깨진다.
- `script-src 'self'` — 외부 스크립트 0건이라 이대로 성립. **`'unsafe-eval'` 불필요**(eval/new Function 0건 확인).
- ⚠️ **Toss 연동 시** `script-src`에 `https://js.tosspayments.com`, `connect-src`·`frame-src`에 Toss 도메인 추가 필요 — 안 하면 결제창이 뜨지 않는다.
- HSTS `preload`는 **넣지 말 것** — 서브도메인 전수 HTTPS 확인 전까지 되돌리기가 매우 어렵다.

**전환 절차**: ① Report-Only 배포 → ② 1주 위반 관찰(특히 카카오·네이버 인앱 브라우저) → ③ 위반 0 확인 후 키 이름을 `Content-Security-Policy`로 변경. **나머지 헤더 5개는 관찰 없이 즉시 적용 가능.**

---

## 7. 착수 순서

### 오늘 · 코드 0줄 (~15분) — **이게 코드 수정보다 우선한다**

1. **OpenAI · Google AI · Typecast 예산 하드 캡 설정** — 현재 손실 상한이 **결제카드 한도**다. 코드로 P0를 고치기 전에 이것부터.
2. 위 3곳의 **지출 알림 수신 주소**가 실제로 읽는 메일인지 확인 (캡만 걸고 알림을 안 받으면 "한도 도달 = 서비스 전면 중단"을 사후에 안다)
3. GitHub → Settings → Code security → **Dependabot alerts ON**
4. `chmod 600 .env`

### 1주차 · 회귀 위험 0 (반나절) — 소비부 0건 삭제 3건 + 한 줄 수정 3건

5. **M-1** `validationReport` 응답에서 삭제 (소비부 0)
6. **M-4** `planOnly` 분기·스키마 삭제 (소비부 0)
7. **P0-3①** `characterDescription` 분기 삭제 (소비부 0)
8. **P1-8** `storyLevel` 서버 고정 (한 줄)
9. **P1-12** `GEMINI_API_KEY`를 헤더로 (한 줄) + 로테이션
10. **P1-13** `console.log` 2곳 → 길이만 (한 줄씩)
11. **P1-16** `npm audit fix` (**`--force` 금지**)

### 2주차 · 결제 봉쇄 — 순서가 중요하다

12. **P0-1** INSERT 권한 회수 ← **가장 싸고 즉효. 이걸 먼저 안 하면 Toss를 완벽히 배선해도 페이월은 0원에 열린다.**
13. **P1-1** `generate-images` 소유권 결합 + **P1-2** `pageNumber` 정수 강제·fail-closed
14. **P0-2** `generate-story-pages` 402 게이트 이식 (ADR 필요)
15. **P0-6 + P1-3** Toss 실검증 + 주문 원장 — **반드시 한 배포로.** 키만 먼저 주입하면 전원 402가 되어 아무도 결제할 수 없다.

### 3주차 · 아동 안전 · 인프라

16. **P0-4①** 이름 포함 문장을 `q9/` 전역 캐시에서 분리 (판별 로직은 씨더에 이미 있다)
17. **P0-5** Gemini `safetySettings` + `blockReason` 분기 (텍스트 검증기보다 **앞으로**)
18. **P1-10** 헤더 5종 즉시 + CSP Report-Only — **Toss 연동 전에 반드시**
19. **P1-11** Deno import 고정 + `deno.lock` 커밋 + 8함수 재배포·curl 실측
20. **P1-4** 레이트리밋 키를 클라 값에서 분리 (**기존감사 P0-3 처방을 이것으로 대체**)
21. **P1-9** SSRF allowlist + **`redirect: "manual"` 동반**
22. **P1-6** zod 3함수 + 12,000자 하향 · **P1-7** 필드 상한 · **P1-5** hasPaid 파생화

### 보류 (지금 하지 말 것)
`npm audit fix --force`(exceljs 파괴, 이득 0) · 워크플로 SHA 핀(1st-party만이라 이득 미미) · 시크릿 매니저 도입(솔로 규모 과투자) · 배포 자동화(**수동 검수가 이 프로젝트의 의도된 안전장치다**) · `public/` 자산 전면 차단(불가피)

---

## 8. 잘 되어 있는 것 — 되돌리지 말 것

감사에서 **증거로 확인**했다. 이 규모 프로젝트의 평균을 크게 웃돈다.

**시크릿 위생 (전부 반증됨 — 위험 없음)**
- 소스맵 미배포 확인 (`vite.config.ts`에 `build` 블록 없음 → 기본 `false`, 라이브 `.map` → **403**)
- 비-`VITE_` 시크릿의 번들 유출 **0건** (`define`·`envPrefix` 없음, `src/`에 `process.env` 0건, 라이브 번들에서 `sk-`·`AIza`·`service_role` 전부 0 hit)
- git 히스토리 실 API 키 커밋 **0건**. `.env`가 한 번 추적된 적은 있으나(`e0f1ff29`→`052f3bfa`) 내용은 `VITE_` 3개뿐이고 **이미 죽은 다른 프로젝트**(`gzszyze…`)의 anon 키다 → **프로젝트 마이그레이션이 로테이션 역할을 했다. 조치 불필요.**
- 하드코딩 키 **0건** (`src/ supabase/ scripts/ public/` 전수)

**아동 데이터 최소수집이 CI로 강제된다** — [`legalDocs.test.ts:176-191`](../../src/lib/legalDocs.test.ts#L176)이 파일 입력·카메라·마이크·생년월일 문자열 검출 시 **빌드를 실패시킨다**. `age` 컬럼은 DROP됨. **실제 아동 사진이 Google에 가는 경로가 코드에 없다** — Vision이 보는 건 AI가 그린 만화 캐릭터다. 과제 전제였던 "아동 사진 업로드" 위험은 **성립하지 않는다.**

**아이 실명이 book-gen LLM에 새지 않도록 능동 제거** — `stripCompanionAddress` 가드가 4곳에 배선되어 있고, 처리방침이 이 strip/비-strip 분기를 **정확히** 기술한다. 정책↔코드 일치도가 프리런칭 서비스로선 드물게 높다.

**RLS는 견고하다** — 테이블 5개 전부 RLS ON, `USING (true)` **0건**, 전 정책이 `auth.uid()` 기반. 클라가 `localStorage`의 `anon_child_profile_id`를 남의 UUID로 바꿔도 **RLS가 다시 걸러 0행**임을 확인 — 방어선이 실제로 작동한다. `increment_tts_counters`의 `SECURITY DEFINER` + `SET search_path` + `REVOKE ALL FROM PUBLIC, anon, authenticated`는 교과서적이다.

**`confirm-payment`가 이 저장소의 모범** — JWT 이중 확인 + `child_profiles.parent_id` 소유권 대조 + **미소유 시 404로 존재 여부까지 은닉**. 다른 함수들이 복사해야 할 패턴이다.

**`20260718000000` 마이그레이션** — 자족적 근거 주석 + S1/S2 검증 절차 + 롤백 SQL + 정책명 드리프트 경고까지 갖췄다. 열거 차단은 `character-portraits`·`story-images`(UUID 키)에 **실제로 유효**하다.

**GitHub Actions 위협 표면 사실상 0** — `pull_request_target` 0건 · **서드파티 액션 0건**(전부 GitHub 1st-party) · 워크플로 시크릿 소비 **0건** · `GITHUB_TOKEN` 기본 `read`(API 실측). `deploy-reminder.yml:30-35`가 `${{ github.event.* }}`를 **`env:` 블록으로 받아 인용해 쓴다** — script injection 교과서적 정답.

**`scripts/edge_deps.ts` — 이 감사에서 만난 최고의 도구.** 직접 import가 아니라 **전이적 의존 폐포**를 계산해 부분 배포를 막고, 계산 실패 시 조용히 빈 목록을 내지 않고 **🔴로 드러낸다.** "실패를 성공으로 오독하지 않게" 설계한 명시적 흔적이다.

**로깅 위생 전반 우수** — `Authorization`/`Bearer`/`apikey`/`secret`을 로그에 쓰는 곳 **0건**. `console.log("childName present:", !!childName)`·이미지 프롬프트는 길이만·사진 URL은 불리언만. **P1-13의 2곳만 예외다.**

**XSS 없음** — `dangerouslySetInnerHTML` `src/` 전수 **0건**. 마크다운 라이브러리 0건. 스토리 텍스트·챗 버블은 전부 JSX 텍스트 노드(React 자동 이스케이프). PDF는 100% 클라 생성·업로드 0건·`setProperties` 없음(프롬프트 메타데이터 미포함).

**CSRF 해당 없음 (패딩하지 않음)** — 세션이 쿠키가 아니라 `localStorage` + Bearer 헤더다. 브라우저가 교차 사이트 요청에 자동 첨부하는 자격증명이 없어 **CSRF 표면이 구조적으로 존재하지 않는다.** CORS `*`도 이 모델에선 CSRF 위험이 아니라 **무인증 남용 문제**다(P0-7).

**SQL 인젝션 표면 깨끗** — `.rpc()` 1건(파라미터 바인딩), 함수 본문에 `EXECUTE`·`format()` 없음, 클라 raw SQL 0건, PostgREST 필터 문자열 조립 0건.

**`q9/` 캐시 포이즈닝 불가** — 키가 `sha256(합성될 텍스트 자체)`라 **내용 자기인증**이다. 다른 텍스트는 다른 키가 되어 덮어쓸 수 없다. **설계가 옳다.**

---

## 9. 확인 불가 — 사용자가 직접 확인해야 할 것

> 이 감사는 정적 분석이다. **저장소 밖 설정과 라이브 상태는 코드로 판정할 수 없다.** 아래는 각 항목의 확인 절차를 그대로 적었다.

### A. Supabase SQL Editor에서 실행 (P0-1 판정이 여기 달렸다)

```sql
-- ① P0-1 검증 (최우선)
-- ⚠️ 2026-07-30 갱신: 조치를 **컬럼 권한 회수가 아니라 트리거 강제**로 구현했다
--    (20260730120000_force_unpaid_on_story_insert.sql). 트리거 방식은 테이블 레벨 INSERT
--    권한을 건드리지 않으므로, 아래 구 쿼리로 보면 `authenticated` INSERT 행이 **계속 보이고**
--    "여전히 취약"으로 오판하게 된다. 반드시 새 쿼리로 검증할 것.
select tgname, tgenabled
from pg_trigger
where tgrelid = 'public.stories'::regclass
  and tgname = 'trg_force_unpaid_on_story_insert';
--   행이 없으면 P0-1 활성(마이그레이션 미적용). tgenabled='O'면 정상 동작.
--   행동 검증(권장): 브라우저 콘솔에서 payment_status:'paid'로 INSERT 후 저장된 값이
--   'unpaid'인지 확인 — 이게 최종 증거다.

-- ①-b (참고) 20260711 UPDATE 회수가 적용됐는지는 여전히 컬럼 권한으로 본다
select grantee, privilege_type, column_name
from information_schema.column_privileges
where table_schema='public' and table_name='stories'
  and column_name='payment_status' and grantee in ('anon','authenticated');
--   UPDATE 행이 보이면 20260711 마이그레이션 미적용.
--   INSERT 행은 트리거 방식에서 **정상**이다(값을 트리거가 덮어쓴다).

-- ② 정책 전수 (드리프트 확인 — 이 프로젝트는 이미 드리프트 실증이 있다)
select schemaname, tablename, policyname, roles, cmd, qual, with_check
from pg_policies where schemaname in ('public','storage') order by tablename;

-- ③ 버킷 public 플래그 실제값
select id, public, file_size_limit, allowed_mime_types from storage.buckets;

-- ④ 레이트리밋 RPC 존재 여부 — 없으면 fail-open으로 TTS 리밋 전체 무력
select to_regproc('public.increment_tts_counters');

-- ⑤ q9 전역 캐시 규모 (P0-4 노출 범위)
select count(*) from storage.objects where bucket_id='story-tts' and name like 'q9/%';

-- ⑥ tts_usage 팽창 실측
select count(*), pg_size_pretty(pg_total_relation_size('public.tts_usage')) from public.tts_usage;
```

### B. 콘솔에서 확인

- [ ] **OpenAI · Google AI · Typecast 예산 하드 캡** — §7 1번. **현재 유일한 손실 상한**
- [ ] **Supabase Edge 시크릿 목록** (`supabase secrets list`) — `TOSS_SECRET_KEY` 존재 여부가 P0-6의 현재 상태를 결정한다. **부재면 mock 승인 활성, 존재하면 전원 402** — 어느 쪽이든 결제는 동작하지 않는다
- [ ] **Supabase Team 멤버** — P1-13의 아이 실명 로그를 누가 볼 수 있는지 + Logs 보존 기간
- [ ] **Vercel 환경변수** — 비-`VITE_` 서버 시크릿이 등록돼 있지 않은지(번들 유출은 없으나 빌드 로그 노출 위험)
- [ ] **옛 Supabase 프로젝트 `old-project-ref` 삭제 여부** — 살아 있으면 히스토리의 anon 키로 접근 가능
- [ ] **GitHub**: Dependabot alerts ON · Actions 실패 알림 수신 · Pro 승격 판단($4/월 → 브랜치 보호)
- [ ] **`deno.land/x/zod` 현재 해석 버전** (`curl -sI https://deno.land/x/zod/mod.ts | grep -i location`) — P1-11 고정 전 필수

### C. 이 감사가 검증하지 못한 것 (정직 표기)

1. **프로덕션 배포본 ↔ 저장소 코드 일치** — 정적 분석의 근본 한계(절대룰 #3). 모든 Edge 관련 판정에 걸리는 상시 전제다.
2. **인젝션 페이로드의 실제 성공률** — 구조적 도달 가능성만 `file:line`으로 입증했다. 모델이 실제로 지시를 따르는지는 **미측정**(실행 금지 지침 준수).
3. **프로덕션 env flag 실값** (`COMPANION_CHAT`·`STORY_GEN_V2` 등) — 저장소에 없다. M-2·M-4의 노출도가 여기 의존한다(단 `storyLevel:"strong"` 우회는 flag와 무관).
4. **Supabase가 `x-forwarded-for`를 덮어쓰는가** — P1-4의 IP 축 우회 성립 여부가 여기 달렸다. **확인법**: 배포 후 `curl -H "X-Forwarded-For: 1.2.3.4"` → 함수 로그의 `ip=` 값이 `1.2.3.4`면 스푸핑 확정. (story 버킷 우회는 이와 무관하게 성립한다.)
5. **Deno Deploy 아웃바운드 사설망 도달성** — P1-9의 실제 영향 등급을 좌우.
6. **git 히스토리 전수 스캔** — 2,136커밋 중 최근 200만 스캔. 전수는 gitleaks/trufflehog 필요.
7. **CSP 실환경 위반** — origin을 정적으로 열거했을 뿐 Report-Only 실측을 하지 않았다.
8. **스토리 파이프라인 품질 정합** — 보안 렌즈만 봤다. 기존감사에서도 미완인 영역.

---

## 부록 · Edge Function 인증 태세 전수

| 함수 | verify_jwt | 핸들러 authn | 소유권 authz | 본문 zod | 무인증 호출자가 할 수 있는 것 |
|---|---|---|---|---|---|
| `confirm-payment` | ✅ **true** | ✅ `:34` | ✅ `:51-98` | 수동 | 익명 계정 필요. **자기 스토리만** — 소유권 로직은 정확 |
| `health-check` | false | ✅ 토큰(fail-closed) | N/A | N/A | 토큰 유출 시 gpt-4o 1콜 + **Gemini 이미지 1콜** |
| `generate-images` | false | ❌ | ⚠️ 결제상태만, **호출자 결합 없음** | ❌ | `type:"cover"`·`pageNumber≤4`면 게이트 없음 + 임의 URL 3회 서버 fetch |
| `generate-character-images` | false | ❌ | ❌ | ❌ | **임의 프롬프트 → Gemini 이미지 3~6장 + Vision 3~9콜** (최고가 표적) |
| `generate-preview-pages` | false | ❌ | ❌ | ❌ | gpt-4o 1~3콜, **길이 상한 없는 필드 4개** |
| `generate-story-pages` | false | ❌ | ❌ | 있음 | **20장 전문** + gpt-5.5/gpt-4o, 요청당 **최대 260초 점유** |
| `chat-summary-titles` | false | ❌ | ❌ | 있음 | `strong` 전송 시 gpt-4o 최대 7콜, **출력 토큰 상한 없음** |
| `story-questions` | false | ❌ | ❌ | 있음 | gpt-4o 최대 6콜 · **팔레트 덤프**(M-2) · **planOnly**(M-4) |
| `story-hints` | false | ❌ | ❌ | 있음 | gpt-4o 최대 3콜 |
| `generate-tts` | false | ❌ | ❌ (service_role) | 있음(`storyId` 형식 X) | `kind:"page"`는 리밋 0 · 버킷 임의 경로 쓰기 |

`auth.getUser()` 전수 = **1건**(`confirm-payment:34`). service_role 클라이언트 = 3건(`generate-tts`·`generate-images`·`confirm-payment`).

---

*감사 수행: 9개 도메인 병렬(시크릿·Edge 인증·DB/RLS·해자 추출·LLM·브라우저·결제·스토리지·DevSecOps) + 오케스트레이터 교차검증 9건. 모든 P0 주장은 원 코드에서 직접 재확인했다.*
