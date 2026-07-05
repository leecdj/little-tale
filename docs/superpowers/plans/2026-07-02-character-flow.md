# 캐릭터 만들기 화면 개편 Implementation Plan

> **Status (2026-07-05 코드 검증):** **✅ 완료 (main).** SelectableTile 6곳·ProgressStars·Mascot 모두 `BookCreationCard`/`StoryDetailsCard`에 배선됨. **미포함(의도 defer):** §8.1 2단계 `CharacterImageSelection` — 초상은 Q&A 중 백그라운드 생성.

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans(인라인) 또는 subagent-driven-development. Steps use checkbox (`- [ ]`).

**Goal:** 캐릭터 퍼널(BookCreationCard + StoryDetailsCard)의 선택 UI 6곳을 신규 `SelectableTile` 프리미티브로 통일 + 점 진행표시를 ProgressStars로 배선 + Mascot. **핸들러·state·API·funnel 무변경.**

**Architecture:** 신규 `SelectableTile`(grid/chip/children 3모드, 토큰화 선택상태). 6곳 raw `<button>`을 SelectableTile로 교체하되 **selected 판정식·onClick 로직을 통째로 보존**(단순화 금지). 점 인디케이터→ProgressStars. 화면이라 유닛테스트 대신 typecheck + 시각 체크포인트(hero 데스크탑 + 모바일).

**Tech Stack:** React+TS, Tailwind+shadcn, 기존 `ProgressStars`/`Mascot` 프리미티브, lucide.

## Global Constraints
- 토큰만(하드코딩 hex 금지). **예외: ACCENT_COLORS `c.className`(bg-red-500 등)은 컬러피커 실제색 = 유지**(design-reviewer 검증: 하류는 `c.value` 한글색만 흐름).
- **selected 판정식 전체 보존**(단순화 금지): 종류 `localCharacter.type === value && !customType`, 시그니처 `selectedSignatureIndex === index && !customSignatureItem`. onClick의 토글/custom초기화 로직도 그대로.
- `CreationStep = 'name' | 'personality'` (‘signature’ 아님). ProgressStars total=3: name→1, personality→2, StoryDetails→3.
- stagger delay = `Math.min(index, 6) * 40`ms.
- 핵심 로직(funnel→`/story-studio/new` navigate·초상 생성·persistence·payload 조립) 무터치. 소비처 = HomePage hero 단독.
- typecheck(tsconfig.app.json)+`npm test` 그린. 브랜치 `feat/character-flow`, main 직접 머지/배포 금지. 커밋 끝 Co-Authored-By.

---

## Task 1: SelectableTile 프리미티브 (신규)

**Files:** Create `src/components/ui/SelectableTile.tsx`

**Interfaces:**
- Produces: `<SelectableTile selected onClick label? emoji? icon? layout?='grid'|'chip' children? disabled? className? style? />`

- [ ] **Step 1: 컴포넌트 작성**

`src/components/ui/SelectableTile.tsx`:
```tsx
import * as React from "react";
import { cn } from "@/lib/utils";

interface SelectableTileProps {
  selected: boolean;
  onClick: () => void;
  label?: string;
  emoji?: string;
  icon?: React.ReactNode;
  layout?: "grid" | "chip";
  children?: React.ReactNode;
  disabled?: boolean;
  className?: string;
  style?: React.CSSProperties;
}

const SELECTED =
  "bg-gradient-to-r from-peach/20 via-lilac/15 to-primary/10 shadow-md ring-2 ring-primary/30 border-primary/20";
const UNSELECTED = "bg-card border-border/60 hover:bg-muted/30";

/** 공유 선택 타일 — 종류·시그니처·색·테마·언어·레벨 통일. children 있으면 리치 콘텐츠(레벨). */
export const SelectableTile = ({
  selected, onClick, label, emoji, icon, layout = "grid", children, disabled, className, style,
}: SelectableTileProps) => (
  <button
    type="button"
    onClick={onClick}
    disabled={disabled}
    style={style}
    className={cn(
      "relative border rounded-xl transition-all duration-150 active:scale-[0.97] touch-target animate-pop text-foreground",
      children
        ? "p-4 text-left"
        : layout === "grid"
        ? "flex flex-col items-center justify-center gap-0.5 p-2.5 text-center"
        : "flex flex-row items-center gap-2 px-3 py-2 text-left",
      selected ? SELECTED : UNSELECTED,
      disabled && "opacity-50 cursor-not-allowed",
      className,
    )}
  >
    {children ?? (
      <>
        {emoji && <span className="text-2xl sm:text-3xl">{emoji}</span>}
        {icon}
        {label && (
          <span className={cn(layout === "grid" ? "text-[10px] sm:text-xs font-medium text-foreground/70 leading-tight" : "text-sm font-medium")}>
            {label}
          </span>
        )}
      </>
    )}
  </button>
);
```

