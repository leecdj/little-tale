# 2026-08-30 — 이미지 파이프라인 Phase 3 (교차 제공자 폴백)

`gemini-2.5-flash-image` 종료 예고로 시작한 4단계의 **마지막**. 편집장 결정: 폴백률과
무관하게 **무조건 짓는다**(「사고 후엔 늦다」). Phase 0·1은 `2026-08-30-image-pipeline-phase0-1.md`,
Phase 2는 `2026-08-30-asset-scripts-model-constant.md`.

## 무엇이 문제였나

PRIMARY(LITE)와 FALLBACK(FLASH)이 **같은 `GEMINI_API_KEY`**를 썼다. 그래서 막히는 것은
「모델 하나가 죽는」 클래스뿐인데, **이 제품이 실제로 겪은 장애는 그게 아니다** — 선불 지갑이
마르자 프로젝트 전체가 429였다(memory `gemini-prepay-wallet-outage`). 그때 2단 폴백은
**죽은 지갑을 한 번 더 두드릴 뿐**이다.

2026-08-30 이전의 「폴백이 자기 자신」 버그와 **모양이 같다**: 배관은 있고 실효가 0이다.
모델을 갈라 놓은 것만으로는 이 모양이 안 없어졌다.

## 한 것 — 3단은 모델이 아니라 **지갑**을 바꾼다

`_shared/imageCrossProvider.ts` 신설 → `gpt-image-1-mini`(OpenAI). 새 시크릿 0개
(`OPENAI_API_KEY`는 텍스트 함수들이 이미 쓴다). 배선은 `generate-images`(본편·표지)와
`generate-character-images`(초상) 둘 다.

지킨 규율 셋:

1. **안전 차단에는 3단을 안 태운다.** 제공사를 바꿔 가며 판정을 다시 받는 것은
   「통과할 때까지 심판을 바꾸는」 구조다(`geminiSafety.isSafetyBlockedError`의 재시도 금지
   클래스는 제공사가 바뀌어도 같다). OpenAI 쪽 모더레이션 거절도 **같은 태그**로 정규화했다 —
   안 하면 장애 로그에 섞여 원인이 「제공사 장애」로 오독된다.
2. **키가 없으면 조용히 2단까지만 돈다.** 시크릿 주입이 배포보다 늦어도 회귀 0.
3. **화면비를 새로 쓰지 않는다.** `crossProviderSizeFor`가 기존 출처(`imageGenerationConfig.ts`)를
   받아 변환한다. 여기서 규격을 직접 쓰면 다음에 화면비를 바꿀 때 폴백만 조용히 어긋난다.

## 검증 — 실제로 키를 죽이고 태웠다

`GEMINI_API_KEY`를 무효값으로 둔 `.env`로 Edge 함수를 **로컬 Deno에서 그대로 실행**하고
(프로덕션 소스 그대로, 축약 재현 아님 — W29) HTTP로 호출했다.

```
deno run --allow-net --allow-env --allow-read --env-file=<GEMINI 무효화한 env> \
  supabase/functions/generate-character-images/index.ts     # 그리고 generate-images/index.ts
curl -X POST http://localhost:8000 -H 'Content-Type: application/json' -d '<본문>'
```

| 경로 | 결과 | 로그로 확인한 단 진행 |
|---|---|---|
| 초상 (참조 0) | **HTTP 200 · 2.1MB · 26초** | lite 400 → flash 400 → `gpt-image-1-mini` 성공 |
| 본편 (참조 1) | **HTTP 200 · 1.9MB · 18초** | 〃 (`refs=1`) |
| 본편 (**참조 3**) | **HTTP 200 · 22초** | 〃 (`refs=3`) |

육안: 초상은 귀 2개·빨간 목도리·전신·중앙 정상. 본편은 **참조 초상의 캐릭터가 그대로 이어졌다**
(같은 토끼·같은 목도리) — 멀티파트 `image[]` 참조가 실제 API에서 먹는다는 증거다.
크기도 계약대로(본편 1024×1024, 초상 1024×1536).

**참조 3장은 검수 지적으로 추가했다.** 초안은 `refs=1`만 라이브로 태우고 2~3장은 목 fetch
단위테스트(순서 보존)로만 봤는데, **절대룰 #8이 가장 필요한 순간이 정확히 그 미검증 구간**이다
(Gemini 완전 사망 + 다인물 장면). 실제로 태운 결과 토끼(빨간 목도리)·여우(파란 배낭)·곰(노란 모자)
셋이 **각자 시그니처를 지킨 채 구분**됐다. 순서도 맞다(주인공이 중앙·지도를 든 쪽).

단위·배선 테스트 9종 추가(`imageCrossProvider.test.ts`). 폴백은 **정의상 평소에 안 도는 코드**라
주입 가능한 `fetch`로 평소에 태워 본다 — 전역 `fetch`에 하드바인딩된 `fetchWithTimeout.ts`를
안 쓴 이유가 이것이다.

## 실측으로 알게 된 것 둘

### ① 배경이 순백이 아니다 — RGB(246, 238, 226)

