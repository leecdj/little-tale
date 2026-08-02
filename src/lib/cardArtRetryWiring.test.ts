import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

/**
 * 카드 그림을 그리는 **모든 호출부**가 로드 실패 재시도를 쓰는지 소스에서 확인한다.
 *
 * 왜 이 테스트가 필요한가 — 실제로 놓쳤다: T3(69f30195)가 "일회성 로드 실패 → 영구 글리프"를
 * 고치면서 ChoiceCards·SummaryRecall 두 곳만 재시도를 받았고, **ChatBubble의 미니 카드는
 * 빠졌다**(2026-08-01 발견). 하필 그 카드가 스크롤백에 계속 남는 유일한 카드라, 아이 눈에
 * "내가 고른 카드만 그림이 없다"로 가장 오래 보이는 자리였다.
 *
 * 🔴 지키는 것: **그림 없는 카드가 순단 하나로 굳지 않는다.**
 * `choiceCardArt`는 id만 있으면 언제나 `{kind:"image"}`를 돌려주므로, 재시도가 빠진 호출부는
 * 타입도 테스트도 깨지지 않고 조용히 회귀한다 — 사람이 모바일에서 순단을 겪어야만 드러난다.
 * 새 카드 렌더러를 추가할 때 이 테스트가 재시도 배선을 강제한다.
 */
const srcDir = join(dirname(fileURLToPath(import.meta.url)), "..");
const codeOnly = (src: string) =>
  src.replace(/\/\*[\s\S]*?\*\//g, "").split("\n").filter((l) => !l.trim().startsWith("//")).join("\n");

/** 카드 그림을 렌더하는 호출부 — 새 렌더러가 생기면 여기에 추가한다.
 *  (SummaryRecall은 회상 제거 2026-08-02로 삭제 — PR-2 조각 극장이 생기면 여기 추가할 것.) */
const RENDERERS = [
  ["components", "ChoiceCards.tsx"],
  ["components", "ChatBubble.tsx"],
] as const;

for (const parts of RENDERERS) {
  const name = parts[parts.length - 1];
  const src = codeOnly(readFileSync(join(srcDir, ...parts), "utf8"));

  test(`[카드 그림] ${name} — choiceCardArt를 쓰면 재시도도 쓴다`, () => {
    assert.match(src, /choiceCardArt/, `${name}이 카드 그림 렌더러 목록에 있는데 choiceCardArt를 안 쓴다`);
    assert.match(
      src,
      /nextImgRetryDelayMs/,
      `${name}에 재시도가 없다 — 로드 순단 한 번이 영구 글리프로 굳는다(T3 회귀)`,
    );
  });

  test(`[카드 그림] ${name} — 실패마다 img를 리마운트한다`, () => {
    // key가 실패 횟수에 묶여야 브라우저가 같은 src를 다시 요청한다. key가 없으면
    // 재시도 상태만 늘고 네트워크 재요청은 일어나지 않아 픽스가 무효가 된다.
    assert.match(src, /key=\{\s*(imgFails|fails)\s*\}/, `${name}의 img key가 실패 횟수에 묶여 있지 않다`);
  });
}
