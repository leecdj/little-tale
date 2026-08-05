/**
 * 책 본문 조판 — 저작된 줄과 대사를 화면에 되살린다.
 *
 * 왜 필요한가: 산문은 **한 줄 = 한 호흡**으로 저작돼 있고(720쪽·5,140줄 전수, 쪽당 중앙 7줄),
 * 품질 게이트도 그 줄을 센다(`scripts/check_book_prose.ts` linesOf — "저작된 줄바꿈이 있으면
 * 그것만이 호흡의 단위다"). 그런데 렌더러가 통짜 `<p>` 하나였던 탓에 개행이 전부 공백으로
 * 접혀 줄글이 됐다 — 데이터에 이미 있는 리듬을 화면이 버리고 있었다.
 *
 * ⚠️ 줄바꿈이 없는 본문(옛 책·LLM 폴백 경로)이 들어와도 안전하다 — 1줄로 떨어져 기존과
 *    동일하게 렌더된다. 회귀 0.
 */

/** 저작된 줄바꿈 = 호흡의 단위. 앞뒤 공백·빈 줄은 버린다. */
export function proseLines(content: string): string[] {
  return content.split("\n").map((s) => s.trim()).filter(Boolean);
}

export type ProseSegment = { text: string; dialogue: boolean };

/**
 * 한 줄을 대사 구간과 지문 구간으로 쪼갠다.
 *
 * 색은 **따옴표로 묶인 구간에만** 준다 — 줄 전체를 칠하면 `"어?" 커다란 곰이…`처럼
 * 대사와 지문이 한 줄에 있을 때 지문까지 물든다. 짝이 맞지 않는 따옴표는 대사로 보지
 * 않는다(색이 줄 끝까지 번지는 것 방지).
 *
 * 곧은 따옴표·곡선 따옴표 둘 다 받는다. 결정론 저작본은 곧은 것만 쓰지만(전수 확인:
 * 곡선 0건) 옛 책·외부 경로 본문이 들어올 수 있다.
 */
export function proseSegments(line: string): ProseSegment[] {
  const out: ProseSegment[] = [];
  let last = 0;
  for (const m of line.matchAll(/["“][^"”]*["”]/g)) {
    const start = m.index ?? 0;
    if (start > last) out.push({ text: line.slice(last, start), dialogue: false });
    out.push({ text: m[0], dialogue: true });
    last = start + m[0].length;
  }
  if (last < line.length) out.push({ text: line.slice(last), dialogue: false });
  return out.length ? out : [{ text: line, dialogue: false }];
}
