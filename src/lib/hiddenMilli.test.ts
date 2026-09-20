/**
 * hiddenMilli.test.ts — 「숨은 밀리」 규칙이 아이에게 약속한 것을 지키는가.
 *
 * 약속 셋:
 *   ① **같은 책이면 언제나 같다** — 아이가 부모에게 「여기 있어」를 보여 줄 수 있어야 한다.
 *   ② **주인공을 안 가린다** — 얼굴 일관성은 이 제품의 핵심 차별점이다(절대룰 #8).
 *      그걸 우리 손으로 덮으면 안 된다.
 *   ③ **잘려 나가지 않는다** — 반쯤 잘린 밀리는 숨은 게 아니라 결함으로 보인다.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { hidingPages, hidingSpot, HIDDEN_MILLI_COUNT } from "./hiddenMilli.ts";

const libDir = dirname(fileURLToPath(import.meta.url));

const PAGES = 10;
/** 임의의 책 100권 — 특정 씨앗에서만 통하는 규칙이 아님을 본다. */
const KEYS = Array.from({ length: 100 }, (_, i) => `story-${i}-${(i * 7919) % 101}`);

test("같은 책은 언제나 같은 쪽·같은 자리 — 새로고침에 밀리가 이사하지 않는다", () => {
  for (const key of KEYS.slice(0, 20)) {
    assert.deepEqual(hidingPages(key, PAGES), hidingPages(key, PAGES));
    for (let p = 1; p <= PAGES; p++) {
      assert.deepEqual(hidingSpot(key, p, PAGES), hidingSpot(key, p, PAGES));
    }
  }
});

test("책마다 다른 쪽에 숨는다 — 두 번째 책이 첫 책의 복사가 아니다", () => {
  const seen = new Set(KEYS.map((k) => hidingPages(k, PAGES).join(",")));
  assert.ok(seen.size > 10, `100권이 ${seen.size}가지 배치밖에 안 낸다 — 사실상 고정이다`);
});

test("정확히 5쪽, 겹치지 않고, 오름차순", () => {
  for (const key of KEYS) {
    const pages = hidingPages(key, PAGES);
    assert.equal(pages.length, HIDDEN_MILLI_COUNT, `${key}: ${pages.length}쪽`);
    assert.equal(new Set(pages).size, pages.length, `${key}: 같은 쪽이 두 번`);
    assert.deepEqual([...pages].sort((a, b) => a - b), pages, `${key}: 오름차순이 아니다`);
  }
});

/**
 * 🔴 p2·p8은 사물 샷 후보다 — 인물이 0명이라 밀리 얼굴만 있으면 «숨은»이 아니라 «주인공»이다.
 * 이 검사가 무너지면 아이는 정물 한가운데 떠 있는 얼굴을 본다.
 */
test("사물 샷 후보 쪽(p2·p8)에는 절대 안 숨는다", () => {
  for (const key of KEYS) {
    const pages = hidingPages(key, PAGES);
    assert.ok(!pages.includes(2), `${key}: p2에 숨었다`);
    assert.ok(!pages.includes(8), `${key}: p8에 숨었다`);
    assert.equal(hidingSpot(key, 2, PAGES), null);
    assert.equal(hidingSpot(key, 8, PAGES), null);
  }
});

test("숨지 않는 쪽은 자리가 없다 — 쪽 판정과 자리 판정이 어긋나지 않는다", () => {
  for (const key of KEYS.slice(0, 30)) {
    const pages = new Set(hidingPages(key, PAGES));
    for (let p = 1; p <= PAGES; p++) {
      const spot = hidingSpot(key, p, PAGES);
      assert.equal(spot !== null, pages.has(p), `${key} p${p}: 쪽 판정과 자리 판정이 다르다`);
    }
  }
});

/**
 * 🔴 **주인공 영역 침범 금지.** 실렌더 10쪽을 훑어 보면 주인공은 거의 언제나
 * 가로 30~70% · 세로 35~90% 안에 있다. 그 상자와 스프라이트 상자가 겹치면 안 된다.
 */