- [ ] **Step 2:** `npm run typecheck` → 0.
- [ ] **Step 3:** Commit `feat(char-flow): SelectableTile 프리미티브 (grid/chip/children, 토큰 선택상태)`

---

## Task 2: BookCreationCard — 6→SelectableTile + Mascot + ProgressStars

**Files:** Modify `src/components/BookCreationCard.tsx`

**Interfaces:** Consumes SelectableTile(T1), `ProgressStars`, `Mascot`. props(character/setCharacter/onNext) 무변경.

- [ ] **Step 1: import 추가**
상단에:
```tsx
import { SelectableTile } from "@/components/ui/SelectableTile";
import { ProgressStars } from "@/components/ui/ProgressStars";
import { Mascot } from "@/components/ui/Mascot";
```

- [ ] **Step 2: 헤더 점 인디케이터 → ProgressStars + Mascot** (`:107-117` 교체)
```tsx
        <div className="flex items-center gap-3 mb-3">
          <Mascot size={36} />
          <ProgressStars total={3} current={creationStep === 'name' ? 1 : 2} />
        </div>
```

- [ ] **Step 3: 종류 grid `<button>`(`:147-166`) → SelectableTile** (선택식·onClick 보존, index 추가)
`{CHARACTER_TYPES.map(({ value, label, emoji }) => (` → `{CHARACTER_TYPES.map(({ value, label, emoji }, index) => (`, button 블록 교체:
```tsx
                  <SelectableTile
                    key={value}
                    selected={localCharacter.type === value && !customType}
                    onClick={() => {
                      setLocalCharacter({ ...localCharacter, type: value });
                      setCustomType('');
                    }}
                    emoji={emoji}
                    label={label}
                    className="aspect-square"
                    style={{ animationDelay: `${Math.min(index, 6) * 40}ms` }}
                  />
```

- [ ] **Step 4: 시그니처 grid `<button>`(`:215-238`) → SelectableTile** (토글·상호배제 보존, index 이미 있음)
```tsx
                  <SelectableTile
                    key={item.label}
                    selected={selectedSignatureIndex === index && !customSignatureItem}
                    onClick={() => {
                      if (selectedSignatureIndex === index) {
                        setSelectedSignatureIndex(null);
                      } else {
                        setSelectedSignatureIndex(index);
                        setCustomSignatureItem('');
                      }
                    }}
                    emoji={item.emoji}
                    label={item.label}
                    className="aspect-square"
                    style={{ animationDelay: `${Math.min(index, 6) * 40}ms` }}
                  />
```

- [ ] **Step 5: 좋아하는 색 `<button>`(`:263-?`) → SelectableTile chip** (실제색 스와치 icon 슬롯 유지)
색 map의 button 블록을 교체(내부 `<span className={cn("w-3.5 h-3.5 rounded-full", c.className)} />` + 라벨 유지):
```tsx
                    <SelectableTile
                      key={c.value}
                      layout="chip"
                      selected={localCharacter.accentColor === c.value}
                      onClick={() => setLocalCharacter((prev) => ({ ...prev, accentColor: c.value }))}
                      icon={<span className={cn("w-3.5 h-3.5 rounded-full", c.className)} />}
                      label={c.value}
                    />
```
(색 map이 `return (<button>...<span swatch/><span label/></button>);` 구조면 그 반환을 위 SelectableTile로. `isSelected` 변수는 SelectableTile selected에 인라인.)

- [ ] **Step 6: typecheck + 잔여 raw button 확인**
`npm run typecheck` → 0. `grep -n "<button" src/components/BookCreationCard.tsx` → 선택 UI raw button 0(있다면 단계 버튼 등 비선택 UI만).

- [ ] **Step 7: dev 육안 (hero 컨텍스트)**
`npm run dev` → `/` hero 카드에서: 종류/시그니처 5열 안 터짐, 선택 하이라이트 정상, **프리셋 선택 후 "직접입력" 타이핑 시 프리셋 꺼짐**(상호배제), Step1→2 별 진행 1→2. 모바일 폭.

