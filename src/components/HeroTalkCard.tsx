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
 *   ⑵ 정렬을 배지 줄과 묶었다(`justify-center sm:justify-start`).
 *      ⚠️ **[2026-10-07 6차] 이 분기는 사라졌다** — 아래 ⑸ 참조. 자리가 배지 아래가 아니라
 *         **샘플 보기 버튼 아래**로 옮겨가면서, 맞출 대상이 「배지 줄의 왼쪽 끝」이 아니라
 *         「그 버튼의 가운데」가 됐다. 그래서 이 컴포넌트는 **늘 가운데**이고, 어디에 서느냐는
 *         `HomePage`의 두 자리(`lg:hidden` 알약 / `hidden lg:flex` 표지 스택)가 정한다.
 *      🔴 `max-w-md`를 떼지 않는다 — 긴 질문이 히어로 폭 전체로 퍼지면 한 줄이 아니라
 *         문단으로 읽힌다.
 *   ⑶ **점(전환 버튼) 제거.** 셋이 도는 것을 사람이 고를 일이 없다는 판정이다.
 *      ⚠️ 그래서 **WCAG 2.2.2(5초 넘게 자동 갱신되는 콘텐츠엔 멈출 수단)**를 받치는 것이
 *         둘만 남았고, 그 둘 중 하나(**포인터를 얹으면 멈춤**)는 **터치 기기에 없다** —
 *         주 트래픽이 폰인데 거기선 멈출 길이 사실상 0이었다. 그래서 **탭하면 멈춘다**를
 *         더했다(아래 `onPointerDown`). 지금 멈추는 길은 셋이다:
 *         `prefers-reduced-motion` · 포인터 올림(데스크탑) · **탭(터치)**.
 *         🔴 이 셋 중 하나를 또 지우려면, 지우고도 **터치에서 멈출 수 있는지** 먼저 재라.
 *   ⑷ **주기 단축**(아래 `ROTATE_MS`).
 *
 * ⚠️ 5차에서는 **글자가 한 글자도 안 바뀌었다**(「스타일은 폰트랑 유지」) — 바뀐 것은 상자와
 *    자리뿐이었다. 질문 줄의 색·굵기는 **7차**에 비로소 바뀐다(아래 ⑺).
 *
 * ## 🔴 [2026-10-07 편집장 6차] 자리를 **샘플 보기 버튼 아래**로 옮겼다
 *
 * 지시 원문: 「이거는 샘플보기 밑으로 해서 그 버튼에 중앙정렬되게 하고 두 줄 스페이싱을
 * 지금보다 2배로 … 모바일도」. 둘이 바뀐다:
 *
 *   ⑸ **늘 가운데 정렬이다**(`text-center`·`justify-center` — 분기 없음). 맞출 대상이
 *      **샘플 보기 버튼**이고, 이 컴포넌트는 `HomePage`에서 그 버튼과 **한 `w-fit` 칸에
 *      묶여** 선다(`flex flex-col items-center`). 그래서 버튼과 이 줄이 **서로의 가운데**를
 *      공유한다 — 칸이 폰에서 가운데로, `sm`부터 왼쪽으로 옮겨가도 둘의 관계는 안 변한다.
 *      ⚠️ 그래서 **여기서 좌우 정렬을 다시 분기하지 말 것.** 분기를 넣는 순간 버튼과
 *         이 줄의 중심이 갈린다(그게 ⑵에서 걷어낸 상태다).
 *      ⚠️ 자리는 `HomePage`에 **둘** 있다 — `lg` 미만은 알약 버튼 밑, `lg`부터는 표지 스택
 *         밑이다(샘플 진입점 자체가 그렇게 둘로 갈려 있다). 둘 중 하나만 보이지만 **둘 다
 *         마운트된다** — 안 보이는 쪽도 제 타이머를 돈다. 2.8초마다 도는 인터벌 하나라
 *         감수한 값이고, 합치려면 진입점 둘을 먼저 합쳐야 한다.
 *   ⑹ **두 줄 사이 간격 2배**(`mb-1` 4px → `mb-2` 8px). 라벨과 질문은 다른 말이지 한 문단이
 *      아니다 — 붙어 있으면 질문이 라벨의 꼬리처럼 읽힌다.
 *
 * ## 🔴 [2026-10-07 편집장 7차] 질문 줄의 **잉크를 라벨과 맞추고 볼드를 뺐다**
 *
 * 지시 원문: 「폰트색을 『동화책 마지막엔 속마음 질문』 이걸로 동일하지만 볼드 처리 없이,
 * 연하게 아주 조금, 두 번째 문장만」.
 *
 *   ⑺ 질문 줄 `font-bold text-foreground` → **`text-primary-ink/90`, 굵기 없음.**
 *      두 줄이 같은 계열의 잉크를 쓰면서 **크기와 굵기로만** 위계를 만든다
 *      (라벨 `text-xs font-semibold` / 질문 `text-base` 보통). 상세·금지선은 그 줄 주석.
 *      ⚠️ **첫 줄(라벨)은 안 건드린다** — 「두 번째 문장만」이 지시다.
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
/**
 * [2026-10-08 편집장] 질문마다 **아이가 할 법한 대답** 한 줄 — 약속(«아이 생각을 들어요»)의 모양을 첫 화면에서 보인다.
 * 🔴 **실제 사례가 아니라 지어낸 예시다**(편집장 결정 — 실제 대답 수집은 아직 안 한다). 화면에 「예시」 표시는 달지 않는다(편집장 2026-10-08).
 *    실제 대답이 모이면 이 표를 실제 대답으로 바꾼다. 질문 목록(`LANDING_TALK_QUESTIONS`)이 바뀌면 여기 열쇠도 같이 바꾼다 —
 *    짝이 없는 질문은 대답 줄 없이 질문만 선다(조용히 빈칸).
 */
