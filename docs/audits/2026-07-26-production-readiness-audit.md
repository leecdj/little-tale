# 프로덕션 준비도 감사 (Production Readiness Audit) — 2026-07-26

> **목적**: 코드가 아니라 **운영**을 감사한다. "실제로 돈을 받고 서비스했을 때 무엇이 망가지는가."
> **방법**: 정적 코드 정독 + 파일시스템 실측 + 엔진 시뮬레이션 + 프로덕션 응답 헤더 확인. 추측은 배제하고 근거는 `file:line`으로 남긴다.
> **범위 기준**: `origin/main` (ab2d3117). 브랜치 `audit/production-readiness`.
> ⚠️ **가장 큰 한계**: 리포 = 라이브가 아니다. 마이그레이션·Edge Function·env 플래그의 **프로덕션 실제 상태는 코드로 판정 불가**. 이 리포의 DB/플래그 판정은 전부 "리포에 적힌 대로라면"이라는 조건부다. 이 프로젝트는 이미 드리프트 실증을 갖고 있다(BACKLOG: `Anyone can view story tts` 정책이 프로덕션에 처음부터 없었음).

---

## 0. 한 줄 결론

**코드 품질은 좋다. 운영 준비는 안 됐다.**

테스트 5100개 전원 통과, typecheck 클린, 게임 엔진은 결정론적이고 rAF·리스너 누수가 없으며, 결제 게이트·RLS·retry 로직은 이 규모 프로젝트치고 이례적으로 잘 짜여 있다. 문제는 **다른 층위**에 있다 — 인증되지 않은 과금 엔드포인트, 관측성 0, 그리고 "아이가 새로고침하면 이야기가 죽는" 복원 결함. 어느 것도 코드를 못 써서 생긴 게 아니라, **"실사용자가 이상하게 굴 때"를 설계 범위에 안 넣어서** 생겼다.

| 등급 | 건수 | 성격 |
|---|---|---|
| **P0** | 8 | 출시 전 필수. 돈이 새거나, 이야기가 죽거나, 아이가 위험 |
| **P1** | 12 | 가능하면 출시 전. 전환율·신뢰·비용 직결 |
| **P2** | 14 | 출시 후. 위생·정직성·최적화 |

---

## 1. 감사 커버리지 (정직 표기)

| 영역 | 상태 | 비고 |
|---|---|---|
| 시크릿·클라이언트 신뢰경계·CORS·XSS·CSRF | ✅ 완료 | 프로덕션 curl 실증 포함 |
| Supabase RLS·Storage·Edge 남용·비용 | ✅ 완료 | 마이그레이션 15개 전수 |
| 아동 PII·보호자 동의·처리방침 대조 | ✅ 완료 | 정책 28개 항목 코드 대조표 |
| 콘텐츠 안전 레이어 인벤토리 | ✅ 완료 | |
| 세션 복원력(새로고침·뒤로·탭·네트워크·결제중단) | ✅ 완료 | |
| 비동기 라이브러리·스토리 진행 정합 | ✅ 완료 | |
| 애니메이션·타이머·트랜지션 | ✅ 완료 | |
| 24게임 견고성 | ✅ 완료 | 8엔진 시뮬레이션 + 에셋 실측 |
| 성능·번들 | ⚠️ **부분** | 번들·자산은 실측했으나 리렌더·메모리 프로파일링 미완 |
| 접근성·iOS/Android 호환 | ⚠️ **부분** | 핵심 지표만 확인, 대비비·터치타깃 전수 미완 |
| 스토리 파이프라인 정합(챗↔책↔이미지) | ❌ **미완** | 세션 한도로 중단 |
| UX 레이스컨디션·오디오 전수 | ⚠️ **부분** | 타이머·시퀀서는 완료, 오디오 전수 미완 |

**미완 영역은 "문제 없음"이 아니라 "안 봤음"이다.** 특히 스토리 파이프라인 정합(orphan 필드·Q10 보상·이미지↔텍스트)은 이 제품의 핵심 가치라 별도 감사가 필요하다.

---

## 2. P0 — 출시 전 반드시 수정

### P0-1 · 과금 Edge Function 11개가 무인증·무레이트리밋 (비용 폭탄)

**근거**
- `supabase/config.toml` — 12개 함수 중 `verify_jwt = true`는 `confirm-payment` **하나뿐**. 나머지 11개 전부 `false`.
- `supabase/functions/_shared/constants.ts:15-18` — `Access-Control-Allow-Origin: "*"`, origin 검증 0건.
- 레이트리밋 소비부 전수: `generate-tts`의 `kind === "question"` 분기 **한 곳뿐**. `_shared/`에 공용 limiter 없음.
- `auth.getUser()` 호출은 `confirm-payment/index.ts:34` 하나뿐.
- **프로덕션 실증(2026-07-26)**: 인증 헤더 없이 임의 Origin으로 `story-questions` 호출 → `HTTP 400` + `x-served-by: supabase-edge-runtime`. 400은 zod 바디 검증 실패지 **인증 실패가 아니다** — 게이트웨이를 통과해 앱 핸들러에 도달했다는 뜻.

**영향** — 가장 비싼 표적은 `generate-character-images`: 요청 1건 = Gemini 이미지 3장 병렬 + Vision 3콜(`index.ts:331-336, 356-364`). 공개 단가 기준 1건 ≈ $0.12. **1 req/s 지속 = 약 ₩60만/시, 10 req/s = ₩600만/시.** 인증도 계정도 필요 없고 `curl` 루프 한 줄이면 된다. 프리런칭 개인 사업자 기준 파산급 노출이다.

