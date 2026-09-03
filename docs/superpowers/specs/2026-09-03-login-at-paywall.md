# 로그인 벽을 페이월 안으로 — 설계 스펙

> 편집장 결정 2026-09-03(아티팩트 회신). [ADR-0026](../../decisions/0026-login-before-chat-entry.md)
> §1(게이트 위치 = 채팅 진입)을 대체한다. §2(카카오 1탭 + 이메일 폴백)·§3(어른 확인을 1탭에
> 면제하지 않는다)은 **그대로 살아 있고 §3은 오히려 강해진다.**
> [ADR-0031](../../decisions/0031-anonymous-removed-db-single-source.md)은 **뒤집지 않는다** —
> 익명 세션은 계속 없다. [ADR-0049](../../decisions/0049-the-paywall-moves-into-the-chat.md)가 만든
> Q3 페이월 위에 올라탄다. ADR = [ADR-0053](../../decisions/0053-login-moves-into-the-paywall.md)
>
> **개정 이력** — v1(2026-09-03 초안) → **v2(같은 날, design-reviewer 회신 반영).** 검토가 설계를
> 실제로 깨는 결함 셋을 찾았고 §2.4·§2.5를 **통째로 다시 썼다.** 무엇이 틀렸는지는 그 절에 남긴다 —
> 지우면 다음 사람이 같은 자리로 되돌아간다.

---

## 0. 목표와 성공기준

**목표** — Q3 페이월을 켤 때 아이·부모가 만나는 벽을 **하나로 만든다.**

| # | 성공기준 | 검증 방법 |
|---|---|---|
| S1 | 플래그 OFF에서 라이브가 merge-base와 **동일** | §8 테스트 계약 + 프로덕션 빌드 실측 |
| S2 | 플래그 ON · **비로그인**으로 Q1~Q3 완주, 리빌 편지에 초상이 뜬다 | 브라우저 실측(CDP) |
| ~~S3~~ | ~~새로고침해도 같은 초상·같은 대화~~ → **S3′로 정정**(실측 2026-09-03) | 아래 §0.1 |
| S4 | Q4 요청은 로그인 여부와 무관하게 **403** | curl 실측 |
| S5 | 페이월 → 로그인(카카오 왕복) → **챗 그 자리로 복귀** | 브라우저 실측 |
| S6 | 플러시 성공 전에는 **결제 시트가 열리지 않는다** | 단위테스트 + 실측 |
| S7 | 플러시 실패 시 **초안이 지워지지 않고, 재시도가 row를 늘리지 않는다** | 단위테스트 |
| S8 | **이미 로그인한 사용자**의 코드 경로가 오늘과 같다 | §8 테스트 계약 |
| S9 | 새 퍼널 스테이지에 서버 소비부가 있다 — orphan 0 | grep 전수 |
| **S10** | **무료 구간에서 굽는 유료 이미지는 주인공 초상 1장뿐** | 비로그인 Q1~Q3 진행 중 `generate-character-images` 호출 수 = 1 (DevTools) |
| **S11** | **`VITE_` ON · Edge 게이트 OFF 조합에서 로그인 벽이 유지된다** | 단위테스트 + curl |

### 0.1 🔴 S3는 틀린 기준이었다 — 실측으로 확인(2026-09-03)

**«새로고침해도 같은 대화»는 이 제품에 처음부터 없는 동작이다.** `storyResume.ts:20-22`가
`locationKey === 'default'`(하드 내비게이션의 공통 key)면 자동복원 마커를 **의도적으로 무시**한다
— 하이재킹 방지다. 브라우저 리로드가 정확히 그 경우라, 실측에서 대화가 복원되지 않고 Q1로
새로 시작했다(`pendingStoryStart`가 캐릭터만 되살린다). **이 브랜치가 만든 것이 아니다** —
merge-base에서도 같다.

즉 초안 초상이 되살아날 자리는 **새로고침이 아니라 «이야기 재개»**다. 이 브랜치에서 그 재개는
하나뿐이고 그게 **로그인 왕복 복귀**(§2.4)다. 그래서 기준을 바꾼다:

| # | 성공기준 | 검증 |
|---|---|---|
| **S3′** | 초안 초상이 **IndexedDB에 실제로 기록**된다(다음 재개가 읽을 수 있는 상태) | 브라우저에서 IDB 직접 조회 — **완료**: `story_1788427018842_ov4kbmmh9` · 565,799자 |
| **S3″** | 그 기록이 **로그인 복귀 후 화면에 다시 꽂힌다** | 실계정 필요 — **미검증**(§0.2) |

