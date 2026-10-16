import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { stripLeadingEmoji } from './choiceCardArt.ts';

/**
 * 랜딩 챗 시연(`ChatStageDemo.tsx`)이 **지어낸 말을 하지 않는다** — 계약 테스트.
 *
 * ## 왜 생겼나 (2026-10-16)
 *
 * 두 번 걸렸다. 둘 다 **사람이** 잡았고, 코드는 조용했다:
 *   ⑴ 고른 뒤 이어지는 줄 하나를 **내가 지어냈다.** 팔레트에 **이미 있는 말**이었다.
 *   ⑵ 편집장 「lets say helo 가 아니잖아」 — 카드 라벨 **여덟 개가 전부** 제품 문구가 아니었다.
 *      한 줄에 넣으려고 줄여 쓴 것이 그대로 굳어 있었다.
 *
 * 랜딩은 이 칸을 **「실제 화면이에요」** 라고 말한다. 문구가 제품과 다르면 그건 **거짓말**이고,
 * 시연이 낡는 것은 소리 없이 일어난다(팔레트만 고치면 복사본은 그대로다).
 * 그래서 「있나」가 아니라 **「원문과 같은가」** 를 본다 — `choiceDemoSets.test.ts` 와 같은 규율.
 *
 * ## 무엇이 원본인가
 *   ko = `supabase/functions/_shared/prompts/companionPalette.ts`
 *   en = `supabase/functions/_shared/prompts/companionChatI18n.ts`
 * 프런트에서 Edge 모듈을 import 할 수 없어 **옮겨 적은 복사본**이다. 이 파일이 그 복사본을 쥔다.
 *
 * ⚠️ 프록시가 아니라 **계약**이다 — 빨개지면 「랜딩이 지금 거짓말 중」이라는 뜻이다.
 *    팔레트 문구를 고쳤다면 시연도 같이 고친다(여기 숫자를 고쳐 넘기지 말 것).
 */

const ROOT = resolve(import.meta.dirname, '../..');
const DEMO = resolve(ROOT, 'src/components/ChatStageDemo.tsx');
const PALETTE = resolve(ROOT, 'supabase/functions/_shared/prompts/companionPalette.ts');
const I18N = resolve(ROOT, 'supabase/functions/_shared/prompts/companionChatI18n.ts');
const CARD_DIR = resolve(ROOT, 'public/assets/choice-cards');

const read = (p: string) => readFileSync(p, 'utf8');
/**
 * 원본 파일에서 **이스케이프를 푼다** — 비교 전에 양쪽을 같은 모양으로 만든다.
 *
 * 🔴 처음엔 이 단계가 없어서 자[尺]가 **엉뚱한 곳을 가리켰다**: 팔레트에 `\"아기 별이…\"` 로
 *    적힌 줄을 시연의 `"아기 별이…"` 와 글자 비교하니 「원본에 없는 대사」라고 빨개졌다.
 *    문구는 멀쩡했고 **따옴표 표기만** 달랐다 — 자가 틀리면 멀쩡한 것을 고치게 된다.
 */
const unescaped = (p: string) => read(p).replace(/\\"/g, '"').replace(/\\'/g, "'");

/** 따옴표 문자열 리터럴 한 개 — 이스케이프된 따옴표를 품은 채로 잡는다. */
const STR = '"((?:[^"\\\\]|\\\\.)*)"';
/** 잡은 값의 이스케이프만 푼다. 🔴 파일 전체를 먼저 풀면 `\"…\"` 로 시작하는 값이
    `""…""` 가 돼 `[^"]*` 가 **빈 문자열**을 물어 간다(이 테스트를 쓰다 실제로 당했다). */
const unq = (v: string) => v.replace(/\\n/g, '\n').replace(/\\"/g, '"').replace(/\\'/g, "'").replace(/\\\\/g, '\\');

/** `.tsx` 는 node:test 에서 import 할 수 없다 — 텍스트로 읽어 리터럴만 뽑는다. */
function demoSrc() {
  return read(DEMO);
}

/** `SCRIPT` 의 `ko:` / `en:` 두 덩어리를 가른다. */
function scriptBlock(lang: 'ko' | 'en') {
  const src = demoSrc();
  const start = src.indexOf('const SCRIPT:');
  assert.ok(start > 0, 'ChatStageDemo.tsx 에 `const SCRIPT:` 가 없다 — 이름이 바뀌었으면 이 파일도 고칠 것');
  const body = src.slice(start, src.indexOf('\n};', start));
  const a = body.indexOf(`\n  ${lang}: [`);
  assert.ok(a > 0, `SCRIPT 에 ${lang} 가지가 없다`);
  const other = lang === 'ko' ? '\n  en: [' : '\n  ko: [';
  const b = body.indexOf(other, a);
  return b > a ? body.slice(a, b) : body.slice(a);
}

