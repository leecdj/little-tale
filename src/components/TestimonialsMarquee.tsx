import { Star } from "lucide-react";

export type ReviewRating = 4 | 4.5 | 5;

export type ReviewRelation = "엄마" | "아빠" | "할머니" | "할아버지";

export interface Review {
  text: string;
  /** 아이 이름 — 표시: "{childName} 작가" */
  childName: string;
  age: number;
  relation: ReviewRelation;
  rating: ReviewRating;
}

/** 부모 후기 10개 — 세대·각도 다양. 표시는 아이=작가, 하단=나이·관계. */
export const REVIEWS: Review[] = [
  { text: "진짜 매일 잠자리에서 읽어달래요. 자기가 만든 책이라 그런지 친구한테도 자랑하고, 표지에 이름 쓰인 거 보면서 웃더라고요.", childName: "서윤", age: 6, relation: "엄마", rating: 5 },
  { text: "답할 때마다 상상이 튀어나와요. 제가 못 떠올린 전개가 나올 때가 많아서, 같이 읽다가 저도 놀라요.", childName: "도윤", age: 7, relation: "아빠", rating: 5 },
  { text: "말이 늘었어요.", childName: "하은", age: 5, relation: "엄마", rating: 5 },
  { text: "20분인 줄 모르고 끝까지 봤어요. 평소엔 중간에 딴짓하는데, 자기 이야기라 그런지 눈이 반짝이더라고요.", childName: "지호", age: 6, relation: "아빠", rating: 4.5 },
  { text: "첫 권 받자마자 두 번째 만들었어요. 캐릭터 고르는 게 제일 재밌다고 하면서, 이번엔 누가 나올지 벌써 고민 중이에요.", childName: "유나", age: 8, relation: "엄마", rating: 5 },
  { text: "할머니 생신에 손주 책 드렸는데 울으셨어요. \"우리 손주가 작가라네\" 하시면서 매일 펼쳐 보시더라고요.", childName: "민서", age: 7, relation: "엄마", rating: 5 },
  { text: "영어로도 만들 수 있어서 좋아요. 손주가 만든 이야기를 영어로 들려주니까, 자연스럽게 외국어 듣게 돼요.", childName: "시우", age: 6, relation: "할머니", rating: 4 },
  { text: "그림 톤이 비슷해서 한 권 같아요.", childName: "하늘", age: 5, relation: "엄마", rating: 4.5 },
  { text: "AI라 걱정했는데, 내용이 아이한테 맞고 무섭지 않았어요. 손주가 만든 장면이라 더 안심이 됐어요.", childName: "다은", age: 7, relation: "할머니", rating: 4 },
  { text: "\"내가 작가야!\" 할 때 표정이 제일 좋아요. 그 말만 들어도 값져요.", childName: "준서", age: 8, relation: "할아버지", rating: 5 },
];

const STAR = "w-3.5 h-3.5 text-mint";
const STAR_FILLED = `${STAR} fill-mint`;
const STAR_EMPTY = `${STAR} fill-none`;

function StarRating({ rating }: { rating: ReviewRating }) {
  const full = Math.floor(rating);
  const half = rating % 1 !== 0;

  return (
    <div className="flex gap-0.5 mb-3" aria-label={`별점 ${rating}점`}>
      {Array.from({ length: 5 }, (_, i) => {
        if (i < full) {
          return <Star key={i} className={STAR_FILLED} aria-hidden />;
        }
        if (half && i === full) {
          return (
            <span key={i} className="relative inline-flex w-3.5 h-3.5" aria-hidden>
              <Star className={`${STAR_EMPTY} absolute inset-0`} />
              <Star className={`${STAR_FILLED} absolute inset-0`} style={{ clipPath: "inset(0 50% 0 0)" }} />
            </span>
          );
        }
        return <Star key={i} className={STAR_EMPTY} aria-hidden />;
      })}
    </div>
  );
}

const Card = ({ r }: { r: Review }) => (
  <div className="w-[280px] shrink-0 bg-card rounded-2xl p-5 border border-border/60 shadow-sm">
    <StarRating rating={r.rating} />
    <p className="text-sm text-foreground/80 mb-4 leading-relaxed break-keep">{r.text}</p>
    <div className="flex items-center gap-2.5">
      <div className="w-8 h-8 rounded-full bg-gradient-to-br from-mint/25 to-secondary/25 flex items-center justify-center text-sm font-semibold text-secondary-foreground">
        {r.childName[0]}
      </div>
      <div>
        <p className="text-xs font-semibold text-foreground">{r.childName} 작가</p>
        <p className="text-[11px] text-muted-foreground">
          {r.age}세 · {r.relation}
        </p>
      </div>
    </div>
  </div>
);

export const TestimonialsMarquee = ({ reviews }: { reviews: Review[] }) => (
  <div className="relative w-full overflow-hidden">
    <div className="flex gap-4 w-max animate-marquee hover:[animation-play-state:paused] motion-reduce:animate-none motion-reduce:flex-wrap motion-reduce:justify-center motion-reduce:w-full">
      {[...reviews, ...reviews].map((r, i) => (
        <Card key={i} r={r} />
      ))}
    </div>
    {/* 좌우 페이드 (초록 밴드색과 맞춤) */}
    <div className="pointer-events-none absolute inset-y-0 left-0 w-12 sm:w-20 bg-gradient-to-r from-[hsl(var(--secondary)/0.15)] to-transparent" />
    <div className="pointer-events-none absolute inset-y-0 right-0 w-12 sm:w-20 bg-gradient-to-l from-[hsl(var(--secondary)/0.15)] to-transparent" />
  </div>
);
