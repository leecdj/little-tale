# 설계: 4-기둥 — "내가 만든 동화" (Enforcement + 작가성)

- **날짜**: 2026-06-08
- **브랜치**: `docs/three-pillar-enforcement-design`
- **상태**: 설계 승인 대기 (이 문서 검수 후 writing-plans로 전환)
- **북극성**: 결과물이 "AI가 만들어준 동화"가 아니라 **"내가 만든 동화"** — 아이가 캐릭터를 직접 설정하고 이야기를 직접 만들어가는 능동적 공동저자 경험. 유료이므로 무료 경쟁사(Gemini Storybook) 이상을 줘야 한다.

---

## 0. 배경 & 문제 정의

`wonder-words-ai`는 Sprint 1+2를 거치며 풍부한 pipeline 머신(characterLock, sideCharacterRegistry, pageWriter + 5 validator, storyAnalyzer, outlineComposer, 명작 패턴/리듬 데이터, 12 storybook helper block)을 구축했다. 그러나 코드 전체를 재검증한 결과, **공통 실패 패턴**이 드러났다:

> **머신은 다 지어졌는데, 마지막 "주입 / 강제(enforcement)" 단계가 누락되어 있다.** 시스템이 측정·검출만 하고 행동하지 않는다.

세 가지 품질 영역(기둥 ①②③)에서 이 패턴이 반복된다. 여기에 경쟁사를 압도할 **작가성·참여 공격축(기둥 ④)**을 더한다.

