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
  { text: "아이가 직접 만든 이야기가 책이 되니까 자기 걸 자랑스러워해요. 매일 잠자리에서 읽어달래요.", childName: "서윤", age: 6, relation: "엄마", rating: 5 },
  { text: "질문에 답하면서 아이 상상력이 확 살아나요. 제가 생각 못 한 전개를 만들더라고요.", childName: "도윤", age: 7, relation: "아빠", rating: 5 },
  { text: "말수 적던 아이가 자기 이야기라 그런지 표현이 부쩍 늘었어요.", childName: "하은", age: 5, relation: "엄마", rating: 5 },
  { text: "20분이 순삭이에요. 아이가 끝까지 집중하는 걸 처음 봤어요.", childName: "지호", age: 6, relation: "아빠", rating: 4.5 },
  { text: "첫 권 받고 바로 두 번째 만들었어요. 캐릭터를 아이가 정하는 게 핵심인 듯.", childName: "유나", age: 8, relation: "엄마", rating: 5 },
  { text: "할머니 생신 선물로 손주가 만든 동화책을 드렸더니 우셨어요.", childName: "민서", age: 7, relation: "엄마", rating: 5 },
  { text: "영어 버전도 만들 수 있어서 자연스럽게 외국어를 배울 수 있어요.", childName: "시우", age: 6, relation: "할머니", rating: 4 },
  { text: "그림 톤이 장면마다 비슷해서 한 권의 책 같아요. 글 읽기 전에 그림부터 훑어보더라고요.", childName: "하늘", age: 5, relation: "엄마", rating: 4.5 },
  { text: "AI가 만든다고 걱정했는데, 내용이 아이에게 딱 맞고 안전했어요.", childName: "다은", age: 7, relation: "할머니", rating: 4 },
  { text: "아이가 '내가 작가야'라고 말할 때 그 표정이 최고예요.", childName: "준서", age: 8, relation: "할아버지", rating: 5 },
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