프로덕션 `GLOBAL_RULES`(「plain white background only」·「not pure white면 invalid」)를 그대로
줬는데도 크림색이 나온다. **모델 성질**이다(Gemini lite는 같은 프롬프트로 순백 3/3).

소비부를 확인하고 **감수하기로 했다**: 게임 스프라이트 컷아웃은 `uniformBg` 모드로 모서리 색을
자가판별하고 실패해도 `natFallback`으로 곱게 물러난다. `cropFullBleed`는 **본편 전용**이라
초상과 무관하다. 즉 장애 중 미관 열화지 파손이 아니다.
모델별 프롬프트 분기를 넣지 않은 이유: 어댑터가 「초상이냐 본편이냐」를 알게 되고,
**아무도 안 태우는 두 번째 프롬프트**가 생긴다.

### ② 🔴 그림은 나오는데 **캐릭터 락이 빈다**

같은 실행 로그에 `[CHARACTER_LOCK_LOST] kind=generic`. Vision 외형 추출은 여전히 Gemini
전용이라, 지갑이 죽으면 `visualAnchor.appearance`가 null이 되고 **절대룰 #8의 CHARACTER LOCK이
전 페이지 프롬프트에서 빠진다.** 책은 나오지만 얼굴이 페이지마다 달라진다 —
에러가 안 나서 사용자·계기판 어느 쪽에도 안 보인다.

**이 PR 범위 밖으로 뒀다**(다른 파일·다른 API 형태이고, 모델 선택에 Phase 1과 같은 사람 게이트가
필요하다). BACKLOG에 실측 증거와 함께 올렸다.

## 계기판

`img_ok_xprov`(본편) · `img_ok_portrait_xp`(초상) 신설. 스테이지 이름은 **역할**이지 제공사명이
아니다(W29). `docs/DASHBOARD.md` ②-0에 열과 「읽는 법」을 넣었다 —
**3단은 원가가 아니라 장애 신호로 읽는다.** 값이 더 싼데도 그렇다.

단가는 실측 `usage`에서 냈다(2026-08-30, 환율 1,450원/$ — 기존 50·97원과 같은 환산):

| 경로 | 토큰 | $ | 원 |
|---|---|---|---|
| 초상(참조 0) | text 12 + image-out 1,584 | 0.0127 | **19** |
| 본편(참조 1) | text 14 + image-in 1,536 + image-out 1,056 | 0.0123 | 18 |
| 본편(참조 3, 최악) | text 14 + image-in 4,608 + image-out 1,056 | 0.0200 | **29** |

쿼리에는 **29원(최악값)**을 넣었다 — ②-0 절 자체가 「50원을 낮게 잡았다」에서 나온 것이라,
같은 실수를 반대 방향으로 되풀이하지 않는다. 요율은 OpenAI 공시 확인
(text in $2.00 · image in $2.50 · image out $8.00 / 1M).

## 검수가 잡은 것

1. **강제캐스팅이 타입 방어를 우회하고 있었다.** `crossProviderSizeFor(…aspectRatio as "1:1")` —
   `ImageGenerationConfig.aspectRatio`가 `string`이라 캐스팅이 필요했는데, 그러면 나중에 화면비가
   늘어도 **컴파일 에러 없이 폴백만 잘못된 규격**으로 나간다. 타입을 `ImageAspectRatio` 유니온으로
   좁혀 캐스팅을 없앴다 — 좁히는 쪽이 맞는 고침이다(캐스팅을 지우려고 assert를 넣는 게 아니라).
2. **주석에 grep 가능한 숫자를 박았다.** 「텍스트 7개 함수가 쓴다」가 실측 6곳과 어긋났다.
   숫자를 지우고 grep 명령을 가리키게 했다(CLAUDE.md P1).
3. 위 «참조 3장» 실측.

## 배포 (머지 후, WORKFLOW §8.0)

`_shared/imageCrossProvider.ts` 신설이므로 **전이 의존 전부**를 봐야 한다:

```
node scripts/edge_deps.ts supabase/functions/_shared/imageCrossProvider.ts \
  supabase/functions/_shared/prompts/imageGenerationConfig.ts
supabase functions deploy generate-images --project-ref your-project-ref
supabase functions deploy generate-character-images --project-ref your-project-ref
```

`OPENAI_API_KEY`는 **이미 이 프로젝트에 있다**(2026-07-03 등록 확인) — 새 시크릿 주입 없음.
없더라도 3단이 조용히 꺼질 뿐 회귀는 0이다.

### 배포 실측 (2026-08-30)

`generate-images` **v190** · `generate-character-images` **v167** · `health-check` **v54**
(셋 다 같은 시각 갱신. `health-check`는 `imageModels.ts`를 타고 전이 의존에 들어온다.)

- **회귀 확인**: 프로덕션 `generate-character-images` 호출 → **200 · 465KB · 8.3초**,
  `appearance` 8필드 전부 채워짐(= 평상시 1단 경로와 Vision 정상). 3단은 안 돌았다.
- **계기판 쿼리 실행**: 새 ②-0을 프로덕션에서 그대로 실행 — 에러 없이 돌았고 산술도 맞다
  (본편 2장 × 29원 = 58원 · 초상 (12−3)×50 + 3×19 = 507원).

