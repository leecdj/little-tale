# 2026-08-02 — 이어하기가 복원 대신 재생성하던 3건 (fix)

PR #799·#800·#801 (머지 대기). 편집장 실플레이 보고 — "이어하기 첫 턴만 힌트에 그림이 없고
저작 카드도 아니다. 그런데 **그 다음 턴부터는 그림이 나온다.** 그리고 왼쪽이 우리 캐릭터가 아니라 이모지다."

그 "다음 턴부터 정상"이 진단을 갈랐다 — 파이프라인은 멀쩡하고 **복원 경로만** 다른 것을 만들고 있었다.

- **#799 아바타** — 아바타 소비부는 `customCharacter.avatarImageUrl` 하나만 읽는데, `saveProgress`의
  갱신 분기가 `customCharacter`를 안 써서 그 필드는 최초 저장(자동저장 첫 발화 = Q1 답변 +1초) 때
  한 번만 기록된다. 초상 생성(생성→Vision→Storage 업로드)은 그보다 한참 뒤라 **영구히 빈 채로 굳었다.**
  DB 경로는 아예 불가능 — `character_data`는 `toEdgeCharacterPayload` 산출물(LLM 페이로드)이다.
  반면 `storyBible.visualAnchor.selectedImageUrl`은 매 저장마다 갱신되고 복원도 이미 하고 있었다:
  **초상은 이미 저장돼 있었고 읽는 쪽이 없었을 뿐이다.** → `resolveCharacterPortraitUrl` 폴백 + 갱신 분기 봉합.
- **#800 선택 카드** — 저장본에 카드가 없어 복원이 `prefetchBranchHints`를 인라인 hints 없이 부르고,
  비상 폴백 `companionFallbackChoices`로 낙하한다. 그 카드는 10개 역할 중 9개가 팔레트 `id`를 못 가져
  `choiceCardArt`가 글리프를 준다 = **그림 소멸.** 카드를 질문 메시지(`Message.choices`)에 매달아
  스키마 변경 0으로 로컬·DB 양쪽 이어하기를 동시에 덮었다.
- **#801 중복 답변** — 복원 판정이 "이미 답한 질문인가"를 안 봤다. 도달 가능한 상태를 전수로 따지니
  **Q4 티저 오퍼 하나**였다(답변 기록 후 `setIsLoading(false)` + return → 자동저장이 그 상태를 기록).
  답변 수가 아니라 "질문 뒤에 아이 메시지가 있는가"로 판정하도록 바꿨다.

검증: 세 브랜치 각각 `npm run verify` 3/3 GREEN, 순수 테스트 14종 추가(모두 RED 확인 후 구현).
라이브 계측은 `hint_card_art_missing`(2026-08-01 신설) — 이어하기 세션에서 이 이벤트가 떨어져야 성공.

💡 보너스 발견(미수정): `branchHintType` state는 setter만 있고 **읽는 곳이 0건**이다(write-only).