test("주인공이 사는 한가운데를 침범하지 않는다", () => {
  const HERO = { x0: 30, x1: 70, y0: 35, y1: 90 };
  for (const key of KEYS) {
    for (let p = 1; p <= PAGES; p++) {
      const s = hidingSpot(key, p, PAGES);
      if (!s) continue;
      const half = s.sizePct / 2;
      const overlapX = s.xPct + half > HERO.x0 && s.xPct - half < HERO.x1;
      const overlapY = s.yPct + half > HERO.y0 && s.yPct - half < HERO.y1;
      assert.ok(
        !(overlapX && overlapY),
        `${key} p${p}: 밀리(${s.xPct},${s.yPct} 크기 ${s.sizePct})가 주인공 영역을 덮는다`,
      );
    }
  }
});

test("그림 밖으로 새지 않는다 — 반쯤 잘린 밀리는 결함으로 보인다", () => {
  for (const key of KEYS) {
    for (let p = 1; p <= PAGES; p++) {
      const s = hidingSpot(key, p, PAGES);
      if (!s) continue;
      const half = s.sizePct / 2;
      assert.ok(s.xPct - half >= -0.01 && s.xPct + half <= 100.01, `${key} p${p}: 가로로 샌다`);
      assert.ok(s.yPct - half >= -0.01 && s.yPct + half <= 100.01, `${key} p${p}: 세로로 샌다`);
    }
  }
});

/**
 * 🔴 쪽 아래엔 안내 문구(「숨겨진 밀리를 찾아라! 보이면 눌러줘」)가 앉는다. 밀리가 그 뒤로 들어가면
 * **아이가 영영 못 찾는다** — 안내 문구가 자기가 가리키는 것을 덮는 꼴이다.
 * (2026-09-16 폰 390px 실측에서 둘이 같은 띠에 앉는 것을 보고 들인 검사.)
 */
test("쪽 아래 캡션 띠를 덮지 않는다 — 안내가 밀리를 가리면 안 된다", () => {
  for (const key of KEYS) {
    for (let p = 1; p <= PAGES; p++) {
      const s = hidingSpot(key, p, PAGES);
      if (!s) continue;
      assert.ok(
        s.yPct + s.sizePct / 2 <= 88.01,
        `${key} p${p}: 밀리 아래끝이 ${(s.yPct + s.sizePct / 2).toFixed(1)}% — 캡션 알약과 겹친다`,
      );
    }
  }
});

/**
 * 🔴 손가락 판(44px)은 스프라이트보다 크고, 삽화 컨테이너는 `overflow-hidden`이다.
 * 중심이 가장자리에 너무 붙으면 판이 그림 밖에서 잘려 **제일 구석의 밀리만 안 눌린다**.
 * 기준은 **그림이 가장 좁아지는 경우**다 — `flipbookDims.ts`가 짧은 뷰포트(가로 폰)에서
 * 폭을 180px까지 내리므로, 판 반지름 22px = 12.2% ⇒ 13%.
 * (2026-09-16 검수 2라운드 — 1차에 7%로 뒀다가 «세로 폰만 본 값»이라는 지적을 받았다.)
 */
test("가장자리에서 손가락 판이 잘리지 않는다 — 가로 폰(그림 180px)까지", () => {
  /** 실제로 재 본다: 그림이 이만큼 좁아도 44px 판이 통째로 들어오는가. */
  const NARROWEST_PX = 180;
  const TAP_PX = 44;
  for (const key of KEYS) {
    for (let p = 1; p <= PAGES; p++) {
      const s = hidingSpot(key, p, PAGES);
      if (!s) continue;
      assert.ok(s.xPct >= 12.99 && s.xPct <= 87.01, `${key} p${p}: x=${s.xPct}% — 가로 끝에 너무 붙었다`);
      assert.ok(s.yPct >= 12.99, `${key} p${p}: y=${s.yPct}% — 위 끝에 너무 붙었다`);

      const centerPx = (s.xPct / 100) * NARROWEST_PX;
      assert.ok(
        centerPx - TAP_PX / 2 >= -0.01 && centerPx + TAP_PX / 2 <= NARROWEST_PX + 0.01,
        `${key} p${p}: 그림 ${NARROWEST_PX}px에서 손가락 판이 밖으로 나간다(중심 ${centerPx.toFixed(1)}px)`,
      );
    }
  }
});

