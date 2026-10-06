/**
 * HeroTalkCard — 첫 화면의 **속마음 질문 한 줄**(셋이 번갈아 돈다).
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
 * ⚠️ 높이가 들쭉날쭉하면 그 아래가 들썩인다. **보이지 않는 가장 긴 사본**이 칸을 고정한다.
 *
 * ## 🔴 [2026-10-07 편집장 5차] 카드를 **걷었다 — 이제 배지 줄의 연장이다**
 *
 * 지시 원문: 「좀더 빨리 전환되고 · 전환되는 버튼은 없애고 · 배지 배경도 없애고 ·
 * 한국어 영어 배지 그 위에 줄잇는거처럼 left align되게 · 스타일은 폰트랑 유지」. 넷이 바뀐다:
 *
 *   ⑴ **면·테두리·그림자·둥근 모서리 제거.** `figure`가 더는 카드가 아니다 — 위 신뢰 배지
 *      줄(`아이 안전 콘텐츠 · 한국어·영어 · 모바일·PC`)과 **같은 평면**에 선다. 그 줄이
 *      히어로 신뢰 블록의 한 톤이라(HomePage의 「히어로 신뢰 블록은 한 톤이다」 주석),
 *      그 아래에 면을 가진 상자가 하나 더 서면 톤이 둘이 된다.
 *   ⑵ **정렬을 배지 줄과 묶는다.** 배지 줄이 `justify-center sm:justify-start`이므로 여기도
 *      같은 분기를 쓴다 — 「줄 잇는 것처럼」이 성립하려면 **두 줄의 왼쪽 끝이 같은 x**여야
 *      하고, 배지가 가운데 서는 폭(폰)에서 이 줄만 왼쪽에 붙으면 그 연결이 깨진다.
 *      🔴 `max-w-md`를 떼지 않는다 — 긴 질문이 히어로 폭 전체로 퍼지면 한 줄이 아니라
 *         문단으로 읽힌다. 자리만 왼쪽으로 가고 폭은 그대로다.
 *   ⑶ **점(전환 버튼) 제거.** 셋이 도는 것을 사람이 고를 일이 없다는 판정이다.
 *      ⚠️ 그래서 **WCAG 2.2.2(5초 넘게 자동 갱신되는 콘텐츠엔 멈출 수단)**를 받치는 것이
 *         둘만 남았다: `prefers-reduced-motion`(아예 안 돈다)과 **포인터를 얹으면 멈춤**.
 *         셋째를 지우는 변경을 또 하려면 그 둘 중 하나는 반드시 남겨야 한다.
 *   ⑷ **주기 단축**(아래 `ROTATE_MS`).
 *
 * ⚠️ **글자는 한 글자도 안 바뀐다**(「스타일은 폰트랑 유지」) — 라벨 `text-xs font-semibold
 *    text-primary-ink` + 아이콘, 질문 `text-base font-bold`. 바뀐 것은 **상자와 자리**뿐이다.
 */
import { useEffect, useState } from "react";
import { MessageCircleHeart } from "lucide-react";
import { LANDING_TALK_QUESTIONS } from "@/lib/talk/landingTalkDemo";

/**
 * 한 줄이 서 있는 시간.
 * [2026-10-07 편집장 5차 「좀더 빨리」] 4500 → **2800ms**.
 * 🔴 더 줄이지 말 것 — 2800은 **가장 긴 질문을 소리 내지 않고 한 번 읽는 시간**에 맞춘 값이다
 *    (한국어 묵독 ≈ 초당 7~8자 · 이 셋의 최장 길이 기준). 이보다 짧으면 읽다 끊긴다.
 */
const ROTATE_MS = 2800;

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
    /* 바깥 `div`가 **정렬만** 한다 — 안쪽 `figure`가 `max-w-md`로 폭을 들고 있어서,
       정렬과 폭을 한 요소에 겹치면 `mx-auto`/`max-w`가 서로를 덮는다(폰에서 가운데 정렬이
       먹지 않던 모양). 분기 값은 위 배지 줄과 **같은 문자열**이어야 한다. */
    <div className="mt-4 flex justify-center sm:justify-start sm:mt-5">
      <figure
        className="w-full max-w-md text-center sm:text-left"
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
      >
        {/* [편집장 3차→4차] 「책 마지막엔」 → 「책 마지막엔 속마음 질문」 → **「동화책 마지막엔 속마음 질문」**.
            «책»만으로는 무슨 책인지 모른다 — 첫 화면에 온 부모는 아직 이 제품이 뭘 만드는지 모른다.
            ⚠️ `justify-center sm:justify-start` — 아이콘+글자 묶음도 질문 줄과 같은 축에 선다. */}
        <figcaption className="mb-1 flex items-center justify-center gap-1.5 text-xs font-semibold text-primary-ink sm:justify-start">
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
      </figure>
    </div>
  );
};
