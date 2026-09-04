# 랜딩 샘플북 팝업 — 실제 완성본 3권 (한2·영1)

- 편집장 승인: 2026-09-04 · 결정 브리프 `1-A · 2-A · 3-A`
- lane: FULL · 브랜치 `feat/landing-sample-book-popup`

## 0. 목표와 성공기준

**목표** — 랜딩 「이런 동화책이 완성돼요」의 표지를 누르면 **그 자리에서 팝업이 열리고**, 결제한
유저가 받는 동화책을 본문 10쪽 + 부록 4칸까지 그대로 읽는다. 후기·별점 없음. **라우트 이동 없음.**

**전체 성공기준** (Phase별 기준은 각 절에)
1. 누른 표지 = 열린 책의 표지 (같은 이미지 파일)
2. 표지 → 본문 10쪽 → 부록 4칸 → 뒤표지까지 끊김 없이 (데스크탑 펼침 / 폰·태블릿 세로 한 쪽)
3. 영어 책은 본문·편지·부록 낱말이 전부 영어
4. 팝업을 열기 전까지 랜딩 초기 전송량 증가 **0 KB**
5. 팝업 안에서 결제·인증·이미지생성 Edge 호출 **0회**

## 1. 확정 사항 (재론 금지)

| 축 | 결정 |
|---|---|
| 경험 깊이 | **완본** — 표지 + 본문 10쪽 + 부록 4칸 전부 열림 + 읽어주기 (1-A) |
| 3권 | 마법 s0A「마법 숲」(한·3D CGI·동물) / 가족 s1A「고소한 부엌」(한·크레용·사람) / 모험 s3B「깜깜 동굴」(영·2D 치비·동물) (2-A) |
| 진입점 | 「이런 동화책이 완성돼요」 표지 3장을 **새 샘플북의 진짜 표지로 교체**, 표지 클릭 = 팝업 (3-A) |

## 2. 구조 — 무엇을 새로 쓰고 무엇을 재사용하는가

**재사용(포크 금지)** — 이 목록이 이 설계의 핵심이다. 책 렌더러를 두 벌로 만들면 DESIGN.md §8.3이
쌓아 온 판형·치수 규칙이 갈린다.

| 재사용 | 무엇을 주는가 |
|---|---|
| `components/book/BookPages.tsx` | 표지·그림쪽·글쪽·펼침쪽·편지·뒤표지 조판 |
| `hooks/use-single-page-book` · `lib/flipbookDims` | 판형(방향 기반)·치수·데스크탑 배율 — §8.3 |
| `components/appendix/appendixPages.tsx` `buildAppendixLeaves` | 부록 4칸 전부 |
| `lib/appendix/selectAppendixWords` | 그 책의 낱말 (theme·background·language 입력) |
| `components/ReadAloudPlayer` + `PersonaPicker` | 읽어주기 |
| `prompts/companionBook.ts` `buildAuthoredBookOutputs` | 10쪽 산문 — **LLM 0콜** |

**새로 쓰는 것 4개**

| 파일 | 책임 |
|---|---|
| `src/lib/sampleBooks.ts` | 샘플북 3권의 데이터(제목·저자·테마·배경·언어·10쪽 본문·이미지 경로) |
| `src/components/sample/SampleBookViewer.tsx` | 팝업 **안**의 책 — 플립북 + 부록 + 읽어주기 |
| `src/components/sample/SampleBookDialog.tsx` | 팝업 **껍데기** — 표지에서 확대되는 전이·닫기·포커스 |
| `scripts/gen_sample_book.ts` | 책 3권을 실물로 뽑는 제작기 (초상→표지→본문 10장) |

**데이터 형식** (`sampleBooks.ts`)
```ts
interface SampleBook {
  id: string;            // "magic-s0A"      — 이미지 폴더명과 동일
  language: "ko" | "en";
  title: string; authorName: string; heroName: string;
  theme: StoryTheme; background: string; branch: 0 | 1;  // ← 부록 낱말 선택 입력
  coverImageUrl: string;                                  // /assets/sample-books/<id>/cover.webp
  pages: { number: number; content: string; imageUrl: string }[];  // 10
}
```
이미지는 `public/assets/sample-books/<id>/` 정적 파일 — DB·Storage·Edge 경유 0.

---

## Phase 1 — 책 3권을 실물로 뽑는다

`scripts/gen_sample_book.ts <theme> <seed> <A|B> --lang ko|en --hero <이름> --style <0|1|2>`

1. 10문항 완주 시뮬레이션(`renderAuthoredTurn` + `deriveGameStateV2`) → `buildAuthoredBookOutputs`
   → 제목·10쪽 산문·factPack. **OpenAI 호출 0회** (라이브와 동일한 결정론 경로)
