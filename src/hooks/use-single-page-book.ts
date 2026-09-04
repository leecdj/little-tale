import * as React from "react";

/**
 * 책을 **한 쪽씩** 보여줄 것인가, **펼쳐서** 보여줄 것인가.
 *
 * ## 왜 «폭»이 아니라 «방향»인가 [편집장 판정 2026-09-04]
 *
 * 종전 기준은 `useIsMobile()`의 **폭 768px**이었다. 그래서 아이패드 세로(820×1180)가
 * 펼침으로 갔는데, 세로 화면은 1 : 1.4이고 펼침은 2 : 1이라 **세로 종이에 가로 그림을
 * 올리는 꼴**이었다. 실측(820×1180):
 *
 * | | 펼침 | 단면 |
 * |---|---|---|
 * | 책이 쓰는 세로 | **33%** | 83% |
 * | 리프 | 385×385 | 600×976 |
 * | 그림 | 385px(1:1 아님) | 600px(1:1) |
 * | 본문 글자 | **16.04px** | 20px |
 * | 본문 상자 | 327×340 | 566×317 |
 *
 * ⚠️ 세로 83%는 **컨트롤이 보이는 평상시** 값이다(하단 바 108 + 헤더 56 + 여백 40).
 *    초판 주석엔 93%로 적혀 있었는데 그건 「크게 보기」 예산(하단 70·헤더 0)으로 잰 값이고,
 *    태블릿에서 그 버튼은 `md:hidden`이라 **닿을 수 없다.** 닿을 수 없는 상태의 숫자로
 *    이득을 주장하고 있었다 — 실캡처(playwright, 820×1180)로 정정한다.
 *
 * 큰 기기인데 글자가 폰(17px)보다 **작았다** — 방향이 안 맞아서 생긴 값이다.
 * 그래서 판정 기준을 방향으로 옮긴다: **세로로 긴 터치 화면이면 한 쪽씩.**
 *
 * ⚠️ `pointer: coarse`를 함께 보는 이유 — 데스크탑 창을 세로로 길게 늘린 경우까지
 *    판형이 바뀌면 «창 모양에 따라 책이 달라지는» 혼란이 된다. 손가락으로 읽는 기기만 대상이다.
 * ⚠️ **`useIsMobile`을 고치지 않는다.** 그 훅은 챗·결제 등 화면 전반이 쓰는 축이라
 *    거기서 방향을 섞으면 책과 무관한 화면이 같이 흔들린다. 판형은 이 훅 하나만 본다.
 */
const NARROW_PX = 768;

/**
 * 판정 술어 — **이 함수 하나가 유일한 출처다.**
 *
 * 🔴 export 하는 이유(2026-09-04 reviewer 경고): `PreviewStory`의 `flipDims` 초기 state가
 *    같은 식을 손으로 한 벌 더 갖고 있었다. 훅의 기준(`NARROW_PX`·방향·포인터)이 바뀌면
 *    그 복사본만 안 따라가고 **첫 렌더만 다른 판형으로 그려진다.** 복제 대신 이걸 부른다.
 */
export function readSinglePageBook(): { singlePage: boolean; tablet: boolean } {
  if (typeof window === "undefined") return { singlePage: false, tablet: false };
  const narrow = window.innerWidth < NARROW_PX;
  const coarse = typeof window.matchMedia === "function"
    ? window.matchMedia("(pointer: coarse)").matches
    : false;
  const portrait = window.innerHeight > window.innerWidth;
  const singlePage = narrow || (portrait && coarse);
  // 폰이 아닌 단면 = 태블릿 세로. 그림·글자 치수가 폰과 달라진다(`bookTypeScale`·`maxW`).
  return { singlePage, tablet: singlePage && !narrow };
}

const read = readSinglePageBook;

export function useSinglePageBook(): { singlePage: boolean; tablet: boolean } {
  const [state, setState] = React.useState(read);

  React.useEffect(() => {
    const onChange = () => setState(read());
    // 회전은 resize로도 오지만 기기에 따라 orientationchange만 오는 경우가 있어 둘 다 듣는다.
    window.addEventListener("resize", onChange);
    window.addEventListener("orientationchange", onChange);
    onChange();
    return () => {
      window.removeEventListener("resize", onChange);
      window.removeEventListener("orientationchange", onChange);
    };
  }, []);

  return state;
}

/**
 * 태블릿 세로에서 그림(=리프)이 가질 수 있는 최대 폭(px).
 *
 * 폰 기본값 480을 그대로 쓰면 1180px 화면에서 글 칸만 563px로 남아돌아 **종이의 58%가 빈다**
 * (편집장 지적 2026-09-04 「텍스트 공간이 쓸데없이 너무 크잖아」).
 * 480쪽 전수 실측 — 중앙값 쪽이 글 칸을 채우는 비율:
 *   그림 480 → 42% · 560 → 51% · **600 → 68%** · 620 → 72%(최장 쪽 92%로 빠듯)
 * 600에서 가장 긴 쪽도 넘치지 않는다(최장 채움 91% · 일반 입력 넘침 0%).
 */
export const TABLET_LEAF_MAX_W = 600;
