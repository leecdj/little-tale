# StoryStudio 대화 화면 폴리시 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans(인라인). Steps use checkbox (`- [ ]`).

**Goal:** StoryStudio 대화 화면의 표현 폴리시 — 인라인 미리보기 버블 Mascot 통일 + 힌트/제목 선택 토큰화·예쁨. **로직·state·onClick 무터치.**

**Architecture:** 1859줄 대파일에서 렌더 JSX 국소 교체만(아바타·className·래퍼). 핸들러·상태·조건식 무변경. 힌트는 ChoiceButtons 컴포넌트 재사용 X → className 톤 모방(3분기 구조 보존). 화면이라 유닛테스트 대신 typecheck + `git diff` 로직무변경 검증 + 시각확인.

**Tech Stack:** React+TS, Tailwind+shadcn, 기존 `Mascot`/`SelectableTile` 프리미티브, lucide.

## Global Constraints
- **표현만** — `onClick`/`useState`/`set*`/`handle*` 라인 **0 변경**(사후검증: `git diff main | grep -E "onClick|useState|set[A-Z]|handle"` = 빈 결과).
- 토큰만(하드코딩 orange/amber → peach/secondary 토큰). ⚠️ **`:1445` stageBackgrounds는 범위 밖**(orange/amber 커스텀 토큰 부재=죽은클래스 의혹, 손대면 배경 회귀).
- 힌트 3분기(로딩/2개/실패, `:1757/1762/1790`) 렌더 구조·조건 그대로 — className만.
- ProgressStars 미배선(진행 바 유지 — 질문 10~15개).
- typecheck(tsconfig.app.json)+`npm test` 그린. 브랜치 `feat/storystudio-polish`, main 직접 머지/배포 금지. 커밋 끝 Co-Authored-By.

---

## Task 1: 인라인 preview-offer 버블 → Mascot + "이야기 친구"

**Files:** Modify `src/pages/StoryStudio.tsx`

- [ ] **Step 1: import 추가** (상단 import 구역)
```tsx
import { Mascot } from "@/components/ui/Mascot";
```

- [ ] **Step 2: 아바타 div(`:1656-1658`) → Mascot**
```tsx
                      <Mascot size={40} />
```
(기존 `<div ...><MessageCircle .../></div>` 3줄을 위 1줄로. 바깥 wrapper `:1652-1655`·자식 phase 트리는 무변경.)

- [ ] **Step 3: 라벨(`:1660-1662`) "Little Tale" → "이야기 친구"**
```tsx
                        <span className="text-xs font-medium px-1 text-muted-foreground">
                          이야기 친구
                        </span>
```

- [ ] **Step 4: MessageCircle import 정리** — `grep -n "MessageCircle" src/pages/StoryStudio.tsx`로 사용처 0 확인 후 import에서 제거.

- [ ] **Step 5:** `npm run typecheck` → 0.
- [ ] **Step 6:** Commit `feat(ss-polish): 인라인 미리보기 버블 Mascot+"이야기 친구" 통일`

---

## Task 2: 힌트 2-선택지 + 전구 버튼 토큰화 (className 모방, 로직 무변경)

**Files:** Modify `src/pages/StoryStudio.tsx`

- [ ] **Step 1: 힌트 안내문구(`:1764`) 색 토큰화**
`text-amber-800/90 dark:text-amber-200/90` → `text-secondary-foreground`:
```tsx
                      <p className="col-span-full text-xs font-semibold text-secondary-foreground px-0.5 -mb-1">
```

- [ ] **Step 2: 힌트 버튼 2개(`:1771-1791`) className만 교체** (onClick·구조 그대로)
각 Button의 className을 교체(하드코딩 white/orange → 토큰 peach + ChoiceButton 톤):
```tsx
                        className="h-auto min-h-14 py-3.5 px-4 rounded-2xl bg-card border-2 border-peach/50 hover:border-peach hover:-translate-y-0.5 shadow-md text-foreground text-left justify-start whitespace-normal font-semibold transition-all"
```
그리고 내부 "선택 1/2" 배지(`bg-orange-400 text-white`)를 peach 아이콘 타일로:
```tsx
                        <span className="inline-flex items-center justify-center w-8 h-8 rounded-xl bg-peach/25 text-peach-foreground mr-2 shrink-0">
                          <Sparkles className="w-4 h-4" />
                        </span>
```
(두 버튼 동일. "선택 1"/"선택 2" 텍스트 대신 Sparkles 아이콘. `Sparkles` lucide import 추가.)

