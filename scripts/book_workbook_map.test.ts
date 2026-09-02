/**
 * book_workbook_map.test.ts — 책 워크북이 **엉뚱한 곳을 가리키지 않는다**는 보장.
 *
 * 챗 워크북의 workbook_map.test.ts와 같은 목적: 맵과 저작 원본이 어긋나면 편집장이 고친 문장이
 * 다른 자리에 들어가거나 조용히 사라진다. 여기서 넷을 못 박는다.
 *
 *   ① 전수     — 6테마 × 8권 × **라이브 장수**가 빠짐없이 있다
 *   ② 정합     — 후보 JSON(저작 원본) == companionBookProse(엔진이 읽는 생성물)
 *   ③ 기준값   — 노란 칸이 빠짐없이 지문에 오르고, 무해한 차이는 수정으로 세지 않는다
 *   ④ 대표칸   — 같은 문장을 쓰는 쪽이 한 곳으로 묶인다
 *
 * ②가 깨지면 "엑셀에서 고쳤는데 책이 안 바뀐다"가 된다 — 생성기를 안 돌린 상태이거나
 * 누가 생성물을 손으로 고친 것이다.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  THEMES, bodyRows, loadCandidate, booksOf,
  editableCells, fingerprint, normalizeCell, bodyMasters,
} from "./book_workbook_map.ts";
/* 🔴 [컷오버 2026-09-01] 여기가 `PAGE_COUNT_15`를 못 박고 있었다 — 워크북은 **라이브 장수**를
   따라가야 한다(후보 파일 이름부터 `proseFileName()`이 현행 장수로 만든다). 15를 박아 두면
   컷오버 날 「6테마 × 8권 × 15쪽」이 통째로 붉어지고, 그 무더기를 치우는 동안 진짜 결함이 섞인다. */
import { STORYBOOK_PAGE_COUNT } from "../supabase/functions/_shared/storyPageCount.ts";
import {
  introProseFor, playProseFor, bookBodyProseFor,
} from "../supabase/functions/_shared/prompts/companionBookProse.ts";

const BOOKS_PER_THEME = 8;   // 4시드 × 목표 A/B

test("① 전수 — 6테마 × 8권 × 라이브 장수", () => {
  for (const theme of THEMES) {
    assert.equal(booksOf(theme).length, BOOKS_PER_THEME, `${theme} 권 수`);
    assert.equal(bodyRows(theme).length, BOOKS_PER_THEME * STORYBOOK_PAGE_COUNT, `${theme} 본문 행 수`);

    // 행키는 유일해야 한다 — 겹치면 apply가 엉뚱한 쪽에 쓴다.
    const keys = bodyRows(theme).map((r) => r.rowKey);
    assert.equal(new Set(keys).size, keys.length, `${theme} 행키 중복`);
  }
});

test("② 정합 — 후보 JSON(저작 원본) == companionBookProse(생성물)", () => {
  let checked = 0;
  for (const theme of THEMES) {
    for (const b of booksOf(theme)) {
      const cand = loadCandidate(theme, b.seed, b.branch);
      assert.ok(cand, `${b.key}: 후보 JSON 없음`);
      assert.equal(cand!.pages.length, STORYBOOK_PAGE_COUNT, `${b.key}: 쪽 수`);

      const bg = cand!.background;
      const fromTable = [
        introProseFor(theme, bg, b.branch) ?? "",
        playProseFor(theme, bg, b.branch) ?? "",
        ...(bookBodyProseFor(theme, b.seed, b.branch) ?? []),
      ];
      assert.deepEqual(
        fromTable, cand!.pages,
        `${b.key}: 후보 JSON과 엔진 테이블이 다르다 — node scripts/gen_book_prose.ts 를 안 돌렸거나 생성물을 손으로 고쳤다`,
      );
      checked++;
    }
  }
  assert.equal(checked, THEMES.length * BOOKS_PER_THEME);
});

/**
 * 🔴 **②의 영어 판** (2026-09-02 · 검수 실측으로 생긴 게이트).
 *
 * ②는 한국어만 쟀다. 그런데 생성기는 언어별로 **따로 돈다** —
 * `gen_book_prose.ts`(한국어) · `gen_book_prose.ts --lang en`(영어).
 * 한국어만 돌리고 커밋하면 **영어 테이블이 옛 문장인 채 라이브로 나간다**
 * (`companionBook.ts`가 `companionBookProse.en.ts`를 실제로 import해 조립한다).
 *
 * 실사고: 마법 s1B·s2A의 소원 꽃을 «시듦»→«잠듦»으로 되돌리면서 `--lang en`을 안 돌렸다.
 * 한국어 아이는 고쳐진 책을, **영어 아이는 고치기 전 책을** 받는 상태가 됐고
 * `npm run verify`는 초록이었다 — `en-snapshot` 게이트는 후보 JSON의 `sourceKo`만 보지
 * **생성물이 후보와 같은지는 아무도 안 봤다.** 그 구멍을 여기서 막는다.
 */