**재현**
```bash
curl -X POST 'https://<project>.supabase.co/functions/v1/generate-character-images' \
  -H 'content-type: application/json' -d '{"character":{"name":"x","type":"cat"}}'
```

**해결 (순서대로)**
1. **오늘, 코드 0줄** — OpenAI·Gemini·Typecast 콘솔에 **예산 하드 캡** 설정. 지금 유일한 손실 상한이 "결제카드 한도"다.
2. `_shared/rateLimit.ts` 신설 — `tts_usage` 테이블 + `increment_tts_counters` RPC 패턴을 그대로 재사용(이미 원자적 카운터가 있다). global/IP/user 3축, **fail-closed**(현 TTS는 fail-open).
3. CORS `*` → 오리진 화이트리스트.
4. `verify_jwt = true` 전환. ⚠️ **주의**: 현재 프런트는 anon publishable 키를 Authorization에 넣는다(`PreviewStory.tsx:1172` 등). 먼저 프런트를 세션 access_token으로 바꾼 뒤 켤 것 — 순서를 틀리면 전 기능이 죽는다.

**난이도**: 중 (1·3은 하 / 2·4는 중)

---

### P0-2 · `confirm-payment` mock 승인 — 0원으로 `payment_status='paid'`

**근거** — `_shared/paymentGate.ts:39-41`
```ts
export function shouldMockApprove(tossSecretKey: string | undefined | null): boolean {
  return !tossSecretKey || tossSecretKey.trim().length === 0;
}
```
`confirm-payment/index.ts:120-124` — 키가 없으면 결제 검증을 통째로 건너뛰고 `payment_status: "paid"`를 찍는다. `paymentKey`/`orderId`/`amount`는 **읽히지도 않는다**(그 검사는 키가 있을 때만 도달).

**영향** — 익명 인증은 무료·무제한이다. 낯선 사람 → 익명 가입 → 이야기 시작 → `confirm-payment` **빈 바디** 호출 → 서버가 알아서 최신 in-progress row를 찾아 paid 마킹 → 전체 책 획득. `storyId`조차 필요 없다. 그리고 이게 **원가를 태운다** — paid 마킹이 `generate-images`의 유료 게이트를 열어 16장 추가 이미지 생성(≈₩870/책)이 공짜로 나간다.

**구조적 관계(중요)**: `generate-images/index.ts:85-116`의 유료 게이트 자체는 **잘 만들어져 있다** — service_role 조회, env 누락·쿼리 실패·미결제 전부 402 fail-closed. 문제는 그 게이트가 신뢰하는 권위(`payment_status`)를 지금은 누구나 무료로 세팅할 수 있다는 것이다. **잘 만든 자물쇠에 열쇠가 길에 놓여 있다.**

**⚠️ 런칭 순서 함정** — `confirm-payment/index.ts:117`은 키가 **있는데** 실검증 배선이 없으면 전부 402로 거부한다. 설계 의도는 안전하지만, 결제 오픈 시 **키만 먼저 주입하면 아무도 결제할 수 없는 상태**가 된다. 키 주입과 Toss 실검증 배선은 반드시 한 번에 나가야 한다.

**해결** — `shouldMockApprove`를 명시적 opt-in으로 뒤집는다(`ALLOW_MOCK_PAYMENT=on`일 때만 mock). 키 없음 = 승인이 아니라 **키 없음 = 503**이 안전한 기본값. Toss 배선 시 `status === 'DONE' && totalAmount === amount && orderId` 전부 대조 + orderId 재사용(replay) 차단. **현재 orderId 발급 주체가 코드에 없다.**

**난이도**: 중

---

### P0-3 · `generate-tts` page 경로 — 무인증·무제한 + 아동 책 음성 선점 오염

**근거** — 레이트리밋 블록이 `if (kind === "question")` **안에만** 있다(`generate-tts/index.ts:49~117`). page 경로(`:119` 이후)는 레이트리밋 0 · 인증 0 · 결제검증 0. 그리고 `kind`의 **기본값이 `"page"`**다(`validateRequestBody.ts:135`).
캐시 키가 `${storyId}/${pageNumber}-${persona}.mp3`(`ttsHelpers.ts:15-22`)인데 `storyId`는 `z.string().max(1000)` — **UUID 검증 없음**. service_role로 업로드되어 RLS를 우회한다.

**영향 두 갈래**
1. **비용** — `storyId`만 매번 바꾸면 100% 캐시 미스 → 매 요청 Typecast 합성. BACKLOG 실측 "완주 1회 ≈ 474 크레딧, 월 200k 플랜 ≈ 420 완주분" 기준, **월 플랜 전량이 수 분 내 소진**된다. 결과는 **모든 결제 고객의 읽어주기 동시 중단** — 4~8세 서비스에서 환불 사유다.
2. **아동 안전** — `storyId`를 알면(=`/preview/:id` 공유 링크에 노출) 그 책의 페이지 음성 경로에 임의 문장을 심을 수 있다.

**⚠️ 재현 조건 정정(내가 직접 검증)** — "기존 음성을 덮어쓸 수 있다"는 **부정확하다.** page 경로는 업로드 전에 `storage.list(storyId, {search: fileName})`로 캐시를 확인하고, 이름이 정확히 일치하면 기존 URL을 반환하고 종료한다. 따라서 **이미 존재하는 음성은 덮어쓰이지 않는다.** 실제 공격은 덮어쓰기가 아니라 **선점 오염(pre-poisoning)** — 아이가 아직 한 번도 재생하지 않은 페이지에 공격자가 먼저 심으면, 이후 아이의 재생이 캐시 히트로 공격자 음성을 튼다. 위험은 실재하나 **미재생 페이지 한정**이다.