### ⚠️ 계기판의 «교차제공자» 숫자 5건은 장애가 아니다 — **2026-08-29(UTC)** 것이다

②-0이 **본편 2 · 초상 3**을 보이는데, 이건 위 로컬 검증(참조 0·1·3)이 **프로덕션
`funnel_events`에 그대로 기록된 것**이다(로컬 실행이 실제 서비스 키를 썼다).
계기판 「읽는 법」은 이 열이 0이 아니면 🔴 지갑 장애로 읽으라고 하므로 오독 위험이 있다.

🔴 **날짜 정정(검수 2026-08-30)**: 처음엔 이걸 「오늘」이라고 적었는데 **틀렸다.**
`day` 버킷은 **2026-08-29(UTC)**다 — 작업 시각이 KST 오전이라 UTC로는 전날이었다.
`funnel_events`는 UTC 일자로 끊기므로 **KST 오전 09시 이전의 일은 전날 버킷에 들어간다.**
같은 착각을 반복하지 않으려면 「오늘」이라고 쓰기 전에 `SELECT day` 를 실제로 볼 것.

그래서 좋은 소식이 하나 있다: **오늘(2026-08-30 UTC) 카운터는 0**이라 경보 임계(3)가
검증 이벤트로 소진돼 있지 않다. 다만 「검증과 실장애가 같은 UTC 날짜에 겹치면 임계가
섞인다」는 일반론은 그대로 유효하다.

**원장을 손대지 않았다.** 쿼리가 `day = 오늘(UTC)`로 잘려 있어 **날짜가 바뀌면 저절로 0**이고,
분석 원장을 「정리」하려고 쓰는 쪽이 더 위험하다.

부수 효과로 얻은 것: 이 5건이 `bumpFunnel → RPC → funnel_events → ②-0 쿼리` 배관이
**끝까지 살아 있다는 실증**이다. 새 스테이지가 조용히 버려지지 않는지(`VALID_STAGE`)까지 확인됐다.

## 경보가 실제로 울리는 것을 확인했다 (2026-08-30)

3단 폴백은 **기존 경보를 지웠다** — 전에는 Gemini 전면 실패가 `err_image`로 올라 3건째에
Slack이 울렸는데, 폴백이 조용히 성공시키면서 그 신호가 사라졌다. 제품이 안 죽는 대신
**아무도 모르게 안 죽는** 상태가 됐다. `img_ok_xprov`·`img_ok_portrait_xp`를 warning으로
승격해 그 자리를 메웠고(PR#1354·#1355·#1359), 여기서 그게 진짜 도는지 끝까지 태웠다.

| 고리 | 증거 |
|---|---|
| 3단 폴백이 실제로 돈다 | `GEMINI_API_KEY` 무효 상태에서 3장 전부 `gpt-image-1-mini` 성공 |
| 카운터가 임계에 닿는다 | 프로덕션 `funnel_events` 조회 → `img_ok_xprov = 3`(임계값과 정확히 일치) |
| 3에서 발화한다 | `shouldAlert("img_ok_xprov", 3) === true` (단위 테스트) |
| 웹훅이 살아 있고 배달된다 | 같은 URL로 직접 POST → **HTTP 200 `ok`** |
| 채널에 보였나 | 편집장 눈(경보 1건 + 뒤이어 붙인 「테스트였습니다」 메모 1건) |

⚠️ `slackAlert.ts`는 **성공·실패를 둘 다 삼킨다**(`.then(()=>undefined, ()=>undefined)`).
그래서 로그로는 도달을 알 수 없고, 이 검증이 사람 눈에 의존하는 이유가 그것이다.

### 곁가지로 얻은 기법 — **Supabase 시크릿을 읽지 않고 대조하는 법**

`supabase secrets list`가 주는 값은 **SHA-256 다이제스트**다(URL이 아니다). 그래서 값을
꺼낼 수는 없지만, **후보 값을 해싱해 비교하면 같은지 아닌지는 알 수 있다.**

```bash
printf '%s' "$CANDIDATE" | shasum -a 256          # 다이제스트와 대조
```

이걸로 이번에 실제로 답이 갈렸다. 편집장이 Slack 콘솔에서 찾아온 웹훅이 **프로덕션의 그
값과 바이트 동일**(`bbdf7030…`)임이 확인돼, 「새로 만든 웹훅이면 프로덕션 값의 유효성은
여전히 미확인」이라는 우려가 **없어졌다.** 프로덕션 시크릿을 덮어쓸 필요도 없었다.
(덮어썼다면 옛 값은 영영 못 되돌린다 — 안 해도 되는 비가역 조작을 이 대조가 막았다.)

## 남긴 구멍 (일부러)

2단이 **안전 차단**으로 실패하면 아이는 그림 없는 페이지를 보는데 `err_safety_blocked`를
세지 않는다(2026-08-30 이전부터 그랬다). 한 줄이면 닫히지만 **장애 대응 PR에서 지표 정의를
바꾸면 그 계열의 과거 해석이 깨진다** — 코드에 주석으로 남기고 BACKLOG로 분리했다.
