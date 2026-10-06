/**
 * HeroTalkCard — 첫 화면의 **속마음 질문 한 줄**(데스크탑 전용, 셋이 번갈아 돈다).
 *
 * ## 왜 있나 (편집장 확정 2026-10-06)
 * 릴스가 증명하는 것은 「아이 속마음」이고 큰 글씨는 「동화를 만드는 아이로」다. 둘을 잇는
 * 증거가 이 줄이고, 종전엔 **Step 3까지 스크롤해야** 만났다.
 *
 * ## 모바일에도 그린다 (편집장 4차 — 2차 지시를 되돌린 것)
 * 2차에 「모바일에서는 안 이뻐, 복잡해, 없애자」로 숨겼었다. 그때 복잡했던 것은 **카드가
 * 두 줄짜리(장면+질문)에 점까지 세 줄이었기 때문**이고, 3차에서 **질문 한 줄 + 점은 구석**
 * (112 → 68px)으로 줄면서 그 이유가 사라졌다. 그래서 4차에 되돌린다 — 폰에서도 보인다.
 * 함께 **큰 글씨 아래 한 줄 약속**(「이야기를 만들고 나면…」)을 걷었다: 이 카드가 같은 말을
 * **증거로** 하고 있어 둘이 겹쳤다(편집장 4차).
 *
 * ## 🔴 질문만 남긴다 — 장면은 뗐다 (편집장 2차: 「한 줄로만, 볼드처럼」)
 * 첫 판은 「장면 + 질문」 두 줄이었는데 **사탕 성 장면이 이상했다.** 장면은 그 책을 읽은
 * 사람에게만 뜻이 있고, 첫 화면에 온 부모는 그 책을 안 읽었다. 그래서 **아무 맥락 없이도
 * 서는 질문**만 고른다 — 고르는 규칙은 `landingTalkDemo.ts`(요약: 아이 자신에 대한 물음 ·
 * 이름 치환 없음 · 시연과 같은 테마).
 *
 * 🔴 문구를 여기 적지 않는다(저작이 원본). 비면 **안 그린다.**
 * ⚠️ 움직임을 끈 사람(`prefers-reduced-motion`)에게는 돌지 않는다 — 점으로 넘기면 된다.
 * ⚠️ 높이가 들쭉날쭉하면 그 아래가 들썩인다. **보이지 않는 가장 긴 사본**이 칸을 고정한다.
 *
 * ## 🔴 점은 **셋째 줄이 아니라 오른쪽 위 구석**에 띄운다 (편집장 3차: 「스페이스를 너무 많이
 * 차지한다 · 하얀색이 크다 · 버튼을 제일 상단에, 공백도 없이」)
 * 점을 따로 한 줄로 두면 그 줄 하나가 **탭 타깃 44px**을 끌고 와 카드가 그만큼 커진다.
 * 그래서 `absolute`로 띄운다 — 탭 영역 44px은 **그대로 두고**(이 리포의 탭 규율) 그 상자가
 * 카드의 패딩 위로 겹치게 해서 **높이를 1px도 안 늘린다.** 줄을 줄여 공백을 없애는 것과
 * 손가락이 닿는 넓이를 지키는 것을 둘 다 가져가는 유일한 방법이다.
 */
import { useEffect, useState } from "react";
import { MessageCircleHeart } from "lucide-react";
import { LANDING_TALK_QUESTIONS } from "@/lib/talk/landingTalkDemo";

/** 한 줄이 서 있는 시간. 짧으면 읽다 끊기고, 길면 다음 것이 있다는 걸 모른 채 지나간다. */
const ROTATE_MS = 4500;

const prefersReducedMotion = () => {
  try {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch {
    return false;
  }
};

export const HeroTalkCard = () => {
  const questions = LANDING_TALK_QUESTIONS;
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (questions.length < 2 || paused || prefersReducedMotion()) return;
    const t = setInterval(() => setI((n) => (n + 1) % questions.length), ROTATE_MS);
    return () => clearInterval(t);
  }, [questions.length, paused]);

  if (questions.length === 0) return null;
  const question = questions[i] ?? questions[0];

  return (
    <figure
      className="relative mt-5 w-full max-w-md rounded-2xl border border-border bg-card px-4 py-3 shadow-sm sm:mt-6"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      {/* [편집장 3차→4차] 「책 마지막엔」 → 「책 마지막엔 속마음 질문」 → **「동화책 마지막엔 속마음 질문」**.
          «책»만으로는 무슨 책인지 모른다 — 첫 화면에 온 부모는 아직 이 제품이 뭘 만드는지 모른다. */}
      <figcaption className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-primary-ink">
        <MessageCircleHeart className="h-4 w-4 shrink-0" aria-hidden />
        <span>동화책 마지막엔 속마음 질문</span>
      </figcaption>

      {/* 칸 높이 고정 — 보이지 않는 가장 긴 사본이 바닥을 깐다(`invisible`은 자리를 차지한다). */}
      <div className="relative">
        <div aria-hidden className="invisible">
          {questions.map((q, n) => (
            <p key={n} className={`text-base font-bold leading-snug break-keep ${n === 0 ? "" : "absolute inset-x-0 top-0"}`}>
              {q}
            </p>
          ))}
        </div>
        {/* 실제로 읽히는 한 줄. `aria-live`는 쓰지 않는다 — 자동으로 도는 장식을 스크린리더가
            매번 읽으면 그게 방해다. 셋 다 위 사본에 **정적으로** 들어 있어 읽을 수 있다. */}
        <p
          key={i}
          className="absolute inset-x-0 top-0 animate-fade-in text-base font-bold leading-snug text-foreground break-keep motion-reduce:animate-none"
        >
          {question}
        </p>
      </div>

      {questions.length > 1 && (
        /* 🔴 `absolute` — 줄을 차지하지 않는다(위 주석). 44px 탭 상자는 카드 패딩 위로 겹친다. */
        <div className="absolute right-1 top-1 flex items-center gap-0.5">
          {questions.map((_, n) => (
            <button
              key={n}
              type="button"
              onClick={() => { setI(n); setPaused(true); }}
              aria-label={`속마음 질문 예시 ${n + 1}`}
              aria-current={n === i}
              /* 탭 영역 44px — 점은 작아도 누를 자리는 커야 한다. */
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
