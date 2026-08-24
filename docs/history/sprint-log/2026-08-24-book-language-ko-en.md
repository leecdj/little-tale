# 2026-08-24 — 동화책 언어를 한국어·영어 둘로 닫았다 (신뢰)

PR [#1276](https://github.com/leecdj/wonder-words-ai/pull/1276) 머지. BACKLOG "[신뢰] 랜딩의 '5개 언어' 약속을 실물에 맞춘다"를 닫는다.

**결정 ⒜(문구를 내린다)보다 넓게 갔다.** 그 항목은 랜딩 문구 3곳만 보고 있었는데,
문구만 내리면 **선택기는 여전히 다섯을 내민다** — 부모가 고를 수 있는데 결과가 한국어로
오는 쪽이 광고 문구보다 더 나쁜 어긋남이다. 그래서 고르는 자리부터 닫았다:
`StoryDetailsCard.LANGUAGES`(선택기) · `bookTypes.StoryLanguage`(타입) ·
`_shared/constants.LANGUAGE_CONFIG`(Edge) · `HomePage`(랜딩 배지·3단계) ·
`AdminDashboard`(언어 필터).

**근거는 실물 데이터다.** 프로덕션 `stories` 언어별 = ko 19(유료 2) · en 1(유료 0) ·
**ja/zh/es는 한 권도 생성된 적 없다.** 없앤 것이 아니라 **한 번도 쓰인 적 없는 약속**을
거둔 것이다.

**검증**: 브라우저 DOM 실측 — 3단계 화면의 언어 버튼이 정확히
`["🇰🇷한국어","🇺🇸English"]` 둘, 페이지 전체에 `日本語`·`中文`·`Español` 문자열 0건.
랜딩 배지 "한국어·영어" 렌더 확인. `npm run verify` EXIT=0.

⚠️ **수요 계측이 이 세 언어에 대해 눈이 멀었다** — 안 보여 주면 안 고르고, 안 골라서 0이 된다.
다시 열 근거는 "데이터가 0이다"가 아니라 **외부 신호**여야 한다(`adminDashboard.ts` 주석에 기록).

⚠️ **타입은 강제 지점이 아니다.** `StoryLanguage` narrowing이 typecheck를 통과한 것은 안전해서가
아니라 실제 언어 데이터플로우가 `string`으로만 흐르기 때문이다(검수 지적). 런타임 강제는
`LANGUAGES` 배열과 `LANGUAGE_CONFIG` 키 둘뿐이고, 옛 세션이 `localStorage`에 들고 있던
`language:'ja'`는 선택기를 거치지 않고 Edge까지 흘러가 **조용히 ko로 폴백**한다(기존 동작).
