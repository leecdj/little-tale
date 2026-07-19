import { test } from "node:test";
import assert from "node:assert/strict";
import {
  prefetchPortrait, takePrefetchedPortrait, clearPortraitPrefetch, samePortraitInputs,
  type PortraitInputs,
} from "./portraitPrefetch.ts";

const base: PortraitInputs = {
  name: "꼬마 요정", trait: "울보 요정", artStyle: "3d-pixar",
  world: "animal", heroSpeciesKo: "토끼", humanForm: undefined,
};

test("입력이 같으면 선생성 결과를 재사용한다", async () => {
  clearPortraitPrefetch();
  let calls = 0;
  prefetchPortrait("helper", base, async () => { calls += 1; return { url: "u1" }; });
  const p = takePrefetchedPortrait<{ url: string }>("helper", base);
  assert.ok(p, "선생성 결과를 못 꺼냄");
  assert.deepEqual(await p, { url: "u1" });
  assert.equal(calls, 1);
});

test("중복 착수 방지: 같은 입력으로 다시 호출해도 생성은 1번뿐 (이미지 비용)", () => {
  clearPortraitPrefetch();
  let calls = 0;
  const gen = async () => { calls += 1; return { url: "u" }; };
  prefetchPortrait("helper", base, gen);
  prefetchPortrait("helper", base, gen);
  prefetchPortrait("helper", { ...base }, gen); // 새 객체지만 값은 동일
  assert.equal(calls, 1);
});

test("🔒 입력이 하나라도 다르면 재사용하지 않는다 — 잘못 그려둔 조연을 쓰는 것보다 안전", () => {
  const fields: Array<Partial<PortraitInputs>> = [
    { name: "다른 요정" },
    { trait: "다른 성격" },
    { artStyle: "anime" },
    { world: "human" },
    { heroSpeciesKo: "고양이" },
    { humanForm: "엄마" },
  ];
  for (const diff of fields) {
    clearPortraitPrefetch();
    prefetchPortrait("helper", base, async () => ({ url: "u" }));
    const got = takePrefetchedPortrait("helper", { ...base, ...diff });
    assert.equal(got, null, `${Object.keys(diff)[0]}가 달라도 재사용됨 — 다른 그림이 나온다`);
  }
});

test("입력이 바뀌면 새로 착수한다", async () => {
  clearPortraitPrefetch();
  const seen: string[] = [];
  const gen = async (i: PortraitInputs) => { seen.push(i.name); return { url: i.name }; };
  prefetchPortrait("helper", base, gen);
  prefetchPortrait("helper", { ...base, name: "다른 요정" }, gen);
  assert.deepEqual(seen, ["꼬마 요정", "다른 요정"]);
  assert.deepEqual(await takePrefetchedPortrait<{ url: string }>("helper", { ...base, name: "다른 요정" }), { url: "다른 요정" });
});

test("helper와 helpee는 서로 덮어쓰지 않는다", async () => {
  clearPortraitPrefetch();
  const helpee: PortraitInputs = { ...base, name: "아기 별" };
  prefetchPortrait("helper", base, async () => ({ url: "helper" }));
  prefetchPortrait("helpee", helpee, async () => ({ url: "helpee" }));
  assert.deepEqual(await takePrefetchedPortrait<{ url: string }>("helper", base), { url: "helper" });
  assert.deepEqual(await takePrefetchedPortrait<{ url: string }>("helpee", helpee), { url: "helpee" });
});

test("clear 후에는 재사용하지 않는다 — 새 이야기가 이전 조연을 물려받지 않는다", () => {
  clearPortraitPrefetch();
  prefetchPortrait("helper", base, async () => ({ url: "u" }));
  clearPortraitPrefetch();
  assert.equal(takePrefetchedPortrait("helper", base), null);
});

test("선생성이 없으면 null — 소비처가 직접 생성(현행 동작 폴백)", () => {
  clearPortraitPrefetch();
  assert.equal(takePrefetchedPortrait("helper", base), null);
});

test("samePortraitInputs: undefined 필드끼리도 동일 판정", () => {
  const a: PortraitInputs = { name: "x", trait: "y" };
  const b: PortraitInputs = { name: "x", trait: "y", artStyle: undefined };
  assert.equal(samePortraitInputs(a, b), true);
});
