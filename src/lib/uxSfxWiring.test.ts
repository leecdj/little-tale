import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";
import { UX_SFX_PALETTE, startWaitAmbient } from "./uxSfx.ts";

/**
 * [사운드 팔레트 · DESIGN §12] 확정 10곳의 producer↔consumer 배선 감시자.
 *
 * ## 왜 필요한가
 * 소리 큐는 **조용히 죽는다** — 호출부가 사라져도 화면은 정상이고 에러도 없다.
 * 이 리포에 이미 선례가 있다: `fragment-collect`는 레지스트리에만 남고 재생되지 않는다
 * (sfxCore 주석). 팔레트는 편집장이 30안을 청취해 고른 결정이라, 배선이 조용히
 * 끊기면 그 결정이 무효가 된 것을 아무도 모른다.
 *
 * ## 무엇을 잠그나
 * ① 배선된 큐는 호출부가 실재한다(orphan producer 0)
 * ② 아직 안 붙인 큐는 **명시적으로** 미배선이다(잊은 것과 미룬 것을 구분한다)
 * ③ 뮤트 계약 — 팔레트는 챗과 같은 키를 읽는다(부모가 끈 소리가 되살아나지 않는다)
 * ④ 앰비언트는 정지 핸들을 돌려준다(루프가 다음 화면까지 따라가지 않는다)
 */
const srcDir = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (...p: string[]) => readFileSync(join(srcDir, ...p), "utf8");
const codeOnly = (src: string) =>
  src
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .split("\n")
    .filter((l) => !l.trim().startsWith("//"))
    .join("\n");

const studio = codeOnly(read("pages", "StoryStudio.tsx"));
const preview = codeOnly(read("pages", "PreviewStory.tsx"));
const paymentSuccess = codeOnly(read("pages", "PaymentSuccess.tsx"));
const choiceCards = codeOnly(read("components", "ChoiceCards.tsx"));
const home = codeOnly(read("pages", "HomePage.tsx"));
const library = codeOnly(read("pages", "MyLibrary.tsx"));
const uxSfx = read("lib", "uxSfx.ts");

/** 확정 팔레트 7곳 전부와 그 소비처 — **7/7 배선 완료**(2026-08-03 정리 후). */
const WIRED: Array<[cue: string, fn: string, where: string, src: string]> = [
  ["app-enter", "sfxAppEnter", "HomePage", home],
  ["card-tap", "sfxCardTap", "ChoiceCards", choiceCards],
  ["page-flip", "sfxPageFlip", "PreviewStory", preview],
  ["wait-ambient", "startWaitAmbient", "PreviewStory", preview],
  ["book-complete", "sfxBookComplete", "PreviewStory", preview],
  ["payment-success", "sfxPaymentSuccess", "PaymentSuccess", paymentSuccess],
  ["library-resume", "sfxLibraryResume", "MyLibrary", library],
];

/**
 * 폐지된 큐 — 되살아나면 편집장이 지운 소리가 조용히 돌아온 것이다(2026-08-03 청취 판정).
 * "지웠다"를 코드가 아니라 테스트가 지킨다: 함수·호출부 어느 쪽이 부활해도 여기서 걸린다.
 */
const RETIRED: Array<[fn: string, where: string, src: string]> = [
  ["sfxSend", "StoryStudio(보내기 ③)", studio],
  ["sfxReceive", "StoryStudio(도착 ④)", studio],
  ["sfxImageReady", "PreviewStory(그림 완성 ⑥)", preview],
];

/**
 * 아직 안 붙인 큐 — **지금은 없다.** 빈 배열이 곧 "팔레트 전량 라이브"의 증거다.
 * 새 큐를 팔레트에 더하면서 배선을 미룰 땐 여기에 적는다(잊은 것과 미룬 것의 구분).
 */
const NOT_YET_WIRED: readonly string[] = [];

test("🔴 [배선] 배선 선언된 큐는 실제 호출부가 있다 — orphan producer 0", () => {
  for (const [cue, fn, where, src] of WIRED) {
    assert.ok(
      new RegExp(`${fn}\\s*\\(`).test(src),
      `팔레트 '${cue}'(${fn})가 ${where}에서 호출되지 않는다 — 소리가 조용히 죽었다`,
    );
  }
});

