import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { SAMPLE_BOOKS, sampleBookById } from "./sampleBooks.ts";
import { STORYBOOK_PAGE_COUNT, COVER_SOURCE_PAGE } from "./storyConstants.ts";

// ── 이 파일이 잠그는 것 ────────────────────────────────────────────────
// 랜딩 팝업이 여는 샘플북 3권은 **생성물**이다(`scripts/gen_sample_book.ts`).
// 다시 만들 때 조용히 깨질 수 있는 것들을 여기서 붙잡는다 — 화면은 «빈 쪽»이나
// «%TOKEN%»을 그대로 그리고, 그 상태로도 아무 예외가 안 난다.

const here = dirname(fileURLToPath(import.meta.url));
const publicDir = join(here, "..", "..", "public");

test("샘플북은 한국어 2권 + 영어 3권이다 (2-A + 2026-10-13 새 메인 영어 3권)", () => {
  assert.equal(SAMPLE_BOOKS.length, 5);
  assert.equal(SAMPLE_BOOKS.filter((b) => b.language === "ko").length, 2);
  assert.equal(SAMPLE_BOOKS.filter((b) => b.language === "en").length, 3);
  // 옛 랜딩(A)은 앞 3권만 진열한다 — 영어 두 번째 권은 맨 뒤여야 A가 안 바뀐다.
  assert.deepEqual(SAMPLE_BOOKS.slice(3).map((b) => b.id), ["magic-s0B-en", "magic-s3B-en"]);
});

test("세 권이 한 아이를 다른 옷으로 세운다 — 주인공 의상·테마/언어가 겹치지 않는다 (2026-10-10 판정)", () => {
  // 2026-09-16까지는 주인공·작가 비중복을 강제했다(«같은 인물이 두 표지에 서면 재탕»).
  // 2026-10-10 편집장 «동화책 3편 다 이 아이 캐릭터로 — 마법사·요정으로»: 사진 기능 시연이라
  //   **같은 가상의 아이(지우)** 가 세 권에 선다 — 다양성은 차림(고양이·마법사·요정)과 무대·언어가 짊어진다.
  //   그래서 «같은 표지 재탕»을 막는 축을 **책(id)·제목·표지 그림**으로 옮긴다.
  for (const field of ["id", "title", "coverImageUrl"] as const) {
    const values = SAMPLE_BOOKS.map((b) => b[field]);
    assert.equal(new Set(values).size, SAMPLE_BOOKS.length, `${field}가 겹친다: ${values.join(" · ")}`);
  }
});

/**
 * 🔴 **주인공 이름은 그 책 산문에 실재한다**(2026-10-07).
 *
 * 영어 샘플북 `adventure-s3B`의 `heroName`이 「코니」였는데 **그 책 영어 산문은 그 아이를
 * 「Koni」로 쓴다.** 그 둘이 갈리는 순간 속마음 질문 말풍선이 `fillHero`로 조립되면서
 * **"Then 코니 shouted"**가 됐다 — 라이브 영어 샘플북과 랜딩 시연 둘 다에서(2026-10-07 실측).
 * 쪽 그림·표지는 멀쩡해 보여서 눈에 안 띄는 자리였다.
 *
 * ⚠️ [2026-10-07 정정] 처음엔 「실제 아이 책에서는 아이가 적은 이름이 그대로 영어 산문에
 *    들어간다, 그건 별개의 제품 결정이다」라고 적었는데 **사실이 아니다.** 영어 책은
 *    `nameForBookLanguage`(`_shared/romanizeKorean.ts`)가 이름을 **로마자로 바꿔** 넣는다
 *    (「지우」 → 「Jiwoo」). 즉 제품 쪽엔 결정할 것이 남아 있지 않고, 어긋나 있던 것은
 *    **샘플북 메타 한 칸**뿐이었다 — 산문은 생성기가 「Koni」로 옮겼는데 `heroName`만
 *    「코니」로 남았던 것. 여기서 재는 것은 그 좁은 불변식 하나다:
 *    **샘플북의 메타와 그 샘플북 자신의 산문이 어긋나지 않는다.**
 * ⚠️ 원본은 `docs/content/sample-books/<id>.json`이고 `sampleBooks.ts`는 생성물이다
 *    (`gen_sample_book.ts`). 한쪽만 고치면 다음 재생성 때 되돌아온다 — **둘 다 고친다.**
 */