2. 주인공 초상 1장 생성(Gemini `CHARACTER_MODEL_PRIMARY`) → `extractCharacterAppearance`(Vision)
   → `visualAnchor.appearance` — **캐릭터 락**(절대룰 #8)을 우회하지 않는다
3. 표지 1장 + 본문 10장 렌더 — `buildPageImagePrompt` + SceneSpec, 초상을 참조로 첨부
4. webp 변환 → `public/assets/sample-books/<id>/` + 메타 JSON stdout

**성공기준 (Phase 1)**
- [ ] 3권 × (표지 1 + 본문 10) = **33장 전부 생성**, 실패 0장
- [ ] 각 권의 10쪽 본문에 `%TOKEN%`·`{주인공}` **미치환 잔존 0건** (grep으로 증명)
- [ ] 영어 권은 10쪽 전부 영어 (한국어 폴백 0쪽 — `bookBodyProseEn` 반환값으로 확인)
- [ ] 세 권의 주인공 얼굴이 그 권 안에서 일관 (편집장 육안 1회)
- [ ] 새 `gpt-` 호출부 추가 0건 (절대룰 #2 — grep으로 증명)

**검증 방법**: 33장 컨택트시트 1장 + 본문 3권 전문 → 편집장 아티팩트 1회 검수.

---

## Phase 2 — 팝업 안의 책 (뷰어)

`SampleBookViewer.tsx` — `SharedStory.tsx`(287줄, 결제·인증·이미지생성 0회 원칙)를 골격으로,
부록 4칸과 읽어주기를 더한다.

리프 구성 = 편지(데스크탑) · 표지 · 본문 10쪽 · **부록 4칸** · 빈장 · 뒤표지.
- `hasPaid={true}` — 완본이므로 부록 4칸 전부 열림
- 🔴 `restoreAppendixProgress(book.id)` — `appendixBus`는 **모듈 전역**이라 A책을 끝내고 B책을
  열면 "다 했어요"로 열린다 (`PreviewStory.tsx:1821` 동일 사고 기록, `appendixCrossBook.test.tsx`)
- 읽어주기는 `ReadAloudPlayer` **인스턴스 1개**만 (§8.3 — 둘이면 목소리가 겹친다)

**성공기준 (Phase 2)**
- [ ] 3권 각각 표지→10쪽→부록 4칸→뒤표지까지 끝까지 넘어간다 (브라우저 실측 캡처)
- [ ] 부록 4칸의 활동(듣고 찾기·뜻 알기·글자 쌓기·질문하기)이 **실제로 동작**한다
- [ ] A책 부록 완주 후 B책을 열면 부록이 **처음 상태**다 (교차 회귀)
- [ ] 팝업 열람 중 네트워크 탭에 `generate-images`·`confirm-payment`·인증 요청 **0건**
- [ ] `<audio>` 인스턴스가 언제나 1개

---

## Phase 3 — 팝업 껍데기 + 랜딩 배선

**전이** — 「그 권수가 클릭되어 팝업처럼 보이도록」:
누른 표지의 화면 좌표를 재고(`getBoundingClientRect`), 팝업을 **그 자리·그 크기**로 띄운 뒤
한 프레임 뒤 최종 위치·크기로 `transform` 전이한다(FLIP). 260ms `ease-out`, 그다음 책이 나타난다.
`prefers-reduced-motion`이면 전이 없이 페이드. 새 keyframe을 만들지 않는다 — DESIGN.md §6 모션
언어 안에 머문다(등장=스케일, 0.15~0.3s 대역).

**랜딩** — `HomePage.tsx:764` `StoryVarietyShowcase`의 표지 3장을 새 샘플북 표지로 교체하고
`onOpen(bookId)`를 넘긴다.
⚠️ `storybookSample5`는 **히어로 스택도 같이 쓴다**(`HomePage.tsx:508`) — 교체 시 맨 위 첫인상도
바뀐다. 히어로는 이번에 **클릭 배선하지 않는다**(3-A, C안 기각).

**성공기준 (Phase 3)**
- [ ] 표지 클릭 → 팝업. **URL이 바뀌지 않는다** (라우트 이동 0)
- [ ] Esc·바깥 클릭·닫기 버튼 셋 다 닫힌다. 닫기 버튼 ≥ 44×44px
- [ ] 열리면 포커스가 팝업 안으로 갇히고, 닫으면 눌렀던 표지로 돌아온다
- [ ] `prefers-reduced-motion: reduce`에서 확대 전이가 없다
- [ ] 랜딩 첫 로드 전송량이 개편 전과 **동일**(샘플북 이미지 0장 요청) — 네트워크 실측 전/후 표

---

## Phase 4 — 게이트

- [ ] `npm run verify` (test + typecheck + docs-lint) 초록
- [ ] 브라우저 실측: 3권 × {데스크탑 1280 · 태블릿 세로 820 · 폰 390} = 9경로 캡처
- [ ] 가로 스크롤 0 (전 폭)
- [ ] reviewer 에이전트 PASS → 커밋 트레일러
- [ ] 배포 필요 없음(Edge 변경 0) — Vercel Git 자동배포로 라이브 확인

## 3. 하지 않는 것

- 실물책·결제 옵션 (절대룰 #1)
- 모델 변경 (절대룰 #2) · Edge Function 신설·수정
- 히어로 스택 클릭 배선 (3-A에서 C안 기각)
- 후기·별점·공유 버튼