test("🔴 [폐지] 지운 큐가 되살아나지 않는다 — 함수도 호출부도 0건", () => {
  for (const [fn, where, src] of RETIRED) {
    assert.ok(
      !new RegExp(`export function ${fn}\\b`).test(uxSfx),
      `${fn}이 uxSfx에 다시 정의됐다 — 폐지한 소리다(되살리려면 DESIGN §12부터 고칠 것)`,
    );
    assert.ok(
      !new RegExp(`${fn}\\s*\\(`).test(src),
      `${fn}이 ${where}에서 다시 불린다 — 편집장이 지운 소리가 돌아왔다`,
    );
  }
});

/**
 * 넘김음은 **한 소스**여야 한다. 옛 `paperFlipSfx.playPaperFlip`이 다시 붙으면 한 번 넘길 때
 * 두 소리가 겹쳐, 편집장이 조용해서 고른 안(실크 스와이프)이 조용하지 않게 된다.
 */
test("🔴 [단일] 넘김음은 uxSfx 하나에서만 난다 — 옛 종이 3겹이 겹치지 않는다", () => {
  assert.ok(
    !/playPaperFlip\s*\(/.test(preview),
    "paperFlipSfx가 다시 배선됐다 — 넘김음이 두 겹이 되면 '가장 조용한 안'을 고른 이유가 사라진다",
  );
  assert.match(preview, /sfxPageFlip\(\)/, "넘김에 소리가 아예 없다");
});

/**
 * [2026-08-05 편집장 청취 확정] 넘김음 = 후보 ③ 실크 스와이프 = **마찰만**.
 * 착지(저역 툭)나 음(하프·차임)이 섞이면 다른 후보가 된다 — 고른 소리가 조용히 바뀌는 것을
 * 막는다. 이 테스트가 재는 것은 파라미터 값이 아니라 **층의 종류**다.
 */
test("🔴 [원형] 넘김음에 착지·음이 섞이지 않았다 (후보 ③ = 마찰 한 겹)", () => {
  const body = uxSfx.slice(uxSfx.indexOf("export function sfxPageFlip"));
  const fn = body.slice(0, body.indexOf("\n}") + 2);
  assert.ok(fn.includes("burst("), "마찰(노이즈) 층이 사라졌다 — 넘김음이 다시 음만 남았다");
  assert.ok(
    !/\b(tone|bell)\s*\(/.test(fn),
    "넘김음에 오실레이터 음이 들어왔다 — 편집장이 고른 것은 착지도 음도 없는 마찰뿐이다",
  );
});

test("🔴 [전수] 팔레트 7곳이 배선 또는 미배선으로 **전부** 분류된다", () => {
  const classified = new Set([...WIRED.map(([c]) => c), ...NOT_YET_WIRED]);
  for (const cue of UX_SFX_PALETTE) {
    assert.ok(classified.has(cue), `팔레트 '${cue}'가 어느 쪽으로도 분류되지 않았다 — 잊힌 큐`);
  }
  assert.equal(classified.size, UX_SFX_PALETTE.length, "분류 목록에 팔레트 밖 이름이 섞였다");
});

test("🔴 [뮤트] 팔레트는 챗과 같은 음소거 키를 읽는다 — 끈 소리가 되살아나지 않는다", () => {
  assert.match(
    uxSfx,
    /import \{ readSfxMuted \} from "\.\/sfxCore\.ts"/,
    "자체 뮤트 판정을 두면 챗 헤더 스위치와 갈라진다(감사 P1 B-1과 같은 사고)",
  );
  assert.match(uxSfx, /readSfxMuted\(localStorage\)/, "뮤트 판정 호출이 없다");
});

test("🔴 [루프 정지] 앰비언트는 정지 핸들을 돌려주고, 소비처가 그것을 cleanup으로 쓴다", () => {
  const stop = startWaitAmbient();
  assert.equal(typeof stop, "function", "정지 핸들이 함수가 아니다 — 루프를 끌 방법이 없다");
  stop(); // 서버(비-DOM) 환경에서도 예외 없이 통과해야 한다
  assert.match(
    preview,
    /const stop = startWaitAmbient\(\);\s*\n\s*return stop;/,
    "PreviewStory가 정지 핸들을 effect cleanup으로 반환하지 않는다 — 앰비언트가 다음 화면까지 따라간다",
  );
});

test("🔴 [멱등] reveal이 같은 버블을 두 번 알리지 않는다", () => {
  // 검수 2026-08-03: 첫 버블 eager reveal(2.5s) 뒤 TTS가 캡(6.5s) 안에 늦게 붙으면
  // play().then()이 같은 idx로 onReveal을 또 쐈다 — 콜드 합성 4.5~5.5s라 흔한 창이다.
  // 도착음 ④는 폐지됐지만(2026-08-03) revealedBubbleCount 자체가 이중 증가하면 안 된다.
  const seq = codeOnly(read("hooks", "useBubbleSequencer.ts"));
  const reveals = seq.match(/onReveal\(idx \+ 1\)/g) ?? [];
  assert.ok(reveals.length >= 4, `onReveal 호출부가 ${reveals.length}곳 — 경로가 줄었으면 이 계약을 재작성할 것`);
  // 모든 onReveal 호출이 revealedIdx 가드 안에 있어야 한다(가드 없는 호출 = 이중 발화 경로)
  const unguarded = seq
    .split("\n")
    .map((l, i) => [l, i] as const)
    .filter(([l]) => /onReveal\(idx \+ 1\)/.test(l))
    .filter(([, i]) => {
      const window = seq.split("\n").slice(Math.max(0, i - 4), i + 1).join("\n");
      return !/revealedIdx\.has\(idx\)/.test(window);
    });
  assert.equal(
    unguarded.length,
    0,
    `revealedIdx 가드 없는 onReveal ${unguarded.length}곳 — 버블 카운트가 한 턴에 두 번 오른다`,
  );
});

test("🔴 [과다발화] 입장음 ① — 게이트 통과 뒤에서만 운다 (한 클릭 = 한 번)", () => {
  // 검수 2026-08-03: 초안은 handleStartStory 맨 위에서 울렸다. gate==='wait'(세션 해석 중)로
  // return하면 effect가 같은 함수를 다시 부르므로 **한 클릭에 두 번** 났고, gate==='login'으로
  // 튕기는 사람에게도 "들어왔다"고 울렸다. 위치가 곧 계약이라 위치를 검사한다.
  const lines = home.split("\n");
  const gateAt = lines.findIndex((l) => /const gate = resolveChatEntryGate\(/.test(l));
  const sfxAt = lines.findIndex((l) => /sfxAppEnter\(\)/.test(l));
  assert.ok(gateAt >= 0, "게이트 판정을 못 찾았다 — 이 계약을 재작성할 것");
  assert.ok(sfxAt >= 0, "입장음 호출이 사라졌다");
  assert.ok(
    sfxAt > gateAt,
    "입장음이 게이트 판정보다 앞에 있다 — wait 재호출로 두 번 울리고, 로그인으로 튕기는 사람에게도 운다",
  );
  assert.equal(
    lines.filter((l) => /sfxAppEnter\(\)/.test(l)).length,
    1,
    "입장음 호출부가 2곳 이상 — 경로마다 울면 한 클릭 한 번 계약이 깨진다",
  );
});

test("🔴 [언락] uxSfx 컨텍스트가 전역 제스처 언락과 함께 깨어난다 (orphan 금지)", () => {
  // 검수 2026-08-03: unlockUxSfx가 호출부 0건이었다 — 제스처 밖에서 우는 큐(⑦ 앰비언트·
  // ⑧ 결제 성공)가 책장→/preview 직행 경로에서 통째로 죽는다.
  const unlock = codeOnly(read("lib", "audioUnlock.ts"));
  assert.match(unlock, /unlockUxSfx\(\)/, "전역 언락이 uxSfx 컨텍스트를 깨우지 않는다");
});

test("[대체] 카드 탭은 mp3 card-select를 겹쳐 울리지 않는다 (DESIGN §12 대체 결정)", () => {
  assert.ok(
    !/playSfx\?\.\("card-select"\)/.test(choiceCards),
    "물방울과 mp3가 함께 울린다 — 두 소리가 뭉개진다(팔레트는 대체지 추가가 아니다)",
  );
  assert.match(
    choiceCards,
    /vibrateForCue\("card-select", navigator\)/,
    "mp3를 뺀 자리에서 햅틱까지 사라졌다 — 진동은 음소거와 독립이라 유지해야 한다",
  );
});
