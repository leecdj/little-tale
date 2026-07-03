/**
 * priorPagesBlock.ts — 미리보기 async 2+18 split 전용 프롬프트 블록.
 *
 * generate-story-pages가 페이지 범위(pageRange)로 나눠 호출될 때:
 *   (a) 이번 호출에서 생성할 범위를 못박고(범위 밖 = 이미 확정),
 *   (b) 앞서 확정된 원고(priorPages)를 "고칠 수 없는 문체 앵커"로 제시해
 *       18장이 첫2장과 같은 문체·어미·시제·화자로 이어지게 한다(문체 드리프트 방지).
 *
 * 둘 다 없으면 빈 문자열 → full-book(20장 일괄) 생성 프롬프트는 byte-동일(backward compat).
 */

export interface PriorPage {
  pageNumber: number;
  storyText: string;
}

export function buildPriorPagesBlock(input: {
  priorPages?: PriorPage[];
  pageRange?: { start: number; end: number };
}): string {
  const { priorPages, pageRange } = input;
  const hasPrior = Array.isArray(priorPages) && priorPages.length > 0;
  if (!pageRange && !hasPrior) return "";

  const parts: string[] = [];

  if (pageRange) {
    parts.push(
      `## 🎯 생성 범위 [필수]\n` +
        `이번 호출에서는 **p${pageRange.start}~p${pageRange.end}** 페이지만 생성해라. ` +
        `범위 밖 페이지(특히 pageNumber < ${pageRange.start})는 절대 생성하지 마라 — 이미 확정된 원고다. ` +
        `OUTLINE20 전체는 플롯 뼈대(문맥)로만 참고하고, 출력 pages 배열엔 p${pageRange.start}~p${pageRange.end}만 담아라.`,
    );
  }

  if (hasPrior) {
    const sorted = [...priorPages!].sort((a, b) => a.pageNumber - b.pageNumber);
    const body = sorted.map((p) => `[p${p.pageNumber}]\n${p.storyText}`).join("\n\n");
    parts.push(
      `## ✍️ 앞부분 확정 원고 [문체 연속성 · 고칠 수 없음]\n` +
        `아래는 이미 독자에게 보여준 앞 페이지 원고다. **같은 문체·어미(존댓말/반말)·시제·화자·리듬으로 이어서** 써라. ` +
        `어미나 톤이 앞부분과 달라지면 안 된다. 아래 원고 자체는 다시 출력하지 마라(범위 밖).\n\n${body}`,
    );
  }

  return parts.join("\n\n");
}
