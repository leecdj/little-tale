# ③-A 잔여 3건 — 게이트 스위치 삭제·결제 fail-closed·주석 정합 (2026-08-03)

책장 영속성 감사 ③-A의 마지막 코드 조각. 착수 전 설계검토(design-reviewer)를 돌렸고,
**그 결과가 원안의 판단 2개와 BACKLOG NEXT 항목 1개를 반증**해 범위가 바뀌었다.

## 반증된 것 (이게 이 배치의 핵심)

**⑴ "게이트 플래그 제거 = 롤백 창 소멸"은 틀렸다.**
`isChatLoginGateEnabled()`는 이미 `return true` 하드코딩이고 환경변수를 안 읽는다(PR#833).
남아 있던 건 항상 `true`가 흐르는 죽은 인자 — 삭제는 **런타임 변화 0의 two-way door**였다.

**⑵ `isAnonymous` 분기는 "제거"가 아니라 "fail-closed 교체"가 맞다.**
`useAuth.ts:30`의 `isAnonymous`는 `!!user?.is_anonymous`라 **user가 null이면 false**다.
즉 옛 판정 `isAnonymous ? "account" : "checkout"`은 익명만 잡고 **무세션 방문자를 checkout으로
통과**시키고 있었다 — 그 파일 주석이 "이 분기가 유일한 방어"라 적어 둔 자리에 처음부터 구멍이
있었다. `/preview/:id`에 로그인 가드가 없고, Edge의 `is_anonymous` 검사는 `claim-story` 하나뿐이라
백엔드도 안 막는다(오늘은 `create-payment-order` 401이 우연히 막고 있을 뿐).

⚠️ **도달 경로에 대한 정정(브라우저 실측 2026-08-03)**: 설계검토와 이 문서 초안은 "공유 링크·
북마크로 직행"을 도달 경로로 적었으나, 실측에서 무세션 방문자의 `/preview/:id`는 **책장으로
리다이렉트됐다**(RLS상 남의 row를 못 읽으므로 렌더 자체가 안 된다). 다만 쓴 id가 존재하지 않는
uuid라 "무세션이라 못 읽은 것"과 "row가 없어서 못 읽은 것"을 **구분하지 못했다** — 신규 진입
경로의 도달 가능성은 **미해결**로 둔다.
확실히 남는 도달 경로는 **이미 렌더된 페이지에서 세션이 만료된 뒤 결제 CTA를 누르는 창**이다
(그 상태에서 `isAnonymous=false`·`isLoggedIn=false` → 옛 판정은 checkout). 즉 이 수정의 값어치는
"흔한 경로를 막았다"가 아니라 **"판정 함수가 모르는 상태를 통과시키지 않게 됐다"**이다.

**⑶ BACKLOG NEXT "in-progress row 공유·UNIQUE 레이스"의 전제가 낡았다.**
근거로 적힌 `getOrCreateInProgressStory`는 없어졌고 `createInProgressStory`가 조회 없이 항상
INSERT한다 — **다중 in-progress row가 이제 의도된 정상 상태**(한 기록=한 row, 테스트로 잠김).
여기에 UNIQUE를 붙이면 두 번째 이야기 INSERT가 23505 → `null` 반환 → `dbStoryIdRef` 영구 null
→ **화면은 정상인데 자동저장 전량 no-op**. 편집장 판정으로 **UNIQUE 기각**, 항목은 "멀티탭 빈
초안 row"(30일 purge가 치우는 무해한 쓰레기, S)로 재정의.

## 한 것 (커밋 4개)

1. **A — 게이트 스위치 삭제**(런타임 변화 0). `isChatLoginGateEnabled` + `gateEnabled` 인자 제거.
   테스트 계약 2건을 **대체**: 상수 확인·OFF 분기 고정 → "어떤 입력으로도 비로그인이 통과 못
   한다" 전수 + "판정이 env를 안 읽는다". 옛 계약을 살려 두면 끄는 경로를 되살리는 부작용.
2. **B(축소) — 결제 fail-closed**. `wait → account → login → checkout` 네 갈래.
   ⚠️ `account`가 `login`보다 먼저다 — 익명은 `isLoggedIn=false`라 순서를 뒤집으면 레거시 익명이
   `claim-story` 승계를 잃는다. 무세션은 `/login?returnTo=/preview/:id`로.
3. **C — 주석 6곳 정합**(코드 무변경). 이 중 3건은 주석과 함께 코드를 지우면 동작이 바뀌는
   자리라 **이유만** 갱신: TopNav 로그아웃 리로드(익명 재생성 → React 상태 리셋)·waitForValue와
   MyLibrary 8초 대기(적재 주체가 바뀌었을 뿐 여전히 비동기 2왕복). `CHILD_PROFILE_KEY`엔
   리네임 금지 근거를 박았다(키 마이그레이션 코드 없음 → 바꾸면 기존 사용자 책장이 빈다).
4. **문서** — BACKLOG ③-A를 "사람 SQL 1회"로 축소·NEXT UNIQUE 항목 재정의·③-B에 이관 4건 명시,
   감사 §F-③A 3·4번 종결, PLAYTEST-QUEUE에 SQL 항목 신설(토글보다 **먼저**).

## ③-B로 이관한 4건 (익명 계정이 0이 된 뒤에만 안전)

⑴ 결제 시트 `account` 단계 UI 제거 ⑵ `claim-story` 배포 처분(호출부 0 → orphan)
⑶ `account_created` 퍼널 단계 대체(발화 2→1, 테스트 고치기 **전에** 대체 정할 것)
⑷ ADR-0026 §2 이메일 1필드의 새 자리(카카오 OFF라 해당자 0 — `⏳카카오` 커플링)

## 브라우저 실측 (로컬 dev 8090, 세션 없는 격리 컨텍스트)

| 확인 | 결과 |
|---|---|
| 비로그인 방문자가 세션을 갖는가 (③-A 확인법 후반) | ✅ `localStorage` **완전히 비어 있음** — 익명 세션 0 |
| 게이트가 전과 같이 동작하는가 (커밋 A "런타임 변화 0") | ✅ `/story-studio/new` → `/login?returnTo=%2Fstory-studio%2Fnew` |
| 무세션이 미리보기에서 결제에 닿는가 | ✅ `/preview/<모르는 id>` → `/my-library` 리다이렉트(결제 표면 노출 0) |
| 무세션 결제 CTA → `/login` (커밋 B 본체) | ❌ **미실측** — 위 리다이렉트 때문에 CTA까지 도달을 못 만들었다 |

## 남은 위험

- 레거시 익명 세션 잔존 수 **미측정**. 대시보드 토글이 기존 세션을 죽이는지도 미검증 —
  확실한 수단은 ③-B의 `auth.users` 삭제(CASCADE)뿐. 그래서 SQL이 토글보다 먼저다.
- `/my-library`에 로그인 가드가 없어 비로그인 착지 시 스피너 8초 후 빈 상태(검토 경고 10).
  이번 범위 밖 — 관측되면 별건.

PR: [#850](https://github.com/leecdj/wonder-words-ai/pull/850)
