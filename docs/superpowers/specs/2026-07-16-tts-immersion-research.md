# TTS 몰입 품질 리서치 — 표현력 + 엔진 전환 실행가능성 (2026-07-16)

> 목적: companion 챗/책 읽어주기를 "진짜 사람이 상황·감정을 알고 몰입해서 읽어주는" 수준으로 올리기 위한 기술 조사 2건의 보존본.
> 방법: 웹 검색 + 공식 문서 확인 (기억 의존 없음). 미확인 항목은 명시 표기.
> 관련 결정 현황은 맨 아래 §결정 로그.

---

## Part 1 — 표현력 리서치 (Typecast 심화 · 대안 비교 · 연출 주석 아키텍처)

### 1. 핵심 발견

1. **현 시스템은 Typecast API 표현력의 절반도 안 쓴다.** ssfm-v30에 미사용 기능: `emotion_intensity`(0.0–2.0), **`emotion_type: "smart"`(previous_text/next_text로 앞뒤 문맥 전달 → 감정 자동 추론)**, `seed`(재현성), `target_lufs`(음량 정규화). "앞뒤 문맥은 API에 전달 안 됨"은 API 한계가 아니라 우리 구현의 한계.
2. Typecast에 **SSML·인라인 태그·자연어 스타일 프롬프트는 없다** — 문장 내 부분 강조 불가. 이것이 Typecast 몰입감의 상한.
3. 우리 구조(결정론 코퍼스 + 영구 캐시 + 1회 합성)에서는 **가격이 결정 요인이 아니다** — 한국어 품질·목소리 일관성·연출 지시 해상도가 결정 요인.
4. 업계 표준 패턴(오디오북·게임 더빙) = **LLM이 스크립트 1회 읽고 문장별 연출 주석 생성 → 사람 검수 → 합성 시 주입**. 결정론 코퍼스라 이 패턴이 가장 깔끔하게 붙는 케이스.

### 2. Typecast 전체 파라미터 명세 (`POST /v1/text-to-speech`)

