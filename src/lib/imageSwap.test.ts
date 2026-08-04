import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";
import { preloadDecoded, swapImageSrc } from "./imageSwap.ts";

/**
 * 삽화 URL 교체(`data:` → Storage https)의 계약 테스트.
 *
 * 왜 이 계약이 필요한가 (브라우저 실측 2026-08-04, `/_design?flash=raw|decoded`):
 * 같은 `<img>`의 src를 바꾸는 순간 브라우저가 옛 그림을 **즉시 버린다**. 대조 실험에서
 * 페이지를 왕복만 하면 빈 프레임 0인데, 왕복 사이에 교체가 끼면 24프레임(199ms)이 빈다.
 * 그래서 "디코드가 끝난 뒤에 교체한다"가 계약이고, 아래 두 가지가 함께 지켜져야 한다:
 *   ① 정상 경로 — 디코드 후에 교체한다.
 *   ② 실패·지연 — 그래도 **반드시 교체한다.** 교체가 멎으면 `data:` 원본(장당 ~2.4MB)이
 *      state에 영구히 남고, DB에는 https가 들어간 채 화면만 base64가 되어 메모리가 샌다.
 */

const later = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

test("[삽화 교체] raw 모드 — 디코드 없이 즉시 교체(수정 전 동작·하네스 대조군)", async () => {
  let decodes = 0;
  const committed: string[] = [];
  await swapImageSrc("https://x/a.png", "raw", (u) => committed.push(u), {
    decode: async () => { decodes++; },
  });
  assert.equal(decodes, 0, "raw인데 디코드를 기다렸다");
  assert.deepEqual(committed, ["https://x/a.png"]);
});

test("[삽화 교체] decoded 모드 — 디코드가 끝난 **뒤에** 교체한다", async () => {
  const order: string[] = [];
  await swapImageSrc("https://x/a.png", "decoded", () => order.push("commit"), {
    decode: async () => {
      await later(20);
      order.push("decode");
    },
  });
  assert.deepEqual(order, ["decode", "commit"], "교체가 디코드보다 먼저 일어났다 — 빈 프레임이 그대로 난다");
});

test("[삽화 교체] 디코드 실패(404·CORS)여도 교체한다 — 던지지 않는다", async () => {
  const committed: string[] = [];
  await swapImageSrc("https://x/broken.png", "decoded", (u) => committed.push(u), {
    decode: async () => { throw new Error("decode failed"); },
  });
  assert.deepEqual(committed, ["https://x/broken.png"], "실패 시 교체가 멎으면 data: 원본이 영구히 남는다");
});

test("[삽화 교체] 디코드가 상한을 넘으면 기다리지 않고 교체한다", async () => {
  const committed: string[] = [];
  const t0 = Date.now();
  await swapImageSrc("https://x/slow.png", "decoded", (u) => committed.push(u), {
    timeoutMs: 30,
    decode: () => new Promise<void>(() => {}), // 영원히 안 끝남
  });
  assert.deepEqual(committed, ["https://x/slow.png"]);
  assert.ok(Date.now() - t0 < 1000, "상한이 안 걸렸다 — 영속화 루프가 통째로 멎을 수 있다");
});

test("[삽화 교체] preloadDecoded는 성공/실패를 boolean으로만 알린다", async () => {
  assert.equal(await preloadDecoded("u", { decode: async () => {} }), true);
  assert.equal(await preloadDecoded("u", { decode: async () => { throw new Error("x"); } }), false);
  assert.equal(
    await preloadDecoded("u", { timeoutMs: 20, decode: () => new Promise<void>(() => {}) }),
    false,
  );
});

/* ── 배선 계약 ────────────────────────────────────────────────────────────
   순수 함수만 테스트하면 "호출부가 계약을 깨는" 결함을 못 잡는다
   (`viewerMomentWiring.test.ts` 헤더의 사고 사례와 같은 계열). 교체 지점이 하나라도
   `setStoryPages`로 직접 URL을 꽂으면 그 페이지만 조용히 흰 프레임으로 돌아간다. */
const srcDir = join(dirname(fileURLToPath(import.meta.url)), "..");
const codeOnly = (src: string) =>
  src.replace(/\/\*[\s\S]*?\*\//g, "").split("\n").filter((l) => !l.trim().startsWith("//")).join("\n");
const preview = codeOnly(readFileSync(join(srcDir, "pages", "PreviewStory.tsx"), "utf8"));

test("[삽화 교체] PreviewStory의 URL 교체는 전부 commitPersistedImageUrl을 거친다", () => {
  assert.match(
    preview,
    /const commitPersistedImageUrl = useCallback\(/,
    "교체 헬퍼가 사라졌다 — 디코드 전 교체로 되돌아간다",
  );
  assert.match(preview, /preloadDecoded\(url\)/, "헬퍼가 디코드를 기다리지 않는다");

  // 영속화가 만든 https URL을 setStoryPages로 **직접** 꽂는 경로가 남아 있으면 안 된다.
  const direct = preview.match(/setStoryPages\([\s\S]{0,400}?imageUrl:\s*(r\.publicUrl|out\.get)/g) ?? [];
  assert.equal(
    direct.length,
    0,
    `디코드를 건너뛰는 직접 교체가 ${direct.length}곳 남아 있다 — 그 페이지만 흰 프레임이 재발한다`,
  );

  // 세 호출부(유료 영속화·무료 조기 영속화·결제 전 flush)가 모두 헬퍼를 쓴다.
  const calls = preview.match(/commitPersistedImageUrl\((?!pageNumber: number)/g) ?? [];
  assert.ok(
    calls.length >= 3,
    `commitPersistedImageUrl 호출이 ${calls.length}곳 — 교체 지점 3곳(유료 영속화·무료 조기 영속화·결제전 flush)이 다 배선돼야 한다`,
  );
});