const SAMPLE_ANSWERS: Record<string, string> = {
  "너도 무언가 잘 안 돼서 떨린 적 있어?": "응, 발표할 때 손이 덜덜 떨렸어.",
  "너도 올라가기 무서운 데가 있어?": "놀이터 그물 꼭대기! 아빠가 잡아 주면 갈 수 있어.",
  "너도 아끼는 게 망가질까 봐 걱정한 적 있어?": "내 토끼 인형. 그래서 동생한테 안 빌려줘.",
};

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
    /* 바깥 `div`가 **세로 간격과 가운데 정렬만** 한다 — 안쪽 `figure`가 `max-w-md`로 폭을 들고
       있어서, 정렬과 폭을 한 요소에 겹치면 `mx-auto`/`max-w`가 서로를 덮는다(폰에서 가운데
       정렬이 먹지 않던 모양). 좌우 분기는 없다 — 근거는 머리 주석 ⑸. */
    <div className="mt-4 flex w-full justify-center sm:mt-5">
      <figure
        className="w-full max-w-md text-center"
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
        /* 🔴 **터치에서 멈추는 유일한 길**(WCAG 2.2.2 — 머리 주석 ⑶).
           ⚠️ `pointerType`을 보는 이유: 마우스는 위 `onMouseEnter`/`Leave`가 이미 몰고 있어서
              여기서 또 토글하면 **클릭 한 번이 재생을 되살린다**(얹혀 있는데 도는 상태).
              터치·펜만 이 길로 보낸다.
           ⚠️ 버튼이 아니다 — 편집장이 걷어낸 자리를 되살리지 않는다. 글자를 한 번 건드리면
              멈추고 다시 건드리면 이어진다, 그뿐이다. 보이는 것은 아무것도 안 바뀐다. */
        onPointerDown={(e) => { if (e.pointerType !== 'mouse') setPaused((p) => !p); }}
      >
        {/* [편집장 3차→4차] 「책 마지막엔」 → 「책 마지막엔 속마음 질문」 → **「동화책 마지막엔 속마음 질문」**.
            «책»만으로는 무슨 책인지 모른다 — 첫 화면에 온 부모는 아직 이 제품이 뭘 만드는지 모른다.
            ⚠️ 아이콘+글자 묶음도 질문 줄과 같은 축(가운데)에 선다.
            ⚠️ `mb-2` = 두 줄 사이 간격. 편집장 6차로 `mb-1`(4px)에서 **2배**가 됐다 —
               이 값을 줄이면 질문이 라벨의 꼬리처럼 읽힌다(머리 주석 ⑹). */}
        <figcaption className="mb-2 flex items-center justify-center gap-1.5 text-xs font-semibold text-primary-ink">
          <MessageCircleHeart className="h-4 w-4 shrink-0" aria-hidden />
          <span>동화책 마지막엔 속마음 질문</span>
        </figcaption>

        {/* 칸 높이 고정 — 보이지 않는 가장 긴 사본이 바닥을 깐다(`invisible`은 자리를 차지한다). */}
        <div className="relative">
          <div aria-hidden className="invisible">
            {questions.map((q, n) => (
              /* 🔴 보이는 줄과 **같은 활자 클래스**여야 한다(크기·굵기·행간). 하나라도 갈리면
                 이 사본이 재는 높이가 실제 줄의 높이가 아니게 돼 아래가 들썩인다. */
              <div key={n} className={n === 0 ? "" : "absolute inset-x-0 top-0"}>
                <p className="text-base leading-snug break-keep">{q}</p>
                {SAMPLE_ANSWERS[q] && <p className="mt-2 text-sm leading-snug break-keep">“{SAMPLE_ANSWERS[q]}”</p>}
              </div>
            ))}
          </div>
          {/* 실제로 읽히는 한 줄. `aria-live`는 쓰지 않는다 — 자동으로 도는 장식을 스크린리더가
              매번 읽으면 그게 방해다. 셋 다 위 사본에 **정적으로** 들어 있어 읽을 수 있다.

              🔴 [2026-10-07 편집장 7차] **라벨과 같은 잉크, 볼드 없이, 아주 조금 연하게.**
                 종전은 `font-bold text-foreground`(먹색 굵은 글씨)라 라벨(`text-primary-ink`)과
                 **다른 색 · 다른 무게**로 서서 두 줄이 한 묶음으로 안 읽혔다. 이제 같은 잉크를
                 쓰되 `/90`으로 한 칸만 내려 **라벨이 머리, 이 줄이 몸**이라는 위계만 남긴다.
                 ⚠️ 굵기를 다시 올리지 말 것 — 「볼드 처리 없이」가 지시다. 크기(`text-base`)는
                    그대로이므로 라벨(`text-xs`)과의 위계는 **크기와 굵기**가 이미 만든다.
                 ⚠️ `/90`보다 더 내리지 말 것: `--primary-ink`는 크림 위 5.51:1이라 여유가
                    크지 않다(같은 잉크의 대비 근거 = `StoryVarietyShowcase`의 킥커 주석). */}
          <div key={i} className="absolute inset-x-0 top-0 animate-fade-in motion-reduce:animate-none">
            <p className="text-base leading-snug text-primary-ink/90 break-keep">{question}</p>
            {/* 아이 대답 — 질문(코랄 잉크)과 다른 목소리라 먹색. */}
            {SAMPLE_ANSWERS[question] && (
              <p className="mt-2 text-sm leading-snug text-foreground/85 break-keep">
                “{SAMPLE_ANSWERS[question]}”
              </p>
            )}
          </div>
        </div>
      </figure>
    </div>
  );
};
