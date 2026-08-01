# 힌트 카드 재시도가 호출부 한 곳에서 빠져 있었다 (2026-08-01)

PR [#766](https://github.com/leecdj/wonder-words-ai/pull/766) — 머지·배포·라이브 실측 완료.

## 무엇이 문제였나

편집장이 프로덕션에서 "그림 없는 힌트 카드"를 보고했다. 진단 결과 **데이터·파일·서빙은 전부 무결**:

| 확인 | 결과 |
|---|---|
| 팔레트 카드 id ↔ webp 대조 | 759 ↔ 759, **누락 0건** |
| 프로덕션 카드 서빙 | 표본 4종 전부 200 |
| companion 정상 경로의 id | 타입이 강제(`RenderedChoice = { …; id: string }`) |
| T3 재시도 픽스 라이브 여부 | 프로덕션 번들에 존재 |

원인은 **T3(`69f30195`)의 누락 호출부**였다. 그 커밋이 카드 그림의 일회성 로드 실패(모바일 순단)를
점증 재시도로 흡수하면서 `ChoiceCards`·`SummaryRecall` 두 곳만 받았고 **`ChatBubble`의 미니 카드가
빠졌다.** 하필 그 카드가 **스크롤백에 계속 남는 유일한 카드**라, 아이 눈에는 "내가 고른 카드만
그림이 없다"로 가장 오래 보이는 자리였다.

## 무엇을 했나

`ChatBubble.HintCardBody`를 `ChoiceCards`와 같은 규약으로 정렬 — 지연 재시도 2회(1.5s/3s),
`key={imgFails}`로 리마운트해 브라우저 재요청, 로드 전 투명(깨진 아이콘 은폐), 언마운트 시 타이머 clear.
**소진 후에만 글리프** = "절대 깨지지 않음" 계약 유지.

## 재발 방지

`cardArtRetryWiring.test.ts` — 카드 그림 렌더러 3곳이 재시도를 쓰는지 소스로 강제.
`choiceCardArt`는 id만 있으면 언제나 `image`를 돌려주므로 **재시도가 빠진 호출부는 타입도 테스트도
안 깨지고 조용히 회귀한다**(이번이 그 사례).

## 실측

`/_design`에서 없는 카드 id로 강제 실패:

| | 요청 횟수 | 결과 |
|---|---|---|
| 픽스 전 | **1회** | 즉시 영구 글리프 |
| 픽스 후 | **3회**(최초+재시도 2) | 소진 후에만 글리프 |

라이브 확인: `StoryStudio-*.js`에서 재시도 함수 호출부 **3곳**(ChoiceCards·SummaryRecall·ChatBubble).

## 곁들여 알게 된 것

`DEFAULT_CHOICE_OPTIONS`("앞으로 가볼래!")와 `companionFallbackChoices`는 **설계상 id가 없어
언제나 글리프**다. 그림 결손이 아니라 챗 턴이 폴백으로 떨어졌다는 신호다 —
그 빈도를 재는 계측(`hint_card_art_missing`)을 [#769](https://github.com/leecdj/wonder-words-ai/pull/769)에서 붙였다.