**해결** — ① 레이트리밋 블록을 `kind` 분기 **밖으로** 이동(이 한 건이 출혈의 90% 차단) ② `storyId: z.string().uuid()` ③ page 경로에 소유권 검증(`generate-images:88-117` 패턴 복사) ④ `upsert: false`.

**난이도**: 하~중 (①②④는 1~2시간)

---

### P0-4 · 이어하기·새로고침 복원 시 선택 카드가 0개 — 이야기 영구 정지

> **독립 감사 2건이 각각 도달한 결론.** 이 리포에서 가장 신뢰도 높은 발견이다.

**근거** — `StoryStudio.tsx:1580-1603` `restoreFromSavedStory`는 messages/answers/currentQuestion/storyBible만 복원하고 **선택지를 복원하거나 재요청하지 않는다**.
카드 렌더 게이트는 `branchHintsOpen`(초기값 `false`, `:514`)과 `branchHintOptions.length === 2`를 **동시에** 요구한다(`:2596`, `:2603`). 이 둘을 채우는 유일한 함수 `prefetchBranchHints`의 호출부 4곳(`:1188`, `:1450`, `:1567`, `:1998`)은 **전부 질문 생성 응답 직후**이고, 복원 경로에는 없다.
그리고 대체 입력 수단이 없다 — `:2586` `{/* D2: 자유입력 제거 — 선택지 카드가 유일한 입력 수단 */}`. companion OFF 폴백 나침반도 `branchHintOptions`가 비어 `null`을 렌더한다.

**영향** — Q5쯤에서 새로고침하거나 책장 "이어하기"로 들어오면, **대화 기록은 그대로 다시 보이는데 탭할 카드가 하나도 없다.** 4~8세에겐 화면이 멈춘 것이고 부모가 봐도 다음으로 갈 수단이 없다. **자동저장·이어하기 기능 전체가 실질적으로 무효다.** 결제 전 퍼널이라 전환 손실로 직결된다. (결제 복귀 경로만 예외 — `resumeAfterPayment`가 `:1450`에서 hints를 채운다.)

**재현** — Q1~Q3 답변 → 자동저장 1초 대기 → 새로고침(또는 홈→책장→이어하기) → 하단 카드 영역이 빔.

**해결** — `restoreFromSavedStory` 말미에 마지막 질문 기준으로 `prefetchBranchHints` 호출. companion+sprout이면 `companionFallbackChoices`가 **네트워크 없이 2장을 항상 보장**하므로 오프라인에서도 복구된다. + 회귀 테스트 "복원 직후 `branchHintOptions.length === 2`".

**난이도**: 하 (호출 1줄 + 가드)

---

### P0-5 · `hasPaid`가 탭 전역 sticky — 같은 탭 두 번째 책이 통째로 무료

**근거** — `sessionStorage.setItem("hasPaid","true")`는 3곳에서 기록되는데(`PreviewStory.tsx:1545`, `StoryStudio.tsx:320,1600`) **제거하는 코드가 전 코드베이스에 없다.** 스토리 id로 스코프되지도 않는다.
`PreviewStory.tsx:1364-1366`과 `StoryStudio.tsx:493`이 이 값을 초기 state로 읽는다. 새 이야기 시작 경로(`HomePage.tsx:80`)도 세션을 비우지 않는다.

**영향** — 부모가 첫 책을 결제한 뒤 아이가 "하나 더!" → 같은 탭 두 번째 책 → **결제 화면이 한 번도 안 뜨고 20페이지 결말까지 전부 무료.** 게다가 Q4 티저 오퍼(전환 후크)도 `!hasPaid` 게이트라 통째로 스킵된다(`:1899`, `:1906`). 서버 게이트는 유료 페이지 **그림만** 막으므로 "글은 다 보이는데 그림만 없는 책"이라는 깨진 경험이 된다. sessionStorage는 탭 수명 동안 유지되므로 모바일에선 며칠씩 지속된다.

**해결** — 최소 조치로 제목 확정 직전 정리 블록(`StoryStudio.tsx:2301`)에 `sessionStorage.removeItem('hasPaid')` 추가(+ `previewCoverImageUrl`도 같이 — 안 지워서 두 번째 책 표지에 이전 책 그림이 나온다). 근본적으로는 `hasPaid:<dbStoryId>` 키로 스코프.

**난이도**: 하 (최소) / 중 (스코프 재설계)

---

### P0-6 · 결제 직후 중단 + 새로고침 = 4페이지짜리 책이 완성본으로 영구 확정

**근거** — `PreviewStory.tsx:1549-1576` — 결제 핸들러가 뒷이야기 텍스트 복구를 2회 시도하고, **실패해도 그대로 `dbCompleteStory`를 호출**한다(`pagesForDb`는 4장뿐).
복구 배너는 `previewTextGen === "error"` 세션 state에만 의존하는데(`:1827`), 이 값은 `useState("idle")`(`:694`)이라 새로고침하면 초기화된다. 새로고침 후엔 `generatedStorybook`(4장)이 존재하므로 재생성 분기를 안 타고 "로드만" 분기로 간다 → **배너도 없고 재생성도 없다.**
책장에서 다시 열어도 self-heal은 **이미지만** 복구한다(`:785` `p.imagePrompt && !p.imageUrl`). 5~20페이지는 배열에 존재하지도 않아 텍스트 복구 경로가 없다.