⚠️ 「새로고침 자동복원이 죽어 있다」는 별건의 기존 결함이고 BACKLOG 소관이다. 이 브랜치는
그것을 고치지도 악화시키지도 않는다.

### 0.2 실측하지 못한 것

**S3″·S5(로그인 왕복 복귀)** — 실제 계정 세션이 필요하다. dev 서버는 프로덕션 Supabase Auth를
보므로 검증하려면 **운영 auth에 테스트 계정을 만들어야 한다**(외부 상태 변경). 편집장 승인
없이 하지 않는다. 대안은 PLAYTEST-QUEUE로 넘기는 것이고, 리뷰어가 지적한
**「이메일로 로그인 → 챗 그 자리 복귀」**도 같은 항목에 함께 들어간다.

**성공기준이 아닌 것** — 전환율 상승. 이 브랜치는 **측정 가능한 상태를 만드는 것**까지다.

---

## 1. 확정 결정 (편집장, 재론 금지)

| # | 결정 |
|---|---|
| B | 로그인을 **Q3 페이월 안**으로. Q1~Q3은 서버에 아무것도 만들지 않는 **초안** |
| D2 | 순서 = **페이월 → 로그인 → 부모 게이트 → 결제 시트** |
| D3 | 초상은 **지금 그대로** 로그인 전에 만든다(ADR-0045 리빌 보존) |
| D4 | 소프트 넛지 **없음** |
| D5 | 새 플래그를 만들지 않는다. Q3 페이월과 **같은 창**에서 켠다 |
| D6 | 부모 게이트 = **받아올림 두 자리 덧셈 유지** |

**D6 근거** — `parentalGate.ts`가 자기 적용 범위를 *"계정 생성 경로(4필드 타이핑)가 어른 확인을
겸하므로 로그인-재방문 유저의 원탭 결제 경로에만 선다"* 로 못박아 뒀다. D2에서는 어른 확인을
겸하는 것이 **하나도 없다.** 알고 수용하는 약점: 받아올림 두 자리 덧셈은 초2 과정이라 상한
연령(8세)은 푼다. 절대 차단이 아니라 **분포**를 바꾸는 장치다.

---

## 2. 아키텍처

### 2.1 초안(draft) — 서버에 아무것도 만들지 않는 상태

| 층 | 로그인(live) | 비로그인(draft) |
|---|---|---|
| 챗 질문·힌트·낭독 | Edge 호출 | **동일**(`verify_jwt=false` — `config.toml:6·9·12·38`) |
| 대화 기록 | localStorage + DB write-through | **localStorage만** |
| 주인공 초상 | 즉시 Storage 업로드 | **IndexedDB에 dataURL** |
| **조연 초상 프리페치** | 오늘과 동일 | **하지 않는다**(§2.8) |
| `stories` row | 즉시 생성 | 만들지 않는다 |
| 퍼널 | 계정 축 | IP 축 — `track-funnel` 계약 4가 이미 무세션을 받는다 |

⚠️ **「서버에 아무것도 만들지 않는다」는 DB row 기준이지 개인정보 기준이 아니다.**
Q1~Q3도 아이 이름과 답변을 매 턴 `story-questions`에 **보낸다**(`story-questions/index.ts:145`,
로그 스크러빙 주석 `:276-278`이 그 사실의 증거). 즉 **전송 시점은 그대로**이고 바뀌는 것은
**저장 시점**뿐이다 — H11의 법무 문안은 이 구분 위에서 쓴다(v1이 "수집이 뒤로 가므로 유리"라고
뭉뚱그렸던 것을 정정).

🔴 **`createInProgressStory`는 이미 lazy다**(`storyPersistence.ts:83-84`). draft는 새 분기가 아니라
그 함수가 오늘도 하는 일이고, 플러시는 «그 지연 생성이 처음 성공하는 순간»이다.

### 2.2 초상은 IndexedDB에 산다

`storyStorage.ts`는 base64를 **일부러 벗겨낸다** — `:61`(character.imageUrl) · `:70`
(customCharacter.avatarImageUrl) · `:83`(storyBible.visualAnchor.selectedImageUrl) · `:97`
(messages[].portraitUrl, 정의는 `sessionHandoff.ts:34`). 2026-07-08 quota 실사고의 결과물이다.
**초안 초상을 localStorage에 넣는 것은 그 결정을 되돌리는 것**이다.

