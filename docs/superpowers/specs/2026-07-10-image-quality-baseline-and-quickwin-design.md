# 이미지 품질 — 5축 베이스라인 측정 + 퀵윈 설계

> 작성 2026-07-10. 대상 = wonder-words-ai 20페이지 동화책 이미지 출력.
> 상위: `2026-07-09-sprout-reliability-layered-roadmap.md` **Phase 2(Layer 1 · 일관성)**.
> 선행: `2026-07-09-image-quality-and-multiside-consistency-design.md`(트랙 1/2/3). 이 스펙은 그 **실행·측정 레이어**이며, 트랙에 없던 **배경·감정 2축을 추가**하고 실측으로 다음 트랙을 정한다.
> 성격: **측정 프로토콜 + 저비용 퀵윈**. 큰 빌드(배경/감정/조연)는 측정 후 별도 스펙·plan.

## 0단계 — 목표 & 성공기준 (커널 계약)

**목표**: (1) 확정 저비용 갭(그림 속 글자·조용한 폴백/여백)을 수리하고, (2) **배경·감정·화풍·흰edge·조연 5축의 실제 드리프트율**을 프로덕션 경로 1권으로 실측해 다음 트랙을 **근거로** 선택한다.

**성공기준 (사전등록 — Goodhart 게이밍 방지)**:
- 퀵윈 after: **글자 누출 ≤ 1/20p** · **화풍 불일치 ≤ 2/20p** · **흰edge ≤ 1/20p** (트랙1/2 사전등록값 계승)
- 베이스라인 산출물: **배경 드리프트율 · 감정 표현 정확도 · 조연 반복등장 평균 명수**를 수치·관찰로 문서화 → 배경/감정/조연 트랙 착수 여부·순서의 입력. (각 임계는 측정 후 확정 — 미측정 잠정값 금지)

## 핵심 발견 (이 세션 실측) — 배경 드리프트의 근본