/** 작은따옴표·큰따옴표 리터럴에서 `text:` 와 `label:` 값을 뽑아 이스케이프를 푼다. */
function literals(block: string, key: 'text' | 'label') {
  const out: string[] = [];
  const re = new RegExp(`${key}:\\s*(?:'((?:[^'\\\\]|\\\\.)*)'|"((?:[^"\\\\]|\\\\.)*)")`, 'g');
  for (const m of block.matchAll(re)) {
    const raw = m[1] ?? m[2];
    out.push(raw.replace(/\\n/g, '\n').replace(/\\'/g, "'").replace(/\\"/g, '"').replace(/\\\\/g, '\\'));
  }
  return out;
}

function optionIds(block: string) {
  return [...block.matchAll(/id:\s*'([^']+)'/g)].map((m) => m[1]);
}

/** `PICK_SECOND_RESULT` 두 줄. */
function pickSecond() {
  const src = demoSrc();
  const i = src.indexOf('const PICK_SECOND_RESULT');
  assert.ok(i > 0, 'PICK_SECOND_RESULT 가 없다 — 이름이 바뀌었으면 이 파일도 고칠 것');
  const body = src.slice(i, src.indexOf('\n};', i));
  const grab = (lang: string) => {
    const m = body.match(new RegExp(`${lang}:\\s*(?:'((?:[^'\\\\]|\\\\.)*)'|"((?:[^"\\\\]|\\\\.)*)")`));
    assert.ok(m, `PICK_SECOND_RESULT.${lang} 를 못 읽었다`);
    return (m![1] ?? m![2]).replace(/\\'/g, "'").replace(/\\"/g, '"');
  };
  return { ko: grab('ko'), en: grab('en') };
}

/* ────────────────────────────────────────────────────────────────────────────
   🔴 ① 먼저 **자[尺]가 실제로 무언가를 쥐었는지** 확인한다.
      정규식이 조용히 0건을 반환하면 아래 단정이 **전부 헛돈다** — 이 리포의 반복 선례다.
   ──────────────────────────────────────────────────────────────────────────── */
test('🔴 [자] 시연 문구가 실제로 파싱된다 — 0건이면 아래가 전부 헛돈다', () => {
  for (const lang of ['ko', 'en'] as const) {
    const b = scriptBlock(lang);
    assert.equal(literals(b, 'label').length, 4, `${lang}: 카드 라벨이 4개가 아니다 — 갈림길 2곳 × 2장`);
    assert.equal(optionIds(b).length, 4, `${lang}: option id 가 4개가 아니다`);
    assert.ok(literals(b, 'text').length >= 6, `${lang}: 밀리 대사가 ${literals(b, 'text').length}줄뿐이다`);
  }
  const p = pickSecond();
  assert.ok(p.ko.length > 10 && p.en.length > 10, 'PICK_SECOND_RESULT 가 비었다');
});

/* ────────────────────────────────────────────────────────────────────────────
   ② 문구 대조 — 라벨은 `display` 에서 **이모지만** 뗀 값과 **글자 그대로** 같아야 한다.
   ──────────────────────────────────────────────────────────────────────────── */
test('🔴 [라벨] 8장이 모두 제품 `display` 원문이다 — 줄여 쓴 말이 하나도 없다', () => {
  const palette = read(PALETTE);
  const i18n = read(I18N);
  for (const lang of ['ko', 'en'] as const) {
    const b = scriptBlock(lang);
    const ids = optionIds(b);
    const labels = literals(b, 'label');
    assert.equal(ids.length, labels.length, `${lang}: id 와 label 수가 어긋난다`);
    ids.forEach((id, k) => {
      /* 원본에서 그 id 의 `display` 를 찾는다.
         ko 는 객체 리터럴(`id: "x", … display: "⭐ …"`), en 은 평평한 키(`"x.display": "⭐ …"`). */
      const m =
        lang === 'ko'
          ? palette.match(new RegExp(`"${id.replace(/\./g, '\\.')}"[\\s\\S]{0,4000}?display:\\s*"([^"]+)"`))
          : i18n.match(new RegExp(`"${id.replace(/\./g, '\\.')}\\.display":\\s*"([^"]+)"`));
      assert.ok(m, `${lang}: 원본에서 ${id} 의 display 를 못 찾았다 — id 가 바뀌었나?`);
      assert.equal(
        labels[k],
        stripLeadingEmoji(m![1]),
        `${lang}: ${id} 라벨이 제품 원문과 다르다 — 랜딩이 「실제 화면」이라 말하면서 다른 말을 하고 있다`,
      );
    });
  }
});

