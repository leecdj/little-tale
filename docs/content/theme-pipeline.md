# 테마 파이프라인 — 한 테마를 끝까지 내는 절차

> **이 문서의 성격**: 추적이 아니라 **실행 시트**다. 가족 8권을 한국어 → 그림 연출 → 영어 →
> 부록까지 끝내는 데 걸린 것들을 순서와 함께 적었다. 다음 테마는 이걸 위에서 아래로 따라간다.
>
> **어디까지 왔는지**는 `node scripts/check_theme_pipeline.ts`가 답한다 — 이 문서가 아니라.
> 문서에 진행 상태를 적으면 코드와 어긋난다(커널 유지 룰).

---

## 0. 지금 상태

```bash
node scripts/check_theme_pipeline.ts          # 테마별 남은 칸
node scripts/check_theme_pipeline.ts --strict # 반쪽인 테마가 있으면 실패
```

`--strict`는 **반쪽만** 막는다. 미착수는 결함이 아니라 «아직 안 했다»이고,
그걸 실패로 만들면 게이트가 늘 붉어서 아무도 안 본다.

🔴 **대가가 있다 — 한 테마를 여러 PR로 쪼갤 수 없다.** `--strict`가 `npm run verify`에
들어가 있어서(«머지 전 셀프체크»), 번역 1권만 커밋한 상태로는 verify가 실패한다(실측:
adventure 번역 1권 → exit 1). 즉 **2~4단계는 한 브랜치에 모아 끝내고 머지**한다.
절대룰 #9의 «한 브랜치 = 한 일»과 긴장하는데, 여기서는 «한 테마를 끝내는 것»이 한 일이다.
1단계(한국어 재저작)는 편집장 검수가 붙어 길므로 **그것만 따로** 머지해도 게이트가 안 막는다
(한국어 8/8만 서 있는 것은 미착수로 센다).

🔴 **반쪽이 왜 위험한가**: 빠진 것이 **조용하다**. 영어 부록 사전이 없는 테마는 영어를 골라도
한국어 낱말로 떨어지고(`selectAppendixWords`), 미번역 산문도 한국어로 폴백한다
(`companionBook.ts`). 어느 쪽도 화면에 «빠졌다»고 안 뜬다.

---

## 1. 한국어 재저작 — 사람의 일

`book-rewrite` 스킬 + 반려 원장 `docs/content/editor-review-ledger.md`.
편집장 검수를 통과한 뒤에 아래로 내려간다. **여기가 끝나기 전에 번역하면 두 번 번역한다.**

산출: `docs/content/book-prose-candidates/<theme>-s[0-3][AB]-<장수>p.json` 8개
(접미사를 손으로 적지 말 것 — `scripts/bookProseFiles.ts`의 `proseFileName()`이 현행 장수에서 만든다)
⚠️ 파일 이름이 규격을 벗어나면 게이트·생성기가 **못 읽는다**(`nature-s0A-v5.json`이 그랬다).

```bash
node scripts/gen_book_prose.ts                # 한국어 표 재생성
node scripts/check_book_prose.ts --all        # 저작 게이트
```

---

## 2. 그림 연출 — 조연 등재

그 테마의 책에 **주인공 말고 누가 나오는지**를 표로 만든다. 안 하면 이미지 모델이
장면마다 다른 사람을 그린다(가족에서 바둑이와 조력자가 한 마리로 합쳐졌다).

```bash
node scripts/extract_scene_extras.mjs <theme> --emit-table
```

산출 → `supabase/functions/_shared/prompts/companionSceneExtras.ts`에 등재
⚠️ 추출기는 **대사를 뺀 본문**으로 판단한다 — 그림은 대사를 안 그린다.

```bash
node scripts/check_scene_data.ts              # 조연·샷 데이터 정합
```

---

## 3. 영어 번역

```bash
node scripts/translate_book_prose.ts en <theme>     # 산문
node scripts/translate_palette_book.ts en <theme>   # 카드 조각·제목·요약
node scripts/gen_palette_i18n.ts en                 # 팔레트 표 재생성
node scripts/gen_book_prose.ts --lang en            # 영어 표 재생성
node scripts/check_en_word_level.ts                 # 어휘 게이트 (ADR-0040)
```

🔴 **다섯 줄이 한 묶음이다 — 산문만 하면 «✅ 8/8 번역»인데 제목·요약·카드 조각이 한국어로 나간다.**
2·3번째 줄(팔레트)을 빼먹는 것이 이 단계의 함정이고, 그래서 게이트가 **팔레트 칸을 따로 센다**
(2026-08-24에 이 구멍을 메웠다 — 그전엔 산문만 세서 반쪽을 ✅로 불렀다).

🔴 **어휘 상한은 교육부 초등 권장 어휘 85%**다(ADR-0040). 읽는 아이는 미국 아이가 아니라
**영어를 배우는 한국 아이**다 — 미국 다섯 살은 5,000낱말, 한국 다섯 살은 수백 낱말을 안다.

