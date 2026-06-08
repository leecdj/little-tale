# 설계: 3-기둥 Enforcement — "내가 만든 동화"

- **날짜**: 2026-06-08
- **브랜치**: `docs/three-pillar-enforcement-design`
- **상태**: 설계 승인 대기 (이 문서 검수 후 writing-plans로 전환)
- **북극성**: 결과물이 "AI가 만들어준 동화"가 아니라 **"내가 만든 동화"** — 아이가 캐릭터를 직접 설정하고 이야기를 직접 만들어가는 능동적 공동저자 경험. 유료이므로 무료 경쟁사(Gemini Storybook) 이상을 줘야 한다.

---

## 0. 배경 & 문제 정의

`wonder-words-ai`는 Sprint 1+2를 거치며 풍부한 pipeline 머신(characterLock, sideCharacterRegistry, pageWriter + 5 validator, storyAnalyzer, outlineComposer, 명작 패턴/리듬 데이터, 12 storybook helper block)을 구축했다. 그러나 코드 전체를 재검증한 결과, **공통 실패 패턴**이 드러났다:

> **머신은 다 지어졌는데, 마지막 "주입 / 강제(enforcement)" 단계가 누락되어 있다.** 시스템이 측정·검출만 하고 행동하지 않는다.

세 가지 영역(기둥)에서 이 패턴이 반복된다.