test('🔴 [대사] 밀리의 말이 **한 줄도 지어낸 것이 아니다** — 원본에 글자 그대로 있다', () => {
  const srcOf = { ko: unescaped(PALETTE), en: unescaped(I18N) };
  for (const lang of ['ko', 'en'] as const) {
    for (const line of literals(scriptBlock(lang), 'text')) {
      /* 여러 줄 대사는 원본에서 한 줄씩 나뉘어 있다 — 줄 단위로 본다. */
      for (const part of line.split('\n').map((s) => s.trim()).filter(Boolean)) {
        assert.ok(
          srcOf[lang].includes(part),
          `${lang}: 원본에 없는 대사 — "${part}"\n  지어냈거나, 팔레트가 바뀌었는데 시연이 안 따라왔다`,
        );
      }
    }
  }
});

test('🔴 [이어지는 말] 고른 뒤 뜨는 줄이 `goalResults` 원문이다', () => {
  const p = pickSecond();
  assert.ok(
    unescaped(PALETTE).includes(p.ko),
    `팔레트에 없는 말 — "${p.ko}" (여기가 바로 내가 한 번 지어냈던 자리다)`,
  );
  assert.ok(unescaped(I18N).includes(p.en), `i18n 에 없는 말 — "${p.en}"`);
});

/* ────────────────────────────────────────────────────────────────────────────
   🔴 ②-b **정확히 일치**를 본다 — `includes()` 만으로는 「줄여 쓰기」를 못 잡는다.

   검수 2차 지적: 위 두 단정은 원본 파일 **전체**에서 부분문자열을 찾는다. 그래서
   `PICK_SECOND_RESULT.ko` 를 「좋아, 요정을 웃게 해 주자!」로 **줄여도 통과**한다 —
   그 짧은 문장은 원래 문장의 **접두어**이자 시드1 `goalResults[0]` 으로 팔레트에 **실재**한다.
   🔴 줄여 쓰기가 바로 이번 사고(라벨 8개)의 재현 경로인데 그 구멍이 남아 있었다.

   그래서 폰이 **실제로 띄우는 네 줄**은 시드0 에피소드의 **그 필드와 글자 단위로** 맞춘다.
   (나머지 줄은 위 `includes()` 그물이 받는다 — 폰에 안 뜨는 데스크탑 전용 줄이라 자리를
    특정할 수 없다. 그물이 성긴 것을 아는 채로 둔다.)
   ──────────────────────────────────────────────────────────────────────────── */
test('🔴 [정확] 폰이 띄우는 네 줄이 시드0 **그 필드**와 글자 단위로 같다 — 줄여 쓰면 빨개진다', () => {
  /* 시드0 에피소드 = `magic.explore.0.a` 를 품은 덩어리. 다음 에피소드가 시작되기 전까지. */
  const palette = read(PALETTE);                 // 🔴 **풀지 않은** 원본에서 뽑는다(위 `unq` 주석)
  const from = palette.indexOf('"magic.explore.0.a"');
  assert.ok(from > 0, '팔레트에서 magic.explore.0.a 를 못 찾았다');
  const to = palette.indexOf('"magic.explore.1', from);
  const ep = palette.slice(from, to > from ? to : from + 20000);

  const field = (name: string) => {
    const m = ep.match(new RegExp(`${name}:\\s*${STR}`));
    assert.ok(m, `시드0 에피소드에 ${name} 이 없다`);
    return unq(m![1]);
  };
  const goalResults = (() => {
    const m = ep.match(new RegExp(`goalResults:\\s*\\[\\s*${STR},\\s*${STR}\\s*\\]`));
    assert.ok(m, '시드0 에피소드의 goalResults 두 줄을 못 읽었다');
    return [unq(m![1]), unq(m![2])] as const;
  })();

  const block = scriptBlock('ko');
  const texts = literals(block, 'text');
  /* `PHONE_TURN` 묶음은 ko 블록의 **두 번째** 묶음이다 — 앞 묶음의 milli 줄 3개 뒤. */
  const turn = Number(demoSrc().match(/const PHONE_TURN = (\d+);/)![1]);
  /* 🔴 [검수 3차] 「묶음마다 milli 줄 3개(상황·물음·결과)」는 **가정**이다. 앞 묶음에 줄이
     하나라도 늘면 아래 슬라이스가 **옆으로 밀려** 엉뚱한 줄을 비교하고, 그때 빨개지는
     메시지는 「글자가 다르다」라서 **원인을 엉뚱한 데서 찾게 한다**. 그래서 가정 자체를
     먼저 못 박는다 — 줄 수가 변하면 **여기서** 그 사실을 말하며 멈춘다. */
  const perBlock = 3;
  const blocks = (block.match(/kind: 'cards'/g) ?? []).length;
  assert.equal(
    texts.length, blocks * perBlock,
    `묶음 ${blocks}개에 밀리 대사 ${texts.length}줄이다 — 묶음당 ${perBlock}줄이라는 가정이 깨졌다. ` +
    `SCRIPT 구조가 바뀌었으니 아래 슬라이스(perBlock)를 같이 고칠 것`,
  );
  const mine = texts.slice(turn * perBlock, turn * perBlock + perBlock);
  assert.equal(mine.length, perBlock, `PHONE_TURN=${turn} 묶음의 대사를 ${mine.length}줄 읽었다`);

  assert.equal(mine[0], field('situationChat'), '폰 첫 줄이 `situationChat` 과 글자가 다르다');
  assert.equal(mine[1], field('goalQuestion'), '폰 물음이 `goalQuestion` 과 글자가 다르다');
  assert.equal(mine[2], goalResults[0], '0번을 고른 뒤의 줄이 `goalResults[0]` 과 글자가 다르다');
  assert.equal(pickSecond().ko, goalResults[1], '1번을 고른 뒤의 줄이 `goalResults[1]` 과 글자가 다르다');
});

