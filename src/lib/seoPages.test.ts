import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { SEO_PAGES, seoPage, canonicalUrl, headTags } from "./seoPages.ts";
import { PARENTING_QUESTIONS } from "./parentingTest.ts";
import { DIGITAL_PRICE_LABEL } from "./checkoutProduct.ts";
import { STORYBOOK_PAGE_COUNT } from "./storyConstants.ts";
import { QUEST_COPY } from "./questCopy.ts";

const root = new URL("../../", import.meta.url);
const read = (p: string) => readFileSync(new URL(p, root), "utf8");

test("쪽마다 title·description·canonical이 다르다", () => {
  for (const k of ["title", "description", "path"] as const) {
    const vals = SEO_PAGES.map((p) => p[k]);
    assert.equal(new Set(vals).size, vals.length, `${k} 중복`);
  }
});

test("양육 테스트 제목의 문항 수·시간 = 화면", () => {
  const t = seoPage("/parenting-test")!.title;
  assert.match(t, new RegExp(`${PARENTING_QUESTIONS.length}문항`));
  const minutes = read("src/pages/ParentingTest.tsx").match(/장면 · 약 (\d+)분/)?.[1];
  assert.ok(minutes, "ParentingTest 화면에서 「약 N분」을 못 찾았다");
  assert.match(t, new RegExp(` ${minutes}분 `));
});

test("이용 안내 설명의 가격·쪽수 = 결제 상품", () => {
  const d = seoPage("/product")!.description;
  assert.ok(d.includes(DIGITAL_PRICE_LABEL), `${DIGITAL_PRICE_LABEL} 없음: ${d}`);
  assert.ok(d.includes(`본문 ${STORYBOOK_PAGE_COUNT}장`) && d.includes(`삽화 ${STORYBOOK_PAGE_COUNT}장`));
});

test("랜딩 설명의 「첫 권 무료」「1분」 = 랜딩 문구", () => {
  assert.equal(QUEST_COPY.ko.priceTitle.join(" "), "첫 권은 끝까지 무료예요");
  assert.ok(seoPage("/")!.description.includes("첫 권은 끝까지 무료예요"));
  assert.ok(QUEST_COPY.ko.waysQuick[0].includes("1분") && seoPage("/")!.description.includes("1분"));
  assert.match(QUEST_COPY.en.priceTitle.join(" "), /first book is free/i);
  assert.match(seoPage("/en")!.description, /First book free/);
});

test("sitemap에 공개 쪽 전부", () => {
  const xml = read("public/sitemap.xml");
  for (const p of SEO_PAGES) assert.ok(xml.includes(`<loc>${canonicalUrl(p)}</loc>`), `${p.path} 빠짐`);
});

test("vercel.json — 구운 쪽은 자기 파일로, 나머지는 noindex 셸로", () => {
  const v = JSON.parse(read("vercel.json"));
  const rw: { source: string; destination: string }[] = v.rewrites;
  for (const p of SEO_PAGES.filter((x) => x.path !== "/")) {
    const i = rw.findIndex((r) => r.source === p.path);
    assert.ok(i >= 0 && rw[i].destination === `/${p.file}`, `${p.path} rewrite 없음`);
    assert.ok(i < rw.findIndex((r) => r.source === "/(.*)"), `${p.path}가 폴백보다 뒤`);
  }
  assert.equal(rw.at(-1)!.destination, "/spa.html");
  assert.ok(v.redirects.some((r: { has?: { value: string }[]; permanent: boolean }) => r.permanent && r.has?.some((h) => h.value === "www.littletale.co.kr")));
});

test("hreflang은 /·/en 짝에만, x-default = /", () => {
  for (const p of SEO_PAGES) {
    const h = headTags(p);
    assert.equal(h.includes('hreflang="x-default" href="https://littletale.co.kr/"'), !!p.hreflang, p.path);
  }
});