**산문(storyText)은 이미 결정론 저작 — gpt-4o 우회**(`companionBook.ts:265`, PR #107). **그러나 페이지별 이미지 프롬프트(`sceneDescription`)는 아직 gpt-4o 자유텍스트**다(`companionBook.ts`에 `sceneDescription` 0건 · `generate-story-pages:226` "모든 이미지 프롬프트에 Character Anchor·Style Kit 복사"). → 배경은 gpt-4o가 페이지마다 지어낸 `[BACKGROUND]`에 의존 → 비트가 빈약하면("친구를 만났다") **시냇물이 놀이터로 바뀜.** 이는 `FactPack.keyLocations`(=`[state.background]`, 결정론 존재)가 **이미지 프롬프트에 배선 안 됨**(BACKLOG C3.5 미배선)과 같은 갭.

## 5축 현재 상태 (실측 근거, file:line)

| 축 | 상태 | 근본 |
|---|---|---|
| 화풍 배선 | ✅ 단일소스(`image.ts:99`) — **폴백 버그** | `storyBibleReadyForImagePrompt()` false면 조용히 generic "soft watercolor" 폴백(`image.ts:34-47`) = 관찰된 "watercolor edge" |
| 사이즈/프레이밍 | ✅ aspect 1:1 API강제(`imageGenerationConfig.ts:14`) | 흰edge = full-bleed가 프롬프트뿐·후처리 0 + 위 폴백 |
| 그림 속 글자 | ⚠️ 확정 갭(설계됨·미배포) | 페이지 네거티브 `"no text overlay"`뿐(`constants.ts:443`); 강한 블록은 초상에만(`generate-character-images:185-187`) |
| 조연 일관성 | ⚠️ 설계완료(D1–D6)·구현0 | `sideCharacterRegistry.ts` 호출부 0건; 페이지당 참조 1장(`generate-images:132-136`) |
| 🔴 배경/설정 | dormant — 트랙 없음 | `keyLocations`가 이미지 프롬프트 미도달(위 발견) |
| 🔴 감정→표정 | dead code — 트랙 없음 | `EMOTION_GUIDE` 호출부 0건; 감정은 writer 자유텍스트로만 |

## 아키텍처 결정 (이 세션)

**AD-1 · 이미지 = Gemini 유지.** 우리 1순위 요구=캐릭터 일관성(절대룰 #8, 핵심 차별점)에서 Gemini/Nano Banana가 시장 리더. GPT 이미지로 이전 = 차별점 리스크 → 기각. 현행 primary = `gemini-2.5-flash-image`(`imageModels.ts`), Pro(`gemini-3-pro-image`)는 503/timeout로 비활성.

**AD-2 · 배경·감정은 "이미지 프롬프트 결정론 저작"으로 해결(방향).** gpt-4o 자유텍스트 `sceneDescription`을 땜질하는 대신, 아웃라인의 결정론 자산(`emotion`·`keyLocations`·`factPack`)에서 **이미지 프롬프트를 코드로 조립**한다. 효과: (a) gpt-4o를 책 렌더 경로에서 제거(비용↓), (b) 배경 setting-앵커 결정론 주입(시냇물 고정), (c) 감정→표정 결정론 주입, (d) 차별점 #5("LLM 의존 X, validator 강제")·ADR-0006 결정론 방향과 일치. **커밋 시 ADR 등재.** (이번 서브프로젝트는 방향만 명기 — 실제 저작은 측정 후 별도 스펙.)

**AD-3 · provider 합치기(단일 Gemini 등) 기각 — 지금.** gpt-4o는 prompt caching 봉인(절대룰 #2). 나머지 텍스트(힌트·질문·요약·분석)는 OpenAI 유지, Phase 2 범위 밖. 완전 단일화는 먼 미래·별도 governed sprint.

**AD-4 · Nano Banana Pro = park.** 3배+ 비용($0.134/장)·비활성 상태. Track 3에서 싼 모델이 조연 다중일관성 실패로 측정될 때만 비용 대비 검토.

## 측정 프로토콜 (2티어 · 대표책 1권 · 둘 다 소액)

**대표책**: `family` 테마 / seed 0 / A경로 — 가족 조연·종 일관성·장소 이동(배경 드리프트)을 한 번에 자극. (하네스: `gen_book_preview.ts` 텍스트 + `poc_side_char_consistency.ts` 이미지 네트워크층 재활용.)

- **M-A · 텍스트층** (~1 gpt-4o 콜, ~$0.10): 20p `sceneDescription` 덤프 → `[BACKGROUND]`/`[EMOTION]` 태그가 책 설정에서 드리프트하는지 검사. → 드리프트가 **writer-LLM 층**에서 이미 새는지(=AD-2 결정론화가 정답) 판별. (`gen_book_preview.ts`가 sceneDescription을 덤프하도록 관찰용 확장 필요.)
- **M-B · 이미지층** (~22 Gemini 콜, ~$0.85): **진짜 `useBible=true` + populated `visualAnchor` 경로**(⚠️ PoC 오염 회피 — 폴백 금지)로 초상 1 + 20p 렌더 → PNG 저장.
- **판정**: 내가 5축 관찰표 초안 → **편집장 육안 확정**(Vision judge 미사용 — 메모리 `side-character-consistency-poc`).

**5축 관찰 루브릭 (페이지 카운트)**:
1. 배경: 책 설정에서 벗어난 장소가 뜬 페이지 수 (M-A 태그 + M-B 육안)
2. 감정: 비트 감정이 주인공 표정에 반영 (반영/애매/불일치 3점)
3. 화풍: 아트스타일 흔들린(폴백 수채화 포함) 페이지 수
4. 흰edge: 흰여백·레터박스·비full-bleed 페이지 수
5. 조연: 반복 조연 얼굴/종 드리프트 + **반복 조연 평균 명수**(→ D1 cap 2 보정)
6. (퀵윈 before) 글자: 말풍선·쪽번호·글자 뜬 페이지 수

## 퀵윈 코드 (베이스라인 후 · 별도 브랜치 · 별도 plan)

- **Q1** no-text 강한 블록을 페이지 프롬프트 양쪽 분기(`PAGE_ILLUSTRATION_SAFETY_BLOCK` + 폴백 `IMAGE_STYLE_TEMPLATE`)에 이식 + `NEGATIVE_PROMPT`(`constants.ts:443`) 보강(`speech bubble/caption/label/page number`). (트랙1 T1.1/T1.2)
- **Q2** 폴백 하드닝: `storyBibleReadyForImagePrompt()` false 시 **조용한 수채화 폴백 제거/경고** — 화풍·흰edge 드리프트의 코드 근본. (측정이 발동 빈도 확인)
- **Q3** full-bleed 구도 문구 강화.
- **after 재측정**: 글자·흰edge before/after 카운트로 성공기준 대비 검증.

## 시퀀싱

1. 스펙 커밋 → 편집장 리뷰
2. **측정 M-A → M-B** (진단; 실측 비용 로깅) → 5축 관찰표 → 편집장 육안
3. **퀵윈**(Q1–Q3) writing-plans → 구현 → after 측정 → PR
4. 측정 결과로 **배경/감정/조연 트랙** 우선순위·착수(배경·감정은 AD-2 결정론 저작 방향)

## 위험 / 미확인

- M-B가 진짜 populated bible 경로를 타는지 하네스에서 검증(PoC 오염 재발 방지) — 안 그러면 폴백을 프로덕션 드리프트로 오인.
- Gemini 네거티브 순응률 미확정 → 퀵윈 글자 목표는 "제거"가 아니라 "≤1/20 감소". 완전 0 필요 시 후속 OCR→재생성 루프(YAGNI까지 보류).
- 실제 책 반복 조연 평균 명수 미측정 → D1 cap 잠정.
- AD-2(이미지 프롬프트 결정론화)는 **방향**일 뿐 — 실제 착수 전 별도 스펙에서 산문 결정론과 동일한 커버리지(6테마×경로) 검토 필요.
