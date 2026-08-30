import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

/**
 * 힌트 카드 낭독의 **배선**이 살아 있는지 소스에서 확인한다 (previewBgmWiring과 같은 방침).
 *
 * 왜 소스 검사인가: 지켜야 할 계약이 StoryStudio(3000줄+) 안의 prop 두 개 + 훅 인자 하나이고,
 * 그 셋이 조용히 빠져도 **화면·소리 어디에도 증상이 없다**. 낭독은 여전히 나고 다만 느려지고,
 * 음악은 여전히 나고 다만 목소리를 덮을 뿐이다. 컴포넌트 테스트로 여기까지 도달시키려면
 * 라우터·세션·DB·게임·TTS를 전부 세워야 하는데 정작 계약은 세 줄이다.
 *
 * 🔴 지키는 것:
 *   ① 탭→소리 지연이 되돌아오지 않는다 (프리페치 배선)
 *   ② 아이가 라벨을 듣는 동안 음악이 목소리와 같은 크기로 겹치지 않는다 (덕킹 배선)
 */
const srcDir = join(dirname(fileURLToPath(import.meta.url)), "..");
const codeOnly = (src: string) =>
  src.replace(/\/\*[\s\S]*?\*\//g, "").split("\n").filter((l) => !l.trim().startsWith("//")).join("\n");

const studio = codeOnly(readFileSync(join(srcDir, "pages", "StoryStudio.tsx"), "utf8"));
const hook = codeOnly(readFileSync(join(srcDir, "hooks", "useQuestionAudio.ts"), "utf8"));

test("[힌트 낭독] StoryStudio가 카드에 프리페치를 넘긴다 — 없으면 탭이 다시 합성을 기다린다", () => {
  const at = studio.indexOf("onPrefetchLabels={");
  assert.ok(at >= 0, "onPrefetchLabels 배선이 없다 — 힌트 라벨이 탭 시점에 합성된다(지연 회귀)");
  const call = /questionAudio\.prefetch\(\s*([\s\S]*?)\)/.exec(studio.slice(at, at + 500));
  assert.ok(call, "onPrefetchLabels 안에서 prefetch를 부르지 않는다");
  assert.match(call![1], /labels/, "프리페치가 카드 라벨을 안 넘긴다");
  // ⚠️ 인자가 `labels` 하나여야 하는 것은 아니다 — 2026-08-30부터 리빌 문구를 **뒤에** 덧붙인다.
  //    지켜야 하는 계약은 "라벨이 맨 앞"뿐이다: prefetch는 순차라 앞자리가 곧 우선순위이고,
  //    라벨보다 먼저 굽는 문장이 생기면 아이가 곧바로 탭했을 때 카드 낭독이 그만큼 밀린다.
  assert.equal(
    /\[\s*(?!\.\.\.labels)[^\]]*?,\s*\.\.\.labels/.test(call![1]),
    false,
    `라벨보다 먼저 굽는 문장이 있다 — 탭이 그만큼 밀린다: ${call![1]}`,
  );
});

test("[힌트 낭독] 프리페치는 읽어주기 ON일 때만 — OFF면 배지도 없고 합성도 없다", () => {
  // 배지 노출 스위치(onSpeakLabel)와 **같은 조건**이어야 한다. 어긋나면 소리를 끈 아이 화면에서
  // 조용히 TTS 크레딧만 태운다.
  const speak = /onSpeakLabel=\{\s*readAloud\s*\?/.test(studio);
  const prefetch = /onPrefetchLabels=\{\s*readAloud\s*\?/.test(studio);
  assert.equal(speak && prefetch, true, "배지 노출과 프리페치의 게이트가 다르다");
});

test("[힌트 낭독] 낭독 중에는 BGM을 낮춘다 — questionAudio.isPlaying이 덕킹에 물려 있다", () => {
  assert.match(
    studio,
    /voicePlaying:\s*questionAudio\.isPlaying/,
    "덕킹 배선이 없다 — 라벨 낭독이 원래 볼륨의 음악과 겹친다",
  );
});

test("[힌트 낭독] 프리페치는 순차다 — 동시 합성 버스트는 Typecast 403 인시던트의 원인", () => {
  // for…of + await = 한 번에 1건. Promise.all/map(fetch)로 바뀌면 버스트가 된다.
  assert.match(hook, /for\s*\(const\s+text\s+of\s+texts\)/, "prefetch가 순차 루프가 아니다");
  assert.doesNotMatch(hook, /Promise\.all/, "prefetch 경로에 동시 발사가 들어왔다");
});

test("[힌트 낭독] 탭은 캐시를 먼저 본다 — 프리페치가 채운 URL을 안 쓰면 프리페치가 무의미", () => {
  assert.match(
    hook,
    /const\s+cached\s*=\s*urlCacheRef\.current\.get\(text\);\s*\n\s*if\s*\(cached\)/,
    "playQuestion이 URL 캐시를 조회하지 않는다",
  );
});
