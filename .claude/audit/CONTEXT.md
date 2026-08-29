# PRODUCT CONTEXT — Little Tale / Wonder Words AI

> **이 파일을 먼저 채워라. 감사 품질의 70%가 여기서 결정된다.**
> 모든 감사 커맨드가 이 파일을 `@`로 불러온다. 여기가 비어 있으면 Claude는 코드에서 추론하고 가정을 리포트에 명시한다 — 그건 차선책이다.
> 한 번 채우면 29개 감사 전부가 같은 사실 위에서 판단한다. 제품이 바뀌면 이 파일만 갱신한다.
>
> 채우는 요령: 문장을 다듬지 마라. 사실과 숫자만 적어라. 모르면 `모름`이라고 적어라. `모름`도 유효한 정보다.

> **작성 방식 (2026-07-30, 코드 자동 채움 + AI 리서치)**
> | 표기 | 뜻 | 감사가 다뤄야 할 방식 |
> |---|---|---|
> | (접두어 없음) | 코드·문서에서 직접 확인한 사실 | 근거로 써도 된다 |
> | `추정:` | 코드에서 추론 | 검증 대상으로 다뤄라 |
> | 🟡 **AI 초안** | AI가 리서치·추론으로 만든 **제안**. 사실이 아니라 **결정 대기 중인 안** | 근거로 쓰지 말고, 그 결정이 아직 안 났다는 사실 자체를 리스크로 취급하라 |
> | `모름 (사람이 채워야 함)` | 코드로도 리서치로도 알 수 없음 | "모른다"를 발견으로 리포트하라 |
>
> **숫자·상수는 코드가 진실이며 여기 값은 스냅샷이다** — 충돌 시 코드를 믿어라.

---

## 1. 제품 정의

- **한 줄 정의**: 아이가 AI와 대화하며 자기만의 동화책을 직접 만드는 서비스 (4~8세 자녀의 공동 저자 경험). 디지털 북 only, 실물책은 v2. (`docs/PRODUCT.md`)
- **North Star**: ✅ **확정 (2026-07-31, 편집장 결정 — `docs/audits/2026-07-31-north-star.md` §A·§12)**

  > # **"동화를 읽는 아이에서, 동화를 만드는 아이로."**

  **이 문장은 새로 만든 것이 아니라 이미 라이브다** — `src/pages/HomePage.tsx:214,220`. 실행 정의는 같은 파일 `:236` "아이가 직접 이야기를 만들고, 고르고, 그림책 한 권으로 완성합니다."

  **감사 시 이 문장을 판정 기준으로 쓰는 법**: `소비(읽는) ↔ 창작(만드는)` 이분에 기능을 대면 된다. 아이가 **선택·창작·결정**하면 CORE/AMPLIFIER, **보기만** 하면 DILUTER다. (예: 이야기 밖 게임 인덱스 = 소비 → DILUTER 판정이 1초에 나온다.)

  **폐기된 후보** (재론 금지 — 근거 = north-star 감사 §A-2): ~~A. 완주~~ / ~~B. 공동 저작~~ / ~~C. 재창작~~. A를 폐기한 이유는 틀려서가 아니라 **판정력이 없어서**다 — 모든 기능이 "완주에 기여한다"고 주장 가능해 아무것도 못 거른다. 완주는 North Star가 아니라 **NSM의 재료**다.
  **런칭 후 재검토 1건**: A′ "동화를 읽는 아이에서, **자기 동화를 가진** 아이로." — "가진"을 넣으면 결제·책장·공유가 NEUTRAL에서 CORE로 올라온다. 재구매·책장 전략을 세울 때 다시 본다.
- **North Star Metric**: 🟡 **AI 초안 — 확정 필요.** (North Star 문장은 확정됐으나 지표는 아직이다.)
  - **NSM = 주간 "완성·소유된 책" 수** — 정의: `payment_confirmed` **AND** 본문 전량(`STORYBOOK_PAGE_COUNT`) 생성 완료. 결제만으로 세지 않는 이유 = 돈은 받았는데 책이 안 나온 건은 North Star상 실패다.
  - ⚠️ **이 NSM은 North Star의 "만드는"을 못 센다** (north-star 감사 `NS-P0-002`). 완주와 결제만 세므로 **어른이 아이 없이 클릭해도 똑같이 오른다.** 아래 가드레일 ①이 선택이 아니라 필수인 이유다.
  - **가드레일 지표(Goodhart 방지, `CLAUDE.md` 계약 vs 프록시 규율)** — 짝으로 둘 것:
    ① **아이 고유 입력 반영 수 / 책** (챗 10턴 중 실제로 책 본문을 바꾼 선택 수). 구현 힌트 = `deriveGameStateV2`가 이미 배경·목표·동료·해결방법 4축을 뽑으므로 **폴백을 안 탄 개수**(0~4)를 세면 된다. PII 0. ⚠️ 별건으로 만들지 말고 `ANL-P0-001`(코호트) 실행 시 같은 배관에 얹는다.
    ② **환불·불만 0건 유지** (품질이 무너지면 NSM이 오르면서 신뢰가 죽는다)
  - ⚠️ **현재 계측으로는 NSM을 셀 수 없다.** `funnel_events`는 `day × stage` 집계라 "결제 AND 생성완료"의 교집합을 못 만든다. §6 지표 항목의 계측 설계를 먼저 실행해야 한다.