/**
 * 크기는 **난이도 손잡이**다. 편집장 지시 2026-09-17 「좀 너무 크다」로 7.5~10.5 → 4.6~6.4.
 * 값을 다시 만질 때 이 검사가 「지금 계약이 뭐였나」를 알려 준다 — 숫자를 바꾸면 여기도 바꾼다.
 */
test("크기는 «어렵지만 찾을 수 있는» 폭 안에 있다", () => {
  for (const key of KEYS) {
    for (let p = 1; p <= PAGES; p++) {
      const s = hidingSpot(key, p, PAGES);
      if (!s) continue;
      assert.ok(s.sizePct >= 4.5 && s.sizePct <= 6.5, `${key} p${p}: 크기 ${s.sizePct}%`);
      assert.ok(Math.abs(s.rotateDeg) <= 14, `${key} p${p}: 기울기 ${s.rotateDeg}도`);
    }
  }
});

/**
 * 🔴 **한 책 안에서 자세가 안 겹친다**(편집장 2026-09-17 「다양한 밀리 몸」).
 * 같은 자세가 다섯 번 나오면 아이가 실루엣을 외워서, 두 번째 쪽부터 «찾기»가 «훑기»가 된다.
 */
test("다섯 마리가 서로 다른 자세다 — 실루엣을 외우지 못하게", () => {
  for (const key of KEYS) {
    const pages = hidingPages(key, PAGES);
    const poses = pages.map((p) => hidingSpot(key, p, PAGES)!.pose);
    assert.equal(
      new Set(poses).size,
      poses.length,
      `${key}: 자세가 겹친다 — ${poses.join(", ")}`,
    );
  }
});

/** 자세 파일이 실제로 있어야 한다 — 없으면 아이 화면에 깨진 그림이 뜬다. */
test("배정되는 자세 파일이 전부 실재한다", () => {
  const dir = resolve(libDir, "..", "..", "public/characters/milli-poses");
  const onDisk = new Set(readdirSync(dir).filter((f) => f.endsWith(".png")).map((f) => f.replace(/\.png$/, "")));
  assert.ok(onDisk.size > 0, "자세 파일이 하나도 없다 — npx tsx scripts/gen_milli_poses.ts");
  const used = new Set<string>();
  for (const key of KEYS) {
    for (const p of hidingPages(key, PAGES)) used.add(hidingSpot(key, p, PAGES)!.pose);
  }
  for (const u of used) {
    assert.ok(onDisk.has(u), `배정된 자세 ${u}.png 가 디스크에 없다`);
  }
  assert.ok(used.size >= 5, `쓰이는 자세가 ${used.size}종뿐이다 — 다양성이 죽었다`);
});

test("한 쪽 안에서도 자리가 골고루 흩어진다 — 늘 같은 구석이 아니다", () => {
  const corners = new Set(
    KEYS.map((k) => {
      const s = hidingSpot(k, hidingPages(k, PAGES)[0]!, PAGES)!;
      return `${s.xPct > 50 ? "R" : "L"}${s.yPct > 50 ? "B" : "T"}`;
    }),
  );
  assert.equal(corners.size, 4, `첫 쪽의 자리가 ${[...corners].join("/")}에만 몰린다`);
});

/**
 * 🔴 **한 «책 안에서» 흩어지는가** (2026-09-16 실측에서 잡힌 결함의 가드).
 *
 * 이 파일의 다른 검사들은 전부 **책 사이**의 다양성을 봤다(100권이 몇 가지 배치를 내는가).
 * 그래서 「한 권 안의 다섯 마리가 전부 같은 구석에 같은 크기로 앉는」 결함을 **통과시켰다** —
 * 브라우저에서 눈으로 보고서야 드러났다(5쪽 모두 9%, 42%, 같은 기울기).
 *
 * 원인은 해시였다(`hiddenMilli.ts`의 `hash` 주석). 축이 다르면 검사도 따로 있어야 한다.
 */
