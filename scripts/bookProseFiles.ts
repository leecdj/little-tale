/**
 * bookProseFiles.ts — 책 산문 후보 파일의 **이름 규격과 장수**를 한 곳에서 잡는다.
 *
 * ## 왜 (10장 전환 Phase 1 · ADR-0047)
 * 저작 원본은 `docs/content/book-prose-candidates/<theme>-s<0-3><A|B>-<장수>p.json` 이고,
 * 이 이름의 «15p»가 **열 개 스크립트에 리터럴로 흩어져 있었다**(진행판 정규식·번역·워크북·
 * 검수 아티팩트·전수 게이트…). 장수를 바꾸는 순간 열 곳을 동시에 고쳐야 하는데,
 * 하나라도 놓치면 **에러가 아니라 「대상 0건」**이 뜬다 — 초록인데 아무것도 안 본 상태다.
 *
 * 그래서 접미사·정규식·장수를 전부 `STORYBOOK_PAGE_COUNT` 하나에서 파생시킨다.
 * 컷오버(Phase 2)는 상수 한 줄이고, 파일 이름이 안 따라오면 아래 `listProseFiles`가
 * **명시 실패**로 세운다(무음 초록 금지).
 */
import { readdirSync } from "node:fs";
import { STORYBOOK_PAGE_COUNT } from "../supabase/functions/_shared/storyPageCount.ts";

/** 저작 원본(진실)이 사는 곳. 번역본은 그 아래 언어 디렉터리. */
export const BOOK_PROSE_DIR = "docs/content/book-prose-candidates";

/** 한 권의 쪽 수 계약 — 후보 JSON의 `pages` 길이가 이것과 달라야 할 이유는 없다. */
export const BOOK_PAGE_COUNT = STORYBOOK_PAGE_COUNT;

/** 파일 접미사. 장수를 이름에 박아 둔 규격이라 상수에서 파생된다. */
export const PROSE_SUFFIX = `-${BOOK_PAGE_COUNT}p.json`;

/** 규격 이름 전체 — 진행판(`check_theme_pipeline`)이 «저작 완료»를 세는 자[尺]. */
export const PROSE_FILE_RE = new RegExp(String.raw`^[a-z]+-s[0-3][AB]-${BOOK_PAGE_COUNT}p\.json$`);

/** 한 테마의 규격 이름만 — 검수 아티팩트가 테마별로 센다. */
export const proseFileReFor = (theme: string) =>
  new RegExp(String.raw`^${theme}-s[0-3][AB]-${BOOK_PAGE_COUNT}p\.json$`);

/** `family-s0A` → `family-s0A` + 접미사 */
/**
 * 후보 파일 이름. `count`를 주면 **그 장수의 이름**을 만든다.
 *
 * 🔴 전환기에는 기본값이 답이 아니다(2026-08-30). Phase 3는 **10쪽 후보를 저작하는데**
 *    라이브 계약은 아직 15쪽이라, 기본값을 쓰면 `-15p.json`이 나와 옛 파일을 덮어쓴다.
 *    저작 도구는 `proseFileName(key, 10)`처럼 **저작 중인 장수를 명시**한다.
 */
export const proseFileName = (key: string, count: number = BOOK_PAGE_COUNT) => `${key}-${count}p.json`;

/** `family-s0A<접미사>` → `family-s0A` */
export const proseKeyOf = (file: string, count: number = BOOK_PAGE_COUNT) => file.replace(`-${count}p.json`, "");

export const isProseFile = (file: string, count: number = BOOK_PAGE_COUNT) => file.endsWith(`-${count}p.json`);

/**
 * 그 후보 파일이 **스스로 밝히는** 장수. `family-s0A-10p.json` → 10.
 *
 * 🔴 왜 필요한가 (10장 전환 · 2026-08-30): 전환기에는 **라이브 계약(15)과 저작 중인 규격(10)이
 *    다르다.** `--file`로 한 권을 검사할 때 라이브 상수로 장수를 재면 10장 후보가 내용과
 *    무관하게 «장수» BLOCK을 받아 **차단 0에 영원히 못 닿는다** — Phase 3의 첫 명령이 막힌다.
 *    파일 이름은 그 파일의 규격 선언이므로, 한 권 검사는 그 선언을 기준으로 한다.
 *    (이름과 내용이 어긋나면 장수 게이트가 여전히 잡는다 — 우회로가 아니다.)
 * 이름이 규격을 안 밝히면 `undefined` — 호출부가 라이브 계약으로 떨어뜨린다.
 */
export function declaredPageCountOf(file: string): number | undefined {
  const m = file.match(/-(\d+)p\.json$/);
  return m ? Number(m[1]) : undefined;
}

/** 이름에 박힌 장수를 읽는다 — 접미사가 안 따라온 파일을 지목하기 위한 것. */
const pageCountInName = (file: string) => Number(file.match(/-(\d+)p\.json$/)?.[1] ?? 0);

/**
 * 후보 디렉터리에서 **현행 규격** 파일만 정렬해 낸다.
 *
 * 🔴 **전환기 판정 규칙**(계획서 §순서 제약): 장수 상수를 플립했는데 파일 이름이 안 따라오면
 *    필터가 0건을 내고, 그걸 받은 검사들은 전부 «대상 0권 · 어긋남 0건»으로 **초록**이 된다.
 *    그건 통과가 아니라 안 본 것이다. 그래서 **다른 장수 접미사의 후보가 남아 있는데 현행
 *    규격이 0건이면 던진다.** 한 테마를 여러 PR로 쪼개도(일부만 개명) 여기서 잡힌다.
 */
export function listProseFiles(dir: string = BOOK_PROSE_DIR, count: number = BOOK_PAGE_COUNT): string[] {
  const suffix = `-${count}p.json`;
  const all = readdirSync(dir).filter((f) => f.endsWith(".json"));
  const current = all.filter((f) => f.endsWith(suffix)).sort();
  const stale = all.filter((f) => !f.endsWith(suffix) && pageCountInName(f) > 0);
  // 🔴 «저작 중인 장수»를 명시로 넘긴 호출(Phase 3)은 다른 장수 후보가 남아 있는 것이 **정상**이다
  //    — 두 벌 병존이 그 모양이다. 이 경고·throw는 «라이브 계약»으로 도는 호출에만 뜬다.
  const transitional = count !== BOOK_PAGE_COUNT;
  if (current.length === 0 && stale.length > 0 && !transitional) {
    throw new Error(
      `${dir}: 현행 규격(${suffix}) 후보가 0건인데 다른 장수 후보가 ${stale.length}건 있다 ` +
      `(예: ${stale.slice(0, 3).join(", ")}). 장수 상수를 ${count}로 바꿨으면 후보 파일 이름도 ` +
      `함께 옮겨라 — 이대로면 전 검사가 «대상 0권»으로 조용히 초록이 된다(ADR-0047).`,
    );
  }
  if (stale.length > 0 && !transitional) {
    console.warn(
      `⚠️  ${dir}: 규격 밖 장수 후보 ${stale.length}건이 남아 있다 (${stale.slice(0, 3).join(", ")}) — ` +
      `현행 ${suffix} ${current.length}건만 검사한다. 전환 중이면 나머지도 옮겨라.`,
    );
  }
  return current;
}
