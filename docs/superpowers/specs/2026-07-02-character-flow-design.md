# 캐릭터 만들기 화면 개편 — 설계 스펙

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
  label: string;
  emoji?: string;            // grid 레이아웃: 상단 큰 이모지
  icon?: React.ReactNode;    // chip 레이아웃: 좌측 아이콘/색 스와치
  layout?: 'grid' | 'chip';  // grid=정사각 이모지+라벨(종류·시그니처) / chip=아이콘+라벨 한 줄(색·레벨·테마·언어)
  disabled?: boolean;
  className?: string;
  style?: React.CSSProperties; // pop stagger animationDelay
}
```
- **선택 상태(토큰)**: `bg-gradient-to-r from-peach/20 via-lilac/15 to-primary/10 ring-2 ring-primary/30 border-primary/20 shadow-md`(기존 키드 그라데이션 유지, ring을 peach→primary 토큰으로).
- **미선택**: `bg-card border border-border/60 hover:bg-muted/30`.
- 공통: `rounded-xl transition-all active:scale-[0.97] touch-target animate-pop`. grid=`aspect-square flex-col`, chip=`flex-row gap-2 px-3 py-2`.
- 순수 표현. 상태(selected)는 소비처가 관리 = 기존 로직 그대로.

## 5. ProgressStars 배선 (§7.6 "하나의 메타포")
- 퍼널 3단계: 주인공(1) → 시그니처(2) → 이야기 설정(3).
- BookCreationCard 헤더: 점+텍스트 제거 → `<ProgressStars total={3} current={creationStep==='name'?1:2} />`.
- StoryDetailsCard 헤더: `<ProgressStars total={3} current={3} />` 추가.

## 6. 키드프렌들리
- 카드 헤더에 **Mascot**(작게) + 기존 친근 카피(✨💫) 유지.
- 선택 그리드 등장 시 `pop` stagger(SelectableTile `style` animationDelay = index*40ms).
- 색피커: SelectableTile `layout="chip"` + `icon={<span className={cn("w-3.5 h-3.5 rounded-full", c.className)} />}`(실제 색 스와치 유지), 선택 링만 토큰.

## 7. 안전 / 보존
- BookCreationCard: `creationStep`/`localCharacter`/`customType`/`selectedSignatureIndex`/`customSignatureItem`/`onNext` 및 직접입력 Input 무변경 — 선택 `<button>`만 SelectableTile로 교체(onClick/selected 그대로 전달).
- StoryDetailsCard: `localTheme`/`localLanguage`/`localLevel`/`onBack`/`onStartStory` 무변경.
- **HomePage(hero) 계약 무변경** — 두 카드의 props 시그니처 동일. hero 폭·모바일 스택에서 깨지지 않게 시각확인.
- typecheck + `npm test` 그린. 화면이라 시각 체크포인트(hero 데스크탑 + 모바일 Vercel preview)가 게이트.

## 8. 완료 정의
- 6곳 선택 UI가 SelectableTile 사용, raw `<button>` 0(선택 UI 한정).
- ProgressStars가 퍼널 진행에 배선(점 인디케이터 제거).
- 색피커 실제 색 유지 + 선택 링 토큰.
- 핸들러·state·funnel(→ StoryStudio navigate) 무손상.
- design-reviewer(구현 전) + reviewer(구현 후) + 시각 체크포인트 통과.
