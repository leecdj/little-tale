# 페이월 전환 UI — 블러 18p 썸네일 + 캐릭터 초상 말풍선 CTA

> **상태: merge-bound** (브랜치 `feat/paywall-conversion-ui`, PR 생성). 설계는 BACKLOG 🟡 "페이월 잠금 가시화"+"페이월 개인화" 확정 설계(2026-07-11, 편집장)를 그대로 구현 — Design 단계 재수행 없음.

## 목표 + 성공기준 (0단계)

**목표:** 결제 게이트(3장째 lock)에서 잠긴 18장을 가시화(loss aversion)하고 캐릭터가 아이를 "작가님"으로 호명해 여정 프레임으로 결제를 초대한다.
**성공기준:** 미결제 완주 화면에서 ①블러 18p 썸네일 그리드 ②캐릭터 초상(데스크톱=왼쪽 페이지, 모바일=아바타) ③말풍선 "{이름} 작가님! 우리의 남은 여정을 함께 확인해요!" ④표지 제목 노출 ⑤부모 프레임 subcopy가 데스크톱·모바일 양쪽에 렌더되고, typecheck+test 클린, 유료·무료 경로 무회귀.

## 확정 설계 (BACKLOG에서 인용)

- CTA 화면(3장째 lock): **왼쪽 = 아이가 만든 캐릭터 초상, 오른쪽 = 그 캐릭터의 말풍선 "{이름} 작가님! 우리의 남은 여정을 함께 확인해요!"**
- 잠긴 18p 블러 썸네일과 한 화면에서 결합(초대 + 잠긴 여정 가시화 상호증폭).
- +표지 제목 노출 · 지불자=부모 프레임("아이의 첫 책, 9,900원").
- ⚠️ **경계: 이 문구는 UI/페이월 레이어 전용** — 북 세계 규칙상 책 본문 페이지엔 아이 미등장, 유입 금지.

## 변경 지점

| 파일 | 변경 |
|---|---|
| `src/lib/paywallCopy.ts` (신규) | 순수 헬퍼: `paywallAuthorLabel`(폴백 "어린 작가"→"우리 작가님" 가드), `paywallParentFrame`, `lockedPageNumbers` |
| `src/lib/paywallCopy.test.ts` (신규) | node --test 유닛 |
| `src/components/PaywallGate.tsx` (신규) | `LockedPagesTeaser`(블러 그리드+오버레이 칩) + `PaywallCtaPanel`(말풍선+티저+CTA+subcopy). DESIGN.md 토큰만 |
| `src/pages/PreviewStory.tsx` | ①`paywallPortraitUrl` state(https 우선, data URL은 downscale 320px — 잠금 18페이지 중복 렌더 DOM 무게 방지) ②ImagePage 잠금 변형=초상 페이지 ③TextPage/SpreadPage 잠금 변형=PaywallCtaPanel ④props threading(childName→authorName/storyTitle/portraitUrl) |

## 영향 분석

- 게이트는 **미결제(!hasPaidDigital) 잠금 변형만** 교체 — 유료 경로·자유읽기 브랜치 무변경 (절대룰 #6).
- HTMLFlipBook은 전 페이지를 DOM에 상주시킴 → 잠금 18페이지가 동일 게이트를 중복 렌더. 초상은 https URL(브라우저 캐시 공유) 우선, data URL 폴백은 downscale로 개당 ~수십 KB.
- 말풍선 이름 = **authorName(아이/작가)**, gateChildName(주인공 우선)이 아님 — 호명 대상이 "작가님"이므로. 주인공 이름은 초상 캡션에 사용.
- 서버/Edge/스키마 무변경. sprout/strong 분기 무관(공용 UI).

## 검증

- `npm run typecheck` + `npm test` (신규 paywallCopy 테스트 포함).
- 육안: 스크린샷(데스크톱 spread·모바일) — 미결제 게이트/유료 열람 양쪽.
- 라이브 E2E는 머지·배포 후 실플레이 QA에 편입.