test('🔴 [정확·영어] 같은 네 줄을 `magic.episodes.0.*` 키와 글자 단위로 맞춘다', () => {
  const i18n = read(I18N);                       // 🔴 여기도 **풀지 않은** 원본
  const key = (k: string) => {
    const m = i18n.match(new RegExp(`"magic\\.episodes\\.0\\.${k}":\\s*${STR}`));
    assert.ok(m, `i18n 에 magic.episodes.0.${k} 가 없다`);
    return unq(m![1]);
  };
  const enBlock = scriptBlock('en');
  const texts = literals(enBlock, 'text');
  const turn = Number(demoSrc().match(/const PHONE_TURN = (\d+);/)![1]);
  const blocks = (enBlock.match(/kind: 'cards'/g) ?? []).length;
  assert.equal(texts.length, blocks * 3, `en: 묶음당 밀리 3줄 가정이 깨졌다(묶음 ${blocks} / 대사 ${texts.length})`);
  const mine = texts.slice(turn * 3, turn * 3 + 3);
  assert.equal(mine.length, 3);
  assert.equal(mine[0], key('situationChat'));
  assert.equal(mine[1], key('goalQuestion'));
  assert.equal(mine[2], key('goalResults\\.0'));
  assert.equal(pickSecond().en, key('goalResults\\.1'));
});

/* ────────────────────────────────────────────────────────────────────────────
   ③ 시연이 가리키는 갈림길과 그림
   ──────────────────────────────────────────────────────────────────────────── */
test('[갈림길] 폰 시연은 랜딩 샘플 두 권이 갈리는 그 선택을 쓴다', () => {
  const src = demoSrc();
  const m = src.match(/const PHONE_TURN = (\d+);/);
  assert.ok(m, 'PHONE_TURN 을 못 읽었다');
  const turn = Number(m![1]);
  /* 그 묶음의 option id 가 `magic.goal.*` 이어야 한다 — 샘플 `magic-s0A`/`magic-s0B` 가
     바로 이 선택에서 갈린다. 다른 묶음을 가리키면 시연과 샘플이 **다른 이야기**를 하게 된다. */
  const ids = optionIds(scriptBlock('en'));
  const inTurn = ids.slice(turn * 2, turn * 2 + 2);
  assert.deepEqual(inTurn, ['magic.goal.0', 'magic.goal.1'],
    `PHONE_TURN=${turn} 이 가리키는 선택이 ${JSON.stringify(inTurn)} 다 — 샘플 책과 어긋난다`);
});

test('[그림] 카드 그림 파일이 실제로 있다 — 없으면 랜딩에 깨진 이미지가 뜬다', () => {
  for (const id of new Set(optionIds(scriptBlock('ko')))) {
    assert.ok(existsSync(resolve(CARD_DIR, `${id}.webp`)), `카드 그림 없음: ${id}.webp`);
  }
});

test('[이모지] 라벨에 이모지가 없다 (DESIGN §9 — `display` 에서 떼어 오므로 흘러들기 쉽다)', () => {
  const emoji = /\p{Extended_Pictographic}/u;
  for (const lang of ['ko', 'en'] as const) {
    for (const l of literals(scriptBlock(lang), 'label')) {
      assert.ok(!emoji.test(l), `${lang}: 라벨에 이모지 — "${l}"`);
    }
  }
});