**영향** — 결제 순간에 지하철 진입·전화 수신·화면 잠금이 겹치면(60초 생성 중 흔하다) 부모는 **돈을 내고 4페이지 + 백지 16페이지를 받는다.** 앱을 껐다 켜도, 책장에서 다시 열어도 영구히 4페이지다. **환불 사유 1순위.**

**해결** — ① `pages.length === STORYBOOK_PAGE_COUNT`일 때만 `dbCompleteStory`(미완이면 `paid-incomplete` status) ② `/preview/:id` 로드 시 `pages.length < 20 && payment_status==='paid'`면 텍스트 self-heal ③ 배너 조건을 세션 state 대신 "실제 페이지 수 < 20 && 결제됨"으로.

**난이도**: 중

---

### P0-7 · 게임 23/24 슬롯이 무입력 시 영원히 안 끝난다

**근거** — 셸에 플레이 단계 타임아웃이 없다. `GameStage.tsx`의 setTimeout 3개는 각각 포털 전환(2000ms)·리플레이 노출(900ms)·**클리어 후** 홀드(4400ms)이고, 어느 것도 play 단계를 제한하지 않는다.
플레이 종료는 오직 엔진의 `isCleared`뿐인데 8엔진 중 7개는 아이의 입력 없이 절대 참이 되지 않는다(dodge `cleared >= TARGET`, rhythm `steps >= 9`, sparkle `popped >= 16` 등).
**시뮬레이션 실측(무입력, 180초 상한)**: dodge·rhythm·catch·echo·leaf·lure·sparkle **전부 종료 안 됨**. slide만 9.0초에 자기 종료(`LAUNCH_GRACE=2200` 자동 출발 + 중력).
dodge는 특히 나쁘다 — 안 뛰면 `cleared = Math.max(0, cleared - HIT_PENALTY)`로 진행이 **역방향**이다(`dodgeEngine.ts:364-372`).

**영향** — 아이가 화면을 놓고 딴짓하면 게임이 무한히 돈다. 그 사이 `pendingGameAnswerRef`가 물려 있어 **답변이 확정되지 않고 이야기가 그 턴에서 영구 정지**한다. 탈출구는 부모가 「건너뛰기」를 찾아 누르는 것뿐 — **자율 플레이가 구조적으로 성립하지 않는다.**

**해결** — 엔진 8곳이 아니라 셸 한 곳에 하드 타임아웃(회귀면 0):
```ts
// GameStage.tsx — phase === "play" 진입 시
const t = window.setTimeout(() => setPhase("clear"), PLAY_MAX_MS); // 예: 45000
```
`clear`로 보내면 기존 축하·자동 복귀 경로를 그대로 타 아이는 "실패"를 보지 않는다(ADR-0015 스테이크≠벌 유지). + 8엔진 공통 계약 테스트 "무입력 60초 안에 종료 경로 존재".

**난이도**: 하 (~10줄)

**부수 발견** — 게임 테스트 290건이 전원 통과했는데도 이게 살아남은 이유: **방치 시나리오를 검증하는 테스트가 slide 하나뿐**이다. `rhythmEngine.test.ts:91`은 "안 누르면 페널티 없음"만 확인하고 "그래서 끝나는가"는 안 묻는다. 이건 테스트 커버리지의 구조적 사각지대다.

---

### P0-8 · 아동 콘텐츠 안전 장치가 "프롬프트 텍스트 지시" 단 하나

**근거** — 코드로 강제되는 안전 검증이 전 계층 0건이다.
- **입력 모더레이션**: `moderation|profanity|금칙어|blocklist` 전수 grep → **0건**. OpenAI Moderation API 호출 0.
- **출력 검증기**: `generate-story-pages`에 적용되는 검증기 12종(`pageWriter.ts`, `v2Validators.ts`, `lessonValidator.ts` 등)이 **전부 QUALITY**(대사·의성어·인과·문체·반복). 폭력/성적/자해/공포를 기각하는 검증기는 **단 하나도 없다.** 그리고 전부 fail-open — `validationReport`는 출고를 게이트하지 않고 점수와 무관하게 항상 200을 반환한다(`index.ts:478-482`).
- **이미지 안전**: `safetySettings|HARM_CATEGORY|blockReason|finishReason` 전수 grep → **0건**. Gemini `generationConfig`는 `responseModalities`와 `aspectRatio`뿐. 안전 차단 감지·분기도 없고, "fallback 모델"은 `imageModels.ts`상 primary와 **동일 모델**이라 단순 재시도다. 생성 이미지 사후 검사 0건(결정론적 크롭만).
- **orphan 발견**: `core.ts:294-302`의 `safetyRules`·`prohibitedTones`는 **어떤 프롬프트에도 주입되지 않는다.** `buildStoryBibleSection`이 이 필드를 방출하지 않는다 → 안전 규칙이 있는 것처럼 보이지만 **죽은 코드**다.

**실재하는 유일한 레이어** — `core.ts:108 buildSafetyRules()`(혼자 남겨짐·괴물·죽음·폭력 금지)가 프롬프트 3곳에 주입되고(`questions.ts:724,843`, `writingRulesBlock.ts:287`), 이미지 네거티브 프롬프트(`constants.ts:448`)가 5곳에 주입된다. **배선은 확인됐다.**

