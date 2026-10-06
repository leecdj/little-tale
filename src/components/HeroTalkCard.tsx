/**
 * HeroTalkCard — 첫 화면의 **속마음 질문 미리보기**(예시 둘이 번갈아 도는 작은 데모).
 *
 * ## 왜 첫 화면인가 (편집장 확정 2026-10-06)
 * 릴스가 매일 증명하는 것은 「아이 속마음」이고 랜딩 큰 글씨는 「동화를 만드는 아이로」다.
 * 둘을 잇는 것이 이 카드이고, 종전엔 **Step 3까지 스크롤해야** 만났다.
 *
 * ## 왜 «도는» 카드인가 (편집장 2026-10-06 2차 — 「데모처럼 interactive하게」)
 * 한 장만 세우면 그 질문 하나가 제품의 전부처럼 읽힌다. 둘이 번갈아 돌면 **질문이 책마다
 * 다르게 나온다**는 사실이 설명 없이 보인다 — 아래 Step 3 시연이 하는 일과 같은 방식이다.
 *
 * 🔴 문구는 **샘플북 저작 문항**이다(`landingTalkDemo`). 여기에 문장을 적지 않는다 —
 *    저작이 바뀌는 날 이쪽만 낡는다. 못 풀면 **안 그린다.**
 * 🔴 「밀리」 이름을 넣지 않는다(편집장 — 아직 알려지지 않은 이름이다). 드는 이름은 그
 *    샘플북 주인공뿐이고 그것도 저작에서 온다.
 * ⚠️ **움직임을 끈 사람에게는 돌지 않는다**(`prefers-reduced-motion`). 자동으로 바뀌는 글은
 *    그 설정을 켠 사람에게 가장 거슬리는 종류다 — 대신 점을 눌러 넘길 수 있다.
 * ⚠️ 높이가 들쭉날쭉하면 그 아래 전부가 들썩인다. 두 예시 중 **긴 쪽 높이로 칸을 고정**한다
 *    (보이지 않는 사본을 겹쳐 둔다 — 레이아웃이 내용 길이에 흔들리지 않게).
 */
import { useEffect, useState } from "react";
import { MessageCircleHeart } from "lucide-react";
import { LANDING_TALK_CARDS } from "@/lib/talk/landingTalkDemo";

/** 한 장이 서 있는 시간. 짧으면 읽다 끊기고, 길면 두 번째가 있다는 걸 모른 채 지나간다. */
const ROTATE_MS = 4500;

const prefersReducedMotion = () => {
  try {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch {
    return false;
  }
};

export const HeroTalkCard = () => {
  const cards = LANDING_TALK_CARDS;
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (cards.length < 2 || paused || prefersReducedMotion()) return;
    const t = setInterval(() => setI((n) => (n + 1) % cards.length), ROTATE_MS);
    return () => clearInterval(t);
  }, [cards.length, paused]);

  if (cards.length === 0) return null;
  const card = cards[i] ?? cards[0];

  return (
    <figure
      className="mt-5 w-full max-w-md rounded-2xl border border-border bg-card px-4 py-3.5 shadow-sm sm:mt-6"
      /* 읽는 중에 바뀌면 문장을 잃는다 — 머물면 멈춘다(탭 기기에선 눌러 넘기면 된다). */
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <figcaption className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-primary-ink">
        <MessageCircleHeart className="h-4 w-4 shrink-0" aria-hidden />
        {/* [편집장 2026-10-06] 「책 마지막 장 · 속마음 질문」 → **「책 마지막엔」**. */}
        <span>책 마지막엔</span>
      </figcaption>

      {/* 칸 높이 고정 — 보이지 않는 가장 긴 사본이 바닥을 깐다(`invisible`은 자리를 차지한다). */}
      <div className="relative">
        <div aria-hidden className="invisible">
          {cards.map((c, n) => (
            <div key={n} className={n === 0 ? "" : "absolute inset-0"}>
              <p className="text-xs leading-snug break-keep">{c.scene}</p>
              <p className="mt-1.5 text-base font-semibold leading-snug break-keep">{c.question}</p>
            </div>
          ))}
        </div>
        {/* 실제로 읽히는 것 — `aria-live`는 쓰지 않는다. 자동으로 도는 장식을 스크린리더가
            매번 읽으면 그게 방해다. 두 예시 모두 위 사본에 **정적으로** 들어 있다. */}
        <div key={i} className="absolute inset-0 animate-fade-in motion-reduce:animate-none">
          <p className="text-xs leading-snug text-muted-foreground break-keep">{card.scene}</p>
          <p className="mt-1.5 text-base font-semibold leading-snug text-foreground break-keep">
            {card.question}
          </p>
        </div>
      </div>

      {cards.length > 1 && (
        <div className="mt-2.5 flex items-center gap-1.5">
          {cards.map((_, n) => (
            <button
              key={n}
              type="button"
              onClick={() => { setI(n); setPaused(true); }}
              aria-label={`속마음 질문 예시 ${n + 1}`}
              aria-current={n === i}
              /* 탭 영역 44px — 점은 작아도 누를 자리는 커야 한다(이 리포의 탭 타깃 규율). */
              className="group -m-2 inline-flex min-h-[44px] min-w-[28px] items-center justify-center p-2"
            >
              <span
                className={`block h-1.5 rounded-full transition-all ${
                  n === i ? "w-5 bg-primary" : "w-1.5 bg-border group-hover:bg-muted-foreground"
                }`}
              />
            </button>
          ))}
        </div>
      )}
    </figure>
  );
};
