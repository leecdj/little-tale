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

import { STORYBOOK_PAGE_COUNT } from "../../storyPageCount.ts";
import { detectRegister } from "../../pipeline/postProcessors/registerChecker.ts";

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
        `OUTLINE20 전체는 플롯 뼈대(문맥)로만 참고하고, 출력 pages 배열엔 p${pageRange.start}~p${pageRange.end}만 담아라.\n\n` +
        `⚠️ 이 범위는 ${STORYBOOK_PAGE_COUNT}장짜리 책의 '일부'다 — 5막·절정·결말·coda 지시는 **책 전체** 기준이지 이 호출 기준이 아니다.\n` +
        `- **1:1 원칙(압축 금지)**: OUTLINE의 각 페이지 beat 하나를 출력 페이지 하나로만 장면화하라(outline p${pageRange.start} → 출력 p${pageRange.start}, outline p${pageRange.start + 1} → 출력 p${pageRange.start + 1}, …). 여러 페이지의 사건을 한 페이지에 **압축하지 말고**, 뒤 페이지(범위 밖)의 사건을 앞당겨 쓰지 마라. 한 출력 페이지 = 한 outline beat = 한 장면.\n` +
        `- **결말·매듭 금지**: 이 범위의 마지막 페이지(p${pageRange.end})가 OUTLINE상 결말/절정(resolution·climax·coda)이 **아니라면**, 갈등을 해결하거나 이야기를 **매듭짓지 마라** — 뒷이야기가 이어진다. 특히 도입부 슬라이스(p1부터 시작)는 인물·상황·궁금증만 세우고, 마지막 문장을 다음 장이 궁금해지는 여운(hook)으로 끝내라. (재회·귀가·"다시 열렸답니다" 같은 종결은 이 범위에 쓰지 마라.)`,
    );
  }

  if (hasPrior) {
    const sorted = [...priorPages!].sort((a, b) => a.pageNumber - b.pageNumber);
    const body = sorted.map((p) => `[p${p.pageNumber}]\n${p.storyText}`).join("\n\n");
    // 앞부분 어미(존댓말/반말)를 감지해 이 범위도 같은 어미로 못박는다.
    // (재검증 2회차 근거: enrich ON 후 포그라운드=존댓말, 백그라운드=반말로 갈렸다. 어미 통일 강제.)
    const reg = detectRegister(sorted.map((p) => p.storyText).join(" "));
    const regWord = reg === "haeyo" ? "존댓말(~어요/~지요)" : reg === "banmal" ? "반말(~어/~지)" : null;
    const registerLine = regWord
      ? `\n🔒 어미 통일 [필수]: 이 책의 앞부분 원고는 **${regWord}** 어미다. 이 범위(p${sorted[0].pageNumber}~)의 모든 문장을 반드시 ${regWord}로 써라 — 존댓말과 반말을 섞지 마라.`
      : "";
    // seam(범위 첫 페이지) 재탕 방지: 포그라운드(enriched)가 outline 첫 beat 내용까지 흡수했을 때,
    // background writer가 그 beat를 기계적으로 렌더하면 p{start}이 앞 페이지를 되풀이한다(N=4에서 2/4 관측).
    // seam 페이지에 한해 겹치는 beat는 건너뛰고 진전시키라고 명시. (range 있을 때만 = '첫 페이지' 개념 성립.)
    const priorLast = sorted[sorted.length - 1].pageNumber;
    const seamLine = pageRange
      ? ` 특히 이 범위의 **첫 페이지(p${pageRange.start})**는 앞부분 마지막 페이지(p${priorLast})가 이미 보여준 행동·대사·감정을 **되풀이하지 마라**. outline의 p${pageRange.start} beat가 앞부분과 겹치는 사건(첫 발견·첫 위로 등)이면 그 부분은 이미 끝난 것으로 치고, 바로 **다음에 벌어지는 새 행동·이동·장소**로 장면을 시작하라(같은 대사·같은 동작 반복 금지).`
      : "";
    parts.push(
      `## ✍️ 앞부분 확정 원고 [문체 연속성 · 고칠 수 없음]\n` +
        `아래는 이미 독자에게 보여준 앞 페이지 원고다. **같은 문체·어미·시제·화자·리듬으로 이어서** 써라. ` +
        `어미나 톤이 앞부분과 달라지면 안 된다. 아래 원고 자체는 다시 출력하지 마라(범위 밖).\n` +
        `🔗 이어가기 [필수]: 앞부분에 이미 나온 장면·사건(첫 발견·첫 만남 등)을 **다시 설명하거나 회상하지 마라**. ` +
        `앞부분 마지막 순간의 **바로 다음부터** 이어서 써라(같은 장면 재시작 금지).` +
        seamLine +
        registerLine +
        `\n\n${body}`,
    );
  }

  return parts.join("\n\n");
}