🔴 **제거 지점이 넷이므로 복원도 넷이어야 한다.** `patchPortraitUrl`(`StoryStudio.tsx:743-763`)은
앞의 셋만 덮고 **리빌 편지 그림(`messages[].portraitUrl`)은 네 번째로 산다.** 하나라도 빠지면
새로고침 뒤 «아바타만 빔» 또는 «편지만 빔»이 된다(S3의 실제 실패 모양).

저장 형태는 **Blob이 아니라 dataURL 문자열**이다 — `uploadPortraitToStorage`가 dataURL을 받고
(`uploadPortrait.ts:26`), `<img src>`도 dataURL을 그대로 받는다. object URL 수명 관리 결함군이 없다.

### 2.3 플러시 — 순서가 계약, 그리고 **재시도가 row를 늘리지 않는다**

```
로그인 성공
  1. ensureChildProfileForCurrentUser()      → profileId       실패 → 중단
  2. uploadPortraitToStorage(dataUrl, uid…)  → publicUrl       실패 → 중단
  3. patchPortraitUrl(...) × 4지점                              (동기)
  4. row 확보: 기존 id가 있으면 재사용, 없으면 createInProgressStory
                                             → dbStoryId       실패 → 중단
     🔴 성공 즉시 dbStoryIdRef + 로컬 저장분 `dbStoryId`에 **기록**한다
  5. saveProgress(dbStoryId, payload)                          실패 → 중단
  6. clearDraftPortrait()                    ← 여기서만 지운다
  7. 결제 시트 열기 허용
```

🔴 **v1이 "재시도는 멱등"이라고 단언한 것은 두 단계에서 거짓이었다**(검토 R-A):

- **4번** — `createInProgressStory`는 2026-08-02에 재사용을 **의도적으로 폐기**했다
  (`storyPersistence.ts:58-81`). 4 성공 + 5 실패 후 재시도하면 **row가 하나 더** 생기고
  `MyLibrary.tsx:210`이 그것들을 진행중 카드로 그린다. → **폐기를 되살리지 않고**, 플러시가
  만든 id를 성공 즉시 기록해 그 다음 시도가 재사용하게 한다. 「한 기록 = 한 row」는 유지된다.
- **2번** — `uploadPortrait.ts:43-44`가 호출마다 새 `uploadId`로 **다른 경로**에 올린다
  (`upsert:true`는 같은 경로에 대한 내부 3회 재시도용). 재시도 = 고아 객체 1개.
  **수용한다** — 상한이 재시도 횟수이고, 30일 purge가 치운다. 잘못된 URL을 쓰는 것보다 싸다.

🔴 **트리거는 「SIGNED_IN 이벤트」가 아니라 「draft→live 전이 + 초안 존재」다**(검토 R-B).
`useAuth.ts:20-26`은 이벤트 종류를 보지 않아 토큰 갱신·탭 복귀에도 발화한다. 그리고 플러시가
`createInProgressStory`를 직접 부르면 `creatingDbRef` 가드를 **우회**한다 —
`storyPersistence.ts:78-80`이 "없으면 빈 row가 둘 생긴다"고 적어 둔 그 가드다.
**플러시는 그 가드 안에서 돈다.**

🔴 **7번은 6번 뒤다.** 서버 게이트가 이미 `storyId` 부재를 fail-closed로 막으므로
(`chatPaywallGate.ts` `no-story-id`) 프런트가 같은 방향으로 막아 «결제했는데 빈 책»을
**구조적으로 불가능**하게 만든다.

### 2.4 로그인 왕복 — 🔴 **v1이 틀렸다. 마커만으로는 복원되지 않는다**

**v1의 주장**: *"토스 결제가 이미 같은 왕복을 돈다. 마커 하나만 더하면 된다."*
**틀렸다.** 토스가 되는 이유는 마커가 아니라 **착지 지점**이다.

| | 토스(작동함) | v1의 카카오 설계(작동 안 함) |
|---|---|---|
| 착지 | `/payment/success` = **앱 내부 페이지** | `/story-studio/<savedId>` = **하드 착지** |
| 복원 매개 | `navigate(..., { state: { resumeStory: saved } })` — **클라 내비게이션**(`PaymentSuccess.tsx:104-117`) | URL의 id |
| 결과 | 그 자리 복귀 | **빈 챗** |

