# 캐릭터 초상 생성 지연(백그라운드) — 설계

> 2026-07-01. 온보딩에서 **캐릭터 이미지 생성 대기**가 길어 이탈/지루함 유발. 이미지 생성 화면을 **제거**하고 초상을 **질문 진행 중 백그라운드로 생성**해, 미리보기 시점엔 이미 준비돼 있게 한다. 일관성 앵커(참조 초상)는 **보존**(절대룰 #8). Principal Engineer 진단 기반(추측 아님, 코드 근거).

## 문제
현재 온보딩: 캐릭터 텍스트(2 서브스텝) → **`CharacterImageSelection`(초상 3중 lazy 생성·선택, 느림)** → 레벨/테마 → 질문. 초상 생성 대기가 **질문 시작 전 가시적 병목**.

## 목표
- 초상 생성 **화면(대기)을 사용자에게 안 보이게** 한다.
- 초상은 **질문 중 백그라운드**로 생성 → **미리보기(Q4 경계)** 시점엔 준비 완료 → 대기 숨김.
- **미리보기 ↔ 20페이지 캐릭터 일관성은 현재 수준으로 보존**(같은 초상 참조).

## 범위
**IN:**
- `CharacterImageSelection`(이미지 생성 화면) **제거**. 캐릭터 텍스트 2 서브스텝(`BookCreationCard`) + 레벨 화면(`StoryDetailsCard`)은 **무변경 유지**. (온보딩 4화면 → 3화면.)
- **랜덤 스타일 1장** 초상을 질문 시작 시 백그라운드 생성(A). 사용자 스타일 선택 없음(랜덤 = 책 화풍 랜덤, 캐릭터 정체성은 텍스트로 정의).
- **미리보기 폴백(B)**: 미리보기 도달 시 초상이 없으면(느림/실패) 그 시점에 초상 생성 → 기존 미리보기 로딩 UI가 대기를 덮음. → **초상 없이 나가는 경로 없음**.
- 초상 URL을 `visualAnchor.selectedImageUrl` + `character.avatarImageUrl`에 **패치 + 전파**(미리보기·20p·책장 커버·영속화).

**OUT:**
- 캐릭터 텍스트 입력 UI 변경(2 서브스텝 그대로).
- 사용자 스타일 선택 복원(랜덤 확정).
- **appearance CHARACTER LOCK 재배선**(별도 이슈, 메모리 `appearance-lock-inactive` — 이번 변경 무관, 플래그만).
- 초상 생성 자체(edge `generate-character-images`)는 무변경 — 호출 위치·시점만 이동.

## 핵심 불변식 (P0 요구사항)
1. **일관성 앵커 보존**: 미리보기 이미지와 20페이지 이미지는 **같은 초상 URL을 참조**해야 한다. 초상이 A든 B(폴백)든, **그 동일 URL이 `visualAnchor.selectedImageUrl`에 저장돼 20p 생성까지 전파**돼야 한다. (이게 안 되면 미리보기↔책 캐릭터 어긋남 — 이 작업의 1순위 검증 항목.)
2. **초상 부재 출고 금지**: 미리보기·20p가 초상 없이 생성되는 경로가 없어야 한다(폴백 B가 보장).
3. **텍스트 흐름 무지연**: 질문 진행은 초상 생성을 절대 기다리지 않는다(백그라운드).

## 현행 코드 근거 (검증됨)
- 온보딩 3-step wizard: `HomePage.tsx:282-301`. Step2=`CharacterImageSelection`가 `createStoryBible`을 만들어 navigation state로 넘김(`HomePage.tsx:62-78`).
- 일관성 앵커 = **참조 초상 이미지**: `generate-images`가 `referenceImageUrl`/`referenceImageDataUrl`로 페이지 일관성, 미첨부 시 경고(`generate-images/index.ts:83-117`). `createVisualAnchor`는 appearance 미포함(`bookTypes.ts:154`).
- 미리보기 트리거 = **Q4 경계**(`PREVIEW_AFTER_QUESTION=5-1=4`, `storyConstants.ts:28`), 답 3개 스냅샷 → 초상은 **Q3 답변까지** 필요. 미리보기 파이프라인 `runPreviewSamplePipeline`(`StoryStudio.tsx:501`)가 `getPreviewReferenceImageUrl()`(`:477`)로 초상 URL 사용.
- `generate-character-images` **단일 호출부** = `CharacterImageSelection.tsx:54`.
- `selectedArtStyleVariantIndex`는 아트스타일 인덱싱에만 사용 → **랜덤 대입 안전**(`bookTypes.ts:171`).
- 초상 소비처: 미리보기·PreviewStory(20p, `PreviewStory.tsx:114-139`)·영속화(`storyStorage.ts`는 data:URL만 제거, public URL 보존).

## 아키텍처

```
[BookCreationCard 2서브스텝] → [StoryDetailsCard 레벨/테마] → "시작"
                                                                  │
                                          navigate(state:{character, theme, level, ...})
                                                                  │ (storyBible에 selectedImageUrl 아직 없음)
                                                                  ▼
                                                          StoryStudio 진입
   ┌──────────────────────────────────────────────────────────────┐
   │ (mount) 랜덤 styleIdx 선택 → generate-character-images(variantIndex) │  ← 백그라운드 fire
   │        결과 URL → portraitRef(Promise/상태)                          │
   │ [Q1..Q3 질문/답변]  ← 초상 생성과 병렬, 텍스트 무지연                  │
   └──────────────────────────────────────────────────────────────┘
                                                                  │ Q4 경계 미리보기
                                                                  ▼
   runPreviewSamplePipeline:
     await portraitRef → 준비됨? 즉시 사용 / 없음? 그 자리서 생성(폴백 B)
     → 초상 URL을 visualAnchor.selectedImageUrl + character.avatarImageUrl 패치
     → 미리보기 장면 생성(참조=초상) + 이후 20p·저장·커버 동일 초상 참조
```

### 컴포넌트/책임
- **온보딩(HomePage)**: `CharacterImageSelection` 제거. Step2→Step3 배선 정리. `handleStep2Complete`(초상 선택·bible 생성) 제거/이동. navigate state에서 **완성 storyBible 대신 초상 없는 partial**(또는 character만) 전달.
- **초상 생성 유닛(신규, StoryStudio 소유)**: 랜덤 styleIdx 선택 + `generate-character-images` 호출 + 결과 URL 보관 + `visualAnchor`/`avatarImageUrl` 패치. 단일 책임, `useRef`/상태로 Promise 보관(navigation state에 Promise 전달 불가 — 직렬화 안 됨 → StoryStudio 내부에서 생성).
- **미리보기 파이프라인**: 기존 `runPreviewSamplePipeline`에 **초상 await + 폴백 생성** 삽입. 준비 시 즉시.
- **StoryBible 계약(명확화)**: artStyle이 **랜덤 styleIdx로 결정**되고 styleIdx는 **StoryStudio에서 선택**되므로, **visualAnchor(bible)는 StoryStudio가 구성**한다. HomePage/navigate는 **storyBible 없이 `character`(+theme/level)만** 넘김(현재 `StoryStudio.tsx:329`가 `location.state?.storyBible ?? null`로 null 허용). StoryStudio가 (1) 랜덤 styleIdx 선택 → (2) `createStoryBible(character, "", styleIdx)`로 초기 bible(초상 URL 빈값, artStyle 채움) 구성 + `visualAnchorBibleRef` 설정 → (3) 초상 resolve 시 `selectedImageUrl` 패치.

## 데이터 흐름 (전파 — P0)
1. StoryStudio가 초상 URL 확보(A 또는 B).
2. `visualAnchorBibleRef.current.visualAnchor.selectedImageUrl` + `character.avatarImageUrl` 갱신.
3. 미리보기·20p 생성 payload가 이 갱신된 값을 읽음.
4. 영속화(`storyStorage`/DB write-through)가 갱신된 초상 URL을 저장 → 책장 커버 채워짐.
   - ⚠️ 영속화 타이밍이 초상 patch보다 빠르면 커버 누락 → patch 후 재저장 또는 저장 시 최신값 읽기 확인.

## 에러·엣지
- **A 실패/느림** → **B 폴백**(미리보기 시 동기 생성, 기존 로딩 UI가 대기 표시). 무한 실패 시: 재시도 1-2회 후에도 실패면 미리보기 에러 토스트("잠시 후 다시") — 단 이 경로는 드묾(edge에 모델 폴백 존재).
- **빠른 클릭러 레이스**: 미리보기 진입 시 초상 미완 → `await`가 잡음(미리보기 로딩에 흡수).
- **이어하기(resume)**: 이미 초상 있는 저장 동화 복원 시 재생성 금지(기존 URL 사용).

## 테스트/검증 계획
- 순수 로직(있으면): 랜덤 styleIdx 선택기, 초상 patch 헬퍼 → node:test.
- 통합/수동(실제 책 1권 × 2 시나리오):
  - **정상 페이스**: 초상이 Q3 전 완료 → 미리보기 즉시 → 미리보기 캐릭터 = 20p 캐릭터 동일 초상 참조 확인.
  - **빠른 클릭러**: Q1~Q3를 빠르게 → 미리보기 진입 시 초상 미완 → await/폴백 동작 → 초상 정상 + 일관성 확인.
  - **책장 커버**: 완료 후 책장에 커버(초상 반영) 채워짐 확인(전파 검증).
- reviewer 게이트(비자명 변경·공유 흐름·절대룰 #8).

## 절대룰 점검
- **#8(일관성 흐름 보호)**: 초상 생성을 **없애지 않고 이동만** → 앵커 보존. 위반 아님. (단 전파 P0 준수 필수.)
- 모델캐싱(#2): 무관. 실물책: 무관.
- 브랜치 격리: `feat/character-portrait-deferral`.
- Sprout/Strong 양쪽: 온보딩·미리보기 공통 경로 → 양쪽 검증.
- Free/유료: 초상은 무료 구간 온보딩. 결제 후 20p도 같은 초상 참조.
- Edge 배포: `generate-character-images`는 **코드 무변경**(호출 위치만 프론트에서 이동) → **엣지 재배포 불필요**, 프론트(Vercel)만.

## 기각한 대안
- **Option B 단독(미리보기에서만 생성)**: 대기를 미리보기로 이동만 → 그 자리서 로더 노출. A(백그라운드)로 숨기고 B는 폴백으로만.
- **한 화면 합치기(캐릭터+레벨)**: 필드 8개 밀도↑, 모바일 빽빽 → 2단계 유지.
- **참조 없이 진행(열화)**: 폴백 B가 초상을 보장하므로 불필요.
- **appearance 락 이번에 살리기**: 범위 밖(별도 메모리 추적).

---

관련: 메모리 `appearance-lock-inactive`(별도 후속) · `conversion-priority-decision` · [[design-overhaul-planned]](온보딩 UI는 추후 전면 개편 대상 — 이번은 기능만).
