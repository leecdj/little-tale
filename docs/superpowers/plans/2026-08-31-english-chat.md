# 영어 챗 구현 플랜 — step3 «English» = 챗·카드·게임까지 영어

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:subagent-driven-development 또는
> superpowers:executing-plans로 태스크 단위 실행. 스텝은 `- [ ]` 체크박스.

**Goal:** step3에서 English를 고르면 **아이가 듣고 읽는 모든 것**(챗 버블·질문·카드 문구·요약·
카드/챗 낭독·게임 지시문)이 영어가 된다. 버튼·aria 같은 UI 크롬은 한국어로 남는다.

**Architecture:** 챗 문장은 LLM이 아니라 `renderAuthoredTurn`(companionTemplates.ts)이 팔레트에서
**결정론 조립**한다(LLM 0콜). 그래서 이 일의 본체는 «프롬프트를 영어로»가 아니라 **저작물 번역 +
조립 경로 분기**다. 책이 이미 쓰는 `bookI18n(id, language)` 폴백 계약을 챗으로 넓힌다 — 키가 없으면
한국어로 떨어지므로 **절반만 옮긴 상태에서도 안 깨진다.**

**Tech Stack:** Deno Edge Functions(Supabase) · React 18 + TS(Vite) · node:test(`*.test.ts`) ·
vitest(`*.test.tsx`)

**편집장 결정 (2026-08-31):**
- 독자 = **한국 아이의 영어 노출**(1-A) · 경계 = **챗·카드·낭독·게임 지시문**(2-A′) · 버튼은 한국어
- **요약 팝업도 영어**로 뒤집는다(요약=A) — 근거는 아래 §요약
- flag ON은 **영어 책 24권 번역 완료 뒤**(켜기=A). 책 번역은 한국판 6테마 재저작 완료 후 별건(3-B)
- **TTS는 굽지 않는다** — 목소리 교체 예정이라 런타임 합성만 쓴다

---

## 🔴 레지스터 계약 — «native처럼, 그런데 어렵지 않게»

편집장 지시(2026-08-31): *"채팅도 native처럼 번역이지만 너무 어려우면 안 돼, 단어들이."*

이 둘은 서로 당긴다. **자가 없으면 검수마다 흔들리므로**, 이미 있는 자를 그대로 쓴다 —
**ADR-0040**(영어 어휘 상한)이 같은 문제를 책에서 이미 풀어 뒀다.

| 축 | 자 | 통과선 |
|---|---|---|
| **어렵지 않게** | `scripts/check_en_word_level.ts` — 교육부 고시 제2022-33호 초등 권장 어휘 800 | **85% 이상**(래칫: 좋아지면 올린다) |
| **그림이 말해 주는 사물** | `STORY_OBJECTS` 등재 | 삽화·카드 그림에 **실제로 그려져 있을 때만** 예외 |
| **native처럼** | 직역 금지 — 한국어 어순·조사 구조를 옮기지 않는다 | 편집장 편집판 검수 |
| **카드가 안 넘친다** | 카드 문구 렌더 폭 | P3에서 실측해 상한 확정 |

🔴 **예외는 «어려워서»가 아니라 «그림이 대신 말해 줘서» 넣는다.** 그림에 안 나오는 추상어는
아무리 흔해도 예외가 될 수 없다(ADR-0040).

🔴 **쉽게 만들다 그림을 죽이지 말 것.** 낱말을 줄이는 게 아니라 **짧은 문장을 늘린다**
(`theme-pipeline.md:88`).

## Global Constraints

- **`language !== 'en'` = 현행 byte-동일.** `liveTextGolden.test.ts`가 잰다. 한국어 경로에 한 글자도 안 닿는다.
- **플래그 뒤에 짓고 켜지 않는다.** Edge `EN_CHAT`. OFF면 en을 골라도 현행(한국어 챗).
- **josa 금지 경로.** `language==='en'`이면 `koreanJosa.ts` 호출 0건 — 가드 테스트로 강제.
- **책 번역은 이 플랜 밖.**
- 검증: `npm run verify`. 브랜치 `feat/english-chat`. main 직접 커밋·본인 머지 금지.
  브랜치에서 `functions deploy` 금지(머지 후 WORKFLOW §8.0).

