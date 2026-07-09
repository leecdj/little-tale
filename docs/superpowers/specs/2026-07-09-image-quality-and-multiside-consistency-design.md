# 이미지 품질 + 다중 조연 일관성 설계

> ⚠️ **정정·재배치 (2026-07-09):** 이 스펙은 상위 로드맵의 **Phase 2(Layer 1 · 일관성)** 세부다 → `2026-07-09-sprout-reliability-layered-roadmap.md` 먼저 참조. **정정:** 아래 "다중조연은 strong 경로 의존" 서술은 부정확 — sprout 저작 가족책(`companion-book-family.md`)도 동생·엄마·할머니 다중조연이 등장하므로 **다중조연 일관성은 sprout(고정캐스트)에도 필요**(오히려 캐스트가 고정이라 더 tractable). 또한 이 일관성 작업은 **Phase 1(책 신뢰성) 이후**에 의미가 있다(깨진 2장 책엔 무의미).

> 작성 2026-07-09. 대상 = wonder-words-ai 20페이지 동화책 이미지 출력.
> 선행 문서: `2026-07-09-side-character-consistency-poc-design.md`(B+ 채택 근거), BACKLOG 🟣.
> 이 스펙은 **문제 정의 + 3 트랙 로드맵**이다. 각 트랙은 별도 implementation plan으로 실행한다.

## North-star

모든 유저가 20페이지 전체에서 다음을 얻는다:
1. **동일 화풍** — 전 페이지 같은 아트스타일(3D/애니/크레용 중 책당 1개)
2. **꽉 찬 프레임** — 흰 여백/레터박스 0
3. **그림 속 글자 0** — 말풍선·대사·쪽번호·간판 텍스트 없음
4. **외형 일관** — 주인공 + 주요 조연이 등장 페이지마다 동일

우선순위 렌즈: 런칭 품질 + 전환율(로딩 3-4분은 이미 전환 병목 — 일관성을 위해 로딩을 늘리는 건 신중히).

## 측정 요약 — PoC 이미지는 오염됨 (⚠️ 중요)

편집장이 관찰한 PoC 이미지(`docs/content/poc-side-char/`)는 **제 실험 하네스 버그 2개**로 오염되어, 화풍/여백 품질 판정에는 **무효**다. 사이드 정체성(B vs B+) 판정에는 유효 — 그 실험 변수는 깨끗했다.

| 오염원 | 근거 | 영향 |
|---|---|---|
| ① 잘못된 storyBible | PoC가 `visualAnchor` 없는 백엔드용 `buildStoryBible`(core.ts) 전달 → `storyBibleReadyForImagePrompt`가 매 페이지 `false`(`prompts/image.ts:57-67`) → 일반 "수채화" 폴백(`IMAGE_STYLE_TEMPLATE`)이 켜지는데 참조노트는 "3D 초상 화풍 따라해"라 지시 → **자기모순 → 화풍 요동**. `poc_side_char_consistency.ts:86-90` | 화풍 드리프트(B1) = 주로 PoC 아티팩트 |
| ② 정사각 초상 config | PoC 초상이 전신 세로 피사체인데 `aspectRatio:"1:1"` 강제 → 흰 레터박스. **픽셀 확인: 초상 1024×1024.** 프로덕션 초상(`generate-character-images/index.ts:224`)은 aspectRatio 미설정 | 초상 흰여백(B2) = PoC-only 버그 |

프로덕션은 `useBible=true` 경로 + 책당 고정 아트스타일(`bookTypes.ts:93-104`, 3D/애니/크레용 인덱스 선택)을 쓴다 → PoC와 구조가 다르다. **단, "프롬프트-준수 기반"이라 20p 실제 드리프트율은 미검증** → 트랙 2에서 실증.

## 문제 판정표

