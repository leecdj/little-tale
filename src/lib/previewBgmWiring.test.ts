import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

/**
 * 읽는 화면(미리보기·전체책)의 **앰비언트 BGM 배선**이 남아 있는지 소스에서 확인한다.
 *
 * 왜 소스 검사인가: `audioStartGateWiring.test.ts`와 같은 방침이다. 지키려는 계약은
 * "화면에 무엇이 보이나"가 아니라 **"이 화면에 음악 층이 존재하나"** 이고, 그 판정은
 * PreviewStory(3000줄+)의 훅 한 번 + 두 로드 경로의 setter 두 줄이다. 컴포넌트 테스트로
 * 거기까지 도달시키려면 라우터·세션·DB·플립북·TTS를 전부 세워야 하는데 정작 계약은 세 줄이다.
 * WebAudio는 jsdom에 없어 그 경로는 어차피 못 탄다.
 *
 * 🔴 지키는 것: **결제 결정이 서는 화면이 무음으로 되돌아가지 않는다.**
 * 2026-07-26 경험감사 ③이 "챗→미리보기 BGM 하드컷, 이후 미리보기 전 구간 무음"을 지적했고
 * S5는 그중 넘김음·해금차임(최소 사운드)만 실행했다. 챗에는 테마 BGM이 깔리는데 책에는 없어
 * 여정 최대 전환점에서 몰입이 리셋됐다. 이 훅이 조용히 빠져도 **아무 테스트도 깨지지 않고**,
 * 사람이 그 화면을 소리 켜고 열어봐야만 드러난다.
 */
const srcDir = join(dirname(fileURLToPath(import.meta.url)), "..");
const codeOnly = (src: string) =>
  src.replace(/\/\*[\s\S]*?\*\//g, "").split("\n").filter((l) => !l.trim().startsWith("//")).join("\n");

const preview = codeOnly(readFileSync(join(srcDir, "pages", "PreviewStory.tsx"), "utf8"));

test("[미리보기 BGM] useBgm이 배선돼 있다", () => {
  assert.match(preview, /import\s*\{\s*useBgm\s*\}\s*from\s*["']@\/hooks\/useBgm["']/, "useBgm import가 없다");
  assert.match(preview, /useBgm\s*\(\s*\{/, "useBgm 호출이 없다 — 읽는 화면이 다시 무음이 됐다");
});

test("[미리보기 BGM] 테마 확정 전에는 켜지 않는다 (트랙 갈아끼움 방지)", () => {
  // useBgm의 effect 의존성이 [active, theme]라, 테마가 늦게 도착하면 오디오 그래프가
  // 통째로 재생성된다 — 폴백(adventure)이 잠깐 났다가 바뀌는 소리로 들린다.
  assert.match(preview, /active:\s*bgmTheme\s*!==\s*null/, "active가 테마 확정에 묶여 있지 않다");
});

test("[미리보기 BGM] 두 로드 경로가 모두 테마를 채운다", () => {
  // ① 재열람(/preview/:id → DB) ② 챗 직후(sessionStorage). 한쪽이 빠지면 그 경로만 조용히 무음.
  const setters = preview.match(/setBgmTheme\(/g) ?? [];
  assert.ok(
    setters.length >= 2,
    `setBgmTheme 호출이 ${setters.length}건 — DB 재열람·챗 직후 두 경로 모두 필요하다`,
  );
  assert.match(preview, /typeof\s+data\.theme\s*===\s*["']string["']/, "DB 재열람 경로의 테마 주입이 없다");
  assert.match(preview, /typeof\s+parsedStoryData\?\.theme\s*===\s*["']string["']/, "챗 직후 경로의 테마 주입이 없다");
});

test("[미리보기 BGM] 읽어주기 중에는 음악을 낮춘다", () => {
  // 목소리와 음악이 같은 크기로 겹치면 낭독이 안 들린다. 챗의 shouldDuckBgm은 버블 기준이라
  // 이 화면엔 안 맞고, readAloudPlaying이 "지금 목소리가 난다"의 진실이다.
  assert.match(preview, /ducked:\s*readAloudPlaying/, "낭독 덕킹이 배선돼 있지 않다");
});

test("[미리보기 BGM] 챗에서 끈 소리를 되살리지 않는다", () => {
  // 뮤트 판정은 playUnlockChime과 같은 키(readSfxMuted)를 읽어야 한다 — 별도 키를 쓰면
  // 아이가 챗에서 끈 소리가 책에서 혼자 되살아난다.
  assert.match(preview, /useState\(\(\)\s*=>\s*readSfxMuted\(localStorage\)\)/, "뮤트가 같은 키로 판정되지 않는다");
  assert.match(preview, /muted:\s*bgmMuted/, "muted가 useBgm에 전달되지 않는다");
});
