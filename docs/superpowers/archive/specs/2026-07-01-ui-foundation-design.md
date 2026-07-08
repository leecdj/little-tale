# UI 파운데이션 (디자인 시스템) — 설계 스펙

> **구현 상태 (2026-07-05):** **✅ 파운데이션 완료.** §8 화면별 레이아웃은 **별도 후속** — `docs/BACKLOG.md` "UI 잔여", `docs/UI-CONSISTENCY-AUDIT.md`.

**작성일:** 2026-07-01
**브랜치:** `feat/ui-foundation`
**타겟 스펙(단일소스):** [`docs/DESIGN.md`](../../DESIGN.md) — 색·폰트·모션·컴포넌트의 정확한 값은 전부 여기. 이 문서는 *어떻게 안전하게 적용할지*를 정의한다(값 중복 금지, DESIGN.md 섹션 참조).

---

## 1. 목표 (한 문장)

화면 파일(HomePage/StoryStudio/PreviewStory 등)을 **0 터치**로, 전역 토큰·폰트·모션 + 공용 프리미티브만 목업 방향으로 재스타일해서 앱 전체 룩을 새로 입힌다. 프리미티브가 자동 전파되므로 대부분 화면이 코드 변경 없이 새 룩을 얻는다.

## 2. 범위 (이 spec = 파운데이션만)

UI 개편 전체는 DESIGN.md가 담지만, 한 spec엔 너무 크다. **파운데이션(전역·표현)** 만 이 spec으로 하고, **화면별 서지컬 레이아웃(DESIGN.md §8)은 별도 후속 spec**으로 분리한다(각 화면 mobile-first + 채택/스킵 + design-reviewer + 시각확인). 근거: 파운데이션은 전역·저위험이고 프리미티브 리스타일만으로 룩의 대부분을 확보한다.

**이 spec 포함:** DESIGN.md 커밋 + CLAUDE.md 룰 · 폰트(§2) · 색 토큰 추가(§3) · 모션 세트(§6) · 프리미티브 리스타일/신규(§7) · /_design 검증 라우트.
**이 spec 제외(후속):** 화면별 레이아웃(§8), 아이콘 전면 통일(§9, 화면 터치 유발), 브랜드 일러스트 토큰.

## 3. 아키텍처 / 접근

전부 **표현 레이어 + append 방식**. 기존 구조·API·핸들러·상태 무변경. 토큰·className·cva variant만 조정하거나 추가한다. 화면 파일은 이 spec에서 건드리지 않는다.

## 4. 파일 구조 (생성/수정 맵)

| 파일 | 작업 | 책임 |
|---|---|---|
| `docs/DESIGN.md` | 커밋(생성됨) | UI 타겟 단일소스 |
| `CLAUDE.md` | 수정 | "새/변경 UI는 DESIGN.md 따름" 룰 1줄 추가 |
| `index.html` | 수정 | Google Fonts preconnect + link (라틴 2 + 한글 3) |
| `tailwind.config.ts` | 수정 | `fontFamily`(sans/serif/display) 추가 + §6 keyframes/animation **추가**(기존 유지) |
| `src/index.css` | 수정 | `--paper`·`--ink` 토큰 추가 + §6 reduced-motion 가드. 기존 토큰·keyframes 유지 |
| `src/components/ui/button.tsx` | 수정 | §7.1 조정(아이 CTA 굵기·컬러그림자). variant/size/API 무변경 |
| `src/components/ui/card.tsx` | 수정 | §7.2 유지 수준 미세조정(제목 serif 옵션) |
| `src/components/ui/input.tsx` | 수정 | §7.3 포커스 링·높이 확인(대부분 유지) |
| `src/components/ChatBubble.tsx` | 수정 | §7.4 리스타일. props(`message/isAI/className/characterName/characterImageUrl`) 무변경 |
| `src/components/ChoiceButtons.tsx` | 수정 | §7.5 리스타일. props(`choices/onSelect/disabled/selectedChoice`) 무변경 |
| `src/components/ui/ProgressStars.tsx` | 생성 | §7.6 별 트레일 |
| `src/components/ui/IllustrationPlaceholder.tsx` | 생성 | §7.7 코팅 자리표시 |
| `src/components/ui/Mascot.tsx` | 생성 | 마스코트 아바타(bob) |
| `src/pages/DesignPreview.tsx` | 생성 | /_design 검증 페이지 |
| `src/App.tsx` | 수정 | `<Route path="/_design" element={<DesignPreview/>} />` 1줄 추가 |

## 5. 유닛별 설계