깨지는 이유가 셋 동시다:
- `StoryStudio.tsx`에 **`useParams` 0건**(`:42` import는 `useNavigate, useSearchParams, useLocation`뿐) — URL의 id를 읽는 코드가 없다.
- `storyResume.ts:20-22` — `locationKey === 'default'`(하드 내비게이션)면 자동복원 마커를 **무조건 무시**한다.
- 하드 착지라 `location.state.resumeStory`가 없다.

그리고 **이 함정은 이미 코드에 기록돼 있다** — `StoryStudio.tsx:3163-3182`(2026-08-31 Fix round 3):
*"returnTo가 `/story-studio`였다 … 로그인 왕복은 그 둘을 다 잃는다. 그래서 **책장으로 보낸다.**"*
v1은 그 자리로 정확히 되돌아갔다.

**v2 설계 — 토스와 같은 모양으로 만든다. 새 라우트 0개.**

1. 마커 `chat_login_return_v1`(sessionStorage — 탭 수명, 외부 오리진 왕복 생존)에
   `{ savedId, q }`를 심는다.
2. **`returnTo`는 `/login`이다** — 카카오 `redirectTo`가 `${origin}${returnTo}`
   (`Login.tsx:381`)이므로 착지는 **앱 내부 페이지**가 된다.
3. `Login.tsx`가 마운트에서 «세션 있음 + 마커 있음»을 보면 로컬 저장분을 읽어
   `navigate("/story-studio/new", { state: { resumeStory: saved } })` — **PaymentSuccess와 같은 입구.**
4. 이메일 경로는 애초에 하드 착지가 아니므로 같은 코드로 자연히 동작한다.

🔴 **`classifyLoginIntent`를 함께 고친다**(검토 H-M6) — `loginReturnTo.ts:41-50`은 지금
`/login`·`/story-studio/<id>` 어느 쪽도 `"chat"`/`"pay"`로 못 읽어 **`"library"`**로 떨어뜨린다.
그러면 결제 직전 부모가 「책 보러 온 사람」 문구를 읽는다(`Login.tsx:102`). 새 의도
`"chat-return"`을 더하고 문구를 붙인다.

### 2.5 플래그 — 🔴 **v1이 틀렸다. 앵커가 반대쪽에 있었다**

**v1의 주장**: *"`VITE_CHAT_PAYWALL_Q3`에 묶으면 위험한 조합을 **만들 수 없다.**"*
**틀렸다.** 두 플래그는 **독립된 둘**이고 프런트는 Edge를 모른다.

- 게이트의 **유일한 진실**은 Edge다 — `featureFlags.ts:74-82` 주석이 그렇게 못박았고,
  `chatPaywallGate.ts`가 `if (!flagOn) return false`로 그것을 집행한다.
- 프런트 `VITE_CHAT_PAYWALL_Q3`는 **문구** 플래그다(`chatPaywallFlag.ts` 상단 주석).
- 따라서 「`VITE_` ON + Edge 시크릿 미설정」은 **한 번의 실수로 정확히 만들어진다.**
  그 상태 = 로그인 벽 없음 + Q4~Q10 무료 = **무인증 1인 268원**이 열린다.
- ADR-0049 §5의 «한 쌍» 규율은 **문서상 절차이지 코드가 강제하는 장치가 아니다.**

**v2 설계 — 서버가 진실을 말하고, 프런트는 확인될 때까지 벽을 유지한다(fail-closed).**

1. `story-questions` 응답에 **`chatPaywallOn: boolean`을 순수 추가**한다
   (`isChatPaywallQ3Enabled()` 그대로). `coverHelpee`와 **같은 패턴**이라 구 프런트는 무시하고
   배포 순서에 무관하다.
2. 프런트는 그 값을 sessionStorage에 캐시한다. `HomePage`의 warmup이 이미 이 함수를 부르는데
   지금은 응답을 버리고 있다(`HomePage.tsx:139-150` *"warmup 응답 무시"*) — 거기서 받는다.
3. **로그인 벽 제거 = 프런트 플래그 AND 서버 확인.** 확인 전에는 **벽 유지 = 오늘 동작.**
   즉 최악의 실패 방향이 「오늘로 되돌아감」이다.

이 축이 이미 사고를 낸 적이 있다 — `story-questions/index.ts:326-338`의 `chatLanguage` 주석이
「양쪽이 각자 유도하면 갈린다」의 기록이다. 같은 처방(서버가 정하고 실어 보낸다)을 쓴다.

### 2.6 이미 로그인한 사용자 — 코드 경로가 오늘과 같다 (S8)

