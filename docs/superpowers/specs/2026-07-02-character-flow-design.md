# 캐릭터 만들기 화면 개편 — 설계 스펙

> **구현 상태 (2026-07-05):** Task 1·3(SelectableTile·ProgressStars·Mascot) **✅**. Task 2(`CharacterImageSelection`) **❌ defer** — portrait 백그라운드 생성으로 대체.

**작성일:** 2026-07-02
**브랜치:** `feat/character-flow` (main 위 — 랜딩·파운데이션 머지됨)
**타겟:** [`docs/DESIGN.md`](../../DESIGN.md) §8.1 + [`docs/UI-CONSISTENCY-AUDIT.md`](../../UI-CONSISTENCY-AUDIT.md)(BookCreationCard 🔴)

---

## 1. 목표
캐릭터 만들기 퍼널(BookCreationCard + StoryDetailsCard)의 **선택 UI 6곳을 공유 프리미티브로 통일** + **ProgressStars 배선** + 키드프렌들리 리스킨. 기능(핸들러·state·API) 무변경 = 재빌드 아니라 통일·리스킨.

## 2. 범위
**포함:** `SelectableTile` 신규 프리미티브 · BookCreationCard · StoryDetailsCard · ProgressStars 배선.
**제외:** StoryStudio 대화(다음 화면) · 캐릭터 초상 백그라운드 생성(로직 무변경) · 퍼널 흐름/navigate 로직.

## 3. 현황 (감사 🔴)
- 선택 UI **6곳 전부 raw `<button>`**, 동일 선택상태(`from-peach/20 via-lilac/15 to-primary/10 ring-peach/30`) 복붙:
  - BookCreationCard: 주인공 종류(grid `:147`), 시그니처(grid `:215`), 좋아하는 색(chip+스와치 `:263`)
  - StoryDetailsCard: 레벨(`:87`), 테마(`:122`), 언어(`:149`)
- BookCreationCard 진행 = **점 2개 + "Step 1/2 / 3" 텍스트**(`:110-115`) → ProgressStars로.
- ACCENT_COLORS `bg-red-500`류 = **컬러피커의 실제 색**(토큰 아님이 맞음). 선택 링만 토큰화.

## 4. 신규 프리미티브 — `src/components/ui/SelectableTile.tsx`
6곳 선택 UI를 하나로. props:
```ts
interface SelectableTileProps {
  selected: boolean;
  onClick: () => void;
  label?: string;
  emoji?: string;            // grid 레이아웃: 상단 큰 이모지
  icon?: React.ReactNode;    // chip 레이아웃: 좌측 아이콘/색 스와치
  layout?: 'grid' | 'chip';  // grid=정사각 이모지+라벨(종류·시그니처·테마) / chip=아이콘+라벨 한 줄(색·언어)
  children?: React.ReactNode; // ⭐ 이스케이프 해치: 있으면 label/emoji 대신 렌더(레벨의 name/age/desc 2줄+Star 리치 콘텐츠). 공유 선택상태·pop·터치타깃은 그대로 얻음
  disabled?: boolean;
  className?: string;
  style?: React.CSSProperties; // pop stagger animationDelay
}
```
> **레벨 button**(StoryDetailsCard, name/age/desc 2줄+우상단 Star)은 chip 규격으로 환원 불가(design-reviewer) → `children`으로 기존 리치 콘텐츠를 넣어 SelectableTile로 통일(래퍼=공유 선택상태). §8 "6곳 전부" 유지.
- **선택 상태(토큰)**: `bg-gradient-to-r from-peach/20 via-lilac/15 to-primary/10 ring-2 ring-primary/30 border-primary/20 shadow-md`(기존 키드 그라데이션 유지, ring을 peach→primary 토큰으로).
- **미선택**: `bg-card border border-border/60 hover:bg-muted/30`.
- 공통: `rounded-xl transition-all active:scale-[0.97] touch-target animate-pop`. grid=`aspect-square flex-col`, chip=`flex-row gap-2 px-3 py-2`.
- 순수 표현. 상태(selected)는 소비처가 관리 = 기존 로직 그대로.

## 5. ProgressStars 배선 (§7.6 "하나의 메타포")
> ⚠️ design-reviewer 정정: `CreationStep = 'name' | 'personality'` (`BookCreationCard.tsx:54`). `'signature'`는 **존재하지 않음** — Step 2의 값은 `'personality'`.
- 퍼널 3단계: 주인공(name=1) → 시그니처(personality=2) → 이야기 설정(3).
- BookCreationCard 헤더: 점+텍스트(`:110-115`) 제거 → `<ProgressStars total={3} current={creationStep === 'name' ? 1 : 2} />`.
- StoryDetailsCard 헤더: `<ProgressStars total={3} current={3} />` 추가.
- `total={3}`은 두 카드에 하드코딩(스텝 추가 시 두 곳 수정 — 지금 YAGNI로 상수화 안 함, 주석만).

## 6. 키드프렌들리
- 카드 헤더에 **Mascot**(작게) + 기존 친근 카피(✨💫) 유지.
- 선택 그리드 등장 시 `pop` stagger(SelectableTile `style` animationDelay = `Math.min(index, 6) * 40`ms — 10개 타일에서 마지막이 너무 늦게 뜨는 것 방지, hero 전환 레버 보호).
- 색피커: SelectableTile `layout="chip"` + `icon={<span className={cn("w-3.5 h-3.5 rounded-full", c.className)} />}`(실제 색 스와치 유지), 선택 링만 토큰.

## 7. 안전 / 보존
> ⚠️ **selected 판정식·onClick 로직을 통째로 보존**(design-reviewer 심각 3건). SelectableTile은 표현만 — 아래 조건을 **단순화 금지**:
> - 종류: `selected={localCharacter.type === value && !customType}`, onClick에 `setCustomType('')` 유지 (`:151-158`)
> - 시그니처: `selected={selectedSignatureIndex === index && !customSignatureItem}`, onClick의 **같은 인덱스 재클릭=해제** if/else + `setCustomSignatureItem('')` 유지 (`:218-229`)
> - 색: `selected={localCharacter.accentColor === c.value}` (단순, 안전)
> - 커스텀 입력과 프리셋의 **상호배제**(`&& !custom...`)를 빠뜨리면 둘 다 하이라이트되는 조용한 회귀 — payload는 맞아 리뷰에서 놓치기 쉬움. 구현 diff에서 조건 전체 전달 확인.
- BookCreationCard: `creationStep`/`localCharacter`/`customType`/`selectedSignatureIndex`/`customSignatureItem`/`onNext` 및 직접입력 Input 무변경 — 선택 `<button>`만 SelectableTile로 교체(onClick/selected 그대로 전달).
- StoryDetailsCard: `localTheme`/`localLanguage`/`localLevel`/`onBack`/`onStartStory` 무변경.
- **HomePage(hero) 계약 무변경** — 두 카드의 props 시그니처 동일. hero 폭·모바일 스택에서 깨지지 않게 시각확인.
- typecheck + `npm test` 그린. 화면이라 시각 체크포인트(hero 데스크탑 + 모바일 Vercel preview)가 게이트.

## 8. 완료 정의
- [x] 6곳 선택 UI가 SelectableTile 사용 ✅ (2026-07-05)
- [x] ProgressStars 퍼널 배선 ✅
- [x] 색피커 실제 색 유지 + 선택 링 토큰 ✅
- [x] 핸들러·state·funnel 무손상 ✅
- [ ] **2단계 CharacterImageSelection** — defer (portrait 백그라운드)