| # | 관찰 | 판정 | 근거(file:line) |
|---|---|---|---|
| B1 화풍 드리프트 | **주로 PoC 버그** (프로덕션 실제율 미검증) | `poc:86-90` + `image.ts:238-242` |
| B2 흰 여백 | **초상=PoC 버그 확정**(픽셀), 페이지=오염돼 미확정 | 초상 1024², `imageGenerationConfig.ts:14` |
| B3 글자·말풍선 | **✅ 진짜 프로덕션 갭 (전 유저)** | 페이지 네거티브 `"no text overlay"`뿐 `constants.ts:443`; 강한 금지는 초상에만 `generate-character-images:185-187` |
| A3 종 일관성 | **✅ 이미 존재 (프롬프트)** | `worldBuilding.ts:83`, 동물월드 `:129-138`; image/storybook/preview 배선 |
| A1/A2 다중 조연 초상 | **미구현 + 경로 의존** | sprout=helper1(외형추출X `companionBook.ts:219-222`), strong=최대5(추출O `summary.ts:349-378`); 사이드 초상·하드락=0 (orphan `sideCharacterRegistry.ts` 호출부 0건) |

---

## 트랙 1 — 그림 속 글자 제거 (B3)

**성격:** 확정 프로덕션 갭 · 전 유저 · 저비용 · 독립(다른 트랙과 무관) · **최우선 quick win**.

**문제:** 페이지 프롬프트의 유일한 텍스트 금지는 `STYLE_KIT.negative`의 `"no text overlay"`(`constants.ts:443`) — 약함. 초상 단계엔 강한 블록(`"NO writing: no letters, no numbers, no symbols; NO Korean/Japanese/Chinese text"`, `generate-character-images/index.ts:185-187`)이 있으나 페이지엔 없다. "speech bubble"은 코드 전체에 0회. 결과: PoC 이미지 다수에 말풍선("휴, 다행이야!")·쪽번호("PAGE 8 OF 20") 출현 — 이 갭은 프로덕션도 동일.

**서브태스크:**
- **T1.1** 명시 no-text 블록을 페이지 프롬프트 양쪽 분기(`useBible` true/false)에 이식. 제안 문구(초상 블록 미러):
  ```
  TEXT (STRICT — the illustration must contain NO text):
  - NO letters, words, numbers, or symbols anywhere in the image
  - NO speech bubbles, dialogue, captions, labels, signage, or page numbers
  - NO Korean/Japanese/Chinese characters
  ```
  위치: `prompts/image.ts` `PAGE_ILLUSTRATION_SAFETY_BLOCK`(useBible=true 경로) + `IMAGE_STYLE_TEMPLATE`(폴백 경로) 양쪽.
- **T1.2** `NEGATIVE_PROMPT`(`constants.ts:443`)에 항목 추가: `no speech bubble, no dialogue text, no caption, no label, no page number`.
- **T1.3 (검증)** 프로덕션 경로로 20p 실생성 → 글자 출현 페이지 수 before/after 카운트. **사전등록 목표: after ≤ 1/20 페이지.**

**위험:** Gemini 2.5 Flash Image는 네거티브를 100% 순응하지 않는다 → "제거 보장"이 아니라 "출현율 감소". 완전 제거가 필요하면 후속으로 생성 후 OCR 검출 → 재생성 루프(별도 트랙, YAGNI까지 보류).

**배포:** `generate-images`, `generate-preview-pages`(프롬프트 공유 시 양쪽) — 절대룰 #3·#5(Sprout/Strong)·#6(Free/Paid) 확인.

---

## 트랙 2 — 화풍·여백 실증 (B1/B2)

**성격:** 만들기 전에 측정 (prong-1 재발 방지 — PoC 오염을 프로덕션 버그로 오인하지 않기).

**문제:** PoC 이미지는 오염돼 프로덕션 화풍/여백을 판정할 수 없다. 프로덕션은 구조상 유리(고정 아트스타일 + 페이지마다 초상 참조)하나, 프롬프트-준수 기반이라 20p stateless 병렬 생성에서 화풍이 흔들릴 수 있다 — **미검증**.