### U1 — DESIGN.md 커밋 + CLAUDE.md 룰
- `docs/DESIGN.md`(작성 완료) 커밋.
- CLAUDE.md에 룰 추가(Tech Stack 또는 작업원칙 근처): "UI를 새로 만들거나 바꿀 때는 `docs/DESIGN.md`를 단일 기준으로 따른다(토큰·폰트·모션·컴포넌트 스펙). 하드코딩 hex/폰트 금지."
- **[확인법]** `git show`에 DESIGN.md 한글 정상 + CLAUDE.md diff 1블록.

### U2 — 폰트 (DESIGN.md §2)
- index.html `<head>`에 preconnect 2 + link 1(정확한 href = DESIGN.md §2 도입방법 1의 그 문자열, 한글 3종 포함).
- tailwind.config `theme.extend.fontFamily` = sans/serif/display (DESIGN.md §2 도입방법 2 그대로).
- body는 이미 `font-sans` 적용됨(index.css body). Quicksand+Gowun Dodum 스택이 자동 적용됨.
- **[확인법]** /_design 상단 폰트 샘플 블록(아래 U6) + Vercel preview에서 한글이 Gowun Dodum/Jua로 렌더.

### U3 — 색 토큰 (DESIGN.md §3)
- index.css `:root`에 `--paper: 40 50% 98%`, `--ink: 28 30% 22%` 추가.
- tailwind.config colors에 `paper`/`ink` 매핑 추가(`hsl(var(--paper))` 등) — 후속 플립북 spec에서 소비.
- 기존 토큰 전부 유지(값 변경 없음 — 이미 목업과 정합).
- **[확인법]** /_design 색 스와치에 paper/ink 포함.

### U4 — 모션 세트 (DESIGN.md §6) ⚠️ **additive 안전 결정**
- tailwind.config `theme.extend.keyframes`/`animation`에 §6 신규 4종 **추가**: `bob`, `shim`, `twinkle`, `flip`. (정의 = DESIGN.md §6 표.)
- `pop`은 **index.css에만 존재**(config엔 없음 — design-reviewer 확인). index.css의 `@keyframes pop`·`.animate-pop` 유틸을 §6 값으로 **갱신**(config에 pop 추가 안 함 → 이중정의 회피). `animate-pop` tsx 소비처는 현재 0(신규 ChoiceButtons만 소비)이라 갱신 blast radius = 0.
- `spin`(로더 링)은 Tailwind 내장 `animate-spin` 사용 — 신규 keyframe 불필요.
- ⚠️ **기존 애니메이션(`fade-in`·`scale-in`·`bounce-gentle`·`float` in config, `wiggle`·`float`·`celebrate` in index.css)은 삭제하지 않는다.** 실사용 소비처 = `animate-fade-in`(6곳)·`animate-spin`(3곳). 삭제하면 화면을 건드려야 하고(0-터치 위반) 침묵 파손. 기존→신규 이관은 화면별 후속 spec에서. (참고: `float`는 config -12px/index.css -8px로 이미 이중정의·값 불일치이나 소비처 0이라 무시.)
- index.css에 `@media (prefers-reduced-motion: reduce)` 가드 추가: **장식용** 무한 반복 모션(bob/shim/twinkle/float/bounce-gentle/wiggle) 정지. **`animate-spin`(로딩 스피너)·`fade-in`(등장)은 제외** — 기능성 피드백 유지(design-reviewer 지적).
- **[확인법]** /_design 각 애니메이션 데모 + reduced-motion 토글 시 장식모션만 정지(로더는 계속 회전).

### U5 — 프리미티브 (DESIGN.md §7) — API 무변경, className/variant만
- **Button(§7.1):** 아이 대상 CTA variant(hero/cute)에 `font-extrabold` + 컬러 그림자 적용. variant/size 이름·개수·기본값 무변경.
- **Card(§7.2):** 거의 유지. CardTitle에 serif 옵션(조정).
- **Input(§7.3):** 포커스 링·높이 확인(대부분 유지).
- **ChatBubble(§7.4):** AI 버블 라운딩/마스코트 아바타/"이야기 친구" 라벨·읽어주기 컨트롤 자리·타이핑 인디케이터. `MessageCircle` 아바타 → Mascot(U5 신규)로. **props 5개 시그니처 무변경**. AI 라벨 텍스트는 DESIGN.md §7.4대로 `"Little Tale"→"이야기 친구"` 교체(displayName 반환 구조는 유지, 브랜드명 5곳은 별개·유지). `animate-fade-in`은 유지.
- **ChoiceButtons(§7.5):** 큰 카드형·좌측 컬러 아이콘 타일·장면색 테두리 로테이션·pop stagger·숫자배지→색/아이콘. **props 4개 무변경**(`onSelect(choice)` 시그니처 유지).
- **ProgressStars(§7.6, 신규):** props `{ total: number; current: number; className?: string }`. 채운별/빈별 + 현재 별 glow. clip-path 별(DESIGN.md §7.6 폴리곤).
- **IllustrationPlaceholder(§7.7, 신규):** props `{ label?: string; sceneColor?: 'lilac'|'mint'|'peach'|'sky'; className?: string }`. 대각선 해칭 + 장면색 + monospace 라벨.
- **Mascot(신규):** props `{ size?: number; className?: string; animate?: boolean }`. 표정 있는 얼굴 + `bob`. ChatBubble/화면들이 소비.
- **[확인법]** /_design에 각 프리미티브 전 variant/상태 나열. 기존 소비 화면(HomePage 등)이 typecheck 통과 + 시각 안 깨짐.