- `resolveDraftMode` → `"live"` → 초안 층이 통째로 비활성
- row는 처음부터 존재 → 플러시할 것이 없다
- 페이월에서 `resolvePayGate`가 `checkout` → 로그인 스텝을 건너뛴다

🔴 **`wait`을 반드시 다룬다**(검토 R-D). D2는 로그인 스텝을 **렌더 시점**으로 옮기는데
`useAuth`는 `loading` 동안 `isLoggedIn=false`다. 그대로 두면 **세션이 있는 부모가 페이월 첫
프레임에 로그인 스텝을 본다** — `payStepGate.ts:7-12`와 `chatEntryGate.ts:13-15`가 **둘 다
「감사 P0-5」라는 이름으로** 기록해 둔 실패다. `wait`에서는 로그인 스텝도 부모 게이트도 아닌
**중립 대기**를 렌더한다.

🔴 **`portraitGeneration`의 분기는 `userId == null`이 아니라 명시적 `allowDraft`다**(검토 R-E).
지금은 `getSession()`이 일시적으로 null이면(토큰 갱신 창) **throw**하고 리빌이 Q2로 밀린다.
`userId == null`을 draft로 읽으면 **로그인 사용자도 그 창에서 조용히 dataURL로 굳는다** —
시끄러운 실패가 조용한 실패가 되고, 그 값은 로컬 저장에서 지워지며 앵커로도 못 쓴다.
호출부가 `resolveDraftMode() === "draft"`일 때만 `allowDraft: true`를 넘긴다.

### 2.7 부모 게이트 — 겹치지 않는다 (이미 해결됨)

챗 경로는 `ParentGate`(덧셈) 통과 후 `CheckoutSheet`를 `adultVerifiedInitially`로 연다
(`StoryStudio.tsx:4008` *"같은 덧셈 두 번 금지"*). 미리보기 경로는 `ParentalGate`(꾹누르기).
**두 게이트는 경로가 갈려 있다.** 이 브랜치는 여기를 손대지 않는다.

### 2.8 🆕 무료 구간에서 유료 이미지는 **한 장뿐이다**

검토 H-M2가 찾은 것: `StoryStudio.tsx:2301`·`:2888`의
`if (data.coverHelpee) startPortraitPrefetch({ helpee: data.coverHelpee })`는
`PORTRAIT_PREFETCH_AFTER_QUESTION`(=8) 게이트 **밖**에 있다. 서버는 목표가 정해지면 이 필드를
싣고, 주석이 *"왜 Q3에 확정 가능한가 — 목표(Q3)가 정한다"*(`story-questions/index.ts:266-268`)라고
적어 뒀다. 즉 **무료 구간에서 조연 초상이 한 장 더 구워진다.**

