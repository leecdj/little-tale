import { TalkPage } from '@/components/talk/TalkPage';
import { PAGE_SHELL_LEFT, PAGE_SHELL_RIGHT, PAGE_SHELL } from '@/components/book/pageShell';
import { sampleBookById } from '@/lib/sampleBooks';
import { resolveTalkBook } from '@/lib/talk/resolveTalkBook';
import { fillHero } from '@/lib/talk/fillHero';
import { cn } from '@/lib/utils';

/**
 * 랜딩 «몰라» 섹션의 **실제 속마음 질문 펼침** — 제품 책 뒤 화면(`TalkPage`)을 그대로 쓴다(복제 금지).
 * 책 = 히어로 가운데 샘플 「꼬마 요정을 웃게 할 수 있을까?」(`magic-s0B`), 질문 = 그 책 속마음 질문 ②
 * (`src/content/talk/magic.ts` — 3쪽 장면 「많이 속상했구나」 → 「너도 친구가 속상해 보인 적 있어?」).
 * 표지를 눌러 그 책을 열면 뒤에서 **똑같은 쪽**이 나온다 — 랜딩이 보여 준 것과 책이 어긋나지 않는다.
 *
 * 데스크탑 = 왼쪽 그 장면 그림 · 오른쪽 속마음 질문 쪽(펼침). 폰 = 그림 띠 위로 질문 쪽.
 * 「부모님을 위한 도움말」·「모른다고 하면」 칩·읽어줄게는 실제 컴포넌트의 것이라 눌러 볼 수 있다.
 */
const BOOK = sampleBookById('magic-s0B');
const TALK = BOOK ? resolveTalkBook(BOOK) : null;
const ITEM = TALK?.items.find((it) => it.scene.page === 3) ?? TALK?.items[0] ?? null;
const SCENE_IMG = BOOK?.pages.find((p) => p.number === ITEM?.scene.page)?.imageUrl;
/** 「모른다고 하면」 다음 말 — 도움말을 펼친 채 이걸 골라 둔다(데스크탑). 저작 순서가 바뀌어도 이름으로 찾는다. */
const UNSURE = ITEM ? ITEM.follow.findIndex((f) => f.when.includes('모른다')) : -1;

export const LandingTalkSpread = () => {
  if (!BOOK || !ITEM || !SCENE_IMG) return null;
  return (
    <div className="mx-auto w-full max-w-[980px]">
      {/* 데스크탑(lg↑): 펼침 두 장 — 768~1023px에선 쪽이 좁아 도움말이 잘린다(폰 배치로). */}
      <div className="hidden lg:flex h-[520px] rounded-[20px] shadow-[0_24px_60px_rgba(70,40,90,.18)]">
        <div className={cn(PAGE_SHELL_LEFT, 'w-1/2 overflow-hidden rounded-r-none')}>
          <img src={SCENE_IMG} alt="책 속 장면: 속상한 꼬마 요정 곁에 앉은 주인공" loading="lazy" className="h-full w-full object-cover" />
        </div>
        <div className={cn(PAGE_SHELL_RIGHT, 'w-1/2 overflow-hidden rounded-l-none')}>
          <TalkPage item={ITEM} heroName={BOOK.heroName} lang="ko" position={2} total={4} roomy narrow={false} tts={{}} variant="desk" className="h-full" initialHelpOpen initialFollow={UNSURE >= 0 ? UNSURE : undefined} />
        </div>
      </div>
      {/* 폰: 그림 띠 + 질문 쪽 */}
      <div className={cn(PAGE_SHELL, 'lg:hidden mx-auto max-w-[560px] overflow-hidden')}>
        <img src={SCENE_IMG} alt="책 속 장면: 속상한 꼬마 요정 곁에 앉은 주인공" loading="lazy" className="h-[170px] w-full object-cover object-[50%_35%]" />
        <TalkPage item={ITEM} heroName={BOOK.heroName} lang="ko" position={2} total={4} roomy={false} narrow={false} tts={{}} variant="phone" />
      </div>
      {/* 폰은 도움말이 시트라 펼친 채 시작할 수 없다 — 같은 데이터의 «모른다고 하면» 다음 말을 한 줄로 보인다. */}
      {UNSURE >= 0 && (
        <div className="lg:hidden mx-auto max-w-[560px] mt-3 flex items-center gap-2.5 rounded-2xl bg-primary/10 px-4 py-3">
          <span className="shrink-0 text-sm font-semibold text-primary-ink">“몰라”라면</span>
          <span className="text-[15px] font-semibold text-foreground break-keep">{fillHero(ITEM.follow[UNSURE].say, BOOK.heroName)}</span>
        </div>
      )}
    </div>
  );
};