- [ ] **Step 3: 전구 버튼(`:1808`) 색 토큰화** (조건식 무변경)
`text-amber-600 border-amber-300/60 bg-amber-50/50` → 토큰:
```tsx
                        ? "text-peach-foreground border-peach/50 bg-peach/15"
```

- [ ] **Step 4: Sparkles import 추가** (없으면 lucide import에 추가)

- [ ] **Step 5:** `npm run typecheck` → 0.
- [ ] **Step 6: 하드코딩 색 확인** — `grep -nE "(bg|text|border)-(orange|amber)" src/pages/StoryStudio.tsx`로 `:1445`(stageBackgrounds, 범위밖) 외 손댄 UI에 0 확인.
- [ ] **Step 7:** Commit `feat(ss-polish): 힌트 선택지·전구 토큰화 + ChoiceButton 톤 (로직 무변경)`

---

## Task 3: 제목 picker raw button → SelectableTile

**Files:** Modify `src/pages/StoryStudio.tsx`

- [ ] **Step 1: import 추가**
```tsx
import { SelectableTile } from "@/components/ui/SelectableTile";
```

- [ ] **Step 2: 제목 button(`:1472-1484`) → SelectableTile** (onClick·selected 판정 그대로)
```tsx
                    <SelectableTile
                      key={idx}
                      layout="chip"
                      selected={selectedTitle === title}
                      onClick={() => { setSelectedTitle(title); setCustomTitle(''); }}
                      icon={<BookOpen className="w-4 h-4 text-primary flex-shrink-0" />}
                      label={title}
                      className="w-full"
                    />
```
(기존 `<button>...</button>` 통째 교체 — 중첩 button 금지. `w-full`로 폭 유지.)

- [ ] **Step 3:** `npm run typecheck` → 0.
- [ ] **Step 4:** Commit `feat(ss-polish): 제목 picker→SelectableTile`

---

## Task 4: 검증 (표현만 증명 + 대화 흐름)

- [ ] **Step 1: 로직 무변경 증명**
Run: `git diff main -- src/pages/StoryStudio.tsx | grep -E "onClick=|useState|set[A-Z]|handle[A-Z]|useEffect|useRef"`
Expected: **빈 결과**(표현만 변경, 로직/핸들러 0). (onClick 라인이 나오면 = 로직 건드림 → 되돌리기.)

- [ ] **Step 2:** `npm run typecheck` → 0. `npm test` → 그린.
- [ ] **Step 3:** `git diff main --stat` → StoryStudio.tsx만.
- [ ] **Step 4: 대화 흐름 육안** — `npm run dev` → 캐릭터 만들고 대화 진입 → 질문 답 입력 → **💡 전구 클릭 → 힌트 2개(예쁜 카드) → 선택 → 다음 질문** 정상. 인라인 미리보기(Q4 근처) 아바타가 마스코트. 완료 시 제목 picker(SelectableTile). 모바일 폭.
- [ ] **Step 5:** reviewer(전체 브랜치) + 시각 체크포인트(모바일 Vercel).

---

## Self-Review 메모
- **Spec 커버리지**: 4.1(아바타+라벨)=T1 · 4.2/4.2b(힌트버튼+전구)=T2 · 4.3(제목)=T3 · 검증=T4. `:1445` 명시 제외.
- **placeholder**: 없음.
- **정정 반영**: 라벨 "이야기 친구", className 모방(재사용X), 전구 포함, 1445 제외, diff 사후검증(onClick/set* 0).
- **안전**: 전부 렌더 표현 국소 교체, 로직/state/onClick 무변경 = T4 Step1 grep으로 증명.