**서브태스크:**
- **T2.1** 깨끗한 프로덕션 경로(실제 `visualAnchor` populated, `useBible=true`, 고정 아트스타일)로 20p 1권 실생성. (기존 `scripts/gen_book_preview.ts` 재사용 검토.)
- **T2.2** 측정: (a) 20p 화풍 일관성(육안 1차 — 아트스타일 축), (b) 흰 edge 출현 페이지 수. 육안 우선 — Vision judge는 사이드 정체성뿐 아니라 미묘한 화풍 판정도 못 믿음(메모리 `side-character-consistency-poc`).
- **T2.3 (사전등록 규칙)** 화풍 불일치 ≤ 2/20 **AND** 흰edge ≤ 1/20 → "프로덕션 정상, PoC 오염이었음"으로 **BACKLOG 종결**(강화 태스크 미개설). 초과 → 강화 태스크 개설(예: 아트스타일 블록 우선순위↑, full-bleed 구도 문구 강화).

**참고:** 초상 흰여백은 프로덕션 config가 이미 옳으므로(aspectRatio 미설정) 별도 수정 불필요. PoC 하네스를 재사용할 때만 `portraitBody`의 config를 프로덕션과 일치시킨다(정사각 강제 제거).

---

## 트랙 3 — 다중 조연 B+ 배선 (계층형)

**성격:** 본 과제. 편집장 결정 = **계층형**(반복 등장 주요 조연 1-2명만 참조초상, 나머지는 텍스트락+종규칙). 규모·비용은 이 계층으로 억제.

### 설계 결정

**D1 · 계층 규칙 (누가 초상을 받나)**
- 초상 대상 = `keyCharacters` 중 `role ∈ {family, mentor, friend}` **AND** (`appearancePages.length ≥ 3` **OR** `firstAppearancePage ≤ 5`), 등장 페이지 수 내림차순 **최대 2명**.
- 나머지(1회성·군중·obstacle) = 초상 없음, **텍스트락 + 종(種)규칙만**.
- ⚠️ 임계(≥3p, cap 2)는 **실제 책 데이터로 보정 필요** — 실제 책이 반복 조연을 평균 몇 명 갖는지 측정 후 확정(미측정 시 잠정값).

**D2 · 종 상속 사이드 초상 (⭐ 핵심 신규)**
사이드 초상 프롬프트는 독립이 아니라 파생: `[종] × [테마 종규칙] × [역할 나이/크기 보정] × [추출 특징] × [책 아트스타일] × [흰배경·무텍스트]`.
- 종: 테마=family **또는** role=family → **주인공 종 상속**(`visualAnchor`의 characterType). 테마=friend **그리고** 종 미지정 → 종 자유(`worldBuilding.ts` friend/crowd 규칙 준수).
- 역할 보정: 부모=더 크고 성숙 / 조부모=나이 든 특징 / 동생=더 작고 어림.
- 예: 주인공=나비, 가족 테마 → "엄마 나비=더 큰 성체·성숙한 무늬", "동생 나비=작은 애벌레~어린 나비".
- 이 초상이 종 일관성의 **시각적 enforcement 지점**이다(텍스트 규칙은 soft, 초상은 hard).

**D3 · 사이드 외형 추출 (경로 델타)**
- strong/legacy: **이미 있음** — `factPack.keyCharacters[].appearance`(hair/eyes/face/build/outfit/accessories/signature/fullDescription), `summary.ts:361-374`. (⚠️ 기존 메모리 "chat-summary-titles는 이름만"은 **부정확** — strong 경로는 외형 추출함. 이 스펙에서 정정.)
- sprout/companion: **없음** — `companionBook.ts:219-222`의 `keyCharacters`에 `appearance` 미채움. 계층형 대상 조연에 한해 추출/저작 추가.

**D4 · 다중 참조 첨부 (인터페이스 변경)**
- 현재 `generate-images`는 페이지당 참조 **1장**(`generate-images/index.ts:132-136`, `inlineRef` 단수).
- 확장: 페이지별 등장 조연 판정(`getSideCharactersForPage` 등장추적, 현 orphan) → 그 페이지에 등장하는 tier-1 사이드 초상을 추가 파트로 첨부. **총 참조 상한 = 3장**(주인공 + 조연 2) — 비용·컨텍스트 억제.
- 프론트(`PreviewStory.tsx`)→edge 페이로드에 사이드 초상 URL/데이터 + 페이지별 등장 맵 추가. slim/handoff strip 로직 재사용.