출처: [공식 API 레퍼런스](https://typecast.ai/docs/api-reference/text-to-speech/text-to-speech) · [typecast-skills(api-reference.md)](https://github.com/neosapience/typecast-skills)

| 파라미터 | 값/범위 | 비고 |
|---|---|---|
| `model` | `ssfm-v30`(최신) / `ssfm-v21` | ssfm-v30 이후 모델 없음 (2026-07 확인) |
| `text` | 1–2,000자 | |
| `prompt.emotion_type` | `"preset"` \| `"smart"` | discriminated union — 동시 사용 불가 |
| — preset: `emotion_preset` | normal/happy/sad/angry/whisper/toneup/tonedown | 현재 사용 중 |
| — preset: `emotion_intensity` | **0.0–2.0 (기본 1.0)** | **미사용 — 즉시 가용한 최대 레버** |
| — smart: `previous_text`/`next_text` | 각 최대 2,000자 | **문맥 기반 자동 연기. ssfm-v30 전용. 미사용** |
| `seed` | uint32 | 재현 가능한 합성 — 씨딩·A/B에 유용 |
| `output.volume` / `audio_pitch` / `audio_tempo` | 0–200 / ±12 semitone / 0.5–2.0 | |
| `output.target_lufs` | -70~0 (volume과 상호배타) | 문장 조각 음량 통일 — 연속 재생 몰입 유지 |

**불가능한 것**: SSML(공식 철학상 미지원) · 문장 내 부분 강조/감정 전환(한 요청=한 감정) · free-form 자연어 디렉션.

**미확인**: `GET /v1/voices` 응답의 보이스별 지원 감정 필드 / 현 voice_id의 7프리셋 전부 지원 여부 / smart mode·intensity 극단값 한국어 실품질(청음 필요).

### 3. 대안 제공사 비교 (요약)

| 제공사 | 감정 지시 방식 | 한국어·아동 | 몰입 상한 평가 |
|---|---|---|---|
| Typecast ssfm-v30 (현행) | 프리셋 7 + 강도 + smart 문맥 | 한국어 네이티브, 아동 보이스 보유 | 중상 |
| ElevenLabs v3 | 인라인 태그 `[whispers]` 등 — 문장 내 위치별 연출 | 한국어 지원하나 발음 안정성 v2 우위 리뷰. **아동 보이스 정책 금지(Part 2)** | 최상(영어)/중상(한국어) |
| OpenAI gpt-4o-mini-tts | `instructions` 자연어 디렉션 | 비영어 억양 잔존 후기, 아동 보이스 없음 | 중 |
| Google Gemini TTS | 스타일 프롬프트 + 인라인 태그 | 한국어 지원, **Preview(GA 아님)** | 상 (프로덕션 리스크) |
| Supertone(수퍼톤) | voice별 style 배열(50+) | 한국어 네이티브 최상급 평판 | 중상 |
| MiniMax / Hume / Cartesia | emotion 파라미터 / acting instructions(한국어 조합 불가) / 미확인 | 실질 탈락 | — |

### 4. 연출 주석 아키텍처 (업계 패턴 → 우리 적용)

- 레퍼런스: [Deep Dubbing (arXiv 2509.15845)](https://arxiv.org/pdf/2509.15845) — LLM 자동 주석으로 오디오북 연출 지시 대량 생성 · [Alexandria audiobook](https://github.com/Finrandojin/alexandria-audiobook) — LLM 주석 + 사람 검수 + 문장별 style 태그 주입.
- 공통 구조: **주석(문맥 전체를 보는 비싼 작업, 1회)과 합성(주석을 기계 소비)의 분리.** 결정론 코퍼스면 주석이 버전 관리되는 정적 자산이 됨.
- 적용 시 공통 설계 포인트:
  1. **캐시 키에 연출 파라미터 포함** (텍스트 해시만으로는 감정 바꿔도 stale 캐시 히트) — 또는 버전 접두사 범프.
  2. 주석 = 코퍼스 옆 정적 JSON (`{emotion, intensity, tempo, ...}`), LLM 초안 → 편집장 검수 → 커밋. 런타임 LLM 0콜 유지.
  3. seed 고정 — 주석 변경분만 재합성.
  4. `target_lufs` 음량 정규화.
  5. 골든셋 청취 QA (감정별 대표 ~20문장, 4-6세 부모 귀 기준).

### 5. 추천 아키텍처 3안

- **A안 — Typecast 심화** (공수 소): 정규식 매핑 → 오프라인 LLM 1회 주석(`{preset, intensity, tempo, pitch}`)으로 교체. 리스크: 7프리셋 상한 그대로, 강도 극단값 아티팩트 청음 검증 필요.
- **B안 — smart mode 하이브리드** (공수 소–중): 서사 흐름 문장은 previous_text/next_text 주입(코퍼스 결정론이라 문맥 페어 저작 시점 확정). 캐시 키에 prev/next 해시 포함 필수. 리스크: 한국어 실품질 미검증 — 골든셋 블라인드 청음 선행.
- **C안 — 프리미엄 엔진 전환** (공수 중): 표면 분리(챗=프리미엄 전면, 책=Typecast 유지)면 음색 불일치 리스크 없음 + 어댑터 플러그형(`TtsAdapter`)이라 이식 작음. 실행가능성은 Part 2.

---

## Part 2 — 프리미엄 엔진 전환 실행가능성 (Go/No-Go)

### 판정 요약

- **ElevenLabs v3: ❌ No-Go** — **아동 목소리(아동처럼 들리는 성인 목소리 포함)가 Voice Library 정책상 금지** ([공식 헬프](https://help.elevenlabs.io/hc/en-us/articles/30183901911313)) = 하드 블로커. 추가: v3는 공식 non-realtime 포지션(레이턴시 수치 미공개, [Latency 문서](https://elevenlabs.io/docs/eleven-api/concepts/latency)), 한국어 안정성 v2 우위 리뷰([비교](https://elevenlabs-lab.com/en/post/44)), seed는 "determinism not guaranteed".
- **Supertone: ✅ 조건부 Go** — 셀프서브 가입·키 즉시([FAQ](https://docs.supertoneapi.com/en/user-guide/faq)), **$2.99/월부터 무제한 상업**, API `search-voices`에 **`age=child` 공식 필터**([문서](https://docs.supertoneapi.com/en/api-reference/endpoints/search-voices.md)), 모델 3종(sona_speech_2 최고품질 / flash / supertonic_api_3 초저지연), 300자/요청 제한, REST 구조가 현 Typecast 어댑터와 거의 동일. **남은 관문 2개: ① 한국어 child 보이스 실물 청음(Play 로그인 필요) ② 짧은 문장 레이턴시 실측(6.5s 상한 대비).** 크레딧=생성 오디오 초당 차감(Sona ≈10cr/s 역산, Predict Duration API 무료로 확정 가능).
- **Typecast 유지: ✅ Go (기준선)** — API Lite **$15/월 = 200k크레딧**이면 씨딩+월 물량 여유. ⚠️ **현 무료 키는 비상업+출처표기 — 상업 런칭 전 유료 전환 필수** (엔진 교체와 무관하게 책 읽어주기가 Typecast인 한 필요). [API 가격](https://typecast.ai/pricing/api)
- **Gemini TTS: ⏸ 보류** — 단가 최저(~$3/월 수준)나 전 모델 Preview — 상업 런칭 부적합. [가격](https://ai.google.dev/gemini-api/docs/pricing)

### 레이턴시 (짧은 문장 1건, UI 대기 상한 6.5s 대비)

| 엔진 | 수치 | 판정 |
|---|---|---|
| Typecast ssfm-v30 | 콜드 4.5~5.5s 실측(2026-07-11) | 통과(빠듯) |
| ElevenLabs v3 | 미공개, 공식 non-realtime | 보장 불가 |
| Supertone sona_speech_2 / flash / supertonic | 미공개 (supertonic "ultra-low TTFA") | 실측 필요, flash 계열 통과 가능성 높음 |

### 월 비용 추정 (씨딩 25k자 1회 + 런타임 50k자/월 가정)

| 엔진 | 월 비용 |
|---|---|
| Typecast API Lite | $15 |
| Supertone Creator~Pro | $14.99~79.99 (Supertonic 혼용 시 Creator 여유) |
| ElevenLabs Creator | $22 (탈락) |
| Gemini | ~$3 (Preview라 보류) |

### 사용자(편집장) 액션 아이템

1. **play.supertone.ai 가입**(무료 3,000크레딧) → 한국어 + child 계열 보이스 청음 → 마음에 드는 보이스 실명/voice_id 확보 → 괜찮으면 Starter($2.99) 결제 → API 키 발급·전달 (이후 토너먼트 하네스는 AI가 수행).
2. **Typecast API Lite($15/월)** — 상업 런칭 전 필수.
3. ElevenLabs 계정은 만들 필요 없음.

---

## 동화책(완성책) 읽어주기 사전 생성 — 판정

- **글로벌 사전 씨딩(챗 코퍼스 방식, 전 유저 공유): 사실상 불가.** 책 산문에 캐릭터 이름(유저 작명)이 관통해 유저마다 텍스트가 다르고(Strong은 LLM 생성이라 더더욱), 페이지 캐시가 storyId 스코프라 공유 구조 자체가 없음.
- **책 단위 사전 생성(그 책이 생긴 뒤 미리 합성): 가능 — 지금 안 하고 있을 뿐.** 레버 2개:
  1. **페르소나 선택 시점에 전 페이지 백그라운드 선합성** — 첫 페이지 재생 동안 나머지가 캐시됨. 비용 = 책·페르소나당 ~3–4k 크레딧, 1회(영구 캐시).
  2. **재생 중 다음 페이지 프리페치** — 챗 버블 `startPrefetch(idx+1)` 패턴과 동일, 최소 공수.
- 시점: **엔진 결정(토너먼트) 후** — 먼저 만들면 엔진 교체 시 재작업.

---

## 결정 로그 (2026-07-16 기준)

- child 챗 보이스 5차 교체(`tc_632a759503f3cb7b9c8a717b`, q8, 페이지 캐시 `-v2`) = **PR #216**.
- 느낌표→toneup 규칙: A/B 샘플 생성됨(`littletale-evals/voice-compare/excl-ab/`), **청음 대기**.
- 챗 코퍼스 씨딩: **엔진 결정 뒤로 보류** (이중지불 방지).
- 다음 결정 지점: 수퍼톤 child 보이스 청음 → 3파전 토너먼트(Typecast 현행/심화/수퍼톤) → 승자 챗 표면 전면 적용.