### 재검증으로 확인된 문서-코드 불일치 (🚩 신뢰 이슈)
- CLAUDE.md는 Sprint 3.1 `imageComposer.ts` "✅ 완료", 3.2 `IMAGE_GEN_CONCURRENCY 3→5` "✅"로 기록하지만 **둘 다 실제 코드에 없다** (파일 부재 / 값은 여전히 `3`, [PreviewStory.tsx:161](../../../src/pages/PreviewStory.tsx#L161)).
- Known Bugs C1(`~봐` 복붙)·C2(`이야`→`이야기`)·C5(phase 급전환)는 **이미 prompt에 방어 룰이 들어가 있다** — "미해결"로 적힌 목록이 stale.
- **모순된 outline 2개**(`SPROUT_SPREADS`/`STRONG_SPREADS` ↔ `outline20`)가 같은 프롬프트에 동시 주입 — 절정 위치 충돌(기둥 ② C2.0에서 해소).
- **죽은 코드**: `sideCharacterRegistry.ts`, `koreanMasterworkPatterns.ts`, `koreanRhythm.ts` import 0건 (각각 기둥 ③·② 작업에서 배선 또는 삭제).
- **EMOTION 모순**: 매트릭스에서 제거됐으나 `getQuestionPatternRules`에 감정 도입어 잔존(기둥 ① C1.4에서 제거).
- 이 문서 작업과 함께 CLAUDE.md를 정정한다.

---

## 1. 기둥 ① — 몰입 흐름 (Immersion Flow)

### 현황 (코드 근거)
대화 흐름 자체는 의외로 견고하다. intent 로테이션, phase 경계, 답변→narrative 변환 룰, C1/C2 방어가 모두 prompt에 존재한다. 단 **3곳**이 몰입을 깬다.

1. **하드코딩 칭찬이 최대 적**: 모든 아이 답변에 무조건 `showPraise: true`가 붙어 매번 동일한 "멋진 답변이야! 🎉"가 표시된다 ([StoryStudio.tsx:1016](../../../src/pages/StoryStudio.tsx#L1016), [ChatBubble.tsx:63-67](../../../src/components/ChatBubble.tsx#L63)). 아이가 무엇을 답하든 똑같은 기계적 칭찬 → "정답 주는 선생님" 포지션. 정확히 우리가 피하려는 것.
2. **힌트 주인공 이름 노출 방어 없음**: 캐릭터 이름이 힌트 프롬프트에 전달되지만, 힌트에 이름이 들어가지 말라는 명시 룰이 없다.
3. **중복 힌트가 의미기반(LLM 의존)**: 이전 "답변"만 중복 체크에 넣고, 이전에 보여준 "힌트 텍스트"는 누락.

### 설계 결정 (확정)
**서사가 칭찬을 대체한다.** 다음 AI 질문의 첫 문장(Expand)이 이미 아이 답변을 이야기로 짜넣어 인정 기능을 수행한다 ("별이가 다리를 건너니 반짝이는 연못이 나타났어. 어디로 갈까?"). 하드코딩 칭찬은 이걸 덮어쓰는 군더더기 → 제거한다.

### 변경 사항
- **C1.1** 일반 칭찬 제거: `StoryStudio.tsx`에서 `showPraise: true` 부여 중단, `ChatBubble.tsx` 칭찬 블록 제거. 답변 말풍선이 단독으로 서고, 다음 질문 Expand가 인정을 수행.
  - 로딩 공백(다음 질문 latency 동안 긍정 신호 부재) 보완: 글자 없는 미세 시각 효과(✨ scale-in)만 유지.
- **C1.2** 힌트 안전 룰 (story-hints 정적 base에 소규모 추가 + 싼 post-check):
  - 주인공 이름이 힌트에 등장 금지. 등장 시 strip 또는 재생성.
  - 중복 방지 대상에 "이전에 보여준 힌트 텍스트"를 포함.

### 추가 결함 (전문가 비평) — 질문 흐름 창작 품질
질문 흐름 자체는 매우 강하나(답변→narrative 변환·PEER+CROWD·phase 매핑 = 최고급), 3곳이 "세계를 짓는 몰입"을 약화시킨다.
- **C1.3 인과 사슬(world-state digest)**: 현재 매 턴이 "직전 1-2단어"만 참조 → Phase D 갈등이 아이가 앞서 만든 것과 무관하게 테마 템플릿(`getPhaseDConflictThemeLine`)으로 generic 주입됨. **세션 진행 중 3-5줄 world-state digest**(주인공 목표·아이가 만든 사물/동행·현재 장소)를 매 턴 재계산해 user supplement로 전달, "Phase D 장애물은 아이가 지금까지 아낀 것을 위협해야 함" 지시. (기둥 ② 약속 레지스트리와 동일 데이터 — 일관 설계.)
- **C1.4 EMOTION 모순 제거**: 매트릭스에서 EMOTION 제거했으나 `getQuestionPatternRules`에 "어떤 기분이야?"·"그 순간 어떤 마음이?" 도입어가 **권장**으로 잔존 → Q9·Q10 감정질문 회귀 원인. 해당 2줄 삭제(정적 base의 인텐트 원칙과 정합).
- **C1.5 단조 방지 강화**: "어떤 ~일까? 3번+ 금지"는 단일 호출에서 카운트 불가(미강제). 세션에서 이미 쓴 도입어 유형 목록을 전달해 "이 목록의 도입어 재사용 금지" 배제 리스트로 전환.

### 비범위 (Out of scope)
- C1/C2/C5(기존 known bugs) 재엔지니어링 (이미 방어됨 — 런타임 재현 시 별도 진단). ※ C1.3-C1.5는 별개의 신규 개선.

---

## 2. 기둥 ② — 명작급 글귀 (Masterwork Prose)

### 현황 (코드 근거)
품질 인프라가 전부 **"극장(theater)"** — 측정하되 행동하지 않는다.

1. **품질 게이트가 허상**: `validatePages()`가 페이지별 점수를 매기지만, 60점 미만이어도 로그만 찍고 그대로 출고. 재생성 0 ([generate-story-pages/index.ts:168-183](../../../supabase/functions/generate-story-pages/index.ts#L168)). 40점 페이지가 책에 들어간다.
2. **5개 post-processor는 탐지기일 뿐**: 이름은 `quoteInjector`/`soundWordEnricher`인데 실제론 검출+제안만 하고 `return storyText`(원문 그대로). 실제 enrichment는 "Sprint 2.5 후속"으로 방치.
3. **존댓말/반말 일관성 검사 0**: 3페이지 존댓말→15페이지 반말이어도 안 잡힘.
4. **복붙 금지 미검증**: prompt로 "재창작 필수"라 시키지만 verbatim 복붙 검사 0 (LLM 신뢰만).
5. ✅ few-shot은 실재: `writingRulesBlock`에 명작급 산문 예시 50+문장. → 지식 문제 아님, **실행 루프가 열려 있는 게 문제**.

### 전문가 비평 + peer-review 리서치로 확인된 추가 결함 (단순 게이트로는 부족)
독립 조사 2건(전문가 프롬프트 정독 + 학술 아키텍처 리서치)이 수렴: **단일 패스 자체가 품질 천장**이며, 프롬프트에 구조적 모순/낭비가 있다.
- 🔴 **모순된 outline 2개 동시 주입**: `SPROUT_SPREADS`/`STRONG_SPREADS`(클라이맥스 p19-20, 커버 p1-4) vs `outline20`/`getPageDistribution`(전 20p 스토리, 클라이맥스 p14)이 같은 프롬프트에 들어가 절정 위치가 충돌 → 기승전결 훼손.
- 🔴 **few-shot 동질화(homogenization)**: `writingRulesBlock`의 명작 예시가 Sprout·Strong 모두 동일한 "빛+회색고양이" 한 플롯 → 모든 아이 이야기를 같은 플롯으로 수렴시킴 = "내가 만든 책"의 정반대. (2026 homogenization 논문이 경고한 plot bleed.)
- 🔴 **아이 개인 심상 폐기**: `storyAnalyzer`가 추출한 `visualMetaphors`/`actions`/`primaryEnergyDirection`이 page-writer로 전달 안 됨 (`distributeVisualMetaphors` 출력 미사용).
- 🔴 **죽은 코드**: `koreanMasterworkPatterns.ts`, `koreanRhythm.ts` import 0건.
- 🔴 **길이 스펙 자기모순**: writingRules "2-6문장" 허용 vs validationBlock "4문장+ 금지" → 모델이 엄격쪽으로 잘라 절정 평탄화.
- 📚 **근거(peer-review)**: DOC(ACL'23) 계층적 상세 설계가 단일패스 대비 plot coherence **+22.5%**; 서사 계획 연구(2025)는 LLM이 "동기 없는 행동" 생성·외부 피드백으로 13/30→29/30; foreshadowing-payoff(2026)는 명시적 약속 레지스트리 권장; 비용은 **국소 수정(실패 페이지만)+캐싱으로 ~1.3-1.6×**.

### 설계 결정 (확정) — 3-패스 서사 아키텍처
배치 repair를 넘어 **계획→초안→검증·국소수정의 3-패스**로 격상한다. 기승전결은 *초안*이 아니라 *계획*에서 강제하고(DOC), 아이 입력은 *약속 레지스트리*로 끝까지 추적한다.

### 변경 사항
- **C2.0 outline 시스템 정리 (선결)**: `SPROUT_SPREADS`/`STRONG_SPREADS` vs `outline20` 모순 해소 — 클라이맥스 p14 기준으로 통일하거나 spreads 블록을 storybook 합성에서 제거. (다른 모든 C2 작업의 토대.)
- **C2.1 Pass 1 — 구조 계획 강화** (`outlineComposer`/`enrichOutline20` 확장): 20p를 기승전결 beat에 매핑하되 (a) **페이지별 긴장값**(단일 전역 최대=클라이맥스, 이후 하강) + (b) **Pixar "but/therefore" 인과 링크**(이전 beat에서 자라남) + (c) **약속 레지스트리**(아이 입력 인물·사물·장소·갈등씨앗 → `{도입 페이지, 역할, 회수 페이지}`; 갈등씨앗=체호프의 총, 절정에서 반드시 회수). `visualMetaphors`/`actions`를 여기로 스레딩.
- **C2.2 Pass 2 — 페이지 초안** (`generate-story-pages`): 상세 계획에 종속 생성. few-shot = **기법 단편 + 스타일 루브릭**(show-don't-tell / 의성어 리듬 / but-therefore 전환)으로 교체 — **전체 플롯 예시 금지**(동질화 방지). `koreanMasterworkPatterns`를 패턴 설명으로 배선하거나 삭제. 길이 스펙 모순(validationBlock↔writingRules) 정합.
- **C2.3 Pass 3 — 검증→국소 수정** (신규 `pipeline/pageRepair.ts`): 기존 5 검출기 + **신규 2 아크 검증기** — (a) 긴장곡선(평탄/절정 부재/하강 없음 → fail), (b) 약속 레지스트리(미도입/이름만 언급/갈등씨앗 미회수 → fail). 실패 페이지만 **1콜 국소 repair** → 재검증 → **점수 오른 경우만 교체**(score-guarded, 절대 더 나쁘게 출고 안 함) → **1라운드 캡**. `validationReport`=post-repair.
- **C2.4 존댓말/반말 일관성 검출기** (신규 `postProcessors/registerChecker.ts`): 지배 어미 감지 → 벗어난 페이지를 repair 배치에 합류.
- **C2.5 복붙 검출기** (신규 `postProcessors/copyPasteChecker.ts`): 페이지 텍스트 vs 아이 답변 verbatim 겹침 → repair 배치 합류. ("베끼지 않고 진짜 책처럼" = ② 핵심 wow.)
- **C2.6** 기존 5 post-processor는 **검출기로 유지**(Sprint 결과 보호), 출력을 repair 지시로 사용.

> **80/20 첫 출하분**: C2.0(모순 해소) + C2.3(아크 게이트+국소 repair) + few-shot 동질화 fix(C2.2 일부)이 peer-review상 최대 레버. Pass 1 전체 강화(C2.1)는 fast-follow로 분리 가능.

### 에러 핸들링
- repair 호출 실패/timeout → 원본 출고(책 막힘 없음).
- repair가 페이지를 더 나쁘게 만들면 원본 유지.
- Pass 1 계획 실패 시 기존 outline20로 폴백.
- 모델: gpt-4o 고정 (CLAUDE.md 룰#2, 캐싱). 각 패스는 별도 프롬프트로 캐시 base 미접촉.

---

## 3. 기둥 ③ — 이미지 일관성 (Visual Consistency)  ⭐ 최대 경쟁 레버

### 현황 (코드 근거)
제품의 critical 차별점 #2(Vision anchor 캐릭터 일관성)가 **절반만 배선됨**. 머신은 만들어두고 마지막 주입이 누락.

1. 🔴 **캐릭터 lock 블록 미주입**: `buildCharacterLockBlock()`이 정밀 외모 lock을 만들지만 **import 0건**. 페이지 프롬프트는 일반 텍스트 설명만 받음.
2. 🔴 **사이드 인물 레지스트리 완전 미배선**: `sideCharacterRegistry.ts` import 0건. 사이드 인물 일관성 통제 0 (사용자가 겪은 "요정·물고기 매번 다름"의 원인).
3. 🔴 **참조 이미지가 선택적 fallback**: portrait을 `inlineData`로 넘기긴 하나, fetch 실패 시 텍스트만으로 진행.
4. 🔴 **Aspect ratio 텍스트만 + 모순**: 인물 "1024×1792(3:4)" vs 페이지 "1:1 square" 충돌. API `generationConfig` 없음 → 페이지마다 사이즈 달라질 수 있음.
5. 🔴 **배경/세계 시각 앵커 0**: 같은 숲·집이어도 페이지마다 새로 생성.
6. ❌ `imageComposer.ts` 부재 (CLAUDE.md 거짓 표기).

### 리서치로 확정된 사실 (Gemini/Nano Banana, 2025-2026 공식 문서)
- **Aspect ratio는 API로 강제 가능**: `generationConfig.imageConfig.aspectRatio` (+ `imageConfig.imageSize`). 3:4 공식 지원. (일부 flash 모델에서 `imageSize` 무시 버그 → 배포 모델에서 검증 필요. `aspectRatio`는 전 모델 안전.)
- **레퍼런스 이미지 컨디셔닝이 공식 일관성 기법**: 한 호출에 참조 이미지 최대 14장, **인물 최대 5명까지 동일성 유지** (Nano Banana Pro). 텍스트 단독보다 텍스트+참조이미지가 강함.
- **seed 없음** → 재현성은 "같은 참조 + 같은 lock 프롬프트". 결정론에 기대지 말 것.
- **20페이지 1콜(interleaved)은 비현실적** (이 모델들 호출당 1장) → **현재 분리-호출 구조가 정답**. (마스터플랜의 interleaved 아이디어 폐기 확정.)
- **네거티브 프롬프트는 구글 비권장** ("positive framing") — 우리 negative/safety 문구를 긍정 서술로 전환.
- **모델 분리 최적**: portrait은 PRO(`gemini-3-pro-image-preview`), 페이지는 flash(`BANANA_2`). 현재 `imageModels.ts` 설계가 이미 최적.

### 설계 결정 (확정)
**Vision anchor 흐름을 강화(우회 아님)하여 lock 블록 텍스트 + 참조 이미지를 매 페이지에 주입하고, 사이드 인물은 전용 portrait을 생성해 동일하게 잠근다.** Aspect ratio는 API config로 강제한다. `imageComposer.ts`는 만들지 않고 기존 파일 수정으로 해결(YAGNI).

### 변경 사항
- **C3.1** 캐릭터 lock 블록 주입: 모든 페이지 이미지 프롬프트에 `buildCharacterLockBlock(appearance, name)` 출력 주입 ([prompts/image.ts] `buildPageImagePrompt`).
- **C3.2** 참조 이미지 필수화: canonical portrait을 매 페이지 `inlineData` 참조로 전달 (fetch 실패 시 명시적 경고 + 재시도, 조용한 텍스트-only 폴백 지양).
- **C3.3** 사이드 인물 배선 + 전용 portrait (확정 전략):
  - `factPack.keyCharacters`에서 사이드 인물 추출 → 각 인물의 **전용 참조 portrait 1회 생성**(generate-character-images 인프라 재사용) + Vision 외모 추출 → `sideCharacterRegistry`에 저장.
  - 페이지 생성 시 `getSideCharactersForPage()`로 해당 페이지 등장 인물의 lock 블록 + 참조 이미지 주입.
  - **인물 ≤5명/페이지 캡** 준수 (초과 시 주연 우선, 군중·배경은 참조 슬롯 미사용).
- **C3.4** Aspect ratio API 강제: 페이지/portrait 호출에 `generationConfig.imageConfig.aspectRatio: "3:4"` (+ `imageSize`) 추가 ([imageModels.ts] / generate-images). 텍스트의 "1:1 vs 1024×1792" 모순 제거. 배포 flash 모델에서 `imageSize` 적용 여부 검증.
- **C3.5** 세계/배경 **이미지 참조 앵커**: 첫 establishing shot(또는 전용 world 참조 이미지)을 1회 생성 → 매 페이지 `inlineData` 참조로 주입 + 텍스트 world-anchor 서술 병행. 참조 슬롯 예산 관리(인물 ≤5 + 오브젝트/장면 참조 한도 내; world는 오브젝트 슬롯 사용).
- **C3.6** 네거티브→긍정 전환: 이미지 safety/negative 문구를 positive framing으로 재작성.

### 사이드 인물 portrait 생성 흐름 (신규 오케스트레이션 단계)
```
chat-summary-titles → factPack.keyCharacters (사이드 인물 목록)
   ↓
[신규] 각 사이드 인물 전용 portrait 생성 + Vision 외모 추출
   ↓ sideCharacterRegistry 저장
generate-story-pages → 20페이지 글 + imagePrompt
   ↓
generate-images (페이지별):
   - 주인공 lock 블록 + 참조 portrait (inlineData)
   - 해당 페이지 사이드 인물 lock 블록 + 참조 portrait (≤5명 캡)
   - imageConfig.aspectRatio "3:4"
   - world-anchor 텍스트
   - positive framing
```

---

## 3.5. 기둥 ④ — 작가성 & 참여 레이어 (Authorship & Engagement)  ⭐ 경쟁사 압도 축

### 배경 (경쟁 리서치 결과)
기둥 ①②③은 전부 **"품질" 베팅** — 필요하지만 경쟁사(무료 Gemini 포함)가 따라잡을 수 있다. 유저를 압도적으로 끌어모으는 **해자(moat)이자 공격축**은 한국 시장에서 아무도 상업적으로 점유하지 않은 **"아이 = 공인된 저자 + 그 증거 + 공유 가능한 키프세이크"**다.

- 한국 경쟁사(ReadON, MoriAI, KidTeller, Dorosi)는 전부 "부모 입력 → 자동생성" = 아이는 주인공일 뿐 저자가 아님.
- 아이가 저자인 건 학술 프로토타입 + 서구 앱 HeyOtto 하나뿐 (한국어·키프세이크·freemium 없음).
- Gemini Storybook은 무료지만 "soulless, 캐릭터 불일치, 아무나 만든 느낌" 비판 → 우리 세일즈 시트 그 자체.
- 한국 핵심 획득 채널 = 맘카페 + 카카오톡 입소문 → 공유 아티팩트가 결정적.

### 설계 결정 (확정)
3가지를 **기둥 ④로 편입**한다. (당초 후보였던 "부모용 발달 리포트"는 **드롭** — 우리 질문만으로 신뢰할 발달 리포트를 만들기 어렵다는 판단. 대신 아이용 교육 부록으로 대체.)

### 변경 사항
- **C4.1 작가 귀속 (Authorship Attribution)** — 추상적 "공동저자"를 손에 잡히는 증거로:
  - 표지/타이틀 페이지에 `지은이: [아이 이름] (만 N세)` 표기
  - "지은이의 말" 페이지 1장 (아이 이름·날짜·한 줄)
  - 본문 중 아이가 직접 한 답변 **한 줄을 그대로 인용**한 캡션 ("이 부분은 OO가 직접 생각했어요")
  - 구현: storybook 생성의 coverMetadata/페이지 데이터 확장 + 플립북 UI 렌더. (이미 character/세션에 아이 이름·답변 보유.)
- **C4.2 공유 아티팩트 (Shareable Artifact)** — 완성 순간의 바이럴 트리거:
  - 동화 완성 시 "내 아이가 쓴 동화" 표지 **공유 이미지** 생성 (커버 이미지 + 아이 이름 캡션, **클라이언트 렌더 — PDF 불필요**)
  - 카카오톡/Web Share 1탭 공유. "광고 아닌 자랑글"처럼 보이도록 카피·레이아웃 설계.
  - 구현: PreviewStory 완성 화면에 공유 CTA + 커버 공유 이미지(html-to-image 등) + 공유 핸들러.
- **C4.3 교육 부록 (Educational Appendix)** — 스토리 기반 한글 학습 부록 2-3장 자동 생성:
  - **소스 재활용**: storyAnalysis(objects/mustInclude/actions) + 20페이지 본문 어휘 + 기존 페이지 이미지 (추가 이미지 생성 0).
  - 부록 구성:
    1. **오늘의 단어** — 스토리 핵심 단어 4-6개 + 해당 페이지 이미지
    2. **그림 보고 단어 맞추기** — 이미지 제시 → 단어 선택 (탭하면 정답 공개)
    3. **한글 파닉스 발음 퀴즈** — 스토리 단어의 자음/모음·받침 소릿값 읽기 (탭-공개)
  - **동작**: 디지털 플립북 = 탭-공개 인터랙티브 / PDF = 정답키 정적 수록.
  - 구현: 신규 부록 생성 단계(generate-story-pages 확장 또는 신규 함수) — 스토리 어휘에서 퀴즈 N개 생성(gpt-4o) + 플립북에 부록 페이지 타입 + 탭-공개 인터랙션.

### 의존성 / 비고
- 기둥 ④의 홈은 **디지털 플립북**(현재 동작). **PDF는 별도 미구현**이라, 부록·작가귀속의 PDF 내보내기는 **후속 작업**으로 플래그(이번 범위는 플립북 + 클라이언트 공유 이미지). 공유 아티팩트는 PDF 불필요(커버 이미지 클라이언트 렌더).
- 파닉스 = **한글 기준** (스토리 언어와 일치). 영어 파닉스는 추후 옵션.

---

## 4. 아키텍처 요약

### 신규 파일 (최소)
| 파일 | 책임 |
|---|---|
| `pipeline/pageRepair.ts` | Pass 3 — 검증→국소 repair 오케스트레이터 (실패 페이지만 1콜 수정 → score-guarded merge) |
| `pipeline/postProcessors/arcValidator.ts` | 신규 아크 검증기 — 긴장곡선 + 약속 레지스트리 회수 |
| `pipeline/postProcessors/registerChecker.ts` | 존댓말/반말 일관성 검출 |
| `pipeline/postProcessors/copyPasteChecker.ts` | verbatim 복붙 검출 |
| `pipeline/commitmentRegistry.ts` | 아이 입력 인물·사물·장소·갈등씨앗 → 도입/회수 추적 (Pass 1↔3 공유, C1.3 world-state digest와 공용) |
| `pipeline/eduAppendix.ts` (또는 신규 함수) | 스토리 어휘 → 한글 학습 퀴즈 2-3장 생성 |

### 수정 파일
| 파일 | 변경 |
|---|---|
| `pipeline/outlineComposer.ts` + `prompts/summary.ts` | Pass 1 — beat 상세화(긴장곡선+but/therefore) + visualMetaphors/actions 스레딩 |
| `prompts/storybook/spreadsBlock.ts` (+ `storybook.ts`) | outline 모순 해소(spreads↔outline20 통일/제거) |
| `prompts/storybook/writingRulesBlock.ts` + `validationBlock.ts` | few-shot 동질화 fix(기법단편+루브릭), 길이 스펙 정합 |
| `pipeline/data/koreanMasterworkPatterns.ts` / `koreanRhythm.ts` | 배선 또는 삭제 (현재 dead code) |
| `prompts/questions.ts` | C1.3 world-state digest, C1.4 emotion-opener 제거, C1.5 도입어 배제 리스트 |
| `generate-story-pages/index.ts` | 3-패스 wire-up, validationReport = post-repair |
| `prompts/image.ts` | 캐릭터/사이드 lock 블록 주입, positive framing |
| `imageModels.ts` / `generate-images/index.ts` | `imageConfig.aspectRatio` 강제, 참조 필수화 |
| `generate-character-images/index.ts` (or 신규 step) | 사이드 인물 전용 portrait 생성 |
| `sideCharacterRegistry.ts` | 배선 (현재 미사용 → 페이지 주입 연결) |
| `prompts/questions.ts` + `story-hints/index.ts` | 힌트 이름/중복 룰 |
| `StoryStudio.tsx` + `ChatBubble.tsx` | 하드코딩 칭찬 제거 |
| `generate-story-pages/index.ts` (coverMetadata/페이지 데이터) | 작가 귀속 필드 + 부록 페이지 |
| `PreviewStory.tsx` | 작가귀속·부록 페이지 렌더, 탭-공개 인터랙션, 완성 공유 CTA + 커버 공유 이미지 |
| `CLAUDE.md` | 문서 정정 (imageComposer, concurrency, C1/C2/C5 상태) |

### 명시적 비범위 (마스터플랜 대비 — YAGNI/런칭 우선)
- 40+파일/12폴더 pipeline 트리 부활 ❌
- `imageComposer.ts` 신규 생성 ❌ (lock/aspect 주입으로 대체)
- analytics/ 전체(abTest, promptOptimizer, conversionTracker) ❌ v2
- client/ 완전 추상화 ❌ (캐싱과 충돌·리스크)
- Gemini interleaved 1콜 PoC ❌ (리서치상 비현실)
- `negativeConflictMatrix` ❌ (구글 positive-framing 가이드와 역행)
- 부모용 발달 리포트 ❌ (드롭 — 우리 질문만으로 신뢰 리포트 불가, 교육 부록으로 대체)
- 아이 그림 삽입 ❌ (이번 미선택, capacity 시 후속)
- 결제(Toss) / 속도 최적화(concurrency 5) — 이번 범위 밖. 보너스 플래그만.
- **PDF 생성** — 기둥 ④ 부록·작가귀속의 PDF 내보내기는 후속(이번은 디지털 플립북 + 클라이언트 공유 이미지). PDF 자체 미구현 상태 플래그.

---

## 5. 테스트 전략

현재 test runner 0 (package.json에 test 스크립트·러너 없음). 신규 순수 로직의 정확성이 critical(특히 "절대 더 나쁘게 출고 안 함" merge 가드).

- **vitest 도입** (첫 테스트 인프라, 신규 로직 한정):
  - `pageRepair` score-guarded merge (개선분만 교체)
  - `validatePages` 점수 계산 / 패널티
  - `registerChecker` 어미 검출
  - `copyPasteChecker` 겹침 검출
- **LLM 호출·이미지 일관성**: Sprout/Strong 각 1권 수동 풀이 검증 (실제 동화 생성 후 캐릭터·사이드·화풍·사이즈 육안 확인).

---

## 6. 시퀀싱 (writing-plans에서 상세화)

네 기둥은 대체로 독립적이라 병렬·순차 모두 가능. 권장 순서:
1. **기둥 ①** 칭찬 제거 + 힌트 룰 (작고 즉효, 저위험) — 몰입 즉시 개선.
2. **기둥 ③** 이미지 일관성 (최대 경쟁 레버, 사용자 핵심 요구) — lock 주입 → 참조 필수화 → aspect API → 사이드 인물 전용 portrait → world 이미지 앵커.
3. **기둥 ②** 배치 repair 루프 + 검출기(register/copyPaste) + vitest.
4. **기둥 ④** 작가 귀속 → 교육 부록 → 공유 아티팩트 (경쟁 압도 공격축).
5. **검증**: Sprout/Strong 각 1권 풀이 + 문서(CLAUDE.md) 정정.

각 기둥은 별도 브랜치/PR 단위로 분리 가능 (한 브랜치 = 한 가지 일, CLAUDE.md 룰#12). writing-plans에서 **기둥별 독립 플랜**으로 분할 예정.

---

## 7. 성공 기준 (Verifiable)
- **①** 동일 칭찬 문구가 화면에 0회. 힌트에 주인공 이름 0건, 중복 힌트 0건 (1권 풀이 기준).
- **②** outline 모순 0(단일 절정 위치). few-shot이 전체 플롯 예시 아님(기법 단편+루브릭). 아이 입력 인물·사물·갈등씨앗이 약속 레지스트리에서 100% 도입+회수(이름만 언급 0). 긴장곡선이 단일 전역 최대(절정)+하강. 60점 미만 페이지가 repair 후 0개 또는 before 대비 평균 상승(로그). merge가 점수 하락 페이지를 만들지 않음(유닛테스트).
- **③** 1권 20페이지에서 주인공 외형·사이드 인물 외형·배경(world)·화풍·이미지 사이즈가 육안상 일관. 모든 페이지 이미지가 3:4 (API config 적용 확인). 사이드 인물 전용 portrait이 registry에 존재.
- **④** 완성된 책에 `지은이: 아이이름` 표지 + "지은이의 말" 페이지 + 아이 답변 인용 캡션 존재. 스토리 기반 한글 교육 부록 2-3장(오늘의 단어/단어 맞추기/파닉스)이 추가 이미지 생성 없이 자동 생성되고 플립북에서 탭-공개 동작. 완성 화면에서 "내 아이가 쓴 동화" 커버 1탭 공유 가능.
- **문서**: CLAUDE.md의 거짓 ✅ 표기 정정 완료.