**D5 · 하드락 재주입 (orphan 배선)**
- `sideCharacterRegistry.ts`의 `buildSideCharacterLockBlocks`를 페이지 프롬프트에 주입(주인공 `buildPageLockSection`과 동형). 현재 사이드는 writer LLM의 `sceneDescription` 자유텍스트에만 의존(soft) — 하드 재주입 없음.
- `SideCharacterInfo.role` enum이 FactPack enum보다 좁음(`helper`/`obstacle`/`magical` 누락, `pipelineTypes.ts:54`) → 매핑/확장 필요.

**D6 · 비용·지연**
- 계층형이라 초상 +최대 2장/책(주인공 외). 병렬 생성 유지(C 순차 아님). 로딩 영향 = 초상 생성 2건 추가 → 실측 후 병목이면 티어 cap을 1로 축소.

### 서브태스크
- **T3.1** 계층 선정 로직(D1) + 실데이터로 임계 보정
- **T3.2** sprout 경로 사이드 외형 추출/저작 추가(D3) — strong은 재사용
- **T3.3** 종 상속 사이드 초상 생성(D2) — 신규
- **T3.4** 다중 참조 첨부(D4) — generate-images 시그니처 + 프론트 페이로드
- **T3.5** 하드락 재주입(D5) — orphan 배선 + role enum 매핑
- **T3.6 (출고 게이트)** **Tier-2 재검증** — 손저작 아닌 실제 추출 입력으로 계층형 실생성, 육안 1차(“같은 종·같은 얼굴인가” 콕 집어) + judge 2차. 통과해야 프로덕션 배선.

---

## 종 일관성 (A3) — 이미 존재, 실증 항목

편집장이 원한 규칙(가족=주인공 종, 친구=자유, 특정 질문이 종을 못박으면 그것)은 **이미 프롬프트로 존재**:
- `worldBuilding.ts:83` — `"All family members MUST be the same species as the main character. No exceptions."`
- `worldBuilding.ts:129-138`(animal) — 가족 동일 종 + 친구/군중 규칙 + "STRICTLY NO human figures".
- 배선 확인: `generate-preview-pages:97`, `image.ts:156,209`, `storybook.ts:148`.

**갭 = 준수 여부(soft)** — 구조적 enforce 아님, LLM/이미지 준수에 의존. → 트랙 2·3 실생성에서 "종이 실제로 지켜지나" 함께 측정. 안 지켜지면 강화(트랙 3의 D2 초상이 시각적 강제 역할). **새 규칙 설계는 불필요.**

---

## 시퀀싱

1. **트랙 1(글자) + 트랙 2(화풍·여백 실증)** 을 먼저 작은 배치로 — 트랙 3 결정과 무관, 즉시 착수 가능. (T1은 코드변경, T2는 측정.)
2. 트랙 2 결과로 B1/B2 종결 또는 강화 확정.
3. **트랙 3(계층형 다중 조연)** — 가장 큰 빌드. T3.6 Tier-2 게이트 통과 후 프로덕션 배선.

각 트랙 = 별도 브랜치·별도 plan(절대룰 #9, 한 브랜치=한 일).

## 결정(재검토 가능) · 미해결

- **계층 규칙 임계**(D1: ≥3p, cap 2) = 실데이터 미보정 잠정값.
- **트랙 2 임계**(화풍 ≤2/20, edge ≤1/20) = 사전등록값, 실생성 전 조정 가능.
- **종 강제를 구조화할지** = 현재는 "초상이 시각적 강제" 채택(구조 검증기 미도입) — 준수율 나쁘면 재고.
- 사이드 초상 흰여백 방지 = 프로덕션 초상 config(aspectRatio 미설정) 재사용.

## 검증 못한 것 / 위험

- 프로덕션 실제 책이 100% `storyBibleReadyForImagePrompt`를 만족하는지 미확인(일부 fallback 경로에서 `visualAnchor` null 가능) → 트랙 2가 부분 커버.
- 실제 책의 반복 조연 평균 수 미측정 → 계층 cap 보정 필요.
- 네거티브 프롬프트 순응률(트랙 1) = 실증 전 불확실.
