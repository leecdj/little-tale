import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

/**
 * bgmRecoveryWiring.test.ts — **BGM이 죽었을 때 스스로 돌아오는 길**이 배선돼 있는지 지킨다.
 *
 * ## 무엇을 지키는가
 * 편집장 실기기 보고(2026-08-04): "모바일에서 노래(배경음)가 안 들리는 경우가 있다"
 * — 챗 화면 · 낭독 ON · 전화/알림 등 외부 인터럽션 없음.
 *
 * 같은 증상이 처음이 아니다. 커밋 `772aa9ae`(2026-07-30)가 이미 진단해 놨다:
 *   "모바일에서 TTS가 읽는 동안에만 배경음이 들림 / 원인: BGM=WebAudio(iOS 세션 강등에
 *    걸림) vs TTS=HTMLAudio(미디어 카테고리)"
 * 그때 처방(무음 세션 키퍼)은 **강등을 덜 일어나게** 했을 뿐, 일어난 뒤 **돌아오는 길**은
 * 만들지 않았다. 그래서 재발했다. 이 테스트는 그 길 4개를 잠근다.
 *
 * ## 왜 소스 문자열 검사인가
 * `previewBgmWiring.test.ts`·`audioStartGateWiring.test.ts`와 같은 방침이다.
 * **jsdom에 WebAudio가 없어** AudioContext·statechange·BufferSource 경로는 유닛테스트로
 * 도달 자체가 불가능하다. 순수 판정(`needsAudioResume`·`resyncNextStart`)은 `bgmCore.test.ts`가
 * 값으로 잠갔으므로, 여기서는 **그 판정이 실제로 훅에 꽂혀 있는지**만 본다.
 * 이 배선이 조용히 빠지면 아무 테스트도 깨지지 않고, 사람이 아이폰으로 20분 들어봐야 드러난다 —
 * 지난 두 번이 정확히 그렇게 흘러갔다.
 */
const srcDir = join(dirname(fileURLToPath(import.meta.url)), "..");
const codeOnly = (src: string) =>
  src.replace(/\/\*[\s\S]*?\*\//g, "").split("\n").filter((l) => !l.trim().startsWith("//")).join("\n");

const bgm = codeOnly(readFileSync(join(srcDir, "hooks", "useBgm.ts"), "utf8"));
const unlock = codeOnly(readFileSync(join(srcDir, "lib", "audioUnlock.ts"), "utf8"));

test("[길1] 복구 판정을 needsAudioResume에 위임한다 — 'suspended' 하드코딩 부활 금지", () => {
  assert.match(bgm, /needsAudioResume\s*\(\s*audioCtx\.state\s*\)/, "needsAudioResume 배선이 없다");
  // 🔴 회귀 잠금: WebAudio 경로에서 상태를 직접 문자열 비교하면 Safari의 "interrupted"가
  //    또 새어 나간다(이 결함의 근본원인). 폴백 MediaElement 경로엔 AudioContext가 없으므로
  //    이 비교 자체가 등장하지 않는다 — 즉 파일 전체에서 0건이어야 한다.
  assert.doesNotMatch(
    bgm,
    /state\s*===\s*["']suspended["']/,
    "state === 'suspended' 직접 비교가 되살아났다 — interrupted가 다시 샌다",
  );
});

test("[길2] statechange 구독 — 폴링이 얼어 있어도 전이 순간을 놓치지 않는다", () => {
  assert.match(bgm, /addEventListener\s*\(\s*["']statechange["']/, "statechange 구독이 없다");
  // 공유 컨텍스트는 앱 수명이라 떼지 않으면 마운트마다 리스너가 쌓인다(누수).
  assert.match(bgm, /removeEventListener\s*\(\s*["']statechange["']/, "statechange 해제가 없다");
});

test("[길3] 화면 복귀 시 그 자리에서 되살린다 — 인터벌 재가동을 기다리지 않는다", () => {
  assert.match(bgm, /addEventListener\s*\(\s*["']visibilitychange["']/, "visibilitychange 구독이 없다");
  assert.match(bgm, /removeEventListener\s*\(\s*["']visibilitychange["']/, "visibilitychange 해제가 없다");
});

test("[길4] 세션 키퍼 생존 확인이 BGM 틱에 얹혀 있다", () => {
  // 키퍼가 죽으면 iOS가 오디오 세션을 강등해 **WebAudio만** 무음이 된다(낭독은 계속 들린다).
  // 종전엔 되살아나는 계기가 visibilitychange 하나뿐이라, 화면을 안 떠나면 영영 안 돌아왔다.
  assert.match(bgm, /pokeAudioKeeper\s*\(/, "useBgm이 키퍼 생존을 확인하지 않는다");
  assert.match(unlock, /export function pokeAudioKeeper/, "pokeAudioKeeper가 없다");
  // 스로틀 없이 200ms 틱마다 play()를 때리면 실패 루프에서 비용이 된다.
  assert.match(unlock, /KEEPER_POKE_INTERVAL_MS/, "키퍼 재가동 스로틀이 없다");
});

test("[스케줄] 예약 루프 **전에** 재동기화한다 — 복귀 시 N겹 재생 방지", () => {
  const sched = bgm.slice(bgm.indexOf("const scheduleTick"), bgm.indexOf("const tryResume"));
  assert.ok(sched.length > 0, "scheduleTick을 찾지 못했다 — 테스트가 낡았다");
  const resyncAt = sched.indexOf("resyncNextStart");
  const whileAt = sched.indexOf("while (");
  assert.ok(resyncAt >= 0, "scheduleTick에 재동기화가 없다");
  assert.ok(whileAt >= 0, "scheduleTick에 예약 루프가 없다");
  assert.ok(resyncAt < whileAt, "재동기화가 예약 루프 뒤에 있다 — 이미 N겹이 예약된 뒤라 무의미");
});

test("[계측] 복구 발동을 세션 1회 보고한다 + 정상 경로는 세지 않는다", () => {
  assert.match(bgm, /trackFunnel\(\s*["']bgm_silence_recovered["']\s*\)/, "복구 계측이 없다");
  // 🔴 이 가드가 빠지면 지표가 죽는다 — 첫 제스처 전의 정상 suspended(=거의 모든 세션)와
  //    음소거 구간까지 "복구 발동"으로 세어 신호가 노이즈에 묻힌다.
  assert.match(
    bgm,
    /nextStart\s*===\s*0\s*\|\|\s*targetRef\.current\s*<=\s*0/,
    "정상 경로 제외 가드가 없다 — 계측이 노이즈가 된다",
  );
});