## 번역 표면 (실측 2026-08-31)

| 곳 | 문자열 | 비고 |
|---|---|---|
| `companionPalette.ts` 챗 쪽 | **약 4,100** | 총 한국어 리터럴 5,318 − 책 전용 608 − 책/이미지/제목 경유 약 600 |
| `summaries`(요약) | 48 | 요약=A로 이번 범위에 들어옴 |
| `companionTemplates.ts` 인라인 조립 | 12곳 | **Q4 조력자 등장은 상시 경로**(josa 조립) |
| `gameOfferCopy.ts` | 24 | 슬롯당 한 줄 |
| `introDemo.ts` `GESTURE_CAPTION` + `GameStage` | 8 | "콕! 하면 폴짝!" · "해냈다!" |
| `companionBranchFallback.ts` / `companionWrapUp.ts` | 55 / 9 | 프런트 최후 안전망 |
| **낭독(TTS)** | **0** | `ttsLanguageForText`가 문장에서 언어 판정 — 코드 변경 없음 |
| **자유 입력** | **0** | 제거돼 있다(`StoryStudio.tsx:3741`) — 카드가 유일한 입력 |

---

# 페이즈

각 페이즈는 **목표**(무엇을·왜)와 **성공기준**(검증 가능한 완료 조건)을 먼저 못박는다.
P0~P2는 문구를 한 글자도 안 바꾼다 — 저작은 P3부터.

## P0 — 배선

**목표:** `language`가 프런트에서 챗 렌더러까지 도달한다. 지금은 챗 경로에 **0건**이라
번역물을 놓을 자리 자체가 없다.

**성공기준**
- `npm run verify` 통과
- `liveTextGolden.test.ts` 그대로 통과
- **en을 보내도 출력이 ko와 byte-동일**(테이블이 비어 있으므로) — 새 테스트로 고정

- [x] **T1** `StoryStudio.tsx`의 `story-questions`·`story-hints` fetch 바디에
      `language: storyLanguage ?? 'ko'` 추가(`storyLanguage`는 `:556`에 이미 있다)
- [x] **T2** `story-questions/index.ts` 요청 스키마에 `language` 추가(zod) →
      `AuthoredTurnInput`에 `language?: string` 추가 → `renderAuthoredTurn`까지 전달
- [x] **T3** `featureFlags.ts`에 `isEnChatEnabled()`. **Edge 한 곳에서만** flag OFF 시
      `language`를 `'ko'`로 강등한다(프런트·Edge 이중 판정 금지)
- [x] **T4** 회귀 테스트: 같은 입력에 `language: 'en'` / 없음 두 번 렌더 → 결과 동일

## P1 — 영어 조립 경로

**목표:** 렌더러가 조사 없이 영어 문장을 조립할 수 있다. 번역 테이블로는 못 덮는
**렌더러 안의 한국어 12곳**을 가른다.

**성공기준**
- `language==='en'` 렌더에서 `josa`·`kiToNikka` 호출 **0건**(스파이 테스트)
- ko 경로 byte-동일
- en 경로에 아직 한글이 남는 것은 **정상**(팔레트가 한국어 — P3이 채운다)

- [x] **T5** 인라인 12곳에 영어 빌더: `resultBubble` 2 · Q2 탐색 폴백 · Q3 목표 폴백 ·
      **Q4 조력자 등장(상시)** · Q6 목적지·폴백 · Q8 축하 폴백 · `framesRest/Farewell` · `VERB_FALLBACK`