test("한 책 «안»에서 다섯 마리가 서로 다른 자리에 앉는다", () => {
  for (const key of KEYS) {
    const pages = hidingPages(key, PAGES);
    const spots = pages.map((p) => hidingSpot(key, p, PAGES)!);
    const places = new Set(spots.map((s) => `${Math.round(s.xPct / 10)}:${Math.round(s.yPct / 10)}`));
    assert.ok(
      places.size >= 3,
      `${key}: 다섯 마리가 ${places.size}자리에만 앉는다 — ` +
        spots.map((s) => `(${s.xPct},${s.yPct})`).join(" ") +
        `\n같은 구석에 몰리면 아이가 두 번째 쪽부터 «거기 보면 있다»를 외운다.`,
    );
    const sizes = new Set(spots.map((s) => s.sizePct.toFixed(1)));
    assert.ok(sizes.size >= 2, `${key}: 다섯 마리 크기가 전부 같다(${[...sizes].join("/")})`);
  }
});

test("숨는 쪽이 책 앞뒤로 퍼진다 — 연속 다섯 쪽에 몰리지 않는다", () => {
  for (const key of KEYS) {
    const pages = hidingPages(key, PAGES);
    assert.ok(
      pages[0]! <= 4,
      `${key}: 첫 밀리가 ${pages[0]}쪽 — 앞쪽에 하나도 없으면 아이가 놀이가 있는 줄 모른다(${pages.join(",")})`,
    );
    assert.ok(
      pages[pages.length - 1]! >= 7,
      `${key}: 마지막 밀리가 ${pages[pages.length - 1]}쪽 — 뒤쪽이 비면 «이제 안 나오나 보다»가 된다(${pages.join(",")})`,
    );
  }
});

/**
 * 🔴 **제외 쪽이 저작 쪽과 갈리지 않는가**(2026-09-16 검수 [경고]).
 *
 * `EXCLUDED_PAGES`는 Edge의 `OBJECT_PAGES_BY_COUNT[10]`(사물 샷 쪽)를 손으로 옮겨 적은 값이다 —
 * 런타임 경계(Deno/Vite)가 달라 직접 import를 못 한다. 그쪽이 바뀌면 여기는 **조용히 낡는다**.
 * 그래서 소스를 읽어 대조한다(리포 관례 — `helperPortrait` 정규식을 읽는 위 검사와 같은 방식).
 */
test("제외 쪽 = Edge의 사물 샷 쪽 — 손으로 옮긴 값이 낡지 않는다", () => {
  const repo = resolve(libDir, "..", "..");
  const src = readFileSync(
    join(repo, "supabase/functions/_shared/prompts/companionSceneSpec.ts"),
    "utf8",
  );
  const m = src.match(/OBJECT_PAGES_BY_COUNT[\s\S]*?\n\s*10:\s*new Set\(\[([^\]]*)\]\)/);
  assert.ok(m, "OBJECT_PAGES_BY_COUNT[10]을 못 읽었다 — 구조가 바뀌었으면 이 검사도 고쳐야 한다");
  const edgePages = m![1]!.split(",").map((x) => Number(x.trim())).filter((n) => Number.isInteger(n));
  assert.ok(edgePages.length > 0, "사물 샷 쪽 목록이 비었다");

  for (const key of KEYS.slice(0, 20)) {
    const pages = hidingPages(key, PAGES);
    for (const ep of edgePages) {
      assert.ok(
        !pages.includes(ep),
        `${key}: Edge가 사물 샷으로 저작한 p${ep}에 밀리가 숨었다 — ` +
          `hiddenMilli.ts의 EXCLUDED_PAGES가 낡았다(Edge=${edgePages.join(",")})`,
      );
    }
  }
});

test("쪽 수가 적으면 있는 만큼만 — 억지로 제외 쪽에 넣지 않는다", () => {
  const few = hidingPages("any", 4);          // 후보 = 1·3·4 (2 제외)
  assert.deepEqual(few, [1, 3, 4]);
  assert.deepEqual(hidingPages("any", 0), []);
  assert.deepEqual(hidingPages("any", -1), []);
});
