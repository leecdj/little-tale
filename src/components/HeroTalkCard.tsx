/**
 * HeroTalkCard — 첫 화면 «속마음 질문 → 아이 대답» 대화 카드 [2026-10-08 편집장 재설계].
 *
 * 약속(«잠들기 전 아이 생각을 들어요»)의 모양을 첫 화면에서 바로 보인다. 종전 «도는 질문 한 줄»을 대화 한 쌍으로 바꿨다.
 * - 질문 = 가운데 샘플 책(`magic-s0B`, 지우 작가) 3쪽 장면(우는 꼬마 요정)에 기댄 랜딩 문안(편집장 결정 — 원문보다 아이 자신의 일을 직접 묻는다).
 * - 대답 = 🔴 **지어낸 문안**이다(편집장 결정 — 실제 대답 수집 전). 실제 대답이 모이면 바꾼다.
 * 작가 이름은 광고(「지우가 만든 동화」)·«몰라» 카드·표지와 같은 «지우» 하나다.
 */
import { BookOpen } from "lucide-react";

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
 * [2026-10-08 편집장 «쪼개 두니 지저분하다 — 밤 테마에 맞게»] 말풍선·아이콘·동그라미로 흩어 놓던 것을
 * **카드 한 장**으로 묶는다: 위 라벨 → 큰 따옴표와 질문(크림) → 별 하나가 박힌 가는 선 → 지우의 대답(금빛).
 * 밤 바탕에서는 반투명 남색 유리 카드(.landing-night .bg-card)로 뜬다.
 */
export const HeroTalkCard = () => (
  <div className="mt-8 flex w-full justify-center sm:mt-10">
    <figure className="relative w-full max-w-md rounded-3xl bg-card px-5 py-5 sm:px-6 text-left shadow-[0_18px_44px_-12px_rgba(0,0,0,.45)] ring-1 ring-white/10">
      <figcaption className="flex items-center gap-1.5 text-xs lg:text-sm font-semibold tracking-wide text-primary-ink">
        <BookOpen className="h-3.5 w-3.5 shrink-0" aria-hidden />
        {AUTHOR} 작가 동화 속 속마음 질문
      </figcaption>
      <p className="mt-3 text-[17px] lg:text-lg font-semibold leading-snug text-foreground break-keep">
        <span aria-hidden className="mr-1 font-serif text-2xl leading-none text-primary-ink/80">“</span>
        {QUESTION[0]}<br />{QUESTION[1]}
      </p>
      <div aria-hidden className="my-4 flex items-center gap-2 text-primary-ink/60">
        <span className="h-px flex-1 bg-current opacity-40" />
        <span className="text-[10px]">✦</span>
        <span className="h-px flex-1 bg-current opacity-40" />
      </div>
      <p className="flex items-start gap-2.5 break-keep">
        <span className="talk-answer mt-0.5 shrink-0 rounded-full bg-[hsl(var(--peach))] px-2.5 py-0.5 text-xs font-bold text-hero-ink">{AUTHOR}</span>
        <span className="text-[16px] lg:text-[17px] leading-snug text-primary-ink">{ANSWER[0]}<br />{ANSWER[1]}</span>
      </p>
    </figure>
  </div>
);