- [x] **T6** 이름: 영어 경로는 `nameForBookLanguage(name, 'en')` 음역(책과 같은 계약).
      `{이름:호격}` 류 조사 토큰은 영어에서 호격 없이 이름만
- [x] **T7** josa 호출 0건 가드 테스트

## P2 — 챗 i18n 테이블

**목표:** 번역물이 들어갈 자리를 만든다. 키가 없으면 한국어로 떨어지므로 **빈 테이블로 머지 가능.**

**성공기준**
- 빈 `en.json`으로 `npm run verify` 통과 · 라이브 영향 0(전량 폴백)
- 팔레트를 걸어 나온 키 집합 ⊇ `en.json` 키 집합 (누락 감지 테스트)

- [x] **T8** `scripts/gen_chat_i18n.ts` — `docs/content/chat-i18n/<lang>.json` →
      `companionChatI18n.ts`. `gen_palette_i18n.ts`와 **같은 계약**(저작=JSON, 소비=생성 TS)
- [x] **T8b** 🔴 저작 JSON은 `{ "<키>": { "ko": "<그때의 한국어>", "en": "<번역>" } }`로 적는다.
      생성기가 `ko`를 지금 팔레트와 대조해 **다르면 그 줄을 버린다**(+ 목록 보고).
      경로 키가 재배열로 다른 문장을 가리키게 되는 «확신에 찬 오역»을 막는 장치다(reviewer 지적).
- [x] **T9** 키 규약: 카드류는 **기존 `id` 그대로**(전부 id를 갖고 있다).
      에피소드 버블은 **경로 키**(`family.0.mids.1.question`). 경로는 팔레트를 걸어 만든다(손으로 안 적는다)
- [x] **T10** 소비 배선: `renderAuthoredTurn`이 문자열을 쓰기 직전 `chatI18n(key, language) ?? 한국어`
- [x] **T11** 키 누락 감지 테스트

## P3 — 파일럿: 가족 한 테마

**목표:** 가족 4시드가 끝까지 영어로 돈다. 그리고 여기서 **레지스터와 용어집을 확정한다** —
이게 나머지 5테마의 입력이다. 가족을 고른 이유: 영어 책이 이미 있는 3테마 중 하나라 챗→책이
안 끊기고, `palette-i18n/en.json`에 용어(강아지=puppy · 댕댕이=Dangdang)가 이미 정해져 있다.

**성공기준**
- 가족 **4시드 × 10턴 전수 렌더에 한글 0자**
- `check_en_word_level` **≥85%**(챗 확장분)
- 카드 문구가 카드 안에서 안 넘친다 — 실측 스크린샷
- 편집장 편집판 회신 반영 완료

- [x] **T12** `translate_palette_book.ts`에 `--scope chat` 확장:
      `display`·`value`·`result`·`question`·`qFrag`·`label`·에피소드 버블·`summaries`.
      고유명=음역 / 보통명사=번역 규칙 상속
- [x] **T13** `check_en_word_level.ts`가 **챗 저작물도 읽게** 확장(입력 디렉터리 추가)
- [x] **T14** 기계 초벌 → **편집판 아티팩트**(`review-editor.html`)로 편집장 검수.
      여기서 레지스터·용어집 확정
- [x] **T15** 회신 반영 → `chat-i18n/en.json` 확정 → 생성기 실행
- [x] **T16** 카드 폭 실측(가장 긴 영어 문구 기준) → 문구 길이 상한을 계약에 등재

## P3 실행 기록 — 자를 네 개 세웠다 (2026-08-31)

가족 662줄을 옮기고 **414건(63%)을 고쳤다.** 편집장이 짚은 **세 줄**이 각각 다른 **부류**를
드러냈고, 그때마다 자를 하나씩 세웠다. 그 자들이 P4의 3,363줄에 그대로 걸린다.

