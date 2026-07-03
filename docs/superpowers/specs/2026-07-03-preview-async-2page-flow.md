# Spec — 미리보기 async 2장 플로우 재설계 (확정본)

> **상태**: 확정 (design-reviewer 1차 검토 반영). 다음 = 구현(TDD→reviewer→book-gen-judge 수용게이트).
> **근거**: `2026-07-03-book-gen-craft-experiment-results.md`(enricher 인라인 실패→async) + product-strategist(전제 오류 발견) + design-reviewer(20장 하드가정 4개 발견) + 사용자 결정.
> **관련 개편**: PreviewStory §8.3(`docs/DESIGN.md`) — 요정 대기 애니 비주얼.

---

## 0. 한 줄
완주 → 제목 3개(요약 표시 X) → 선택 즉시 스토리북 화면 → 요정 애니 뒤에서 **첫 2장만 포그라운드 생성(enrich2+render2+image2, ~25s)** 표시, **18장은 결제 전 백그라운드** 생성 → 결제 시 즉시 해제. **텍스트·그림·음성 모두 2장 무료, 3장부터 잠금.**

## 1. 문제
- enricher 인라인(chat-summary 동기)이 58-67s + 50% fail-open으로 실패(수용게이트). → async 필요.
- 현재 결제 전 20장 텍스트 전량 생성(느림) + 텍스트 20장 전부 무료(그림·음성은 2장 — 비일관, 3장부터 음성 끊김).

## 2. 확정 유저 플로우
```
질문 끝 → "제목을 생성해볼께~"(현 유지) → 제목 팝업 3개(요약 X)
→ 선택 → 즉시 PreviewStory 진입
   ├ 0장: 🧚 "요정이 [아이이름]의 책을 쓰고 있어요" 애니
   ├ 1장 준비(~25s): 요정 걷힘 + 1장(텍스트+그림+음성) 표시, 2장 "🖌️ 그리는 중"
   └ 2장 준비: 첫 2장 완성 = 무료 미리보기
   (동시에 백그라운드: 18장 enrich+render+image)
→ 페이월(3장~: 텍스트·그림·음성·PDF 잠금)
→ 결제 → 18장 이미 준비됨 → 즉시 해제 + PDF
```

## 3. 확정 결정
| # | 결정 |
|---|---|
| D1 | 미리보기 = **전부 2장**(텍스트·그림·음성, FREE_PREVIEW_PAGES=2). 3장부터 잠금. **(불변)** |
| D2 | **제목 먼저**, **요약 줄글 표시 제거**. chat-summary는 titles+outline+factPack+storyBible 빠르게(enrich X). |
| D3 | 생성은 **화면 전환 후** PreviewStory에서 트리거(요정 뒤). |
| D4 | **첫 2장 포그라운드**(enrich beat1-2 + render page1-2 + image2, ~25s). **1장 되는대로 표시**(progressive). |
| D5 | **18장은 결제 전 백그라운드**(enrich beat3-20 + render + image). 결제 시 **즉시 해제**(재생성 X). 이탈자 비용=gpt-4o 텍스트 소액 수용. |
| D6 | **outline 유지**(뼈대+enrich 대상+캐릭터앵커). 요약 줄글만 미표시. Q&A→직접20장 금지(품질 파괴). |
| D7 | FREE_PREVIEW_PAGES 상수 + 기능 flag → 런칭 후 "2 vs 4 vs 결말잠금" A/B·롤백. |

## 4. design-reviewer 4개 [심각] → 처리 (구현 필수)
| # | 문제(코드가 20장 하드가정) | 처리 |
|---|---|---|
| ① | `beatEnricher.ts:124` `checkEnrichSanity`가 `length!==20`이면 즉시 fail — 부분 enrich(2/18) 100% 폐기 | **부분 길이 허용**으로 수정: length가 "요청 범위 크기"와 일치하면 통과. mustInclude 커버리지 검사는 **전체 outline 문맥 기준**(부분 beat엔 미적용 or 완화). node:test 추가. |
| ② | `commitmentRegistry.ts:56` 체호프 회수가 `pages` 전체를 20장 가정(마지막 1/3 인덱스·엔티티 스캔) | 18장 배치에서 **따로 안 돌림**. `generate-story-pages`의 repair 게이트에 넘기는 `pages`를 **첫2장+18장 합본(20장, pageNumber 기준)**으로 구성해 1회. or 회수보장을 outline 단계로. |
| ③ | `StoryStudio.tsx:1569` 결제 전 `dbCompleteStory(20장, status=completed)` + `PreviewStory.tsx:292` 책장재열람 무조건 해제 → 미결제 노출 | **one-way door·최우선**. `dbCompleteStory`를 **결제 후로 이동**. 미리보기 단계 DB= "preview"(2장) 상태. `:292` 무조건 `setHasPaidDigital(true)` → **DB의 실제 결제상태 기준**으로. resume/PDF 경로 텍스트 잠금 정합. |
| ④ | priorPages(첫2장 텍스트) 계약 없음(zod·프롬프트·배선 부재) | **신설**: `generateStoryPagesBodySchema`에 `pageRange`+`priorPages` 필드, `buildStorybookSystemPrompt`에 priorPages 블록(문체 연속), PreviewStory가 `generatedStorybook`의 첫2장을 18장 호출에 실어보냄. producer→consumer 배선 확인(orphan 금지). |