test("②-en 정합 — 영어 후보 JSON == companionBookProse.en(생성물)", async () => {
  const en = await import("../supabase/functions/_shared/prompts/companionBookProse.en.ts");
  const { readFileSync } = await import("node:fs");
  let checked = 0, skipped = 0;
  for (const theme of THEMES) {
    for (const b of booksOf(theme)) {
      const f = `docs/content/book-prose-candidates/en/${theme}-s${b.seed}${b.branch === 0 ? "A" : "B"}-${STORYBOOK_PAGE_COUNT}p.json`;
      let cand: { pages: string[]; background: string } | null = null;
      try { cand = JSON.parse(readFileSync(f, "utf8")); } catch { skipped++; continue; }
      const fromTable = [
        en.introProseFor(theme, cand!.background, b.branch) ?? "",
        en.playProseFor(theme, cand!.background, b.branch) ?? "",
        ...(en.bookBodyProseFor(theme, b.seed, b.branch) ?? []),
      ];
      assert.deepEqual(
        fromTable, cand!.pages,
        `${b.key}: 영어 후보 JSON과 엔진 테이블이 다르다 — \`node scripts/gen_book_prose.ts --lang en\` 을 안 돌렸다`,
      );
      checked++;
    }
  }
  // «검사 0건»이 초록으로 보이면 안 된다 — 파일 규격이 바뀌면 여기서 잡힌다.
  assert.ok(checked >= 40, `영어 후보를 ${checked}권만 읽었다(건너뜀 ${skipped}) — 파일 규격을 확인할 것`);
});

// ── ③ 3자 대조의 전제 ───────────────────────────────────────────────────────
// 🔴 2026-08-05 실사고: 옛 워크북으로 반영하자 편집장이 **건드리지도 않은 칸**이 옛 값으로
//    되돌아갔다(다른 세션이 머지한 제목 순서 변경 `8d3b8395`가 사라질 뻔했다). 원인은
//    "리포 현재값과 다르면 편집"이라는 판정이었다. 아래 둘이 그 판정의 전제를 지킨다.

test("③ 편집 칸 전수 — 노란 칸이 빠짐없이 기준값에 오른다", () => {
  for (const theme of THEMES) {
    const cells = editableCells(theme);
    assert.equal(cells.length, bodyRows(theme).length, `${theme} 편집 칸 수`);
    const keys = cells.map((c) => c.rowKey);
    assert.equal(new Set(keys).size, keys.length, `${theme} 편집 칸 키 중복`);
  }
});

test("③ 지문 — 무해한 차이는 같게, 실제 수정은 다르게 본다", () => {
  const s = "졸졸졸~\n시냇물이 흘렀어요.";
  assert.equal(fingerprint(s), fingerprint(s.replace(/\n/g, "\r\n")), "엑셀 CRLF가 수정으로 잡히면 안 된다");
  assert.equal(fingerprint(s), fingerprint(s + "  \n"), "꼬리 공백이 수정으로 잡히면 안 된다");
  assert.notEqual(fingerprint(s), fingerprint(s.replace("졸졸졸", "졸졸")), "실제 수정은 달라야 한다");
  assert.equal(normalizeCell("a\r\nb  "), "a\nb", "정규화 계약");
});

// ── ④ 공유 쪽(대표칸) ───────────────────────────────────────────────────────
// 실측 2026-08-05: 720쪽 = 유니크 623 + 중복 97. 중복을 두 칸으로 보여 주면 같은 문장을
// 두 번 고쳐야 하고, 다르게 고치면 조용히 갈라진다. 대표칸이 그 둘을 한 칸으로 묶는다.

test("④ 대표칸 — 같은 문장을 쓰는 쪽은 한 곳으로 묶인다", () => {
  let followers = 0;
  for (const theme of THEMES) {
    const rows = bodyRows(theme);
    const masters = bodyMasters(theme);
    const proseOf = new Map(rows.map((r) => [r.rowKey, r.prose]));

    for (const r of rows) {
      const info = masters.get(r.rowKey);
      assert.ok(info, `${r.rowKey}: 대표칸 정보 없음`);
      // 대표와 따라가는 쪽은 반드시 같은 문장이어야 한다 — 아니면 엉뚱한 칸을 잇는다.
      assert.equal(proseOf.get(info!.masterKey), r.prose, `${r.rowKey}: 대표칸과 문장이 다르다`);
      if (info!.masterKey !== r.rowKey) followers++;
    }
    // 대표칸 자신은 따라가는 목록에 없다(자기 참조 수식 = 순환).
    for (const [key, info] of masters) {
      assert.ok(!info.followers.includes(info.masterKey), `${key}: 대표칸이 자기를 따라간다`);
    }
  }
  // [교차목표 정리 2026-08-05] 97→52. [앵커 정렬 2026-08-06] 52 → **0** — 전권 앵커 재생성으로 A/B 공유 문장이 전부 갈라짐(각 분기가 고유 산문·의도된 결과). 안 고른 목표를 걷어내며 A/B가 공유하던 쪽
  //   (p3 발견·p4 곤경 등)이 분기마다 갈라졌다 — 공유가 줄어든 것은 의도한 결과다.
  assert.equal(followers, 0, "공유 쪽 수가 바뀌었다 — 저작이 바뀌었으면 이 숫자를 갱신할 것");
});
