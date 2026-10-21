import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

/**
 * [2026-10-21 편집장 결정 1-A·2-A·3-A] L11 한국어 «마음 듣기» 랜딩(`?lp=k`) 배선 —
 * 양육 테스트 CTA → `?lp=k` → `QuestHome` 의 `koreanLp` 가지 → 챗 시연·«영어로도» 칸 → 광고 계기판이 L11 을 안다.
 *
 * `QuestHome` 은 훅이 많아(auth·credit·start) vitest 로 그리지 않는다 — 구조는 소스로, 실제 그림은 Playwright 가 본다.
 * 3-A: 기본(`/`)은 L10 그대로였다 → [2026-10-21 ADR-0071] 기본은 L7(`base`)로 복귀 — 꼬리표 없는 기본값은 `landingVariant.test.ts` 가 잠근다.
 */
const PAGE = readFileSync('src/pages/QuestHome.tsx', 'utf8');
const PTEST = readFileSync('src/pages/ParentingTest.tsx', 'utf8');
const VARIANT = readFileSync('src/lib/landingVariant.ts', 'utf8');
const COPY = readFileSync('src/lib/questCopy.ts', 'utf8');

test('🔴 [1-A → E1-A] 양육 테스트 CTA 는 기본 랜딩(직접 만드는 동화책)으로 간다 · L11 은 ?lp=k 로 그대로 열린다', () => {
  assert.ok(PTEST.includes("PARENTING_TEST_CTA_PATH = '/'"));
  assert.ok(VARIANT.includes("if (v === 'k')") && VARIANT.includes("'korean'"), '`?lp=k` 가 판으로 안 읽힌다');
});

test('🔴 [1-A] L11 = L7 골격 + 살아 있는 챗 시연(한국어 기본, 언어 스위치 켜 둠) — L10 과 같은 상자', () => {
  const branch = PAGE.slice(PAGE.indexOf('{koreanLp && ('), PAGE.indexOf('data-seen="samples"'));
  assert.ok(branch.includes('<ChatStageDemo autoSwitch={false} />'), 'L11 시연이 없거나 fixedLang 으로 스위치를 막았거나(2-A 토글) 자동 교대를 켰다(한국어 기본 약속)');
  // 🔴 새 칸에 `data-seen` 을 달면 관찰자가 서버 허용목록에 없는 `landing_seen_*` 을 쏴 방문마다 400 이 난다(검수 1차 심각).
  assert.ok(!/data-seen="(demo|english)"/.test(PAGE), '서버가 모르는 landing_seen_demo/english 단계가 생긴다');
  assert.ok(branch.includes('qh-l10-demosec') && branch.includes('qh-l10-demo'), 'L10 과 다른 상자 — 같은 자[尺]로 못 센다');
  assert.ok(PAGE.includes("const koreanLp = variant === 'korean' && lang === 'ko'"));
  assert.ok(PAGE.includes('...QUEST_COPY_KO_LISTEN }'), 'L11 문안 덮어쓰기 없음');
});

test('🔴 [2-A] «영어로도» 한 칸 — 영어 샘플 딱 한 권, 대화 카드 뒤·두 가지 방법 앞', () => {
  const i = PAGE.indexOf('qh-l11-en');
  assert.ok(i > 0, '영어 칸 없음');
  assert.ok(i > PAGE.indexOf('data-seen="how"'), '영어 칸이 대화 카드보다 앞에 있다');
  /* [L15] 두 가지 방법은 직접 판(directLp)에서 빠졌다 — L11 에선 그대로 영어 칸 뒤에 선다. */
  assert.ok(i < PAGE.lastIndexOf('{!englishLp && !directLp && waysSection}'), '영어 칸이 두 가지 방법 뒤에 있다');
  assert.ok(PAGE.includes("SAMPLE_BOOKS.find((b) => b.id === QUEST_COPY_KO_LISTEN.enSample)"), '영어 샘플을 한 권으로 고르지 않는다');
  assert.match(COPY, /enSample: 'magic-s0B-en'/, '영어 샘플이 한국어 책과 같은 이야기(magic-s0B)의 영어판이 아니다');
  // L11 의 «완성된 책 예시» 칸은 한국어 책만 — 영어는 제 칸에서만 보인다(한 화면에 영어 표지가 두 번 뜨지 않게).
  assert.ok(PAGE.includes("koreanLp ? [...SAMPLE_BOOKS.filter((b) => b.language === 'ko' && b.id !== 'magic-s3B')"), 'L7 과 같은 순서 규칙(성 꼭대기의 아기 별은 맨 오른쪽)이 아니다');
});

test('[3-A → ADR-0071] 기본 랜딩은 L7(base) — L11 변경은 lp=k 가지에만 닿는다', () => {
  assert.ok(VARIANT.includes("return (decided = 'base');"), '꼬리표 없는 기본이 L7 이 아니다');
  assert.equal((PAGE.match(/koreanLp &&/g) ?? []).length, 2, 'koreanLp 가지는 시연·영어 칸 둘뿐이어야 한다');
});

test('광고 계기판이 L11 을 안다 — LANDING_VERSIONS + 링크 판독 둘 다', () => {
  const ads = readFileSync('src/lib/adTests.ts', 'utf8');
  assert.ok(ads.includes("id: 'L11', since: '2026-10-21T02:00:00+09:00', lp: 'k'"));
  assert.ok(ads.includes("info?.lp === 'k' ? 'L11'"));
});

test('문안 계약 — L11 덮어쓰기 문안에 괄호 인용·합니다체가 없다', () => {
  const block = COPY.slice(COPY.indexOf('export const QUEST_COPY_KO_LISTEN'), COPY.indexOf('export const QUEST_COPY_KO_ENGLISH'));
  for (const b of ['「', '」', '합니다', '됩니다', '입니다']) assert.ok(!block.includes(b), `금지: ${b}`);
});
