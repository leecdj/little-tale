import test from "node:test";
import assert from "node:assert/strict";
import { bubbleSequenceRestarts, sameBubbleList } from "./bubbleSequenceGate.ts";
import { readFileSync } from "node:fs";

const Q1 = ["안녕! 나는 별이야.", "어디로 갈까?"];
const Q2 = ["손을 뻗어 잡자!", "이쪽이야~ 외치자!"];

test("새 버블이 오면 시퀀서가 다시 돈다 → 그 커밋에서 카드 게이트를 닫는다", () => {
  assert.equal(bubbleSequenceRestarts({ companionOn: true, next: Q2, playing: Q1 }), true);
});

test("카드 탭 직후 빈 배열은 재시작이 아니다 — 게이트는 호출부가 연다", () => {
  assert.equal(bubbleSequenceRestarts({ companionOn: true, next: [], playing: Q1 }), false);
});

test("같은 내용 재세팅(연속 에러 → 같은 재시도 문구)은 재시작이 아니다 — 닫으면 카드가 영영 안 돌아온다", () => {
  assert.equal(bubbleSequenceRestarts({ companionOn: true, next: [...Q1], playing: Q1 }), false);
});

test("companion OFF면 시퀀서가 없다 → 게이트를 닫으면 여는 사람이 없다", () => {
  assert.equal(bubbleSequenceRestarts({ companionOn: false, next: Q2, playing: Q1 }), false);
});

test("길이가 같아도 한 글자 다르면 재시작", () => {
  assert.equal(bubbleSequenceRestarts({ companionOn: true, next: ["가", "나"], playing: ["가", "다"] }), true);
});

test("sameBubbleList: 길이 다르면 다름 / 순서까지 같아야 같음", () => {
  assert.equal(sameBubbleList(["가"], ["가", "나"]), false);
  assert.equal(sameBubbleList(["가", "나"], ["나", "가"]), false);
  assert.equal(sameBubbleList([], []), true);
});

// ── 배선 계약 ────────────────────────────────────────────────────────────────
// 위 순수 판정이 맞아도, 게이트를 **페인트 뒤 effect**에서 닫으면 팬텀 프레임이 그대로 돌아온다.
// 닫는 자리가 버블을 갈아끼우는 그 함수인지를 소스로 못 박는다.
const studio = readFileSync(new URL("../pages/StoryStudio.tsx", import.meta.url), "utf8");

test("[번쩍임] 카드 게이트는 applySayBubbles 안에서 닫는다", () => {
  const fn = studio.match(/const applySayBubbles = \([\s\S]*?\n  \};/);
  assert.ok(fn, "applySayBubbles를 못 찾았다 — 시그니처가 바뀌었으면 이 테스트부터 고칠 것");
  assert.match(
    fn[0],
    /bubbleSequenceRestarts\(/,
    "applySayBubbles가 재시작 판정을 안 한다 — 게이트가 다시 한 커밋 늦게 닫힌다",
  );
  assert.match(fn[0], /setChoicesReady\(false\)/, "applySayBubbles가 게이트를 안 닫는다");
});

test("[번쩍임] sayBubbles effect는 더 이상 게이트를 닫지 않는다(주인 하나)", () => {
  const effect = studio.match(/\/\/ D7: sayBubbles가 새로 바뀌면[\s\S]*?\}, \[sayBubbles\]\);/);
  assert.ok(effect, "sayBubbles effect를 못 찾았다");
  assert.doesNotMatch(
    effect[0],
    /setChoicesReady\(false\)/,
    "effect가 게이트를 다시 닫는다 — 페인트 뒤라 팬텀 프레임이 되살아난다",
  );
});

test("[빈 카드칸] 보여줄 것이 없으면 카드 컨테이너 자체를 안 그린다", () => {
  /**
   * 🔴 판정식이 2026-09-30 에 `stageCardsVisible()` 로 **옮겨갔다**(살아 있는 무대 — 밀리의
   *    물러남이 같은 사실을 봐야 해서 한 곳으로 모았다). 계약은 그대로다:
   *    「허가가 났고 **또한** 보여줄 것(카드 2장 또는 로더)이 있을 때만 컨테이너를 그린다」.
   *    식의 내용은 `stageCardsVisible.test.ts` 가 값으로 검증한다 — 여기서는
   *    **그 판정을 실제로 쓰는지**만 본다.
   */
  assert.match(
    studio,
    /showBranchHintBulb && branchHintsOpen &&\s*\n?\s*stageCardsVisible\(\{/,
    "빈 grid가 남으면 리빌 편지 뒤 하단 여백이 이유 없이 4초 서 있다",
  );
  assert.doesNotMatch(
    studio,
    /branchHintsOpen && choicesReady &&/,
    "판정이 인라인으로 되살아났다 — 밀리의 물러남과 두 곳에 갈라져 또 어긋난다",
  );
});