test("주인공 이름이 그 책 산문에 실재한다 — 메타와 본문이 다른 사람을 가리키지 않는다", () => {
  for (const b of SAMPLE_BOOKS) {
    const prose = b.pages.map((p) => p.content).join("\n");
    assert.ok(
      prose.includes(b.heroName),
      `${b.id}: heroName "${b.heroName}"이 그 책 산문에 없다 — 말풍선이 "Then ${b.heroName} said"처럼 어긋난다`,
    );
  }
});

test("각 권은 본문 계약 장수를 채운다", () => {
  for (const b of SAMPLE_BOOKS) {
    assert.equal(b.pages.length, STORYBOOK_PAGE_COUNT, `${b.id} 쪽수`);
    assert.deepEqual(
      b.pages.map((p) => p.number),
      Array.from({ length: STORYBOOK_PAGE_COUNT }, (_, i) => i + 1),
      `${b.id} 쪽번호가 1..${STORYBOOK_PAGE_COUNT} 연속이어야 한다`,
    );
  }
});

test("조립 토큰이 책에 인쇄되지 않는다", () => {
  // %SOL1_ACT% · {주인공:이는} 류가 남으면 그대로 지면에 찍힌다(조용한 실패).
  const leftover = /%[A-Z0-9_]+%|\{주인공[^}]*\}|\{이름[^}]*\}/;
  for (const b of SAMPLE_BOOKS) {
    for (const p of b.pages) {
      assert.ok(!leftover.test(p.content), `${b.id} p${p.number}: 미치환 토큰 — ${p.content.match(leftover)?.[0]}`);
    }
  }
});

test("영어 책은 한국어로 폴백하지 않았다", () => {
  const en = SAMPLE_BOOKS.filter((b) => b.language === "en");
  assert.ok(en.length > 0);
  for (const b of en) {
    for (const p of b.pages) {
      assert.ok(!/[가-힣]/.test(p.content), `${b.id} p${p.number}: 한글 잔존 — 산문 테이블이 한국어로 떨어졌다`);
    }
    assert.ok(!/[가-힣]/.test(b.title), `${b.id} 제목에 한글`);
  }
});

/**
 * 🔴 **세 권이 다 물음표로 끝나면 안 된다**(편집장 신고 2026-09-05 — "3권이 다 ?로 끝나는
 *    제목으로 선정돼서"). 랜딩 표지 셋이 나란히 서는 자리라 어미가 겹치면 «세 권이 같은 책»으로
 *    읽힌다. 저작 문제가 아니라 **고르기 문제**다 — 각 책의 후보 셋 중 물음표가 아닌 것이
 *    이미 한국어·영어 양쪽에 있고, 생성기가 `titleIdx`로 고른다.
 *
 * ⚠️ 물음표 자체를 금지하지 않는다. 하나는 남겨 두는 편이 리듬에 낫고, 편집장이 실제로
 *    가운데 한 권을 물음표로 남겼다. 잠그는 것은 «전부»뿐이다.
 */
test("제목 어미가 전부 물음표는 아니다 — 표지 셋이 나란히 선다", () => {
  const q = SAMPLE_BOOKS.filter((b) => b.title.trim().endsWith("?"));
  assert.ok(
    q.length < SAMPLE_BOOKS.length,
    `세 권이 전부 물음표로 끝난다: ${SAMPLE_BOOKS.map((b) => b.title).join(" · ")}`,
  );
});

test("참조하는 그림 파일이 실제로 있다", () => {
  // 경로 오타·렌더 누락은 화면에서 «깨진 이미지»로만 드러난다 — 여기서 잡는다.
  for (const b of SAMPLE_BOOKS) {
    for (const url of [b.coverImageUrl, b.coverThumbUrl, ...b.pages.map((p) => p.imageUrl)]) {
      assert.ok(url.startsWith("/assets/sample-books/"), `${b.id}: 예상 밖 경로 ${url}`);
      assert.ok(existsSync(join(publicDir, url)), `${b.id}: 파일 없음 ${url}`);
    }
  }
});