그리고 `helperPortrait.ts:87-89`는 **이미지를 다 구운 뒤** 세션이 없으면 `return null` —
**돈은 쓰고 결과는 버린다.** 더 나쁜 것: `portraitPrefetch.ts:53-61`이 그 null-resolve promise를
저장하고, `takePrefetchedPortrait(...) ?? generateHelperPortrait(...)`는 **entry가 존재하므로
`??`가 발동하지 않는다** → 결제 후 표지 조연이 참조 없이 그려질 수 있다(**절대룰 #8**).

**처방: draft 모드에서는 프리페치를 하지 않는다.** 한 줄로 비용과 오염을 동시에 닫는다.
프리페치의 목적은 결제 시점 지연 은닉인데 draft 사용자는 아직 거기 없고, 결제할 때는 이미
live이므로 그때 `PreviewStory`의 `??` 폴백이 정상 동작한다. 이것이 **S10**이다.

### 2.9 🆕 레이트리밋 축 — **이 브랜치 안에서** 다시 정한다

v1은 이것을 「남용 → 6만원/일」이라는 **비용** 문제로만 적었다. 검토 H-M1이 반대 방향을 찾았고,
**그쪽이 이미 실제로 일어난 사고다.**

`rateLimit.ts:30-33` — *"실측(2026-07-30): `ipday:img-char:<한 사용자 IP>` 카운트 32 → 3번째 축
한도 20 초과로 429. **캐릭터 생성·미리보기 이미지가 그 IP에서 전부 죽었다.**"*
그리고 `:34-36` — *"이제 채팅 진입 로그인(ADR-0026)이 라이브라 실사용 요청에는 항상 계정 JWT가
있다. **그래서 축을 계정으로 옮긴다.**"* — **이 스펙이 그 전제를 지운다.**

현재 상수 `{global:1200, ip:30, story:60}`은 `:499-508`이 **계정 기준으로 재산정한 값**이고,
`generate-character-images/index.ts:499-503`은 *"프런트 소비부 2곳이 모두 세션 토큰을 싣는다"*를
명시적 전제로 적어 뒀다. 무세션이면 일일 축이 **IP당 60장**으로 떨어진다 — CGNAT 뒤 수백 명이
공유하는 값이고, 소진되면 그 IP의 모든 방문자가 **제품이 하는 첫 일**에서 429를 받는다.

**처방: 켤 때 체크리스트로 미루지 않는다.** 미루면 「켜는 순간 = CGNAT 429가 처음 관측되는 순간」이
된다. 시크릿 변경이라 되돌리기가 싸므로 **이 브랜치에서 IP 축 기준 값을 정하고 근거를 주석에 남긴다.**

---

## 3. 파일별 변경

### 신규 (4)

`src/lib/draftMode.ts`(순수 판정) · `src/lib/draftPortrait.ts`(IndexedDB 한 슬롯) ·
`src/lib/wallLifted.ts`(벽 판정 + 서버 확인 캐시) · `src/lib/chatLoginReturn.ts`(왕복 마커) ·
`src/lib/portraitOutcome.ts`(초상 결과 판정)

🔴 **`draftFlush.ts`는 만들었다가 지웠다**(구현 중 확인, 2026-09-03). §2.3의 순서를 순수
모듈로 뽑아 테스트까지 붙였는데, `openChatCheckout`을 정독하니 **그 순서가 이미 거기 있었다** —
`await saveProgressToDb()`(row 재사용 + 매핑 보정 + 저장을 `creatingDbRef` 가드 안에서 수행)
→ `canOpenChatCheckout(dbStoryIdRef.current)` fail-closed → `setCheckoutOpen`. H17(재시도가
row를 늘리지 않는다)도 `saveProgressToDb`가 `dbStoryIdRef`를 **생성 직후** 채우는 것으로
이미 성립한다. 새 모듈을 얹으면 같은 순서가 **두 곳에서 각자 늙는다**(ADR-0049 §4가 결제
시트를 한 벌로 묶은 것과 같은 이유). 그래서 이 브랜치가 실제로 더하는 것은
**«초안 초상 업로드»를 그 순서의 2번 자리에 끼우는 것 하나**다.

### 수정 (14 — v1의 9에서 늘었다)

| 파일 | 변경 | 출처 |
|---|---|---|
| `src/lib/chatEntryGate.ts` | 플래그 + **서버 확인** 인자 | §2.5 |
| `src/App.tsx:163-176` · `src/pages/HomePage.tsx:207-215` | 게이트 배선 | — |
| `src/pages/HomePage.tsx:139-150` | warmup 응답에서 `chatPaywallOn` 수신 | §2.5 |
| `supabase/functions/story-questions/index.ts:342` | `chatPaywallOn` 순수 추가 | §2.5 |
| `src/lib/portraitGeneration.ts:37-43` | `allowDraft` 명시 인자 | §2.6 |
| `src/pages/StoryStudio.tsx` | 초안 저장·복원(4지점) · **초상 업로드를 `saveProgressToDb` 앞에** · 페이월 로그인 스텝 · **프리페치 억제** | §2.2·2.3·2.8 |
| `src/components/ChatPaywall.tsx` | 로그인 스텝 + **`wait` 중립 대기** | §2.6 |
| `src/lib/loginReturnTo.ts` · `src/pages/Login.tsx` | `chat-return` 의도 + 착지 클라 내비게이션 | §2.4 |
| `src/lib/funnelClient.ts` · `_shared/clientFunnelStages.ts` | 스테이지 2종 · 은퇴 2종 | §4 H20 |
| `supabase/functions/_shared/rateLimit.ts:499-508` | IP 축 기준 재산정 | §2.9 |
| `src/pages/PrivacyPolicy.tsx:58·:219` | 수집 시점·계정 주체 문안 | H11 |

### 손대지 않는 것

`payStepGate.ts` · `chatPaywallGate.ts` · `ParentGate.tsx` · `ParentalGate.tsx` · `claim-story` ·
`uploadPortrait.ts` · `storyStorage.ts`의 sanitizer · **`createInProgressStory`의 재사용 폐기**.

---

## 4. 홀 지도

| # | 뚫리는 곳 | 근거 | 닫는 법 |
|---|---|---|---|
| H1 | 초상 업로드가 세션 요구 | `portraitGeneration.ts:41` | IndexedDB 초안 → 플러시 업로드 |
| H2 | row 없이 페이월 판정 | `chatPaywallGate.ts` `no-story-id` | 이미 fail-closed. 플러시 후에만 시트 |
| H3 | 주문 생성 세션 필수 | `config.toml:25` | 로그인이 결제 앞이라 충족 |
| H4 | OAuth 왕복 중 챗 소실 | §2.4 | **앱 내부 착지 + 클라 내비게이션**(v1 설계 폐기) |
| H5 | 새로고침 소실 | — | 로컬 저장분 + IndexedDB 초상 |
| H6 | 기존 계정 로그인 시 소실 | ADR-0031 실사고 | **구조적으로 불가능**(서버에 소유자 없음) |
| H7 | 퍼널 분모 사망 | — | 해당 없음(`track-funnel` 계약 4 — 검토가 실재 확인) |
| H8 | 레이트리밋 축 강등 | §2.9 | **이 브랜치에서 재산정**(체크리스트 아님) |
| H9 | localStorage quota | 2026-07-08 실사고 | IndexedDB |
| H10 | 아이가 로그인 화면에 닿음 | ADR-0026 §3 | 부모 게이트는 결제 앞에 그대로. 대가 = §5 R3 |
| H11 | 법정 문서 불일치 | 처리방침 `:58`·`:219` | 문안 수정. ⚠️ **전송 시점은 안 바뀐다**(§2.1) |
| H12 | 책장에 초안 없음 | ADR-0031 §4 | **의도**. 단 H18 참조 |
| ~~H13~~ | ~~세션 만료 → draft 강등이 개선~~ | **철회** | H19 참조 — 성립하지 않는다 |
| H14 | 플러시 대상에 진행중 책 존재 | — | 충돌 없음(항상 새 row) |
| H15 | 초안이 남은 채 새 이야기 | — | 슬롯에 `localStoryId` 대조 |
| **H16** | 무료 구간에서 조연 초상을 굽고 버린다 + 프리페치 캐시 오염 | `StoryStudio.tsx:2301`·`:2888` · `helperPortrait.ts:87-89` · `portraitPrefetch.ts:53-61` | §2.8 — draft에서 프리페치 억제 |
| **H17** | 플러시 재시도가 row를 늘린다 | `storyPersistence.ts:58-81` | §2.3 — 성공 즉시 id 기록·재사용 |
| **H18** | 왕복 후 돌아갈 입구가 없다 | `MyLibrary.tsx:210`(DB만 읽음) | §2.4 — 클라 내비게이션으로 직접 복원. 실패 시 책장이 아니라 **초안 그대로 유지** |
| **H19** | `profileId()`가 auth가 아니라 localStorage를 본다 | `storyPersistence.ts:51-53` — `signOut()`에서만 지워진다 | **이 브랜치 범위 밖.** 세션 만료 시 `saveProgress`가 RLS 0행으로 조용히 실패하는 것은 **오늘의 동작**이고 이 브랜치가 악화시키지 않는다. H13의 「개선된다」 주장만 철회 |
| **H20** | 은퇴할 스테이지가 둘 | `chat_gate_blocked` + `chat_gate_returned`(`StoryStudio.tsx:529`, 소비처 `adminDashboard.ts:326`·`DASHBOARD.md:37-38,70`) | 둘 다 은퇴 주석. **쿼리는 그대로**(과거 구간이 읽는다) |
| **H21** | 왕복이 `chat_paywall_shown` 분모를 두 번 센다 | `StoryStudio.tsx:715-725` — 스코프는 ref(리로드에 사라짐), dedup 키는 sessionStorage(살아남음) | 스코프를 **sessionStorage로** 승격 |
| **H22** | 로그인 화면 문구가 「책 보러 온 사람」 | `loginReturnTo.ts:41-50` → `"library"` | §2.4 — `chat-return` 의도 신설 |
| **H23** | 소스 문자열로 잠근 배선 계약 | `clientFunnelWiring.test.ts:175-194` · `socialAuthFlow.test.ts:222` · `chatEntryGate.test.ts:21` | 각각 **지우지 말고 좁힌다**(§8) |

---

## 5. 위험

| # | 위험 | 크기 | 완화 |
|---|---|---|---|
| R1 | 플러시 실패 후 결제 성사 = «결제했는데 빈 책» | 🔴 최대 | 순서(§2.3). 시트는 플러시 뒤 |
| R2 | IndexedDB 막힌 브라우저 | 🟡 | 전부 `null`로 접힘 → 초상은 메모리만, 챗은 산다 |
| R3 | 아이 탭으로 계정 생성(D2 순서) | 🟡 | 결제는 게이트가 막는다. 처리방침 문안 수정(H11). **편집장에게 이미 고지·수용됨** |
| R4 | 무인증 초상 남용 | 🟡 | global 축이 비용 천장. §2.9에서 함께 재산정 |
| R5 | 게이트 플래그 분기 부활이 ADR-0031 §5 되돌리기로 보임 | 🟢 | §5가 지운 이유는 **저장 축의 침묵**이고 초안이 그것을 없앤다. ⚠️ 검토가 지적한 대로 **복원 축의 침묵**은 별개였고 §2.4가 그쪽을 닫는다 |
| **R6** | 플러시 실패의 정규 출구가 `_PENDING_EDITOR` 문구 | 🟡 | `StoryStudio.tsx:3205-3212`. 오늘은 희귀 케이스지만 초안 모드에선 **표준 출구**가 된다 → ADR-0049 체크리스트 ⑵의 무게가 커진다 |

---

## 6. 롤백

`VITE_CHAT_PAYWALL_Q3` + Edge `CHAT_PAYWALL_Q3`를 **한 창에서** 되돌린다(ADR-0049 §5).
§2.5의 fail-closed 덕에 **Edge를 먼저 끄면 프런트가 자동으로 벽을 되살린다** — 순서 사고의
비용이 v1보다 낮아졌다.

🔴 **단, 그것은 새 방문·새 탭에만 성립한다**(검수 지적 2026-09-03). `wallLifted` 캐시의 갱신
지점이 `HomePage` warmup 하나뿐이라, **이미 챗에 들어가 초안으로 대화 중인 탭**은 Edge를 꺼도
그 세션 동안 `true`를 들고 돈다. 지금 감수하는 이유와 넓히는 법은 `wallLifted.ts` 주석에 있고,
켤 때 체크리스트 L7이 이 사실을 다시 상기시킨다.

🔴 **비대칭**: 초안 상태의 사용자는 롤백 순간 갈 곳이 없다. 런칭 전(실사용자 0)에는 무해하고,
켠 뒤에는 ADR-0049가 이미 안고 있는 비대칭을 공유한다.

---

## 7. 범위 밖 (별도 브랜치)

- 가격 9,900 → 6,900 · `chat_gate_*` 계기판 쿼리 정리 · 미리보기 경로 게이트 통일(D6에서 결정됨)
- **`profileId()`를 auth 기반으로 정합**(H19) — 오늘의 결함이고 이 브랜치가 악화시키지 않는다

---

## 8. 테스트 계약 — 무엇을 소스로 잠그는가

> v1의 S1이 「§6이 잠근다」고 가리켰는데 §6은 롤백이었다(검토 R-G). 이 절이 그 자리다.

| 잠글 것 | 방식 | 기존 계약과의 관계 |
|---|---|---|
| **S1** 플래그 OFF = 오늘 | `resolveChatEntryGate` 전수 순회 — OFF·비로그인은 어떤 입력으로도 `proceed` 없음 | `chatEntryGate.test.ts:21`의 「무장해제」를 **지우지 않고 「OFF에서는」으로 좁힌다** |
| **S8** 로그인 사용자 불변 | `resolveDraftMode`·`resolveChatEntryGate`가 `isLoggedIn=true`면 플래그와 무관하게 같은 값 | 신규 |
| **S8** 초상 조용한 강등 금지 | `resolvePortraitOutcome`이 `allowDraft:false`에서 업로드 실패를 **throw** | 신규(§2.6) |
| **S6·S7** 플러시 | `flushDraft`가 단계별로 뒤를 부르지 않고, 초안 삭제·시트 개방을 **하지 않는다** | 신규 |
| **S9** orphan 0 | 프런트 스테이지 문자열이 서버 화이트리스트에 존재 | `clientFunnelWiring.test.ts` 확장 |
| **S11** 플래그 조합 | 프런트 ON + 서버 미확인 = 벽 유지 | 신규(§2.5) |
| **H23** | `socialAuthFlow.test.ts:222` 등 소스 문자열 계약은 **깨지면 좁힌다**(삭제 금지) | — |