| 편집장이 짚은 것 | 드러난 부류 | 세운 자 | 잡은 수 |
|---|---|---|---|
| 「졸고 있어」가 `tired` | **사건이 다르다** — 어휘 게이트는 쉬운 낱말이라 통과시킨다 | `audit_chat_en.ts` | 216 |
| Q10 작별인데 `say hi` | **그 자리가 뜻을 정한다** — 한 줄만 보면 안 보인다 | `audit_chat_context.ts` + Q10 가드 | 95+5 |
| 「Then suddenly!」·「we laughed」 | **직역·목소리** — 주어 생략, 소리말 소실 | `audit_chat_voice.ts` + 주어 가드 | 98 |

### 🔴 순서가 핵심이다 — 공정끼리 되돌린다
어휘를 먼저 맞추면 의미가 깨지고, 의미를 고치면 모양이 깨진다. 실측으로 알아낸 순서:

> **①옮긴다 → ②사건 → ③맥락 → ④목소리 → ⑤모양 → ⑥어휘 → ⑦게이트**

⑤⑥은 서로 깨뜨려서 **둘 다 녹색일 때까지 반복**한다. `en_chat_pipeline.ts`가 이 순서를 굳혔다.

### 함께 드러난 잠복 결함
- `humanForm`(`"kin"|"peer"` enum)이 번역 대상에 섞여 있었다 — 옮겼다면 초상 생성의 `=== "kin"`이 깨진다
- `obstaclePlay.echoes`가 Q6 첫 버블을 **덮어쓴다** — `result`만 고치면 화면엔 옛 문구가 남는다
- `lemma()`가 `COMPOUNDS`·`BODY_ACTIONS`를 안 봐 굴절형이 목록 밖으로 세어졌다
- ADR-0050 발행 — 사물 예외만으로는 「손뼉 짝짝」 같은 **동작 카드**를 감당하지 못했다

## P4 — 나머지 다섯 테마

**목표:** adventure · friendship · growth · magic · nature.

**성공기준:** 테마마다 전수 렌더 한글 0자 + 어휘 게이트 ≥85% + 편집장 회신 반영.

- [x] **T17~T21** 테마당 «기계 초벌 → 편집판 검수 → 확정». P3 용어집이 입력이라 뒤로 갈수록 빨라진다

## P5 — 요약·게임·프런트 잔여

**목표:** 챗 화면에서 마지막 한국어를 걷어낸다.

**성공기준:** 게임 진입~복귀 + 요약 팝업 전 경로에 한글 0자(**버튼·aria 제외**).

- [x] **T22** **요약=A 적용**: `companionBook.ts:741` `summary_ko`를 언어 인식으로 되돌린다 —
      en이면 `bookI18n`/`chatI18n` 조회 + `subKo`(한글 원본) 대신 `sub`(음역).
      ⚠️ `theme-pipeline.md:171` 언어 경계표와 `companionBook.ts:730-741` 주석을 **함께 고친다**
      (근거였던 «Byeoli이는» 조사 문제는 영어 문장에서 성립하지 않는다)
- [x] **T23** `GAME_OFFER_LINES` 24줄. 계약 유지 — 위기 되풀이 금지 · "게임"은 버튼의 말 ·
      **30자 상한은 영어 음절 기준으로 재산정**(낭독 길이가 [게임하기] 등장을 늦춘다)
- [x] **T24** `GESTURE_CAPTION` 5 + `GameStage` "해냈다!"·"준비 중…". **버튼 라벨·aria는 한국어 유지**
- [ ] **T25** `companionBranchFallback.ts`(55) · `companionWrapUp.ts`(9)

### P5 실행 기록 (2026-09-01)

**T22 요약** — `companionBook.ts`. 조회는 `bookI18n`이 아니라 **`chatI18n`**이다(요약 원문은
챗 저작 표의 `episodes.*.summaries.*` 48건). 이름은 en이면 `sub`(음역), ko면 `subKo`.
🔴 **자가 검토에서 하나 잡았다** — `bookLang`을 그대로 쓰면 플래그 OFF인데도 요약만 영어가 된다
(오늘도 «챗 한국어 · 책 영어»인 아이가 있다). `resolveChatLanguage`를 통과시켜 플래그 뒤에 두었다.

