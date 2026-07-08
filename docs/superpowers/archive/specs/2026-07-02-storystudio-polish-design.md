# StoryStudio 대화 화면 폴리시 — 설계 스펙

**작성일:** 2026-07-02
**브랜치:** `feat/storystudio-polish` (main 위)
**타겟:** DESIGN.md §8.2 + UI-CONSISTENCY-AUDIT(StoryStudio) — **표현만, 로직 무터치**

---

## 1. 목표
StoryStudio(1859줄, 힌트/미리보기/persistence 로직 엉킴)의 **표현 폴리시**: 인라인 버블 통일 + 힌트/제목 선택 예쁘게 + 하드코딩 색 토큰화. **핵심 로직(힌트 prefetch·미리보기·persistence·resume·handleSendMessage·제목선택) 전부 무터치.**

## 2. 범위
**포함(표현만):**
- 인라인 "preview-offer" 버블 아바타 통일(`:1652-1659` raw div + `MessageCircle` → Mascot + "이야기 친구", ChatBubble과 일치)
- 힌트 2-선택지 버튼(`:1771-1791`) 하드코딩 색(`bg-white border-orange-300 bg-orange-400 text-amber-800`) → **토큰 + ChoiceButton 스타일**("선택 1/2" 숫자배지 → 아이콘/제거)
- 제목 고르기 raw `<button>`(`:1472-1484`) → SelectableTile
- 힌트 안내문구 `text-amber-800/90`(`:1765`) → 토큰
- 입력/버튼 영역 미세 폴리시(둥근·토큰 정합, 이미 대체로 OK)

**제외(정직):**
- **ProgressStars 배선 ❌** — 진행이 질문 10~15개라 별 10~15개 부적합 → **진행 바(`:1615`) 유지**(질문 수엔 바가 맞음).
- **모든 로직 무터치**: `branchHintOptions`/`branchHintsOpen`/`branchHintsFetching`/`handleSendMessage`/`resolveBranchChoices`/preview/persistence/resume/title-selection. onClick·state·핸들러 그대로.
- 다른 화면.

## 3. 현황 (감사 §8.2)
- 채팅 메시지 = **ChatBubble(Mascot·"이야기 친구") 이미 사용**(`:1723`) = 주 시각 완료.
- 인라인 preview-offer 버블만 옛 `MessageCircle` 아바타(불일치).
- 힌트 버튼 = 하드코딩 orange/amber + "선택 1/2" 숫자배지(밋밋·비토큰).
- 제목 picker = raw button.

## 4. 변경 상세
### 4.1 인라인 preview-offer 아바타 + 라벨
`:1656-1658` 아바타 div(`MessageCircle`) → `<Mascot size={40} />`(국소 교체, phase 렌더트리 안 건드림). **라벨 `:1661` 하드코딩 `"Little Tale"` → `"이야기 친구"`**(ChatBubble `displayName`과 일치, design-reviewer). MessageCircle은 이 한 곳에서만 쓰임(확인) — import 정리.

### 4.2 힌트 2-선택지 → ChoiceButton 스타일
`:1771-1791` 두 Button:
- 하드코딩 `bg-white border-orange-300 hover:bg-orange-50 text-foreground` → `bg-card border-2 border-peach/50 hover:border-peach hover:-translate-y-0.5 shadow-md`(ChoiceButtons 프리미티브와 동일 톤, 토큰).
- "선택 1/2" 숫자배지(`bg-orange-400`) → 좌측 아이콘 타일(`Sparkles`, `bg-peach/25 text-peach-foreground`) 또는 제거.
- onClick(`handleSendMessage(branchHintOptions[0/1])`) **그대로**.
- 안내문구 `text-amber-800/90` → `text-muted-foreground` 또는 `text-secondary-foreground`.
> ⚠️ design-reviewer 확정: `ChoiceButtons` 컴포넌트 **재사용 금지** — 힌트 UI는 3분기(로딩/2개/실패, `:1757/1762/1790`) 렌더 구조라 ChoiceButtons(choices/onSelect만)로 치환하면 붕괴. → **className 톤 모방만**(3분기 구조·조건·onClick 그대로, 두 Button의 className만 교체).

### 4.2b 힌트 전구 버튼 색 (`:1808`)
`text-amber-600 border-amber-300/60 bg-amber-50/50`(힌트 준비됐을 때) → 토큰 `text-peach-foreground border-peach/50 bg-peach/15`. 조건식(`branchHintOptions.length === 2 && !branchHintsFetching`) 무변경, className만.

### 4.3 제목 picker → SelectableTile
`:1472-1484` raw button → `<SelectableTile layout="chip" selected={selectedTitle === title} onClick={() => { setSelectedTitle(title); setCustomTitle(''); }} icon={<BookOpen .../>} label={title} />`. onClick 로직 그대로.

## 5. 안전 / 보존
- **로직·state·핸들러·onClick 전부 무변경** — 렌더 표현(className·아바타·래퍼)만 교체.
- StoryStudio props/흐름/navigate/persistence 무터치. 소비처 라우트(`/story-studio/:id?`) 무변경.
- ⚠️ **1859줄 대파일** — 각 변경은 렌더 JSX 국소 교체만. typecheck + `npm test` 그린 + **실제 대화 진행 육안**(질문 답 → 힌트 전구 → 선택 → 다음 질문 정상).
- **design-reviewer(구현 전)**: 표현 교체가 힌트/미리보기/persistence 로직 훼손·blast radius. **reviewer(구현 후)**: 로직 무손상 검수. + 시각 체크포인트.

## 6. 완료 정의
- 인라인 버블 Mascot+"이야기 친구" 통일, 힌트(버튼·전구)/제목 토큰+예쁨.
- **손댄 UI(힌트 2버튼·전구·안내문구·제목)의 하드코딩 orange/amber 0.** (⚠️ `:1445` stageBackgrounds는 **범위 밖** — orange/amber 커스텀 토큰 부재로 죽은 클래스 의혹, 손대면 배경 회귀 위험. 별도 후속.)
- 진행 바 유지(ProgressStars 미배선, 의도).
- **"표현만" 사후검증**: `git diff | grep -E "onClick|useState|set[A-Z]|handle"` = **0 변경**(로직 무손상 증명).
- 대화 흐름 육안(질문→힌트 전구→선택→진행) 무손상.
- design-reviewer + reviewer + 시각 체크포인트 통과.
