/**
 * HeroTalkCard — 첫 화면 «속마음 질문 → 아이 대답» 대화 카드 [2026-10-08 편집장 재설계].
 *
 * 약속(«잠들기 전 아이 생각을 들어요»)의 모양을 첫 화면에서 바로 보인다. 종전 «도는 질문 한 줄»을 대화 한 쌍으로 바꿨다.
 * - 질문 = 가운데 샘플 책(`magic-s0B`, 지우 작가) 3쪽 장면(우는 꼬마 요정)에 기댄 랜딩 문안(편집장 결정 — 원문보다 아이 자신의 일을 직접 묻는다).
 * - 대답 = 🔴 **지어낸 문안**이다(편집장 결정 — 실제 대답 수집 전). 실제 대답이 모이면 바꾼다.
 * 작가 이름은 광고(「지우가 만든 동화」)·«몰라» 카드·표지와 같은 «지우» 하나다.
 */
import { BookOpen, MessageCircleHeart } from "lucide-react";

const AUTHOR = "지우";
/* [2026-10-08 편집장] 랜딩 문안 — 책 3쪽 장면(우는 요정)에 기대어 «아이 자신의 최근 일»을 묻는다. 책 안 질문 원문은 그대로. */
const QUESTION = ["너도 요정처럼", "친구 때문에 속상했던 적 있어?"] as const;
const ANSWER = ["응, 어제 민준이가 내 블록 탑", "무너뜨려서 울었어."] as const;

/** 아이 쪽 동그라미 — 밀리 얼굴(묻는 쪽)과 헷갈리지 않게 아이 이름(«지우»)으로 선다. */
export const ChildDot = ({ name, className = "" }: { name: string; className?: string }) => (
  <span aria-hidden className={`grid h-9 w-9 shrink-0 place-items-center talk-answer rounded-full bg-[hsl(var(--peach))] text-[11px] font-bold text-hero-ink ring-2 ring-white ${className}`}>
    {name}
  </span>
);

/**
 * [2026-10-08 편집장 «배경이랑 안 이쁘다»] 흰 상자를 걷었다 — 말풍선 둘이 히어로 바탕 위에 바로 뜬다.
 * 질문 = 책(펼친 책 아이콘)이 묻는 흰 풍선(왼쪽), 대답 = 지우가 하는 살구 풍선(오른쪽). 라벨은 위 가운데 작은 알약.
 */
export const HeroTalkCard = () => (
  <div className="mt-8 flex w-full justify-center sm:mt-10">
    <figure className="w-full max-w-md">
      <figcaption className="mb-3.5 flex justify-center">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-white/75 px-3 py-1 text-xs lg:text-sm font-semibold text-primary-ink shadow-sm ring-1 ring-primary/10 backdrop-blur">
          <MessageCircleHeart className="h-3.5 w-3.5 shrink-0" aria-hidden />
          {AUTHOR} 작가 동화 속 속마음 질문
        </span>
      </figcaption>
      <div className="flex items-end gap-2">
        <span aria-hidden className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white text-primary-ink shadow-sm ring-1 ring-border/60">
          <BookOpen className="h-4 w-4" />
        </span>
        <p className="w-fit max-w-[82%] rounded-[20px_20px_20px_6px] bg-white px-4 py-2.5 text-[15px] lg:text-base leading-snug text-foreground shadow-[0_8px_24px_rgba(70,40,90,.10)] break-keep">
          {QUESTION[0]}<br />{QUESTION[1]}
        </p>
      </div>
      <div className="mt-3 flex items-end justify-end gap-2">
        <p className="w-fit max-w-[82%] talk-answer rounded-[20px_20px_6px_20px] bg-[hsl(var(--peach))] px-4 py-2.5 text-[15px] lg:text-base font-semibold leading-snug text-hero-ink shadow-[0_8px_24px_rgba(220,110,70,.22)] break-keep">
          {ANSWER[0]}<br />{ANSWER[1]}
        </p>
        <ChildDot name={AUTHOR} />
      </div>
    </figure>
  </div>
);