### 재검증으로 확인된 문서-코드 불일치 (🚩 신뢰 이슈)
- CLAUDE.md는 Sprint 3.1 `imageComposer.ts` "✅ 완료", 3.2 `IMAGE_GEN_CONCURRENCY 3→5` "✅"로 기록하지만 **둘 다 실제 코드에 없다** (파일 부재 / 값은 여전히 `3`, [PreviewStory.tsx:161](../../../src/pages/PreviewStory.tsx#L161)).
- Known Bugs C1(`~봐` 복붙)·C2(`이야`→`이야기`)·C5(phase 급전환)는 **이미 prompt에 방어 룰이 들어가 있다** — "미해결"로 적힌 목록이 stale.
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

### 비범위 (Out of scope)
- C1/C2/C5 재엔지니어링 (이미 방어됨 — 런타임 재현 시 별도 진단).

---

## 2. 기둥 ② — 명작급 글귀 (Masterwork Prose)

### 현황 (코드 근거)
품질 인프라가 전부 **"극장(theater)"** — 측정하되 행동하지 않는다.

1. **품질 게이트가 허상**: `validatePages()`가 페이지별 점수를 매기지만, 60점 미만이어도 로그만 찍고 그대로 출고. 재생성 0 ([generate-story-pages/index.ts:168-183](../../../supabase/functions/generate-story-pages/index.ts#L168)). 40점 페이지가 책에 들어간다.
2. **5개 post-processor는 탐지기일 뿐**: 이름은 `quoteInjector`/`soundWordEnricher`인데 실제론 검출+제안만 하고 `return storyText`(원문 그대로). 실제 enrichment는 "Sprint 2.5 후속"으로 방치.
3. **존댓말/반말 일관성 검사 0**: 3페이지 존댓말→15페이지 반말이어도 안 잡힘.
4. **복붙 금지 미검증**: prompt로 "재창작 필수"라 시키지만 verbatim 복붙 검사 0 (LLM 신뢰만).
5. ✅ few-shot은 실재: `writingRulesBlock`에 명작급 산문 예시 50+문장. → 지식 문제 아님, **실행 루프가 열려 있는 게 문제**.

### 설계 결정 (확정)
**배치 재생성으로 게이트를 가동한다.** few-shot은 이미 충분하니, 검출기 출력을 실제 repair 지시로 사용해 실패 페이지를 1콜로 일괄 수정한다.

### 변경 사항
- **C2.1** 배치 repair 루프 (신규 `pipeline/pageRepair.ts`):
  1. `validatePages()` 후 60점 미만 페이지 + 각 페이지의 구체적 결함(quote 없음 / Sprout 의성어 0 / 시각만 / hook 빠짐 / 추상감정) 수집.
  2. 실패 페이지가 있으면 **1콜 배치 repair 프롬프트**: "페이지 N들을 각 결함대로 고쳐라. 캐릭터·beat·연속성 유지. 이 명작 스타일(테마 매칭 few-shot)에 맞춰라."
  3. gpt-4o 1회 호출(캐싱 base 불변) → 고친 페이지 회수.
  4. 재검증 → **점수 오른 경우만 교체** (절대 더 나쁘게 출고 안 함, score-guarded merge).
  5. **1라운드 캡** (무한루프·latency 방지). before/after 점수 로깅. `validationReport`는 post-repair 점수 반영.
- **C2.2** 존댓말/반말 일관성 검출기 (신규 `postProcessors/registerChecker.ts`): 20페이지 지배 어미 감지 → 벗어난 페이지를 같은 repair 배치에 합류 ("어미 통일").
- **C2.3** 복붙 검출기 (선택, 신규 `postProcessors/copyPasteChecker.ts`): 페이지 텍스트 vs 원본 아이 답변 verbatim 겹침 측정 → 길게 복붙한 페이지를 repair 배치에 합류.
- **C2.4** 5개 기존 post-processor는 **검출기로 유지**(Sprint 결과 보호), 출력을 repair 지시로 사용.

### 에러 핸들링
- repair 호출 실패/timeout → 원본 출고(책 막힘 없음).
- repair가 페이지를 더 나쁘게 만들면 원본 유지.
- 모델: gpt-4o 고정 (CLAUDE.md 룰#2, 캐싱). repair는 별도 프롬프트로 캐시 base 미접촉.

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
- **C3.5** 세계/배경 앵커: storyBible에 짧은 world-anchor 서술(장소/분위기 고정 키워드) 추가, 매 페이지 텍스트 주입. (이미지 참조 앵커는 후속.)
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

## 4. 아키텍처 요약

### 신규 파일 (최소)
| 파일 | 책임 |
|---|---|
| `pipeline/pageRepair.ts` | 배치 repair 오케스트레이터 (실패 페이지 → 1콜 수정 → score-guarded merge) |
| `pipeline/postProcessors/registerChecker.ts` | 존댓말/반말 일관성 검출 |
| `pipeline/postProcessors/copyPasteChecker.ts` (선택) | verbatim 복붙 검출 |

### 수정 파일
| 파일 | 변경 |
|---|---|
| `generate-story-pages/index.ts` | repair 루프 wire-up, validationReport = post-repair |
| `prompts/image.ts` | 캐릭터/사이드 lock 블록 주입, positive framing |
| `imageModels.ts` / `generate-images/index.ts` | `imageConfig.aspectRatio` 강제, 참조 필수화 |
| `generate-character-images/index.ts` (or 신규 step) | 사이드 인물 전용 portrait 생성 |
| `sideCharacterRegistry.ts` | 배선 (현재 미사용 → 페이지 주입 연결) |
| `prompts/questions.ts` + `story-hints/index.ts` | 힌트 이름/중복 룰 |
| `StoryStudio.tsx` + `ChatBubble.tsx` | 하드코딩 칭찬 제거 |
| `CLAUDE.md` | 문서 정정 (imageComposer, concurrency, C1/C2/C5 상태) |

### 명시적 비범위 (마스터플랜 대비 — YAGNI/런칭 우선)
- 40+파일/12폴더 pipeline 트리 부활 ❌
- `imageComposer.ts` 신규 생성 ❌ (lock/aspect 주입으로 대체)
- analytics/ 전체(abTest, promptOptimizer, conversionTracker) ❌ v2
- client/ 완전 추상화 ❌ (캐싱과 충돌·리스크)
- Gemini interleaved 1콜 PoC ❌ (리서치상 비현실)
- `negativeConflictMatrix` ❌ (구글 positive-framing 가이드와 역행)
- PDF 생성 / 결제(Toss) / 속도 최적화(concurrency 5) — 이번 범위 밖. 보너스 플래그만.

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

세 기둥은 독립적이라 병렬·순차 모두 가능. 권장 순서:
1. **기둥 ①** 칭찬 제거 + 힌트 룰 (작고 즉효, 저위험) — 몰입 즉시 개선.
2. **기둥 ③** 이미지 일관성 (최대 경쟁 레버, 사용자 핵심 요구) — lock 주입 → 참조 필수화 → aspect API → 사이드 인물 → world anchor.
3. **기둥 ②** 배치 repair 루프 + 검출기 + vitest.
4. **검증**: Sprout/Strong 각 1권 풀이 + 문서(CLAUDE.md) 정정.

각 기둥은 별도 브랜치/PR 단위로 분리 가능 (한 브랜치 = 한 가지 일, CLAUDE.md 룰#12).

---

## 7. 성공 기준 (Verifiable)
- **①** 동일 칭찬 문구가 화면에 0회. 힌트에 주인공 이름 0건, 중복 힌트 0건 (1권 풀이 기준).
- **②** 60점 미만 페이지가 repair 후 최종 책에 0개 또는 before 대비 평균 점수 상승(로그 증빙). merge가 절대 점수 하락 페이지를 만들지 않음(유닛테스트).
- **③** 1권 20페이지에서 주인공 외형·사이드 인물 외형·화풍·이미지 사이즈가 육안상 일관. 모든 페이지 이미지가 3:4 (API config 적용 확인). 사이드 인물 전용 portrait이 registry에 존재.
- **문서**: CLAUDE.md의 거짓 ✅ 표기 정정 완료.