- **현재 단계**: Pre-launch (`CLAUDE.md`). 프로덕션 도메인은 라이브(littletale.co.kr), **Toss는 테스트 키 선배선 상태 — 라이브 키는 가맹 심사 통과 시 교체**. 스토어 앱 없음(웹 only).
- **팀 규모·구성**: 추정: 비개발자 Tech Lead 1인(문서상 "편집장"/"CEO" 단수 결정자) + AI 에이전트 협업. 정확한 인원·역할은 모름 (사람이 채워야 함).

## 2. 사용자

- **아이 연령대와 실제 분포**: 설계 대상 = **4~8세 단일 경험**(`sprout`, 질문 10문항). 레벨 분기 없음(ADR-0018 `strong` 영구 폐기).
  **실제 분포는 영구히 모름 — 그리고 그게 의도다.** 나이를 수집하지 않는 것이 만 14세 미만 법정대리인 동의 흐름을 만들지 않은 법적 근거이므로(`docs/PRODUCT.md` v2 §STT, `legalDocs.test.ts` L3 가드), "분포를 알려고 나이를 묻는" 해법은 **금지 해법**이다.
  🟡 **AI 초안 — PII 없이 연령대를 읽는 프록시**(전부 `funnel_events` day×stage 카운터로 가능, 개인 식별 0):
  ① 게임 1차 시도 성공률(4~5세 저조 / 7~8세 즉시 성공) ② TTS 낭독 사용률(미독자 = 4~6세 신호) ③ 챗 1턴당 응답 시간 버킷 ④ 자유 입력 vs 선택 버튼 비율.
  → **감사 시 주의**: "4세도 8세도 만족하는가"는 이 프록시가 붙기 전엔 **측정 불가**이며, `/audit:child-development`의 결론은 관찰·추론일 수밖에 없다.
- **결제자(부모) 프로필**: 4~8세 자녀 부모, 창의성·스토리텔링 육성 관심 (`docs/PRODUCT.md` 타겟). 실제 연령·자녀 수·소득대 = 수집 항목 0이라 **모름**.
  🟡 **AI 초안 — 페르소나 가설 3종** (`docs/PRODUCT.md`가 "3 페르소나 가설 동시 테스트"를 이미 마케팅 계획으로 적어두었으나 내용이 비어 있어 채운 안. **광고 크리에이티브 3벌의 기준이 되므로 사람 확정 필요**):
  | # | 가설 | 사는 이유 | 안 사는 이유 | 검증 방법(PII 0) |
  |---|---|---|---|---|
  | P1 **기록형** | 아이의 지금을 남기고 싶은 부모 | "이 나이의 말투가 책에 박힌다" — keepsake | 9,900원에 디지털만? 실물이 없다 | 랜딩 keepsake 카피 vs 교육 카피 A/B |
  | P2 **교육형** | 문해력·창의력 걱정하는 부모 | "고르는 게 아니라 짓는다" · PEER+CROWD | 학습 효과 증거가 없다 | FAQ "학습 효과" 문항 이탈률 |
  | P3 **달래기형** | 지금 20분이 필요한 부모 | 아이가 혼자 몰입 · 낭독 지원 | 20분 뒤 끝나면 재구매 이유가 없다 | 세션 완주율 · 재방문 |
  → 원가 구조상(무료 1인 ≈350~470원) **P3가 가장 위험하다** — 완주만 하고 안 사면 순손실이다.
- **주 사용 시간·상황**: 모름 (사람이 채워야 함) — 다만 `funnel_events`는 서버 `CURRENT_DATE`만 저장하므로 **시각(hour) 분포는 구조적으로 불가**. 알고 싶다면 스키마 변경이 선행이다. 추정: 잠자리 전(BGM·낭독·"자장가" 톤 자산 존재)이지만 근거는 자산 성격뿐.
- **디바이스 분포**: 모름 (사람이 채워야 함) — 3rd-party 애널리틱스 0건, UA 저장 0.
  추정: 모바일 우선 — `RotateHintOverlay`(가로 전환 유도)·전 게임 터치 제스처·반응형 뷰어가 근거.
  🟡 **AI 초안**: UA를 저장하지 않고도 `viewport_narrow` / `viewport_wide` 두 스테이지만 세면 PII 0으로 비율을 얻는다(개인 단위 프로필 불가 = 처리방침 문구와 충돌 없음).
- **주 시장 / 진출 예정 시장**: 한국 단일 — 통화 KRW, 카피·프롬프트 전량 한국어, 국내 사업자등록·통신판매업 신고 완료(`src/components/Footer.tsx` `BUSINESS_INFO`). `LANGUAGE_CONFIG`/`BookLanguage` 타입은 존재하나 UI 언어 선택 진입점은 확인 안 됨. 진출 예정 시장 = 모름 (사람이 채워야 함).

## 3. 핵심 여정 (실제 화면 순서대로)

`src/App.tsx` 라우트 기준:

1. `/` — HomePage (랜딩: 히어로 → 만드는 과정 → 차별점 4 → 샘플 → FAQ 9 → CTA)
2. `/story-studio/:id?` — StoryStudio (캐릭터 선택/생성 → 챗 Q1~Q10 → 중간 미니게임 → **Q4 답변 직후 티저 오퍼**)
3. `/story-studio/preview` · `/preview/:id` — PreviewStory (표지 + 무료 본문 `FREE_PREVIEW_PAGES`장, 나머지 텍스트는 백그라운드)
4. 인라인 페이월 → Toss 결제 (`create-payment-order` → `confirm-payment` / `toss-webhook`)
5. `/payment/success` · `/payment/fail`
6. 전체 책 뷰어(플립북 + PDF) + 결제 후 3문항 만족도 서베이(`PostPaySurvey`)
7. `/my-library` — 책장 · `/s/:token` — 공유 링크(`SharedStory`)

부가: `/login`·`/reset-password`·`/privacy`·`/terms`·`/play`(게임 인덱스).
비활성: `/cart`·`/book-shop`·`/goods-shop` — `ENABLE_PHYSICAL_GOODS=false`(절대룰 #1). dev 전용: `/_design`·`/game-demo`.

- **가장 중요한 순간(Aha moment)**: 추정: **Q4 답변 직후 티저 이미지 공개** — `storyConstants.ts`가 이 순간을 프리페치·오퍼 타이밍까지 설계해 둔 유일한 지점이고, 원가 문서도 "무료에서 wow 한 번(이미지 품질)"을 명시한다. 실측 근거는 없음.
- **가장 많이 이탈하는 지점**: 모름 (사람이 채워야 함) — `funnel_events` 테이블·`track-funnel` Edge는 배선됐으나 **카운터 증가가 아직 SQL로 확인되지 않았다**(BACKLOG NOW 3번). 현재 이탈 데이터 0.

## 4. 제품 구성 요소

- **스토리 테마 수와 이름**: **6개** — `adventure`(모험) · `magic`(마법) · `friendship`(우정) · `family`(가족) · `growth`(성장) · `nature`(자연). (`supabase/functions/_shared/constants.ts:108` `StoryTheme`, `THEME_CONFIG`)
- **미니게임 수와 종류**: **24 슬롯**(6테마 × 4) / **엔진 8종** — `src/lib/gameSlots.ts` `GAME_SLOTS` 배정 분포: dodge 8 · sparkle 5 · rhythm 4 · catch 2 · leaf 2 · echo 1 · lure 1 · slide 1.
  ⚠️ `src/components/games/PopGame.tsx`(+`popEngine.ts`)는 존재하나 **슬롯 배정 0건** — 코드상 미사용 엔진.
- **Story Palette / Q10 / Fly On 등 내부 용어 정의**:
  - **companion / sprout** — 현행 단일 경험 라인. `companionNative = flag && sprout`. `strong`(15문항)은 폐기됐으나 flag-OFF 롤백 경로와 코드 공유 중(절대룰 #5).
  - **Q1~Q10** — 챗 질문 10개(`SPROUT_QUESTION_COUNT`). Phase A~F로 구간화(`_shared/types.ts` `CHAT_PHASE_INFO_*`).
  - **Story Palette / 팔레트** — 테마별 전량 저작된 대사·선택지·책 산문 원장. 실체 = `_shared/prompts/companionBookProse.ts`(213KB) + `companionBook.ts` + `companionPalette.ts`(5,087줄) + 워크북(`workbooks-v6/*.xlsx`)로 왕복 편집. ⚠️ **`storybook/` 하위가 아니라 `prompts/` 직하다** — 경로 오기로 grep 0건이 "없음"으로 오독된 이력(`NS-P2-001`).
  - **choice card** — 챗 선택지 버튼의 그림 카드. `/assets/choice-cards/{option.id}.webp`. 문구와 그림이 **한 쌍**이라 카피 수정 시 그림도 재생성해야 한다.
  - **티저(teaser)** — Q4 직후 보여주는 미리보기 1장면. ADR-0023으로 **결정론 생성**(텍스트 LLM 0콜).
  - **Outline20 / STORYBOOK_PAGE_COUNT** — 완성 책 본문 장수. **이름의 «20»은 옛 규격 잔재**이고 실제 값은 `src/lib/storyConstants.ts`가 진실이다(2026-08-04 15장 전환, 10장 전환은 ADR-0047 진행 중). 질문 수와 별개.
  - **StoryBible / visualAnchor** — Vision으로 뽑은 캐릭터 외형 락. 전 페이지 이미지 프롬프트에 주입(`characterLock.ts` → `image.ts`).
  - **helpee / cast** — 페이지에 등장하는 조연. Q8부터 초상 선생성(`PORTRAIT_PREFETCH_AFTER_QUESTION`).
  - **Model C** — Freemium 구조: 질문 전부 무료 → 티저 → 표지+`FREE_PREVIEW_PAGES`페이지 무료 → 인라인 결제 → 전체 책.
  - **Fly On** — 이 리포에서 해당 용어 확인 안 됨 (템플릿 예시로 추정).
- **AI가 생성하는 것**:
  - 텍스트 **OpenAI `gpt-4o`** — `story-questions`, `story-hints`, `generate-story-pages`, `generate-preview-pages`, `chat-summary-titles`, `_shared/pipeline/storyAnalyzer.ts`, `health-check`. ⚠️ prompt caching 활성이라 모델 변경 금지(절대룰 #2).
  - 텍스트 **`gpt-5.5`** — `_shared/pipeline/beatEnricher.ts` (`ENRICHER_MODEL`, 비트→장면지시 보강).
  - ⚠️ **라이브 companion 경로는 책 1권당 텍스트 AI 0회**(ADR-0023, 2026-07-30) — 책 산문은 전량 사람 저작. 위 gpt-4o 호출부는 그 외 경로/폴백.
  - 이미지 **Google Gemini** — 실사용 `gemini-2.5-flash-image`(`CHARACTER_MODEL_PRIMARY`·`PAGE_MODEL_PRIMARY`·`FALLBACK_MODEL` 전부 동일). `gemini-3-pro-image-preview`·`gemini-3.1-flash-image-preview`는 상수만 정의·미배정(503/지연으로 제거).
  - 음성(TTS) **Typecast** — `https://api.typecast.ai/v1/text-to-speech` (`_shared/tts/typecastAdapter.ts`). 페르소나·감정 매핑 있음.
  - 음악 생성 없음 — BGM은 고정 에셋.
- **사람이 만든 것**:
  - 책·챗 **전량 저작 산문** (`companionBookProse.ts` 213KB, 48조합) + 질문·선택지 팔레트.
  - 그림 에셋: `public/assets/choice-cards/` **823장** · `scenes/` **268** · `game/` **65** · `character-art/` **20** · `covers/` **4**.
  - 고정 캐릭터 **6종** — 루니·포포·투비·코코·밀리·리리 (`src/lib/characterModels.ts`, `public/characters/`).
  - 오디오: BGM 테마당 1곡 **6곡**(+LICENSE) · SFX **8**.
  - 24개 미니게임 슬롯 설계·비트 배치, 결정론 validator·프롬프트 규칙.

## 5. 기술 스택

- **프론트엔드**: Vite 5 + React 18 + TypeScript 5.8 (SWC). 라우팅 `react-router-dom` 6, 서버 상태 `@tanstack/react-query` 5, 스타일 Tailwind 3 + shadcn/ui(Radix 다수), 애니메이션 `motion` 12 + `tailwindcss-animate`, 책 뷰어 `react-pageflip`, PDF `jspdf`+`html2canvas`, 폼 `react-hook-form`+`zod`, 드래그 `@dnd-kit`. 전역 상태 라이브러리 없음(Context + hooks).
- **백엔드 / BaaS**: Supabase — Edge Functions(Deno) **16개**: `story-questions`·`story-hints`·`generate-story-pages`·`generate-preview-pages`·`generate-images`·`generate-character-images`·`generate-tts`·`chat-summary-titles`·`create-payment-order`·`confirm-payment`·`toss-webhook`·`create-share-link`·`shared-story`·`submit-survey`·`track-funnel`·`health-check`(+`_shared`). Postgres + Storage + **Anonymous Auth** + RLS. project ref `your-project-ref`(Mumbai).
- **AI 모델과 용도**: §4 참조 (텍스트 OpenAI gpt-4o/gpt-5.5 · 이미지 Gemini 2.5 flash image · TTS Typecast).
- **결제**: **Toss Payments** (`@tosspayments/tosspayments-sdk` 2.7.1). 서버 금액 진실 = `_shared/pricing.ts` `DIGITAL_STORY_PRICE_KRW`, 주문 원장 `payment_orders`, 프런트 표시가 `src/lib/checkoutProduct.ts` — CI(`pricingSync.test.ts`)가 두 값 일치를 강제. 구독·IAP 없음.
- **호스팅·CDN**: Vercel (프런트). **Git 자동배포 OFF — 수동 deploy hook**(`vercel.json`의 `ignoreCommand`가 main 외 브랜치 빌드 차단). 보안 헤더 vercel.json에 설정. Edge Functions·Storage는 Supabase.
- **분석·모니터링**: **3rd-party 0건** — posthog/GA/gtag/amplitude/mixpanel/Sentry grep 전부 0. 자체 계측만: `funnel_events` 테이블 + `track-funnel` Edge + `src/lib/funnelClient.ts`, `tts_usage` 테이블, `health-check` Edge. ⚠️ 에러 트래킹·APM·알림 없음. 퍼널 카운터 증가는 아직 미검증(BACKLOG NOW).
- **주요 디렉터리 구조**:
  ```
  src/pages/            18개 라우트 페이지 (HomePage, StoryStudio, PreviewStory, MyLibrary, …)
  src/components/       studio/ book/ games/ ui(shadcn)/ + 공용
  src/lib/              도메인 로직 + *.test.ts (storyConstants·gameSlots·checkoutProduct·funnelClient…)
  supabase/functions/   Edge Functions 16개 + _shared/
  supabase/functions/_shared/prompts/            저작 팔레트·산문 원장 (companionPalette·companionBookProse·companionBook·questions)
  supabase/functions/_shared/prompts/storybook/  LLM 프롬프트 블록 (outlineBlock·writingRulesBlock 등) — 팔레트 아님
  supabase/functions/_shared/pipeline/            책 생성 파이프라인 (beatEnricher·storyAnalyzer·image…)
  supabase/migrations/  SQL 21개
  public/assets/        choice-cards 823 · scenes 268 · game 65 · character-art 20 · covers 4
  docs/                 PRODUCT·DESIGN·WORKFLOW·BACKLOG·DEV-LESSONS·decisions(ADR 24)·audits·history
  scripts/              워크북 왕복·카드 재생성·docs-lint 등 운영 스크립트
  ```

## 6. 비즈니스

- **현재 가격 정책**: 디지털 책 **1권 9,900원 단건**(`DIGITAL_STORY_PRICE_KRW = 9900`, `DIGITAL_STORY_PRODUCT.price = 9900`). 무료 범위 = 질문 10개 전부 + 티저 + 표지 + 본문 `FREE_PREVIEW_PAGES`페이지(값은 `storyConstants.ts`가 진실 — 2026-08-04에 4→3으로 내렸다). 구독 없음. 실물책 가격 코드 없음(v2, `ENABLE_PHYSICAL_GOODS=false`).
  - **런칭프로모 6,900원은 폐기됐다**(2026-07-31 편집장 — `docs/PRODUCT.md` 가격 항. 재론 금지). 사유 = 6,900원이면 손익분기 전환율이 **6.97%**로 오른다(9,900원은 4.66%). 코드 배선은 처음부터 0건이라 폐기가 문서 정리로 끝났다.
  - 리퍼럴 무료 1권은 계획으로 유지되나 **코드에 배선 0건** — 미구현. ⚠️ 추천 성사 쌍의 실효가 4,950원 = 실질 할인.
  - **손익분기 전환율**: 원가 실사(2026-07-30) 역산 = **4.66%** (`410 / (0.97×가격 − 812)`). `docs/PRODUCT.md`의 3.2%는 2026-07-11 값으로 실사보다 앞선다 — **두 수가 어긋나며 확정은 `/audit:ai-cost`**. 가격별: 9,900→4.66% · 14,900→3.01% · 19,900→2.22%.
- **수익 모델**: 디지털 단건 판매(1권 = 1결제). 크레딧·구독·광고 없음(광고 SDK grep 0).
- **단위 원가**: `docs/history/sprint-log/2026-07-30-cost-audit-and-savings.md` 실사(공시가·환율 1,400원 가정) — 무료 완주 **≈350~470원**(이미지 6~8장) · 유료 **≈1,500~1,700원**(+본문 16장 + 결제 수수료) · **변동 마진 ≈84%**. 변동비의 ~85%가 이미지, 텍스트는 결정론 저작으로 사실상 0. 인쇄·배송 원가 = 해당 없음(v2).
- **현재 지표**: **측정 안 함 — 실측값은 존재하지 않는다.** 가입수·활성·전환율·리텐션 D1/D7/D30·ARPU 전부 수집 코드 0. `funnel_events`가 유일한 계측이고 카운터 증가조차 미확인. 손익분기 전환율 3.2%는 `docs/PRODUCT.md`의 **계산값이지 실측이 아니다.** 숫자를 지어내지 말 것 — 없는 게 사실이다.

  🟡 **AI 초안 — 계측 설계 (실측 대신 "무엇을 심을지"를 확정)**

  *현재 심어져 있는 스테이지* (`funnel_events`, `day × stage` 집계, PII 0):
  `chat_q1`~`chat_q10` · `teaser_text_requested` · `preview_cover_requested` · `paywall_shown` · `account_created` · `payment_started` · `payment_confirmed` · `survey_{문항}_{점수}`

  *퍼널에 뚫려 있는 구멍* — 이게 없어서 "어디서 이탈하는가"에 답할 수 없다:
  | 심어야 할 스테이지 | 없으면 못 하는 판단 |
  |---|---|
  | `landing_view` | **분모가 없다.** 지금 최상단이 `chat_q1`이라 랜딩→시작 이탈이 통째로 안 보인다. 가장 큰 구멍 |
  | `studio_entered` · `character_created` | 캐릭터 만들기에서 죽는지, 챗에서 죽는지 구분 불가 |
  | `preview_reached` | `preview_cover_requested`는 **요청**이지 도달이 아니다(생성 실패·이탈이 성공으로 집계됨) |
  | `book_completed` | **NSM을 셀 수 없다**(§1). 결제했는데 책이 안 나온 건이 안 보인다 |
  | `game_started` / `game_skipped` | 24게임이 몰입인지 이탈 지점인지 판정 불가 |
  | `share_created` · `pdf_downloaded` | 결제 후 가치 실현·바이럴 0 측정 |

  *구조적 한계 (스키마를 바꾸지 않으면 못 넘는 선)* — 감사는 이걸 결함으로 다뤄야 한다:
  - `day × stage` 집계라 **코호트 추적 불가**. 오늘 `chat_q1` 한 사람이 내일 결제하면 분자·분모가 다른 날에 잡힌다. 저트래픽 pre-launch에서 일자 비율은 **편향된 추정치**지 전환율이 아니다.
  - 같은 이유로 **세그먼트(디바이스·유입경로·페르소나)별 전환 분해 불가.**
  - `bumpFunnel`은 계약상 실패를 삼킨다(본 흐름 불가침) → **200 응답이 집계 성공의 증거가 아니다.** 검증은 SQL 조회뿐.

  *판정 기준선 (외부 벤치마크 — 우리 실측 아님, 가설로만 쓸 것)*:
  - 손익분기 전환율 **3.2%** (`docs/PRODUCT.md` 계산값). 무료 1인 ≈350~470원 / 유료 마진 ≈84% 구조에서 나온 수.
  - 업계 참고: 앱 freemium 중앙값 **2.1%**, 하드 페이월 **10.7%**. 우리 Model C는 "완주 후 유료"라 하드 페이월에 가까운 위치인데 **무료 구간 원가를 우리가 부담**한다는 점이 다르다 — 즉 3.2% 미만이면 트래픽이 늘수록 손실이 커진다.
  → **감사가 써야 할 문장**: "전환율 X%"가 아니라 "전환율을 셀 수 없는 상태이며, 손익분기 3.2%를 넘는지조차 모른다".
- **경쟁 서비스**: 리포 내 기록 0건. 🟡 **AI 초안 — 2026-07 웹 리서치 기준.** (가격·기능은 조사 시점 공개 정보이며 우리가 검증한 값이 아니다.)

  | 서비스 | 무엇 | 강점 | 우리와 결정적 차이 |
  |---|---|---|---|
  | **Gemini Storybook** (Google) | 프롬프트 → 삽화 동화, **무료** | 무료 · 배포력 · 모델 최신 | 🔴 **가장 큰 위협.** "AI가 동화를 그려준다"는 이미 무료다. 우리 Moat에서 *생성 능력*은 빼야 하고, 남는 건 **아이 대화 UX + 저작 팔레트 + 캐릭터 일관성**뿐 |
  | **MoriAI** (국내, moriai.kr) | 사진 업로드 → AI 그림·이야기·음성 | 국내 유일급 직접 경쟁 · 사진 기반 개인화 | 우리는 **사진을 안 받는다**(법적 근거 = 최소 수집). 개인화 강도는 저쪽이 높고, 대신 규제 부담도 저쪽이 크다 |
  | **가르침AI동화** (국내, gstory.ai.kr) | 텍스트 입력 → 동화 | 무제한 생성 | 입력자가 **어른**. 우리는 아이가 답한다 |
  | **AI스토리교실** (국내, storyclass.ai) | 한/영 동화 제작 교육 | 학교·교육기관 채널 | B2B2C 교육 문맥. 우리는 가정 소비 |
  | **Bedtimestory.ai** (해외) | 삽화 + 음성 낭독, 구독 ≈$8.25/월(연간) | 오디오 우선 · 구독 LTV | 우리는 단건 9,900원. **LTV 구조가 불리** — 저쪽은 재구매를 설계했고 우리는 안 했다 |
  | **Wonderbly** (해외, 비-AI) | 개인화 인쇄 동화, $34.99~44.99, 누적 1,000만부+ | 실물 keepsake · 브랜드 신뢰 | 실물 = 우리 v2. 선물 시장 가격 앵커로는 **9,900원이 오히려 저가**임을 뒷받침 |
  | Childbook.AI · StoryBee · Pixloo 등 | 프롬프트/사진 → 동화 | 저가·다수 | 대부분 **어른이 프롬프트를 넣는 생성기**. "아이가 답하며 만든다"는 UX는 드물다 |

  **시장**: AI 인터랙티브 동화책 2025년 ≈$32억 → 2034년 ≈$187억 전망(CAGR ≈21.8%).
  🔴 **경쟁 관점의 결론 (감사에 넘길 가설)**: 생성 품질은 빠르게 상품화(commoditize)된다. 방어 가능한 건 ① 아이가 저자가 되는 **대화 UX** ② 사람이 저작한 48조합 **팔레트**(복제하려면 사람 시간이 든다) ③ 캐릭터 외형 락. `/audit:business-strategy`는 이 셋의 복제 난이도를 실제로 계산해야 한다.
- **우리 Moat라고 믿는 것** (`docs/PRODUCT.md` Critical 차별점 Top 5):
  1. 아이가 직접 답하는 공동 저자 경험(경쟁사는 부모/어른 대상)
  2. Vision anchor 기반 캐릭터 외형 일관성(`characterLock.ts` → `StoryBible.visualAnchor` → 이미지 프롬프트)
  3. Pixar Story Spine 5막 + 한국 명작 패턴
  4. PEER+CROWD Dialogic Reading 프레임워크
  5. TS post-processing validator — LLM 비의존 품질 강제

## 7. 제약과 원칙

- **절대 하지 않기로 한 것** (`CLAUDE.md` 절대룰 + ADR):
  - 실물책·POD·배송·굿즈 코드/UI/결제 옵션 금지 (v2, `ENABLE_PHYSICAL_GOODS=false`).
  - 자유 채팅 미제공 — 선택형 버튼 + 구조화 질문 10개.
  - **아이 음성·사진·나이 미수집** — 수집은 아이 이름 하나뿐. 이 최소성이 만 14세 미만 법정대리인 동의 흐름을 만들지 않은 법적 근거다. STT/사진/나이를 켜면 개인정보 처리방침 개정 필요(`legalDocs.test.ts`의 L3 가드가 CI에서 차단).
  - 광고 없음(광고 SDK 0건).
  - `gpt-4o` 모델 변경 금지(prompt caching). `pipeline/`·`storybook/` 임의 변경 금지. main 직접 커밋·본인 머지 금지.
- **기술적 제약**:
  - 이미지 레이트리밋(`_shared/rateLimit.ts`): 본문 `global 3000 / ip 90 / story 60`, 캐릭터 `400 / 12 / 20`. 챗 LLM `8000 / 60 / 300`, 책 LLM `1500 / 20 / 60`. ⚠️ **story당 60장 예산에 만료가 없어 장기 세션이 영구 429가 될 수 있다.**
  - 미리보기 이미지 생성 ~18~23초(설계 문서 기준). 조연 초상은 Q8부터 선생성해 직렬 대기(~36초)를 회피.
  - 이미지 모델은 preview 계열 503/타임아웃으로 stable `gemini-2.5-flash-image` 고정.
  - Edge Function은 코드 수정만으로 반영되지 않음 — `_shared` 변경 시 전이 의존 전부 재배포 필요(절대룰 #3).
  - Supabase `db push` 권한 오류로 **마이그레이션은 SQL Editor 수동 실행**(AI 자동화 불가).
  - GitHub Actions 지출 한도 소진으로 **CI 다운 상태** — 현재 유일 게이트는 로컬 `npm run verify`(BACKLOG NOW).
- **법적·정책적 제약**: 국내 사업자등록·통신판매업 신고 완료. 법정 페이지 `/terms`·`/privacy` 라이브. 웹 only — App Store/Google Play 미출시(스토어 정책 미적용). EU/해외 미출시. 결제 = Toss 테스트 키(라이브 전환 시 서버 시크릿 + 프런트 키 + 재배포를 한 번에).
- **일정**: 출시일·마일스톤 **날짜는 모름 (사람이 채워야 함)** — 리포에 날짜 기록 0건.
  🟡 **AI 초안 — 날짜 대신 "런칭 차단 조건" 8건.** 날짜는 사람만 정할 수 있지만, *무엇이 끝나야 런칭인가*는 코드에서 도출된다. 아래가 전부 닫히기 전 라이브 키 전환은 금전 사고를 부른다.
  | # | 차단 조건 | 안 닫으면 |
  |---|---|---|
  | 1 | Toss 라이브 키 전환(서버 시크릿 + 프런트 키 + 재배포를 한 창에서) | 시크릿만 넣으면 **결제 전면 402**(2026-07-31 실제 발생) |
  | 2 | 409 `already_paid` 이중과금 가드 실경로 검증 | 라이브에서 첫 발동이 곧 **실제 이중 청구** |
  | 3 | `getOrCreateInProgressStory`에 `payment_status='unpaid'` | 두 번째 책이 **공짜로 풀린다** |
  | 4 | 소유권 연속성 배치1(재구매 404 · 로그인 소실) | 재구매 고객이 **결제 자체를 못 한다** |
  | 5 | `generate-tts` 결제 검증 | 유료 음성 **무단 호출** |
  | 6 | 콘텐츠 안전성 judge 6테마 | 4~8세에게 나가는 문맥 위험 **미검증** |
  | 7 | 퍼널 카운터 SQL 확정 | 런칭해도 **아무것도 안 보인다** |
  | 8 | CI 복구(Actions 한도, 8/1 리셋) | 원격 안전망 없이 로컬 `npm run verify`가 유일 게이트 |
  → 1·2·3은 **돈**, 4는 **매출 직접 손실**, 6은 **아동 안전**. 나머지보다 앞선다.

## 8. 알려진 문제 (이미 알고 있는 것)

`docs/BACKLOG.md` NOW/NEXT + `docs/audits/` 미해결분 기준 (2026-07-30):

1. **소유권 연속성 결함 (결제)** — 재구매 고객이 결제 자체 불가(중복 이메일 → uid 변경 → `resolveOwnedStoryId` 404) · 익명 상태에서 로그인 시 결제한 책 소실 · 결제 후 미완성 책이 책장 어느 탭에도 없음. 진실 = `docs/audits/2026-07-30-payment-account-flow.md`.
2. **무료 해제 구멍** — `getOrCreateInProgressStory`에 `payment_status='unpaid'` 미지정 → 결제한 책이 덮어써진 뒤 409 `already_paid`가 잠금을 풀어 두 번째 책이 공짜가 될 수 있음.
3. **계측 공백** — `funnel_events` 배선·배포는 됐으나 카운터가 실제로 증가하는지 SQL 미확인. `bumpFunnel`은 계약상 실패를 삼키므로 200 응답이 성공 증거가 아니다.
4. **`generate-tts` 결제 검증 0건** — `verify_jwt=false` + payment 체크 없음 = 유료 음성 무단 호출 가능.
5. **in-progress row 공유 결함 + UNIQUE 레이스** — 여러 로컬 이야기가 한 DB row를 가리켜 A 삭제 시 B 소멸(ADR-0012 §2의 근본 원인).
6. **콘텐츠 안전성 judge 미실행** — 키워드 스캔은 통과, 문맥 위험(모방·낙하·섭취·낯선 사람 등) 미검증. 6테마 × 8경로 ≈480턴 잔여.
7. **기본 버튼 대비 3.0:1** — `--primary` 위 순백 전경. 16px semibold는 AA 4.5:1 필요. 개별 화면만 우회 해소, 토큰 미수정.
8. **이중과금 가드 미발동 검증** — 409 `already_paid`가 라이브에서 한 번도 발동한 적 없어 실경로 미검증. 라이브 키 전환 전 필수.
9. **미사용 엔진** — `PopGame`/`popEngine`이 24슬롯 어디에도 배정 안 됨.
10. **`strong` 레거시 잔존** — 제품에선 폐기(ADR-0018)됐으나 companion flag-OFF 롤백 경로와 코드 공유 중이라 삭제 불가.

## 9. 이번 분기의 목표

분기 목표를 명시한 문서는 **없다 (사람이 채워야 함)**. `docs/BACKLOG.md` NOW 3건이 현재 주간 우선순위다.

🟡 **AI 초안 — 이번 분기 목표 1개 + KR 3개.** (BACKLOG NOW/NEXT·감사 미해결분·원가 구조에서 도출. **목표를 두 개 이상 두면 감사 결과의 우선순위가 갈라지므로 하나로 좁혔다.**)

> **목표: 돈이 안전하게 도는 상태로 런칭하고, 전환 퍼널의 첫 실측 데이터를 얻는다.**
> 지금 이 제품이 모르는 것 중 가장 비싼 것은 "품질이 좋은가"가 아니라 **"완주한 사람이 사는가"** 이고, 그건 켜 봐야만 알 수 있다.

| KR | 완료 조건 (검증 가능) | 왜 이것인가 |
|---|---|---|
| **KR1 — 결제 사고 0** | 위 §7 런칭 차단 조건 1~5 전부 닫힘 + 라이브 결제 1건 왕복 실측 | 이중 청구·무료 해제·재구매 404는 **전부 돈이 새는 방향**이다. 런칭 후 발견하면 환불 + 신뢰 손실 |
| **KR2 — 퍼널이 보인다** | `landing_view`·`preview_reached`·`book_completed` 3종 추가 + SQL로 7일 연속 증가 확인 | 지금은 이탈 지점도 전환율도 **0 데이터**. 이걸 못 얻으면 다음 분기 의사결정이 전부 취향 싸움이 된다 |
| **KR3 — 아이 안전 검증 완료** | 콘텐츠 안전성 judge 6테마 리포트 6건 | 4~8세 대상 + AI 생성물. 사고가 나면 되돌릴 수 없는 유일한 축 |

**의도적으로 이번 분기에 넣지 않은 것** (넣자는 제안이 오면 이 근거로 거절):
품질 고도화(프롬프트 최적화·UI 전면 개편) · 리텐션/재구매 설계 · 해외/다국어 · 실물책 v2 · `strong` 잔재 정리.
이유 = **전환 데이터가 0인 상태에서 품질에 투자하면, 무엇이 좋아졌는지 판정할 분모가 없다.**

---

## 부록 A. 감사 실행 시 참고 문서

| 문서 | 용도 |
|---|---|
| `.claude/audit/refs/privacy-regulation-2026.md` | 아동 개인정보 규제 (COPPA/GDPR/PIPA/AI기본법) |
| `.claude/audit/refs/appstore-policy-2026.md` | App Store·Google Play 키즈/AI/구독 정책 |
| `.claude/audit/refs/ai-quality-safety-2026.md` | LLM 품질평가 방법론 + 아동 콘텐츠 안전 |

> 이 참고 문서들은 **2026년 7월 기준**이다. 규제와 스토어 정책은 자주 바뀐다.
> 3개월 이상 지났다면 해당 감사 실행 시 WebSearch로 변경 여부를 먼저 확인하고, 바뀐 내용은 참고 문서에 반영하라.

## 부록 B. 리포 내 권위 문서 (감사 시 먼저 읽을 것)

| 문서 | 권위 범위 |
|---|---|
| `CLAUDE.md` | 작업 계약·절대룰 9개·라우팅 |
| `docs/PRODUCT.md` | 타겟·차별점·가격 정책·Freemium 흐름 |
| `docs/BACKLOG.md` | 현행 남은 일 (NOW/NEXT/LATER/DEFER) |
| `docs/DESIGN.md` | UI 토큰 단일 소스 (하드코딩 hex/폰트 금지) |
| `docs/WORKFLOW.md` | lane 판단·§8 배포 절차 |
| `docs/DEV-LESSONS.md` | 반복 사고 예방·반증/기각 원장(재론 금지 목록) |
| `docs/decisions/` | ADR 24건 — one-way 결정 |
| `docs/audits/` | 기존 감사 10건 (experience·production·security·marketing·backlog·ai-workflow·payment-flow) |
| 코드 | 구조·현재 동작·상수값의 진실. 문서와 충돌 시 코드가 이긴다 |
