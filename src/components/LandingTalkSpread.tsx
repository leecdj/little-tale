import { BrandFace } from '@/components/ui/BrandFace';
import { Lines } from '@/components/talk/TalkPage';
import { TALK_BOOKS } from '@/content/talk';
import { TALK_LABEL } from '@/lib/backMatterCopy';

/**
 * 랜딩 «몰라» 섹션의 **실제 속마음 질문 두 장** — 그 책의 실제 장면 그림 위에, 그 장면의 실제 속마음 질문
 * (`src/content/talk/magic.ts` 원문)을 얹는다. 말풍선 글은 제품 `TalkPage`가 쓰는 `Lines` 그대로(이름 채움·인용 색까지).
 * 「부모님을 위한 도움말」·「밀리」 이름표는 뺀다 — 랜딩은 «그림 속 장면에서 묻는다»만 보이면 된다(편집장 2026-10-08).
 */
/** 두 권 다 「마법 숲」 — s0A는 샘플 팝업에 없는 권이라 그림은 `public/assets/sample-books`에서 직접 쓴다. */
const CARDS = [
  { bookId: 'magic-s0B', branch: 'B', page: 3, moment: ['“오늘 어땠어?” 물으면', '“몰라”로 끝나요.'], alt: '책 속 장면: 속상한 꼬마 요정 곁에 앉은 주인공' },
  { bookId: 'magic-s0A', branch: 'A', page: 7, moment: ['잘 안 되면 짜증만 내고', '왜 그런지는 말을 안 해요.'], alt: '책 속 장면: 하늘로 올라가지 못한 별' },
] as const;

const HERO = '햇살';
const RESOLVED = CARDS.flatMap((c) => {
  const talk = TALK_BOOKS.find((b) => b.theme === 'magic' && b.background === '마법 숲' && b.branch === c.branch);
  const item = talk?.items.find((it) => it.scene.page === c.page);
  if (!item) return [];
  const img = `/assets/sample-books/${c.bookId}/p${String(c.page).padStart(2, '0')}.webp`;
  return [{ ...c, item, img }];
});

export const LandingTalkSpread = () => {
  if (RESOLVED.length === 0) return null;
  return (
    <ul className="mx-auto grid w-full max-w-[980px] gap-8 md:gap-6 md:grid-cols-2">
      {RESOLVED.map((c) => (
        <li key={c.bookId} className="flex flex-col">
          <p className="mb-3 text-center text-base sm:text-lg font-semibold leading-snug text-foreground break-keep">
            {c.moment[0]}
            <br />
            <span className="text-muted-foreground">{c.moment[1]}</span>
          </p>
          <div className="relative aspect-square overflow-hidden rounded-[22px] shadow-[0_16px_40px_rgba(70,40,90,.16)]">
            <img src={c.img} alt={c.alt} loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
            <div aria-hidden className="absolute inset-x-0 bottom-0 h-3/5 bg-gradient-to-t from-black/55 via-black/25 to-transparent" />
            <span className="absolute left-3.5 top-3.5 rounded-full bg-white/90 px-3 py-1 text-xs font-semibold text-primary-ink shadow-sm backdrop-blur">
              {TALK_LABEL}
            </span>
            <div className="absolute inset-x-3 bottom-3 sm:inset-x-4 sm:bottom-4 flex items-end gap-2">
              <BrandFace size={40} />
              <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                <div className="self-start rounded-[16px_16px_16px_5px] bg-white/85 px-3 py-1.5 text-[12.5px] sm:text-[13px] leading-snug text-foreground/80 shadow-sm backdrop-blur break-keep">
                  <Lines lines={c.item.say} heroName={HERO} />
                </div>
                <div className="self-start rounded-[16px_16px_16px_5px] bg-white px-3.5 py-2 text-[15px] sm:text-base font-semibold leading-snug text-foreground shadow-md break-keep">
                  <Lines lines={c.item.ask} heroName={HERO} />
                </div>
              </div>
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
};