**T23 게임 한마디 24줄** — 상한은 30자를 그대로 못 쓴다(글자 수는 언어마다 소리 길이가 다르다).
한국어 평균 27자 ≈ 12음절과 같은 호흡이 영어로 45~53자라 **55자**로 다시 세웠다. 최장 53자.

**T24 게임 화면** — 🔴 **처음 보고가 틀렸다(검수 지적 2026-09-01).**
「저작할 게 없다」고 했는데 **JSX 텍스트 노드(`>글자<`)만 grep한 탓**에 삼항 안의 문자열을
통째로 놓쳤다. 실제로는 다섯 개다:
- `GameStage.tsx` — `해냈다!` / `다 모여서 친구가 됐어! 해냈어!` — **모든 게임 클리어 때** 뜬다
- `SlideGame.tsx` — `부스트!` / `씽!` — 완주 1회가 아니라 **미는 내내** 뜬다
- `GameStage.tsx` — `준비 중…`

전부 `gameStageCopy.ts` 한 곳으로 모으고 언어를 `GameStage` → 게임 컴포넌트로 흘렸다.
**한국어 유지는 버튼 라벨(`숙이기`·`점프`·`건너뛰기`)과 `aria-label`뿐**이고, 그건
「아직 안 된 것」이 아니라 「안 하기로 한 것」이라 게이트의 allowlist에 근거와 함께 적었다.

교훈은 문구가 아니라 **방법**이다 — 사람 grep을 믿지 않는다.
`gameCopyLeak.test.ts`가 주석·aria를 걷어내고 **남는 한글 전수**를 본다(red-green 증명:
`부스트!`·`씽!`를 되돌려 넣으면 잡는다). `GESTURE_CAPTION` 표는 이 리포에 없다.

**T25는 안 했다** — `companionBranchFallback.ts`(55줄)는 **네트워크 완전 실패 때만** 뜨는
최후 안전망이다(파일 머리말). 아이가 정상 경로에서 보지 않으므로 뒤로 미뤘다. 남은 일로 남긴다.

### 머지 후 배포 — **5개**(3개가 아니다)

🔴 처음에 3개로 셌다. 변경 파일 **둘만** 넣고 `edge_deps`를 돌렸기 때문이다(검수 지적).
브랜치가 만진 Edge 파일 전부를 넣으면:

```
chat-summary-titles · generate-preview-pages · generate-story-pages · story-hints · story-questions
```