/**
 * 표지는 **본문 그림 한 장**이다(ADR-0045). 어느 쪽인지는 책마다 다를 수 있게 됐다
 * (편집장 2026-09-05 — 양옆 두 권을 5쪽으로). 그래서 계약을 두 겹으로 나눈다.
 *
 * 🔴 종전 계약(«모든 책이 COVER_SOURCE_PAGE 쪽»)을 그냥 지우면 가드가 약해진다. 종전이
 *    잡던 것은 ①표지가 본문에 없는 그림을 가리키는 것 ②상수를 바꿨는데 표가 안 따라오는 것
 *    둘이었다. 아래 두 테스트가 그 둘을 그대로 잡고, «어느 책이 우회했는지»를 하나 더 잡는다.
 */
test("표지는 그 책이 선언한 coverPage 쪽 그림이다 (ADR-0045)", () => {
  for (const b of SAMPLE_BOOKS) {
    const src = b.pages.find((p) => p.number === b.coverPage);
    assert.ok(src, `${b.id}: ${b.coverPage}쪽이 없다`);
    assert.equal(b.coverImageUrl, src.imageUrl, `${b.id}: 표지가 ${b.coverPage}쪽과 다른 그림이다`);
  }
});

/**
 * 🔴 **우회한 책이 누구인지 잠근다.** `coverPage`가 열리면서 «아무 책이나 조용히 다른 쪽을
 *    쓸 수 있는» 문이 생겼다 — 그 문을 여기서 지킨다. 새 책이 기본값을 벗어나면 붉어지고,
 *    그때 사람이 «의도한 우회인가»를 판정한다. 상수를 베끼지 않으므로 COVER_SOURCE_PAGE를
 *    바꾸면 나머지 책들이 함께 따라온다(종전 계약이 잡던 자리).
 */
test("coverPage 우회는 편집장이 지정한 권뿐 — 나머지는 라이브와 같은 쪽", () => {
  // 목록을 지우고 「전부 N쪽」으로 바꾸지 말 것 — 그러면 **라이브 기본값(COVER_SOURCE_PAGE)으로
  // 되돌아간 권**을 못 잡는다. 이 표는 «의도적으로 우회한 권»의 명단이지 현재 값의 복사본이 아니다.
  //
  // 🔴 2026-09-18 편집장이 랜딩에 걸리는 세 권의 표지를 **쪽 단위로 직접 지정**했다.
  //    그전까지는 「전신 샷이 나오는 5쪽」이라는 관례였는데, 관례가 아니라 그림을 보고 고른 값이다:
  //      · magic-s3B(성 꼭대기의 아기 별) → 2쪽
  //      · magic-s0B(꼬마 요정을 웃게 할 수 있을까?) → 3쪽
  //      · adventure-s3B(영어 데모) → 8쪽
  //    나머지 둘(magic-s0A·family-s0A)은 지금 랜딩에 안 걸리는 로테이션 예비라 5쪽 그대로 둔다.
  const OVERRIDDEN: Record<string, number> = {
    "magic-s3B": 2, "magic-s0B": 3, "adventure-s3B": 8,
    // [2026-10-13] 새 메인 영어판 — 원본 한국어 권과 같은 표지 쪽.
    "magic-s3B-en": 2,
    "magic-s0A": 5, "family-s0A": 5,
  };
  for (const b of SAMPLE_BOOKS) {
    const expected = OVERRIDDEN[b.id] ?? COVER_SOURCE_PAGE;
    assert.equal(b.coverPage, expected, `${b.id}: 표지 쪽이 ${expected}가 아니라 ${b.coverPage}다`);
  }
});

test("부록 낱말 선택에 필요한 입력이 비어 있지 않다", () => {
  // theme·background가 비면 `selectAppendixWords`가 null을 주고 **부록 4칸이 통째로 사라진다**.
  for (const b of SAMPLE_BOOKS) {
    assert.ok(b.theme.length > 0, `${b.id} theme`);
    assert.ok(b.background.length > 0, `${b.id} background`);
    assert.ok(b.branch === 0 || b.branch === 1, `${b.id} branch`);
  }
});

test("id로 찾을 수 있다", () => {
  for (const b of SAMPLE_BOOKS) assert.equal(sampleBookById(b.id)?.title, b.title);
  assert.equal(sampleBookById("없는-책"), undefined);
});
