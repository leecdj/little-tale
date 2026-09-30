import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

/**
 * mp3 효과음이 **축복 엘리먼트로** 나가는지 감시한다 (2026-08-05).
 *
 * 조용히 되돌아가기 쉬운 변경이라 소스로 잠근다: `useSfx`가 다시 `new Audio(src)`로
 * 직행하면 제스처 밖 큐(`fragment-embed`·`scene-complete`)가 iOS에서 통째로 죽는다.
 * 화면은 멀쩡하고 에러도 없어서 아무도 모른다 — `uxSfxWiring`이 도입된 것과 같은 사유.
 */
const srcDir = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (...p: string[]) => readFileSync(join(srcDir, ...p), "utf8");
const codeOnly = (src: string) =>
  src
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .split("\n")
    .filter((l) => !l.trim().startsWith("//"))
    .join("\n");

const useSfx = codeOnly(read("hooks", "useSfx.ts"));
const audioUnlock = codeOnly(read("lib", "audioUnlock.ts"));
const studio = codeOnly(read("pages", "StoryStudio.tsx"));

test("🔴 [축복] useSfx는 효과음 전용 축복 풀에서 대여한다 — 제스처 밖 큐가 iOS에서 죽지 않게", () => {
  assert.match(
    useSfx,
    /acquireBlessedSfx\(\)/,
    "useSfx가 축복 풀을 안 쓴다 — 조각 착지음이 iOS에서 무음으로 돌아간다",
  );
});

test("🔴 [폴백] 언락 전 경로가 남아 있다 — 축복 실패가 소리를 아예 없애면 안 된다", () => {
  assert.match(
    useSfx,
    /acquireBlessedSfx\(\)\s*\?\?\s*new Audio\(\)/,
    "폴백(new Audio)이 사라졌다 — 언락 전/미지원 환경에서 효과음이 통째로 죽는다",
  );
});

test("🔴 [격리] 효과음 풀과 낭독 풀은 별개 배열이다 — 대여 = pause라 섞으면 목소리가 끊긴다", () => {
  assert.match(audioUnlock, /let sfxPool: HTMLAudioElement\[\]/, "효과음 전용 풀이 없다");
  assert.ok(
    !/export function acquireBlessedSfx[\s\S]*?\bpool\[/.test(audioUnlock),
    "acquireBlessedSfx가 낭독 풀(pool)을 건드린다 — 효과음이 버블 낭독을 끊는다",
  );
  assert.match(
    audioUnlock,
    /sfxPool\.push\(el\)/,
    "언락 제스처에서 효과음 풀을 축복하지 않는다 — 풀이 비어 폴백으로만 돈다",
  );
});

test("[전제] 제스처 밖에서 우는 mp3 큐가 실재한다 — 이 배선의 존재 이유", () => {
  // landPiece는 MomentReward의 애니메이션 완료 콜백/안전망 타이머에서 불린다(탭 아님).
  assert.match(studio, /const landPiece = useCallback/, "landPiece가 사라졌다 — 이 계약을 재작성할 것");
  assert.match(studio, /sfx\.play\("fragment-embed"\)/, "조각 착지음 호출부가 사라졌다");
  /* 🔴 2026-09-30: 인자가 하나 늘었다(`finale`). 계약을 «약화»한 것이 아니라 «좁힌» 것이다 —
     `landed >= 5` 로 피날레를 판단하던 것이 매 질문 모드에서 Q9 을 통과시켰기 때문에,
     「이게 마지막인가」를 밖에서 받도록 바꿨다(정본 = `planMoment`, 유닛테스트 있음).
     여기서 보는 것은 여전히 같다: **착지 콜백이 landPiece 에 붙어 있는가.** */
  assert.match(studio, /onLanded=\{\(\) => landPiece\(moment, momentFinale\)\}/,
    "착지 콜백 배선이 바뀌었다");
  assert.match(studio, /const \[momentFinale, setMomentFinale\]/,
    "피날레 판정이 사라졌다 — 없으면 Q9 에서 책 탄생이 터진다");
});
