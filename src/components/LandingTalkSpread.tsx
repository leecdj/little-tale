import { BrandFace } from '@/components/ui/BrandFace';
import { Lines } from '@/components/talk/TalkPage';
import { TALK_BOOKS } from '@/content/talk';
import { TALK_LABEL } from '@/lib/backMatterCopy';
import type { TalkLine } from '@/lib/talk/talkTypes';

/**
 * 랜딩 «몰라» 섹션의 **실제 속마음 질문 두 장** — 그 책의 실제 장면 그림 위에, 그 장면의 실제 속마음 질문
 * (`src/content/talk/magic.ts` 원문)을 얹는다. 말풍선 글은 제품 `TalkPage`가 쓰는 `Lines` 그대로(이름 채움·인용 색까지).
 * 「부모님을 위한 도움말」·「밀리」 이름표는 뺀다. 말풍선 둘(장면 → 질문)은 책 그대로 둔다 — 랜딩은 «그림 속 장면에서 묻는다»만 보이면 된다(편집장 2026-10-08).
 */
/** 둘 다 히어로 가운데 샘플 책 「꼬마 요정을 웃게 할 수 있을까?」(`magic-s0B`) — 그림은 `public/assets/sample-books`. */
const CARDS = [
  /* 장면 말풍선만 랜딩용으로 줄였다(원문 3줄 → 2줄, 2번 카드와 같은 길이 — 편집장 2026-10-08). 질문도 폰 줄바꿈에 맞춰 편집장 문안으로. 데스크탑 말풍선은 폭이 넉넉해 두 줄(`askDesk`). */
  { bookId: 'magic-s0B', branch: 'B', page: 3, sayShort: [['{주인공:이가} 요정 곁에 앉아'], ['“많이 속상했구나.” 라고 말했어.']] as readonly TalkLine[], askShort: [['너도 친구가 속상해'], ['보인 적 있어?'], ['그때 너는 뭐라고 말해?']] as readonly TalkLine[], askDesk: [['너도 친구가 속상해 보인 적 있어?'], ['그때 너는 뭐라고 말해?']] as readonly TalkLine[], alt: '책 속 장면: 속상한 꼬마 요정 곁에 앉은 주인공', answer: '응! 하윤이가 울어서 꼭 안아 줬어.' },
  /* 2번도 같은 책(「꼬마 요정을 웃게 할 수 있을까?」) — 랜딩 전체가 책 한 권으로 이어진다(편집장 2026-10-08 «캐릭터·장면이 너무 다양»).
     질문은 랜딩에서만 편집장 문안(원문 「너도 반짝이는 별가루가 있으면 좋겠어? 별가루로 뭘 하고 싶어?」은 책 안에서 그대로). */
  { bookId: 'magic-s0B', branch: 'B', page: 1, alt: '책 속 장면: 별가루를 손에 모은 주인공', sayShort: [['{주인공:이가} 별가루를 모으며'], ['“내 손이 마법 손이다!” 외쳤어.']] as readonly TalkLine[], askShort: [['너도 마법을'], ['부릴 수 있다면,'], ['꼭 해보고 싶은 게 있어?']] as readonly TalkLine[], askDesk: [['너도 마법을 부릴 수 있다면,'], ['꼭 해보고 싶은 게 있어?']] as readonly TalkLine[], answer: '아빠 회사 안 가게 하는 마법!' },
] as const;

const HERO = '햇살';
/** 이 책을 만든 아이 — 샘플 책 `magic-s0B.authorName`과 같은 이름(광고 「지우가 만든 동화」와 한 그림). */
const AUTHOR = '지우';
/* 🔴 `answer`는 **지어낸 예시**다(편집장 2026-10-08 — 실제 대답 수집 전). 「예시」 표시는 달지 않는다(편집장 결정). 실제 대답이 모이면 바꾼다. */
const RESOLVED = CARDS.flatMap((c) => {
  const talk = TALK_BOOKS.find((b) => b.theme === 'magic' && b.background === '마법 숲' && b.branch === c.branch);
  const item = talk?.items.find((it) => it.scene.page === c.page);
  if (!item) return [];
  const img = `/assets/sample-books/${c.bookId}/p${String(c.page).padStart(2, '0')}.webp`;
  return [{ ...c, item, img, say: c.sayShort ?? item.say, ask: c.askShort ?? item.ask, askDesk: c.askDesk ?? c.askShort ?? item.ask }];
});

export const LandingTalkSpread = () => {
  if (RESOLVED.length === 0) return null;
  return (
    <ul className="mx-auto grid w-full max-w-[980px] gap-6 md:grid-cols-2">
      {RESOLVED.map((c) => (
        <li key={`${c.bookId}-${c.page}`} className="flex flex-col">
          {/* 폰: 한 줄 펼침(왼쪽 그림 · 오른쪽 질문) — 세로로 길어지지 않게 */}
          <div className="md:hidden grid grid-cols-2 overflow-hidden rounded-2xl bg-card shadow-sm ring-1 ring-border/60">
            <img src={c.img} alt={c.alt} loading="lazy" className="aspect-square h-full w-full object-cover" />
            <div className="flex flex-col justify-center gap-2 bg-[hsl(40_45%_96%)] p-3">
              <span className="self-start rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-bold text-primary-ink">{AUTHOR}가 만든 동화</span>
              <div className="text-[12px] leading-snug text-muted-foreground break-keep"><Lines lines={c.say} heroName={HERO} /></div>
              <div className="text-[14px] font-bold leading-snug text-foreground break-keep"><Lines lines={c.ask} heroName={HERO} /></div>
              <p className="text-[13px] leading-snug text-primary-ink break-keep">
                {AUTHOR}: “{c.answer}”
              </p>
            </div>
          </div>
          {/* 데스크탑: 그림 위에 질문 말풍선 */}
          <div className="hidden md:block relative aspect-square overflow-hidden rounded-[22px] shadow-[0_16px_40px_rgba(70,40,90,.16)]">
            <img src={c.img} alt={c.alt} loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
            <div aria-hidden className="absolute inset-x-0 bottom-0 h-3/5 bg-gradient-to-t from-black/55 via-black/25 to-transparent" />
            <span className="absolute left-3.5 top-3.5 rounded-full bg-white/90 px-3 py-1 text-xs font-semibold text-primary-ink shadow-sm backdrop-blur">
              {AUTHOR}가 만든 동화 · {TALK_LABEL}
            </span>
            <div className="absolute inset-x-4 bottom-4 flex items-end gap-2">
              <BrandFace size={40} />
              <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                <div className="self-start rounded-[16px_16px_16px_5px] bg-white/85 px-3 py-1.5 text-[13px] leading-snug text-foreground/80 shadow-sm backdrop-blur break-keep">
                  <Lines lines={c.say} heroName={HERO} />
                </div>
                <div className="self-start rounded-[16px_16px_16px_5px] bg-white px-3.5 py-2 text-base font-semibold leading-snug text-foreground shadow-md break-keep">
                  <Lines lines={c.askDesk} heroName={HERO} />
                </div>
                {/* 아이 대답 — 오른쪽 정렬(다른 화자)·살구 면. */}
                <div className="self-end rounded-[16px_16px_5px_16px] bg-[hsl(var(--peach))] px-3.5 py-2 text-[15px] font-semibold leading-snug text-hero-ink shadow-md break-keep">
                  {AUTHOR}: “{c.answer}”
                </div>
              </div>
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
};