🔴 **게이트는 문법을 못 본다.** 자동 하향이 주어와 be동사를 지운 사례가 실제로 있었다
(`“Ah, our little delivery person here!”`). 줄을 기계로 고쳤으면 **사람이 읽거나 교정 판을 돌린다.**

⚠️ 쉽게 만들다 **그림을 죽이지 말 것**. 낱말을 줄이는 게 아니라 **짧은 문장을 늘린다**:
`Evening light stretched across the room.` → ~~`Evening light was in the room.`~~ →
`The sun was going down. The room turned orange.`

---

## 4. 한국어 부록 재정렬 — 사전을 새 산문에 맞춘다

재저작은 산문을 갈아 끼우지만 부록 사전(`src/lib/appendix/wordDictionary.ts`)은 옛 산문을
본다. 가만두면 «{이름}의 책에서 나온 낱말» 약속이 깨진 채 나간다 — `check_book_prose`의
`[부록 낱말(뽑힌 5)]` 경고가 그 현황판이다(v4에서 비차단이라 **조용하다**).

절차 = `scripts/appendix_word_candidates.ts` 헤더의 5단계. 모험 선례(2026-08-28):
- 죽은 고유 표제어를 그 분기 산문에 실재하는 낱말로 교체(모험: 신규 26 · 삭제 9 ·
  분기 꼬리표 재배치). 분기당 9개 이상(`wordDictionary.test.ts`)을 지킨다.
- 선택기는 해시 뽑기라 **풀을 바꾸면 뽑힘이 재편된다** — 교체 후 8경로 «뽑힌 5» 실재를
  다시 확인한다(고유 3이 전부 실재할 때까지).
- 새로 도달한 낱말은 그림을 굽는다(`gen_appendix_art.ts` 레시피 저작 →
  `wordArt.test.ts` 도달 수 래칫 갱신 — 모험에서 140→142, 네 번째 래칫).
- 머지 후 `seed_appendix_tts.ts`로 새 낱말·뜻풀이 TTS 전역 캐시 씨딩(리포트 먼저, `--run`).

🔴 **범용 낱말(쿵쾅쿵쾅·다행이야…) 소실은 여기서 못 고친다** — 풀이 6테마 공유라 산문을
고치거나 선택기가 실재를 보게 해야 한다. family도 전 경로에서 소실 중(2026-08-28 실측) —
BACKLOG 부록 전수 대조 항목의 몫이다.

---

## 5. 영어 부록 사전 — 가장 오래 걸리는 칸

⚠️ 영어 표제어는 **한국어 표제어의 id를 그대로 쓴다**(그림 재사용이 그 위에 서 있다).
그래서 4번(한국어 재정렬)이 끝나기 전에 여기 들어오면 **없는 id에 영어를 붙인다.**

```bash
node scripts/gen_appendix_en_draft.ts <theme>   # 검수표 초안
```

🔴 **초안을 그대로 커밋하지 않는다.** 기계는 규칙(운 철자·중복·목록·꼬리표)을 보지만
**그림이 그 낱말을 보여 주는지는 못 본다.** 가족에서 그렇게 셋이 틀렸다 —
주걱 그림에 `spoon`(실제로는 납작한 나무 주걱), 초인종 그림에 `bell`(실제로는 벽 버튼),
고소한에 `sweet`(고소함은 단맛이 아니다).

검수표의 그림 링크를 **한 장씩 열어 보고** 고친 뒤 `src/lib/appendix/wordDictionaryEn.ts`에 옮긴다.

낱말 고르는 기준 셋에는 **순서가 있다**:
1. **그림이 여전히 보여 주는가** — 이게 첫째다. 운을 얻으려고 그림과 다른 낱말을 붙이면
   아이가 배우는 것은 **틀린 모양**이다.
2. 교육부 초등 권장 어휘 안인가 — 밖이면 그림책 사물이거나 소리말이어야 한다.
3. 운 가족이 있는가(`rimeBank.ts`) — **철자 어미로만**. 소리로 묶는 것이 이 작업의 주된 실패다
   (`tiptoe`를 `-ow`에, `stomp`를 `-op`에, `eight`를 `-ate`에 — 세 번 걸렸다).

셋을 다 못 채우면 1·2를 지키고 운을 비운다. **한 판에 필요한 것은 다섯 중 하나뿐이다.**

```bash
node --test src/lib/appendix/rhymeCollect.test.ts    # id·분기·그림·운 전수
node --test src/lib/appendix/parentTalkEn.test.ts    # 질문 문장 전수
```

---

## 6. 속마음 질문 저작 (한국어 전용 — ADR-0061)

플래그 `VITE_BOOK_TALK` ON에서 책 뒤 3·4번째 장이다. **영어 책은 저작 대상이 아니다**
(`talkBook`이 `bookLang === "ko"`를 요구 — 영어는 옛 4슬롯 부록 그대로, 후속 과제).

