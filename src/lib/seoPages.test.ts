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

test("랜딩 설명의 「미리보기 무료」「1분」 = 랜딩 문구 · 무료 한 권은 말하지 않는다(ADR-0072)", () => {
  assert.ok(QUEST_COPY.ko.ctaSubUsed.includes("미리보기 무료") && seoPage("/")!.description.includes("미리보기는 무료"));
  assert.ok(QUEST_COPY.ko.waysQuick[0].includes("1분") && seoPage("/")!.description.includes("1분"));
  assert.ok(QUEST_COPY.en.ctaSubUsed.includes("Free preview") && seoPage("/en")!.description.includes("Free preview"));
  for (const p of SEO_PAGES) {
    assert.doesNotMatch(p.description, /첫 권|끝까지 무료|first book free|free to the end/i, `${p.path} 검색 설명이 무료 한 권을 약속한다`);
  }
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

test("🔴 [ADR-0072] 이용 안내 화면이 지금 사실(앞부분 무료 · 한 권씩 결제)을 말하고, 무료 한 권 약속은 없다", () => {
  const src = read("src/pages/ProductInfo.tsx").replace(/\{\/\*[\s\S]*?\*\/\}/g, "");
  assert.ok(src.includes("앞부분은 무료로 이용할 수 있고"), "무료 범위(앞부분) 문장이 없다");
  assert.ok(src.includes("한 권에 ${DIGITAL_PRICE_LABEL}이 결제됩니다"), "한 권 값 문장이 없다");
  for (const gone of ["계정당 첫 한 권", "계정당 한 권은 끝까지 무료", "두 번째 책부터"]) {
    assert.ok(!src.includes(gone), `은퇴한 무료 한 권 문구가 남았다: ${gone}`);
  }
  assert.ok(seoPage("/product")!.description.startsWith("앞부분은 무료로 보고"));
});