**완화 요인(공정 평가)** — ① 챗 자유입력이 UI에서 제거되어 실사용 경로의 인젝션 표면이 매우 좁다 ② Gemini 기본 안전 임계값을 `BLOCK_NONE`으로 **낮추지는 않았다** ③ companion 저작 경로는 버블이 결정론적으로 조립된다.

**그러나 서버는 그 제약을 강제하지 않는다** — `verify_jwt=false`이므로 curl로 `previousAnswers[].answer`에 임의 문자열(1000자)을 넣어 gpt-4o에 직접 주입할 수 있다. `generate-preview-pages`는 zod조차 없이 `req.json()`을 직접 구조분해하고 Q&A를 쌍당 12,000자씩 싣는다(`:164`) → **3쌍 72,000자가 사용자 통제로 들어간다.** 게다가 LLM 산출물을 그대로 반환하므로(`:262-270`) **무인증 gpt-4o 프록시**가 된다.

**영향** — 4~8세 책에 부적절한 문장·이미지가 한 번만 들어가도 회사가 끝난다. 지금 이걸 막는 건 모델의 선의뿐이고, 실패해도 **감지하는 장치가 없다.**

**해결** — ① `generate-preview-pages`에 zod 스키마 신설 + Q&A slice 12,000 → 2,000 ② 생성된 책 텍스트에 대한 안전 검증기 1개 신설(fail-closed) ③ Gemini `safetySettings` 명시 + `finishReason`/`blockReason` 분기 ④ orphan `safetyRules` 배선 또는 삭제. BACKLOG의 "콘텐츠 안전성 육안 전수 검수"는 **이 코드 갭을 메우지 못한다** — 육안 검수는 저작 팔레트를 보고, 이 갭은 LLM 런타임 산출물에 있다.

**난이도**: 중

---

## 3. P1 — 가능하면 출시 전