산출: `src/content/talk/<theme>.ts`의 `TalkBook.items`(권당 2문항 — ① 소원 · ② 내 마음)
+ `spare`(예비: 남의 마음 · 함께, 위기 그림이 약한 권이 ②를 예비로 바꿔 쓴다).
저작 규칙 = 스펙 §3.2~§3.5(`docs/superpowers/specs/2026-10-01-book-talk-pages-design.md`),
기준형 = `MAGIC_TALK[0]`(magic s0A, 목업 v3.3 승인본).

```bash
node scripts/check_talk_content.ts   # 권별 어절·자수·따옴표·인용문 게이트 — npm run talk-content
```

🔴 **인용문(`{q}`)은 그 권 산문(`book-prose-candidates/<theme>-s[0-3][AB]-10p.json`)에
실제로 있는 줄이어야 한다** — 1번 저작(§1)이 끝난 뒤에 착수한다. 4번(한국어 부록 재정렬)과
마찬가지로 **산문이 바뀌면 인용문도 다시 맞춰야 한다**.

현재 진도(2026-10-05): **48/48권 저작 완료 · 편집장 편집판 6테마 전부 통과**. 이 단계는 닫혔다 —
남은 것은 저작이 아니라 점화다(PR #1529 머지 → `track-funnel` 배포 → 플래그 ON → 라이브 실측).
🔴 **산문을 다시 손대면 이 질문들도 다시 맞춰야 한다** — 인용문이 그 권 산문에 실제로 있는지를
게이트가 보고, 형제 분기 산문과 겹치면 **어느 권인지 판별도 깨진다**(`npm run talk-content`).

---

## 7. 검증과 배포

```bash
npm run verify        # 차단 게이트 전부(talk-content 포함)
```

**Edge 배포가 필요한 변경**: `supabase/functions/_shared/prompts/` 아래를 건드렸으면
(산문 표·팔레트·장면) `node scripts/edge_deps.ts <바뀐 파일…>`로 대상을 구하고
머지 후 WORKFLOW §8.0대로 배포·실측한다. 프런트만 바뀌었으면 배포는 자동이다.

---

## 이 절차가 왜 이 순서인가

한국어가 확정돼야 번역이 한 번으로 끝나고, 번역이 확정돼야 **부록 낱말이 정해진다** —
부록은 «이 책에서 나온 낱말»이라고 말하기 때문이다.

⚠️ 다만 지금 그 약속은 **완전히 지켜지지 않는다** — 부록 다섯 중 평균 3~4개가 실제 산문에 없다
(BACKLOG 항목). 새 테마를 할 때 4번에서 산문을 함께 보면 그 빚을 안 늘릴 수 있다.

## 🔴 언어 경계 — 어디까지가 한국어인가 (편집장 확정 2026-08-24)

> **동화책 진입이 경계다.** 예외는 제목 추천 하나.

| 화면 | 언어 | 왜 |
|---|---|---|
| 챗(질문·힌트·카드) | **한국어** | 아이가 한국어로 대화한다 |
| 미리보기 티저 | **한국어** | 아직 책에 안 들어왔다 |
| 요약(«제목 고르기» 팝업) | **한국어** | 같은 화면, 진입 전 |
| **제목 추천 3개** | **그 책의 언어** | ⚠️ 예외 — 여기서 고른 것이 그 책 **표지**가 된다 |
| 책 본문 | 그 책의 언어 | 진입 후 |
| 부록 네 장 | 그 책의 언어 | 진입 후 |

그래서 **번역할 것과 안 할 것이 갈린다**:
- 옮긴다 → 본문 산문 · 카드 조각 · **제목**
- **안 옮긴다** → 요약(`translate_palette_book.ts`가 건너뛴다) · 티저(`previewTeaserProse.ts`는 언어 인자가 없다 — 그게 맞는 상태다)

⚠️ 요약을 한국어로 두면 **이름도 한글 원본**을 써야 한다 — 음역 이름을 한국어 문장에 넣으면
`Byeoli이는`이 된다(조사가 한글이라). `companionBook.ts`가 요약에만 `subKo`를 쓰는 이유다.

## 언어를 늘릴 때

지금 열린 것은 **한국어·영어 둘**이다(편집장 확정 2026-08-24). 늘리려면 **네 곳을 함께** 고친다 —
하나라도 어긋나면 화면이 못 지킬 약속을 한다:

| 곳 | 무엇 |
|---|---|
| `src/components/StoryDetailsCard.tsx` | `LANGUAGES` — 고르는 화면 |
| `src/lib/bookTypes.ts` | `StoryLanguage` — 프런트 타입 |
| `supabase/functions/_shared/constants.ts` | `LANGUAGE_CONFIG` — Edge |
| `src/pages/HomePage.tsx` | 랜딩이 약속하는 문구 |

그리고 그 언어의 **저작**이 필요하다: 산문(3번)·팔레트·부록 사전(4번)·부록 3장 놀이.
🔴 **3장 놀이는 언어마다 다르다** — 한국어는 글자 쌓기(네모 한 칸이 한 소리),
영어는 운 모으기(영어엔 그 단위가 없다). 일본어·중국어는 음절 문자라 글자 쌓기가 그대로 될
가능성이 크지만 **재 보고 정한다.**
