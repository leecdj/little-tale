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

test("[미리보기 BGM] 챗에서 끈 소리를 되살리지 않는다 — 같은 키를 공유한다", () => {
  // 뮤트 판정은 챗과 **같은 키**(`lt-sfx-muted`)여야 한다. 별도 키를 쓰면 아이가 챗에서 끈
  // 소리가 책에서 혼자 되살아난다(감사 P1 B-1이 게임에서 지적한 사고).
  //
  // 2026-08-01: 종전엔 `useState(() => readSfxMuted(localStorage))` 1회 판정이었다. 이 화면에
  // **소리 끄기 버튼이 생기면서**(편집장 지적 — BGM은 나오는데 끌 방법이 없었다) 읽기 전용
  // 스냅샷으로는 부족해져 `useSfx`로 옮겼다. useSfx는 같은 키를 읽고 쓰므로 계약은 그대로이고,
  // 이제 **한쪽에서 끄면 양쪽이 꺼진다**.
  assert.match(preview, /useSfx\(\)/, "뮤트 상태가 챗과 공유되는 훅(useSfx)을 거치지 않는다");
  assert.match(preview, /bgmMuted\s*=\s*sfx\.muted/, "BGM 뮤트가 공유 상태에 묶여 있지 않다");
  assert.match(preview, /muted:\s*bgmMuted/, "muted가 useBgm에 전달되지 않는다");
});

test("[미리보기 BGM] 챗보다 낮은 볼륨으로 튼다", () => {
  // 책은 20분을 이 아래에서 읽는다 — 챗과 같은 값이면 소음이 된다(편집장 확정 2026-08-01).
  // `targetBgmVolume`은 챗과 **공유**하는 함수라, 배율 전달이 빠져도 아무 테스트가 안 깨지고
  // 조용히 챗 볼륨으로 되돌아간다. 그래서 전달 자체를 소스에서 고정한다.
  assert.match(preview, /volumeScale:\s*BGM_READING_SCALE/, "뷰어 볼륨 배율이 전달되지 않는다");
  assert.match(preview, /import\s*\{\s*BGM_READING_SCALE\s*\}/, "BGM_READING_SCALE import가 없다");
});

test("[미리보기 BGM] 소리를 끌 수단이 화면에 있다", () => {
  // BGM이 계속 나는 화면에서 끄는 버튼이 없는 건 결함이다(2026-08-01 편집장 지적).
  // 아이가 자는 옆에서 부모가 책을 보는 상황이 실재한다.
  assert.match(preview, /onClick=\{sfx\.toggleMuted\}/, "소리 끄기 토글이 없다");
  // 라벨 **문구**가 아니라 "상태에 따라 갈린다"만 고정한다 — 문구는 카피라 바뀔 수 있고,
  // 계약은 "꺼짐/켜짐이 스크린리더에 구분돼 들린다"까지다(2026-08-04 문구 통일 때 갱신).
  assert.match(
    preview,
    /aria-label=\{sfx\.muted \? "소리 켜기[^"]*" : "소리 끄기[^"]*"\}/,
    "토글 상태가 접근성 라벨에 반영되지 않는다",
  );
});

test("[미리보기 BGM] 배경음 버튼이 **챗과 같은 아이콘·색 상태**를 쓴다", () => {
  // 2026-08-04 결정 1-A. 전에는 이 버튼이 스피커(Volume2)였는데, 챗에서 스피커는
  // **읽어주기(TTS)**를 뜻한다 — 같은 그림이 두 화면에서 다른 것을 켜고 껐다.
  // 색 상태도 없어서 켜졌는지 꺼졌는지 색으로 알 수 없었다.
  assert.match(preview, /<Music className="w-4 h-4"/, "배경음 버튼이 챗과 같은 음표 아이콘이 아니다");
  assert.doesNotMatch(preview, /<Volume2\b/, "스피커 아이콘이 남아 있다 — 챗에서 그건 읽어주기다");
  // 상태 색은 그대로, hover만 상태 색으로 고정됐다(2026-08-05 — 터치 sticky hover가
  // 켜진 버튼을 회색으로 보이게 하던 결함. 챗 헤더와 같은 수정).
  // [2026-10-09] 밤 틀에서 꺼짐(opacity-40)이 사라져 보여 75% + 테두리로, 켜짐도 바탕·테두리 한 단계 올렸다 — 계약(두 상태가 색으로 갈린다)은 그대로.
  assert.match(preview, /text-muted-foreground opacity-75 ring-1 ring-inset ring-border hover:text-muted-foreground/, "꺼짐 색 상태가 없다");
  assert.match(preview, /text-primary bg-primary\/15 ring-1 ring-inset ring-primary\/30 hover:text-primary/, "켜짐 색 상태가 없다");
});
