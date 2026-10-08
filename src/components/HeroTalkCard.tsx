/**
 * HeroTalkCard — 첫 화면 «속마음 질문 → 아이 대답» 대화 카드 [2026-10-08 편집장 재설계].
 *
 * 약속(«잠들기 전 아이 생각을 들어요»)의 모양을 첫 화면에서 바로 보인다. 종전 «도는 질문 한 줄»을 대화 한 쌍으로 바꿨다.
 * - 질문 = 가운데 샘플 책(`magic-s0B`, 지우 작가) 3쪽의 **실제 속마음 질문 원문**(`src/content/talk/magic.ts`).
 *   부모가 표지를 눌러 책을 열면 뒤에서 같은 질문을 만난다 — 랜딩과 책이 어긋나지 않게.
 * - 대답 = 🔴 **지어낸 문안**이다(편집장 결정 — 실제 대답 수집 전). 실제 대답이 모이면 바꾼다.
 * 작가 이름은 광고(「지우가 만든 동화」)·«몰라» 카드·표지와 같은 «지우» 하나다.
 */
import { MessageCircleHeart } from "lucide-react";

const AUTHOR = "지우";
/* 책 3쪽 질문 원문 두 줄 — 앞줄만 떼면 대답(«뭐라고 말해 줬는지»)과 짝이 안 맞는다(편집장 2026-10-08). */
const QUESTION = ["너도 친구가 속상해 보인 적 있어?", "그때 너는 뭐라고 말해 줘?"] as const;
/* 책 속 햇살의 말(«많이 속상했구나»)을 아이가 따라 하는 대답 — 장면과 이어진다. */
const ANSWER = "하윤이가 울길래 “많이 속상했구나” 해 줬어.";

/** 아이 쪽 동그라미 — 밀리 얼굴(묻는 쪽)과 헷갈리지 않게 아이 이름(«지우»)으로 선다. */
export const ChildDot = ({ name, className = "" }: { name: string; className?: string }) => (
  <span aria-hidden className={`grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[hsl(var(--peach))] text-[11px] font-bold text-hero-ink ring-2 ring-white ${className}`}>
    {name}
  </span>
);

export const HeroTalkCard = () => (
  <div className="mt-4 flex w-full justify-center sm:mt-5">
    <figure className="w-full max-w-md rounded-3xl bg-card p-4 text-left shadow-[0_12px_32px_rgba(70,40,90,.10)] ring-1 ring-border/50">
      <figcaption className="mb-3 flex items-center gap-1.5 text-xs font-semibold text-primary-ink">
        <MessageCircleHeart className="h-4 w-4 shrink-0" aria-hidden />
        <span>{AUTHOR} 작가의 동화, 마지막 장 속마음 질문</span>
      </figcaption>
      <p className="ml-auto w-fit max-w-[85%] rounded-[16px_16px_5px_16px] bg-muted px-3.5 py-2 text-[15px] leading-snug text-foreground break-keep">
        {QUESTION[0]}<br />{QUESTION[1]}
      </p>
      <div className="mt-2.5 flex items-end gap-2">
        <ChildDot name={AUTHOR} />
        <p className="w-fit max-w-[80%] rounded-[16px_16px_16px_5px] bg-[hsl(var(--peach)/.45)] px-3.5 py-2 text-[15px] font-semibold leading-snug text-hero-ink break-keep">
          {ANSWER}
        </p>
      </div>
    </figure>
  </div>
);