- [ ] **Step 8:** Commit `feat(char-flow): BookCreationCard 선택 UI→SelectableTile + Mascot/ProgressStars`

---

## Task 3: StoryDetailsCard — 레벨/테마/언어→SelectableTile + ProgressStars

**Files:** Modify `src/components/StoryDetailsCard.tsx`

**Interfaces:** Consumes SelectableTile, ProgressStars, Mascot. props(onBack/onStartStory 등) 무변경.

- [ ] **Step 1: import 추가**
```tsx
import { SelectableTile } from "@/components/ui/SelectableTile";
import { ProgressStars } from "@/components/ui/ProgressStars";
import { Mascot } from "@/components/ui/Mascot";
```

- [ ] **Step 2: 헤더 점 → ProgressStars + Mascot** (`:64-71` 교체)
```tsx
        <div className="flex items-center gap-3 mb-3">
          <Mascot size={36} />
          <ProgressStars total={3} current={3} />
        </div>
```

- [ ] **Step 3: 레벨 `<button>`(`:87-109`) → SelectableTile children** (리치 콘텐츠 그대로)
```tsx
              <SelectableTile
                key={lv.id}
                selected={localLevel === lv.id}
                onClick={() => setLocalLevel(lv.id)}
              >
                <div className="flex items-center gap-2.5 mb-1.5">
                  <span className="text-2xl">{lv.emoji}</span>
                  <div>
                    <span className="font-bold text-foreground block text-sm">{lv.name}</span>
                    <span className="text-[11px] text-primary font-medium">{lv.age}</span>
                  </div>
                </div>
                <p className="text-xs text-muted-foreground">{lv.desc}</p>
                {localLevel === lv.id && (
                  <Star className="absolute top-2.5 right-2.5 w-4 h-4 text-primary fill-primary" />
                )}
              </SelectableTile>
```

- [ ] **Step 4: 테마 `<button>`(`:122-135`) → SelectableTile grid**
`.map((t) => (` → `.map((t, index) => (`, 교체:
```tsx
              <SelectableTile
                key={t.value}
                layout="grid"
                selected={localTheme === t.value}
                onClick={() => setLocalTheme(t.value)}
                emoji={t.emoji}
                label={t.label}
                style={{ animationDelay: `${Math.min(index, 6) * 40}ms` }}
              />
```

- [ ] **Step 5: 언어 `<button>`(`:149-162`) → SelectableTile chip**
```tsx
              <SelectableTile
                key={lang.value}
                layout="chip"
                selected={localLanguage === lang.value}
                onClick={() => setLocalLanguage(lang.value)}
                icon={<span>{lang.emoji}</span>}
                label={lang.label}
              />
```

- [ ] **Step 6: typecheck + 육안**
`npm run typecheck` → 0. `grep -n "<button" src/components/StoryDetailsCard.tsx` → 하단 뒤로/시작 Button(프리미티브)만, 선택 raw button 0.
dev로 레벨(리치 2줄+Star)·테마·언어 선택 정상, 별 3 표시, hero/모바일 안 깨짐.

- [ ] **Step 7:** Commit `feat(char-flow): StoryDetailsCard 선택 UI→SelectableTile + ProgressStars`

---

## Task 4: 전체 검증
- [ ] **Step 1:** `npm run typecheck` → 0. `npm test` → 그린.
- [ ] **Step 2:** `git diff main --stat` → SelectableTile(신규) + BookCreationCard + StoryDetailsCard만(다른 화면 0).
- [ ] **Step 3: funnel 무손상 육안** — `/` hero에서 종류·이름 → 다음 → 시그니처·색 → 다음 → 레벨·테마·언어 → "이야기 시작!" → `/story-studio/new` 진입. 커스텀 입력 상호배제·별 진행 확인.
- [ ] **Step 4:** reviewer(전체 브랜치) + 시각 체크포인트(모바일 Vercel).

---

## Self-Review 메모
- **Spec 커버리지**: SelectableTile=T1 · 종류/시그니처/색+Mascot/Stars=T2 · 레벨(children)/테마/언어+Stars=T3 · 검증=T4. 6곳 전부.
- **placeholder**: 없음.
- **타입 일관성**: SelectableTile props 일치. selected 조건 전체 보존(종류 `&& !customType`, 시그니처 `&& !customSignatureItem`).
- **정정 반영**: enum `personality`, children 해치(레벨), 실제색 유지, stagger 상한. funnel/payload 무터치.