**안전 지점(reviewer 확인)**: `pageRepair.ts`(mergeByScore/selectRepairTargets)·`hookGenerator.ts`(짝수&<20)는 절대 pageNumber 기준이라 배치 쪼갬 안전. `globalIssues` 통계만 배치 기준 왜곡(로깅 only, 출고 영향 X).

## 5. 컴포넌트별 변경
1. `chat-summary-titles/index.ts`: enrich 미실행(이관). titles+outline20+factPack+storyBible 반환. `enrichedPages`/`outlineValidation`(orphan) 정리. `result.outline20.length===20` 가드는 유지(outline은 20장).
2. `StoryStudio.tsx`: 제목 선택 → 요약 표시 없이 즉시 PreviewStory navigate. 생성 트리거 이관. 결제 전 `dbCompleteStory` 제거/이동(③).
3. `generate-story-pages/index.ts`: `pageRange` + `priorPages` 수용. 렌더 전 **범위 beat enrich**(beatEnricher, 전체 outline 문맥). commitment/repair는 합본 20장 기준(②).
4. `_shared/pipeline/beatEnricher.ts`: 범위 enrich + `checkEnrichSanity` 부분길이 허용(①). `mergeEnrichedBeats` 재사용. 인라인(chat-summary) 배선 제거.
5. `PreviewStory.tsx`: 첫2장 포그라운드 트리거 + 18장 백그라운드 트리거. 요정 대기(Lottie placeholder). progressive(1장 표시). **텍스트 페이지>FREE_PREVIEW_PAGES 잠금(신규, :855 TextPage)**. `:292` 결제상태 정합(③). 페이월 카피 재작성(:1009 — "결말이 궁금하죠·이 목소리로 나머지도").
6. `storyConstants.ts`: FREE_PREVIEW_PAGES가 텍스트 공개범위도 결정(문서화).
7. `validateRequestBody.ts`: `generateStoryPagesBodySchema`에 pageRange·priorPages.
8. 측정 훅: 미리보기 진입→결제 전환율 + 생성 latency(p50/p90) 로깅.

## 6. 일관성 & 품질 (구현 후 book-gen-judge로 검증)
- **캐릭터/그림**: Vision 앵커/참조 portrait가 2장·18장 공통 payload에 실림 확인. ⚠️ 메모리 `appearance-lock-inactive`: 텍스트 lock은 비활성, 일관성은 **참조 portrait**(`pickPortraitDataUrlFromPayload`) 담당 → 18장 호출 시점 payload에 portrait dataUrl 살아있는지 필수 확인.
- **플롯**: outline20 전체가 chat-summary에서 확정 → 18장 같은 뼈대.
- **문체 연속성**: 18장이 priorPages(첫2장)+outline 문맥 받음(④).
- **첫2장 불변**: 미리보기 2장 = 결제후에도 그대로(3-20만 추가).
- **수용게이트**: 2+18 쪼갠 책 1권 book-gen-judge로 문체연속·품질(≥5.4)·캐릭터일관 확인.

## 7. Flag & 롤백
- 기능 flag(신규)가 **생성위치·트리거·pageRange·텍스트잠금 전부 감쌈** → OFF=현 플로우 byte방향 복귀.
- ⚠️ **DB status(③)는 flag로 못 되돌림**(기록된 row) — status 스킴을 flag와 **독립**으로, 마이그레이션 안전하게 설계.
- enrich: page-gen 내 async(타임아웃 압박 0), per-range timeout+fail-open 유지(요약 beat 회귀).

## 8. 수용 기준
- [ ] 첫 1장 표시 < ~30s (progressive)
- [ ] 미리보기 2장 = 텍스트+그림+음성, 결제후 불변
- [ ] 18장 백그라운드 완료 시 결제 즉시 해제(재생성 X)
- [ ] 18장 문체 연속(book-gen-judge)·캐릭터 외형 동일
- [ ] 미결제 2장 row를 책장/resume에서 열어도 잠금 유지(③ 검증)
- [ ] 기능 flag OFF=현 플로우 동일
- [ ] 미리보기→결제 전환율 로깅 작동
- [ ] npm test/typecheck/deno clean · reviewer PASS

## 9. 범위 밖
- 화려한 bespoke 요정 비주얼 → PreviewStory §8.3 디자인 패스(이 스펙은 Lottie placeholder).
- Strong enricher → sprout 안정화 후.
- 텍스트 2p vs 20p vs 결말잠금 A/B → 런칭 후 실사용자 데이터.
- Toss 실결제(Phase 3D).