### U6 — /_design 검증 라우트
- `src/pages/DesignPreview.tsx` + App.tsx route 1줄.
- 섹션: (a) **폰트 후보 3쌍 비교** — 둥글·친근(Jua+Gowun Dodum) / 손글씨(Gaegu) / 깔끔(Noto Sans KR+Nanum Myeongjo)을 동일 한글 문장으로 나란히(후보 폰트는 이 페이지에서만 임시 link/인라인). (b) 색 스와치. (c) 모션 데모. (d) 프리미티브 전 variant. (e) ChatBubble/ChoiceButtons 목업 대조.
- **임시**: 파운데이션 검증·폰트 확정 후 제거 가능(별도 정리). 프로덕션 링크 노출 안 함(직접 URL만).
- **[확인법]** `npm run dev` → `/_design` 렌더. 내가 모바일 뷰포트 스크린샷·목업 대조 → 사용자 Vercel preview 폰 확인 → 폰트 락(락 후 DESIGN.md §2 확정 폰트만 남기고 후보 link 정리는 후속 커밋).

## 6. 전역 제약 (Global Constraints)

- Tailwind v3 + shadcn/ui + `cva()` + `cn()`만. CSS Modules/CSS-in-JS 금지.
- 색·모션·라운딩은 **토큰만**. 컴포넌트에 하드코딩 hex 금지(HSL 채널값 토큰).
- **화면 파일(pages/) 무변경** — DesignPreview.tsx 신규 + App.tsx route 1줄 제외.
- 프리미티브 **props/시그니처/기본값 무변경**(리스타일=className·variant만).
- 신규 variant/animation은 **append-only**(기존 제거 금지 — 소비처 파손 방지).
- 폰트/토큰/모션 값은 **DESIGN.md와 byte 일치**.
- typecheck는 `npm run typecheck`(=tsconfig.app.json=CI). `npm test` 그린.
- 다크모드 없음(라이트 토큰만).
- 절대룰(CLAUDE.md): 브랜치 격리, main 직접 커밋/머지/배포 금지(사용자가).

## 7. 테스트 / 검증

- **순수 로직 유닛(node:test):** ProgressStars의 채움 계산(current/total→채운별 수), IllustrationPlaceholder sceneColor→클래스 매핑처럼 순수 함수가 있으면 분리해 테스트. 순수화 애매하면 스킵(대부분 표현이라 시각 검증이 본체).
- **typecheck + 기존 test 그린**(회귀 게이트).
- **시각 검증 루프(본체):** /_design → 모바일 뷰포트 스크린샷 → DESIGN.md/목업 대조 → 사용자 Vercel preview 폰 확인.
- **design-reviewer:** plan 확정 후 구현 전 1회 — "프리미티브 리스타일이 화면 로직/소비처를 훼손할 위험 + blast radius" 플래그(특히 ChatBubble/ChoiceButtons 전 소비처, animate-* additive 안전성).

## 8. 위험 & 완화

| 위험 | 완화 |
|---|---|
| 기존 애니메이션 삭제로 화면 침묵 파손 | §6 additive(기존 유지), 이관은 화면별 후속 |
| 프리미티브 리스타일이 소비 화면 레이아웃 깨뜨림 | props 무변경 + /_design·실화면 시각확인 + design-reviewer blast radius |
| 한글 폰트 미로드 시 라틴만 예뻐짐 | 한글 3종 link 포함 + /_design 한글 렌더로 확인 |
| /_design 임시 페이지가 프로덕션 잔존 | 임시 표기 + 폰트 락 후 정리(후속). 라우트만 추가, 링크 노출 X |
| 폰트 web load 성능 | `display=swap` + preconnect. 웨이트 최소화(한글 각 1~2 웨이트) |

## 9. 완료 정의

- [x] DESIGN.md/CLAUDE.md 룰 ✅
- [x] 폰트·토큰·모션·프리미티브 ✅
- [x] /_design DEV 검증 ✅
- [ ] §8 화면별 배선 — BACKLOG "UI 잔여" (2026-07-05)