| ID | 제목 | 근거 요약 | 난이도 |
|---|---|---|---|
| **P1-1** | 유료 본문 20장이 결제 전 클라이언트로 전송 | `previewAsync.ts:24-31` — 백그라운드가 결제 전 유료 구간 전량 생성, 잠금 `isTextLocked`는 **순수 클라 함수**. 서버 결제게이트는 `generate-images` 한 곳뿐(`generate-story-pages`엔 0건). DevTools Network만 열면 결말 포함 전문이 보인다. ⚠️ **플래그 `VITE_PREVIEW_ASYNC_FLOW`는 제거됐고 이게 유일 경로다**(`previewAsync.ts:8`) | 중 (ADR 대상 — 대기시간 vs 텍스트 보호) |
| **P1-2** | 관측성 0 — 장애를 알 방법이 없다 | sentry/posthog/GA 등 의존성 **0건**, `captureException` grep 0건. `console.error`는 프론트 42 + Edge 36건이 아무도 안 보는 곳으로. 운영용 `health-check`는 **자동 호출부 0건**(CI·cron·업타임 모니터 전무). 전환율이 최우선인데 **전환율을 측정할 계측이 없다** | 하 |
| **P1-3** | 루트 ErrorBoundary 없음 → 렌더 크래시 = 백지 | `App.tsx`에 ErrorBoundary 0건. 존재하는 건 `StoryStudio.tsx:2742`의 게임 전용 `GameErrorBoundary`뿐 | 하 |
| **P1-4** | rAF 루프 예외를 ErrorBoundary가 못 받는다 | boundary는 렌더 예외만 받는데(`getDerivedStateFromError`), 게임 8종의 심장은 rAF 콜백이고 **어느 루프에도 try/catch가 없다**. 예외 시 화면 정지 + `onClear`·`onError` 둘 다 미발화 → 자동 복귀 영영 안 옴 | 중 |
| **P1-5** | 앱 음소거 버튼이 게임 소리를 못 끈다 (dead export) | `setGameAudioMuted`·`setGameMusicMuted` **호출부 0건**. 헤더는 "배경음악·효과음"을 끈다고 명시(`StoryStudio.tsx:2518`)하는데 게임 진입 시 `MASTER_GAIN=0.39`로 무조건 울린다(SFX 0.32보다 크다). **24슬롯 전부** — 도서관·지하철·잠자리 사고 | 하 |
| **P1-6** | SSRF — 무인증 임의 URL을 서버가 fetch | `referenceImageForGemini.ts:89-92` — 스킴 검사가 전부. 호스트 allowlist·사설IP 차단·리다이렉트 제한 0. URL 필드 3개 × 4.5MB = 요청 1건 최대 13.5MB egress → **제3자 대상 트래픽 증폭기**. 해결은 `url.host !== ALLOWED_HOST` 한 줄(실사용 URL은 전부 SUPABASE_URL 호스트라 절대룰 #8 안 깨짐) | 하 |
| **P1-7** | 요청 본문 무제한 + 출력 토큰 상한 없음 | `outline20`은 배열 **개수**만 50 제한, 원소 값 크기 무제한이고 그대로 프롬프트에 보간. `generate-story-pages`·`chat-summary-titles`에 `max_completion_tokens` 없음(다른 함수엔 있다). 요청 1건으로 gpt-4o 컨텍스트 상한까지 채울 수 있다 ≈ $0.5/건 | 중 |
| **P1-8** | deprecated 2함수가 검증 0으로 배포 상태 | `generate-page-image`·`generate-animation-music` — 파일 1행에 "호출하지 않음"이라 적고 `config.toml`에 살아 있다. zod 0·타임아웃 0·생 `fetch`. 프런트 호출부 0건 확인 → **삭제가 유일한 올바른 조치** | 하 |
| **P1-9** | 클라 타임아웃 < 서버 최악 소요 | 생성 150s vs 서버 최악 260s / 요약 75s vs ~136s / 질문 45s vs ~90s. 서버가 성공적으로 다 만들어놓고 클라가 먼저 포기해 결과를 버린다(토큰 비용은 지불). 클라 abort는 Edge 실행을 취소하지 않는다 | 하(상수) / 상(구조) |
| **P1-10** | 미리보기 재진입마다 이미지 전량 재생성 | 세션 스냅샷에 `imageUrl`을 저장하지 않고(`:1233-1236`) 마운트 시 `imageUrl: undefined`로 복원 후 즉시 재생성(`:848-859`). 결제 후 새로고침·회전 한 번에 20장 재생성(60초+ 재대기 + 원가 재지출) | 하 |
| **P1-11** | 페이지 삽화 `<img>`에 onError·로딩 상태 없음 | `PreviewStory.tsx:126-131, 292-297` — `onError`도 `onLoad`도 없다. Storage 객체가 만료·삭제된 재열람 책에서 **결제한 책에 깨진 이미지 아이콘**이 뜨고 "다시 그리기"도 안 나온다. **같은 파일 `:717-723`에 정답 패턴(프리로드 성공 시에만 채택)이 이미 있다** | 하 |
| **P1-12** | 캐릭터 PNG 6종 13MB가 채팅 아바타로 사용 | 개당 **1.9~2.6MB PNG**(`public/characters/`). 다른 자산은 전부 webp인데 이것만 PNG. `characterModels.ts:29-84` → `StoryStudio.tsx:903` 경유로 **40px 아바타**에 쓰인다. webp 변환 + 리사이즈로 95%+ 절감 가능 | 하 |

---

## 4. P2 — 출시 후

**보안·인프라**: 보안 헤더 전무(CSP·X-Frame-Options·X-Content-Type-Options·Referrer-Policy — HSTS만 Vercel 기본. **CSP는 반드시 Report-Only 먼저**) · `anon` 롤 `payment_status` UPDATE 미회수(현재 익스플로잇 불가, 심층방어 공백) · CI에 시크릿 스캐닝 없음(gitleaks 15분) · `generate-images` 402/200 결제상태 오라클 · `generate-tts` 임의 storage 경로 쓰기.

**세션·상태**: 브라우저 뒤로가기 가드 없음(인앱 버튼에만 존재, `useBlocker`·`popstate` 0건) · 탭 간 조정 장치 전무(`BroadcastChannel` 0건, localStorage 전체배열 read-modify-write) · sessionStorage용 `storage` 리스너 = 동작하지 않는 코드 · 세션 없으면 **"용의 비밀 정원" 하드코딩 가짜 책** 표시(`PreviewStory.tsx:868-879`) · 포그라운드 생성 실패 화면에 재시도 버튼 없음 · 익명 신원 기기 종속(`loadInProgress()`가 producer만 있고 MyLibrary 미참조 = orphan) · 프로필당 in-progress row 1칸 공유(BACKLOG 기인지).

**UX·게임**: 셸 피날레 스크림이 「건너뛰기」를 6.4초 삼킴(`pointer-events-none` 누락) · 「한 번 더」가 `onPointerDown`·무슬롭·3.5초 노출로 오발 유발 · leaf 소프트락(돌풍 0.125장/초가 손익분기 — 그 아래면 영원히 클리어 불가) · slide가 잘할수록 짧아짐(2.3초, 포털 연출 2초보다 짧다) · `touch-action` 누락 6슬롯(sparkle 5 + lure 1 → iOS 더블탭 줌) · 게임 BGM 최대 2.1초 잔향 누출 · 게임 피날레 타이머 7종 미해제 · lure `dropAcorn` aspect 보정 누락 · ComboBadge 420ms 미만 연속 시 깜빡임 · 8게임 매 프레임 setState(저사양 GC 스파이크 후보).

**정직성·위생**: **"24개 게임"은 과대표기** — 화면은 24개 전부 다르지만, 엔진이 실제로 다르게 도는 조합은 **12종**이고 6슬롯(dodge jumpOnly/even)은 배경·스프라이트만 다른 완전 동일 플레이다. 이미 구현·테스트된 `cluster`/`sprint` 프리셋을 분배하는 게 가장 싼 다양성 레버 · 고아 에셋 2건 · `PopGame`/`popEngine` dead code · `src/lib/chatPhase.ts` orphan · `BookCelebration.tsx` import 0건 · lint 39 errors인데 CI 주석은 "19개 레거시"라 stale.

**법무·컴플라이언스**: 처리방침 §3 "IP 주기적 파기" 자동화 0건(주석 처리된 수동 SQL만) · §5 위탁·국외이전 표에 **Vercel 누락** · 국외이전 **별도 동의 UI 0건**(약관+처리방침 단일 체크박스).

---

## 5. 법무 리스크 — 별도 판단 필요 (P0/P1 등급 밖)

코드 문제가 아니라 **사업 판단**이 필요해 따로 뺀다.

**A. 동의보다 처리가 먼저 일어난다.** 아이 이름 수집 → Gemini 이미지 생성 → DB 저장(이름 든 `messages` JSONB) → Typecast 합성(공개 버킷) → OpenAI 본문 생성이 **전부 결제 모달 이전**에 완료된다. 동의 체크박스는 결제 다이얼로그에만 있다(`PreviewStory.tsx:2371`). 처리방침 §5는 "국외 이전을 거부할 수 있으나"라고 하는데, **거부 지점이 이전 이후에만 존재**한다.

**B. 법정대리인 동의 절차 0건.** `TermsConsent.tsx` 전문에 "보호자"·"법정대리인"·"만 14세" 문자열이 없다. 동의 이력 컬럼도 `terms_agreed_at`/`terms_version` 2개뿐. **다만 이건 "숨긴 위반"이 아니라 "선언된 리스크 수용"이다** — `legalDocs.test.ts:40-44`가 정책이 "법정대리인 동의를 받는다"고 **거짓말하는 것을 CI에서 금지**하고 있고, 수집 최소성(아이 이름 하나)도 문서화돼 있다. 판단은 법률 자문 영역.

**C. 잘 되어 있는 것(공정 기록)** — 사진·카메라·마이크 수집 수단이 **코드에 없고 CI 가드가 강제**한다(`legalDocs.test.ts:176-191`). 나이·생년월일 미수집(마이그레이션에서 `age` 컬럼 DROP). 추적 SDK 0건. 아이 이름이 book-gen LLM에 새지 않도록 `stripCompanionAddress`가 3곳에 배선되고 48경로 가드 테스트가 있다. 처리방침 28개 항목 대조에서 **불일치는 3건뿐**(위 A·IP파기·Vercel 누락)이고 나머지는 코드와 일치하거나 **실제보다 보수적으로 고지**돼 있다. 이 정도로 정책↔코드가 맞는 프리런칭 서비스는 드물다.

---

## 6. 확인 불가 목록 (반드시 사람이 확인)

1. **프로덕션 DB 실제 상태** — 이 리포의 RLS·GRANT 판정은 전부 리포 기준. 확인: `select policyname, roles, cmd from pg_policies where schemaname in ('public','storage');`
2. **`20260711000000`(payment_status REVOKE)·`20260701000000`(tts_usage) 적용 여부** — 후자가 미적용이면 `increment_tts_counters` RPC가 없어 **질문 TTS 레이트리밋도 fail-open으로 무력화**된다. 즉시 확인 가치 있음.
3. **`TOSS_SECRET_KEY` 존재 여부** — 없으면 P0-2가 활성. `supabase secrets list`
4. **OpenAI·Gemini·Typecast 예산 하드 캡 설정 여부** — **P0-1의 손실 상한을 결정하는 단일 변수. 가장 먼저 확인할 것.**
5. **Edge Function 배포본 ↔ 로컬 코드 일치** — 절대룰 #3의 "배포 실행 ≠ 반영" 위험 잔존
6. **운영 플래그 값**(`COMPANION_CHAT`·`COMPANION_LLM`·`BEAT_ENRICH_ENABLED`·`STORY_GEN_V2`)
7. **Supabase 이메일 확인 설정** — 확인 전 다른 기기 로그인이 안 되면 "결제자가 새 기기에서 산 책을 영구 상실"이 되어 P1-급 세션 항목이 **P0로 승격**된다
8. **실기기 검증**: iOS Safari 더블탭 줌 / 백그라운딩 시 fetch 중단 시점 / 저사양 안드로이드 FPS / 게임 BGM 잔향 가청성
9. **아이 실플레이**: 게임 난이도 체감, leaf 소프트락 실제 발생 빈도 (BACKLOG `game-device-playtest-pending`와 동일 게이트)

---

## 7. 권장 착수 순서

**오늘 (코드 0줄)** — 4번(예산 하드 캡)·1번(pg_policies 조회)·3번(secrets 확인). 손실 상한을 먼저 만든다.

**1주차 (출혈 차단)** — P0-3 ① 레이트리밋 이동(1건, 출혈 90% 차단) → P1-8 deprecated 2함수 삭제 → P0-1 ②③ 공용 레이트리밋 + CORS → P1-6 SSRF allowlist 한 줄.

**2주차 (이야기가 죽는 것)** — P0-4(복원 카드) → P0-5(hasPaid) → P0-6(미완 완성 확정) → P0-7(게임 타임아웃). P0-4·P0-6은 같은 영역이라 묶기 좋고, P0-5는 한 줄이다.

**3주차 (돈 받기 직전)** — P0-2(fail-closed 전환 + Toss 실검증 **동시** 배선) → P0-8(콘텐츠 안전 검증기) → P1-2(관측성 — 이건 나머지 전부의 사후 검증 수단이라 더 앞당길 가치가 있다).

> **P1-2를 먼저 하자는 반론에 근거가 있다.** 지금은 위 수정들이 실제로 먹혔는지 확인할 방법이 프로덕션에 없다. Sentry 한 개 붙이는 반나절이 이후 모든 검증의 비용을 낮춘다.

---

## 8. 잘 되어 있는 것 (되돌리지 말 것)

감사에서 **문제 없음**으로 확인된 것들. 리팩터 시 이 계약을 깨뜨리지 말 것.

- **테스트 5100건 전원 통과 · typecheck 클린.** byte-guard·TDZ 가드·소스 레벨 계약 테스트(`gameActiveGate.test.ts`가 registry에서 목록을 읽어 새 게임 누락을 구조적으로 불가능하게)까지 있다.
- **XSS·CSRF 구조적으로 불가** — `dangerouslySetInnerHTML`·`eval` 0건, 유일한 `innerHTML`은 `escapeHtml()` 통과. 세션이 쿠키가 아닌 localStorage + Bearer라 CSRF 표면 자체가 없다.
- **RLS·IDOR** — 5개 테이블 전부 RLS ON, 소유자 정책 일관. **A가 B의 story를 읽는 경로를 찾지 못했다.** `confirm-payment`의 소유권 검증은 존재 여부까지 숨기는 모범 구현. `tts_usage`는 정책 0건 + RPC `REVOKE ALL` — 모범.
- **Storage 열거 차단** — 2026-07-18 프로덕션 적용 + S1/S2 실측 통과(BACKLOG 기록). 이 감사에서 통과 판정.
- **번들 시크릿 유출 0** — `dist/` grep `sk-`/`AIza`/`service_role` 0건. 히스토리의 `.env`는 이미 소멸한 다른 프로젝트의 anon 키.
- **게임 엔진** — 8엔진 전부 `Math.random`/`Date.now` 미사용(결정론). rAF·리스너·스프라이트 로더 누수 0. 파티클 배열 상한 존재. 에셋 63개 **전부 디스크 존재, 404 0건**. 터치 타깃 44px 미만 0건(`TARGET_GENEROSITY=1.25`가 목표물에만 적용 — "성공은 관대하게, 실패는 정확하게"). 이중 탭 2중 가드.
- **타이머 규율** — 포털·인터스티셜·버블 시퀀서·BGM·자동저장 전부 id 캡처 + cleanup. `MomentReward`는 모션 콜백과 안전망 타이머를 **둘 다** 쓰고 멱등이다 — 모범.
- **iOS 오디오 제스처 정책 — 코드베이스에서 가장 강한 영역**. 3중 언락(무음 mp3 선재생 · 게임 진입 resume · 제스처마다 재시도 + 자가치유 인터벌), `webkitAudioContext` 폴백, AudioContext 미지원 시 MediaElement 경로까지 있고 리스너 누수 0. `.play()` 호출부 6곳 중 5곳이 거부를 조용히 흡수한다.
- **iOS API 표면 청결** — `:has(`·컨테이너 쿼리·`structuredClone`·`OffscreenCanvas`·`navigator.share`·네이티브 `<dialog>`·Popover API 등 **전부 0건**. 폴리필 불필요. `backdrop-filter`는 autoprefixer가 10곳 전부 `-webkit-` 짝을 출력했다.
- **`onClick`이 붙은 `div` 0건**(전부 실제 버튼). aria-label 40건.
- ⚠️ **정정(2026-07-26, iOS 전수 감사 후)**: 초판에 *"`100vh` 0건 → iOS 대응 기본기"*라고 적은 것은 **틀렸다.** `vite.config.ts`에 `build` 블록이 없어 기본 타깃이 **safari14**인데 `dvh`는 **15.4+**, `aspect-ratio`는 **15.0+**, `overscroll-behavior`는 **16.0+**다. 폴백 선언이 없어 미지원 브라우저는 선언을 **버리고** 앱 셸 레이아웃이 붕괴한다. 게다가 `hitGeometry.ts:7`이 `aspect-ratio` 적용을 전제로 히트 판정을 하므로 Safari 14에선 **기능 결함**이다. 즉 "올바른 수정"이 아니라 **선언한 지원 범위와 출고물의 불일치**다. 조치 = 해결 계획 W2-6.
- **재시도 규율** — `generate-story-pages:202-212`의 `timeoutMs: 110_000, maxRetries: 0`은 재시도 폭주 504를 정확히 진단하고 막은 흔적이고 주석에 근거까지 있다.
- **결제 게이트 설계** — `generate-images`의 402 fail-closed는 env 누락·쿼리 실패까지 막는다. `paymentGate.ts`의 무료 퍼널 무검증 계약(절대룰 #6)도 정확.
- **게임 슬롯 정합** — 24/24 정의, 6테마×4시드 완전, 8엔진 전부 registry 실재, `Record<GameId,...>` 타입이 등록 누락을 typecheck로 강제.

---

## 9. 이 감사가 남기는 구조적 교훈

1. **테스트가 많다고 안전한 게 아니다.** 5100건이 통과하는데 "아이가 손을 놓으면 게임이 안 끝난다"와 "새로고침하면 이야기가 죽는다"가 둘 다 살아 있었다. 두 결함의 공통점은 **happy path만 테스트했다**는 것. 필요한 건 테스트 수가 아니라 *"사용자가 아무것도 안 하면?"* *"중간에 끊기면?"* 이라는 질문이다.
2. **잘 만든 자물쇠도 열쇠가 길에 있으면 소용없다.** 이미지 결제 게이트는 훌륭한데 그 권위(`payment_status`)를 누구나 세팅할 수 있다. 방어를 평가할 땐 항상 **그것이 신뢰하는 입력까지** 따라가야 한다.
3. **UI 제약은 보안이 아니다.** "챗 자유입력 제거"는 훌륭한 안전 설계지만 `verify_jwt=false`라 서버는 그 제약을 강제하지 않는다. 클라이언트가 만든 제약은 전부 **제안**이다.
4. **producer만 있고 consumer 0건인 코드가 반복해서 나온다** — `safetyRules`, `setGameAudioMuted`, `loadInProgress`, `chatPhase.ts`, `deferredToServer`. 새 필드·새 API를 만들 때 **소비부 grep을 완료 조건에 넣어야** 한다(절대룰의 영향도 분석이 정확히 이걸 요구하고 있다).
5. **관측성 없이 고친 것은 고쳤는지 알 수 없다.** 이 리포의 모든 수정은 프로덕션에서 확인할 수단이 현재 없다.