`story-hints`는 `featureFlags.ts` 주석만 바뀐 경유라 동작 변화가 없지만 **뺀다는 판단을
사람이 하지 않는다** — 의존 그래프가 판정한다(절대룰 #3의 취지). 번들 스큐를 만들지 않는다.

**🔴 배선에서 함정 하나** — 프런트가 `storyLanguage`(아이가 고른 값)로 갈리면 안 된다.
`EN_CHAT`은 **Edge 시크릿**이라 프런트가 모른다 → 플래그 OFF면 서버는 한국어인데 프런트만 영어가 된다.
그래서 서버가 `chatLanguage`를 응답에 실어 보내고(ko면 필드 자체를 안 싣는다 — 한국어 응답 바이트 동일),
프런트는 `chatLanguageRef`로 **받아 쓴다**. 강등 판정은 `resolveChatLanguage` 한 곳뿐이라는 계약 유지.

## P6 — 누출 가드 + 실측

**목표:** 한글이 새는지를 사람이 아니라 기계가 본다. 이건 프록시가 아니라 **계약**이다
(있으면 곧 목표 — 한글 0자가 곧 «영어로 진행됐다»).

**성공기준**
- 6테마 × 4시드 × 10턴 **전수 렌더에 한글 0자**(버튼 제외)
- 배포 후 라이브 curl에서 en 요청이 영어 턴을 반환
- 콜드 낭독 지연 기록 남김
- **flag는 여전히 OFF**

- [ ] **T26** 한글 누출 가드 테스트(전수 렌더)
- [ ] **T27** 머지 후 WORKFLOW §8.0 배포 + 라이브 실측
- [ ] **T28** TTS 콜드 지연 실측 — 영어는 씨딩 캐시가 없어 매 턴 콜드 합성이다.
      첫 버블까지 걸린 시간을 재어 기록(목소리 교체 세션의 입력값). **굽지 않는다.**

---

## 검수 회신 반영 (reviewer 조건부 PASS → 2026-08-31)

- [x] `q1VoicePrefetch.ts`의 story-questions 호출에 `language` 배선.
      **호출부는 5곳이 아니라 7곳이었다** — `childName`으로 셌을 때 이 파일 2곳을 놓쳤다.
      `prefetchQ1GreetingVoice`는 **step2에서 돌아 언어를 아직 모른다** — 고칠 수 없어
      한계를 코드에 적었다(소리는 안 틀리고 캐시만 빗나간다).
- [x] **T6 이름 음역 구현** — 플랜에 적어 놓고 안 했었다. 한글 이름 + 토큰 조합의
      재현 테스트를 함께 달았다(기존 테스트 둘은 이 구멍을 못 보고 있었다).
- [x] `story-hints`의 `language` **제거** — producer만 있고 consumer 0(orphan).
      그 함수는 저작 팔레트를 안 쓰는 LLM 잔존 경로다. 이유를 스키마에 적었다.
- [x] `qFragFallback` 시제 비문("Should we tiptoed…?") — 런타임으로는 못 고치니
      **저작 게이트**로 막는다. 초판은 범위를 «한국어에 qFrag가 있는 카드»로 잡았는데,
      그건 **우연히** 맞은 것이라 도달성 기준(`questionSlotCardIds()`)으로 다시 세웠다.
      합성 fixture로 **레드-그린** 증명(게이트가 그린인 채로는 도는지조차 모른다).
      ⚠️ **반증 기록**: reviewer의 «value-only 660장이 사각지대» 예측은 사실이 아니었다 —
      `qf()` 호출부는 2곳(goals·advance 풀)뿐이고 실측 도달 카드는 **67장**, 전부 한국어
      qFrag를 갖는다. 범위 수정은 버그를 고친 게 아니라 **근거를 우연에서 구성으로** 바꾼 것.
- [x] 생성기 필터를 순수 함수로 분리(`scripts/chatI18nFilter.ts`) + 6케이스 유닛테스트.
      수동 실증만으로는 회귀를 못 잡는다는 재검수 지적.
- [x] 경로 키 드리프트 → **원문 스냅샷 대조**(T8b).
- [ ] **ADR** — 언어 경계 변경(2026-08-24 확정을 대체)은 P5에서 `theme-pipeline.md`
      수정과 함께 발행한다. flag ON 전에 반드시.
- [ ] 머지 후 배포 — `edge_deps` 전이 의존 **6개**:
      `chat-summary-titles · generate-preview-pages · generate-story-pages · generate-tts ·
      story-hints · story-questions`. 배포 후 curl로 «flag OFF면 language가 무시되고 ko로
      떨어진다»를 실측.

## 되돌리기

flag OFF 하나로 전 구간 현행 복귀. 저작 JSON은 **추가만** 하므로 한국어 원본은 어느
페이즈에서도 안 바뀐다.

## 이 플랜이 손대는 계약 문서

- `docs/content/theme-pipeline.md` §언어 경계 — 챗·요약이 한국어라는 표를 고친다(P5)
- `docs/decisions/` — 언어 경계 변경은 새 ADR로 남긴다(기존 2026-08-24 확정을 대체)
