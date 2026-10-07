import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { allWordEntries } from './appendix/wordDictionary.ts';
import { APPENDIX_SLOTS } from './appendix/appendixJourney.ts';
import { promptForWord, talkQuestionFor } from './appendix/parentTalk.ts';
import { selectAppendixWords } from './appendix/selectAppendixWords.ts';
import { buildListenQuestions } from './appendix/appendixQuestions.ts';
import { sampleBookById } from './sampleBooks.ts';
import { APPENDIX_WORD_BANNED_PHRASES } from './checkoutProduct.ts';
import {
  DEMO_WORD, DEMO_CHOICES, DEMO_QUOTE, DEMO_TALK, DEMO_TALK_MORE, DEMO_BEATS, DEMO_STAGE_WORDS,
  DEMO_WORD_MIXED, DEMO_CHOICES_MIXED, DEMO_STAGE_WORDS_MIXED,
} from './appendixDemoBeats.ts';

/**
 * 랜딩 낱말놀이 시연이 **조용히 낡는 것**을 막는 계약 테스트.
 *
 * 시연 값은 부록 사전·산문·질문 함수의 복사본이다(번들 무게 때문 — `appendixDemoBeats.ts` 주석).
 * 복사본은 원본이 바뀌면 아무도 모르게 낡는다: 랜딩은 "이게 실제 제품 화면"이라고 말하는데
 * 실제로는 아닌 상태가 된다.
 *
 * ⚠️ 이건 프록시가 아니라 계약이다 — 깨지면 "랜딩이 거짓말 중"이라는 뜻이다.
 */

const ROOT = resolve(import.meta.dirname, '../..');
const ART_DIR = resolve(ROOT, 'public/assets/appendix');
const BOOK_PROSE = resolve(ROOT, 'supabase/functions/_shared/prompts/companionBookProse.ts');
/** 비트 안내문의 원본 — 화면에 그 문자열이 실제로 뜨는 컴포넌트들. */
const LISTEN_AND_FIND = resolve(ROOT, 'src/components/appendix/ListenAndFind.tsx');
const SYLLABLE_STACK = resolve(ROOT, 'src/components/appendix/SyllableStack.tsx');

const entryFor = (id: string) => allWordEntries().find((w) => w.id === id);

/**
 * 소스에서 **사람이 화면에서 읽는 한글 문장**만 뽑는다 — 주석은 뺀다.
 * 주석에는 금지어가 나와야 한다("이렇게 쓰지 말 것"을 설명해야 하므로).
 * 잴 대상은 렌더되는 문자열 리터럴과 JSX 텍스트 노드다.
 */
function literalsIn(file: string): string[] {
  const src = readFileSync(file, 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, ' ')          // 블록 주석
    .replace(/(^|[^:'"])\/\/[^\n]*/g, '$1 ');   // 줄 주석 (URL의 `//`는 앞이 `:`라 안 걸린다)
  const out: string[] = [];
  // ⚠️ 백틱도 훑는다 — 안 훑으면 카피를 템플릿 리터럴로 옮기는 것만으로 이 가드를
  //    **조용히 피해갈 수 있다**(검수 지적 2026-08-06). 가드에 구멍이 있으면 가드가 아니다.
  for (const m of src.matchAll(
    /'([^'\n]*[가-힣][^'\n]*)'|"([^"\n]*[가-힣][^"\n]*)"|`([^`]*[가-힣][^`]*)`|>([^<>{}]*[가-힣][^<>{}]*)</g,
  )) {
    out.push((m[1] ?? m[2] ?? m[3] ?? m[4]).trim());
  }
  return out;
}

test('가드가 훑는 리터럴 종류에 백틱이 포함된다 (구멍이 있으면 가드가 아니다)', () => {
  // `literalsIn` 자체를 이 파일로 검사한다 — 위 정규식이 백틱을 놓치면 이 문장을 못 찾는다.
  const self = literalsIn(resolve(ROOT, 'src/lib/appendixDemoBeats.test.ts'));
  assert.ok(self.some((s) => s.includes('산문에서 문장을 못 찾았다')), '작은따옴표 리터럴을 놓쳤다');
  assert.ok(
    self.some((s) => s.includes('캡션 쪽수가 산문의 쪽과 다르다')),
    '백틱/따옴표 리터럴을 놓쳤다 — 가드에 구멍이 있다',
  );
});

test('주인공 낱말이 부록 사전에 그대로 있다 (낱말·뜻·음절)', () => {
  const entry = entryFor(DEMO_WORD.id);
  assert.ok(entry, `사전에 없는 id: ${DEMO_WORD.id}`);
  assert.equal(entry!.word, DEMO_WORD.word);
  assert.equal(entry!.gloss, DEMO_WORD.gloss, '뜻풀이가 사전과 다르다 — 시연이 아닌 창작이 된다');
  assert.deepEqual(
    [...entry!.syllables],
    [...DEMO_WORD.syllables],
    '음절이 사전과 다르다 — 글자 쌓기 비트가 실제 활동과 어긋난다',
  );
});

test('보기 3장이 전부 사전에 실재하고 낱말이 일치한다', () => {
  assert.equal(DEMO_CHOICES.length, 3, '실제 활동의 보기 수(CHOICE_COUNT)와 같아야 한다');
  for (const c of DEMO_CHOICES) {
    const entry = entryFor(c.id);
    assert.ok(entry, `사전에 없는 보기 id: ${c.id}`);
    assert.equal(entry!.word, c.word, `보기 낱말이 사전과 다르다: ${c.id}`);
  }
});

test('정답이 보기 안에 정확히 한 번 들어 있다', () => {
  const hits = DEMO_CHOICES.filter((c) => c.id === DEMO_WORD.id);
  assert.equal(hits.length, 1, '정답이 보기에 없거나 중복이다 — 시연이 성립하지 않는다');
});

test('보기 그림 파일이 실제로 있다 (없으면 랜딩에 빈 타일이 뜬다)', () => {
  for (const c of DEMO_CHOICES) {
    assert.ok(existsSync(resolve(ART_DIR, `${c.id}.webp`)), `부록 그림 없음: ${c.id}.webp`);
  }
});

test('책 문장이 라이브 산문에 그대로 있다', () => {
  // 빈칸을 도로 메우면 원문이어야 한다 — `clozeFor`의 역연산.
  const sentence = `${DEMO_QUOTE.before}${DEMO_QUOTE.word}${DEMO_QUOTE.after}`;
  const prose = readFileSync(BOOK_PROSE, 'utf8');
  assert.ok(prose.includes(sentence), `산문에 없는 문장: "${sentence}"`);
});

test('책 문장의 빈칸이 주인공 낱말이다 (엉뚱한 낱말에 구멍을 파지 않았는가)', () => {
  assert.equal(DEMO_QUOTE.word, DEMO_WORD.word);
  // `clozeFor`는 before+after에 한글이 하나도 없으면 null을 낸다(낱말이 곧 문장 전체인 경우).
  // 그 조건에 걸리면 실제 활동에선 빈칸이 안 파이므로 시연도 성립하지 않는다.
  assert.ok(
    /[가-힣]/.test(DEMO_QUOTE.before + DEMO_QUOTE.after),
    '남는 부분에 한글이 없다 — 실제 활동(clozeFor)이라면 빈칸을 파지 않는 문장이다',
  );
});

test('부모 질문이 실제 질문 생성기의 출력과 같다', () => {
  const entry = entryFor(DEMO_WORD.id)!;
  const prompt = promptForWord({ word: entry.word, pos: entry.pos });
  assert.equal(prompt.label, DEMO_TALK.label, '갈래가 바뀌었다 — 랜딩 라벨도 함께 갱신할 것');
  assert.equal(
    talkQuestionFor(prompt, '', { word: entry.word, pos: entry.pos }),
    DEMO_TALK.question,
    '질문 생성기가 바뀌었다 — 랜딩 문구도 함께 갱신할 것',
  );
});

test('무대 낱말이 다섯이고 전부 사전·그림이 실재한다', () => {
  // 실제 세트 크기 = 5 (스펙 D11: 고유 3 + 범용 2 — `selectAppendixWords.ts`).
  // 셋만 세우면 시연이 제품보다 작게 말한다(편집장 지시 2026-08-06).
  assert.equal(DEMO_STAGE_WORDS.length, 5);
  assert.ok(DEMO_STAGE_WORDS.some((w) => w.id === DEMO_WORD.id), '주인공 낱말이 무대에 없다');
  const ids = new Set(DEMO_STAGE_WORDS.map((w) => w.id));
  assert.equal(ids.size, 5, '무대 낱말이 중복된다');
  for (const w of DEMO_STAGE_WORDS) {
    const entry = entryFor(w.id);
    assert.ok(entry, `사전에 없는 무대 낱말 id: ${w.id}`);
    assert.equal(entry!.word, w.word, `무대 낱말이 사전과 다르다: ${w.id}`);
    assert.ok(existsSync(resolve(ART_DIR, `${w.id}.webp`)), `무대 낱말 그림 없음: ${w.id}.webp`);
  }
});

/**
 * 🔴 아래 묶음은 **섞인(ON) 바퀴의 낱말놀이 두 비트**(듣고 찾기·뜻 알기)가 쓰는 자산을 잠근다.
 * 이 바퀴는 「꼬마 요정을 웃게 할 수 있을까?」(`magic-s0B`)를 여는데, 종전엔 이 두 비트만 다른 책
 * (`DEMO_WORD` 등 — 숲속 산책길)을 보여줘 **시연이 두 권을 한 책인 양 말했다**
 * (검수 지적 2026-10-05 — `appendixDemoBeats.ts`의 `DEMO_WORD_MIXED` 머리 주석).
 * 위 테스트들과 같은 대조이되 원본이 `magic-s0B`인 것만 다르다 — `DEMO_WORD` 등과 섞어 쓰면
 * 안 된다(그게 바로 그 사고다).
 * ⚠️ **여는 책은 2026-10-07에 `magic-s3B` → `magic-s0B`로 옮겼다**(편집장 — 「뿌잉뿌잉 같은
 *    이상한 단어」). 바꾼 축이 낱말이 아니라 책인 이유는 `appendixDemoBeats.ts`의
 *    `DEMO_WORD_MIXED` 머리 주석. **이 파일의 id를 손으로 고쳐 통과시키지 말 것** — 아래
 *    대조는 실제 선택기·생성기 출력과 맞추는 것이고, 그게 이 테스트의 존재 이유다.
 */
const MIXED_BOOK = sampleBookById('magic-s0B');

/**
 * **이 바퀴가 여는 책을 화면이 실제로 여는 방식 그대로** 뽑는다.
 * 🔴 `branch`는 **책의 것**이다(`book.branch`) — `SampleBookViewer`가 그렇게 넘긴다.
 *    종전엔 `0` 고정이었고(근거로 든 「런타임은 분기를 모른다」는 `PreviewStory` 얘기다),
 *    그래서 시연과 팝업이 서로 다른 다섯을 보여줬다. 경위 = `DEMO_WORD_MIXED` 머리 주석.
 *    ⚠️ 여기에 리터럴 분기를 다시 박으면 그 사고가 조용히 돌아온다.
 */
function mixedWordSet() {
  const book = MIXED_BOOK!;
  const prose = book.pages.map((p) => p.content).join('\n');
  return selectAppendixWords({ theme: book.theme, background: book.background, branch: book.branch, language: book.language, prose });
}

test('섞인 바퀴가 여는 책(magic-s0B)이 실재한다', () => {
  assert.ok(MIXED_BOOK, '샘플북 magic-s0B가 없다 — 섞인 바퀴 전체가 fail-closed로 떨어진다');
});

test('섞인 바퀴 목표 낱말이 부록 사전에 그대로 있다 (낱말·뜻) — 숲속 산책길이 아니라 마법 숲', () => {
  const entry = entryFor(DEMO_WORD_MIXED.id);
  assert.ok(entry, `사전에 없는 id: ${DEMO_WORD_MIXED.id}`);
  assert.equal(entry!.word, DEMO_WORD_MIXED.word);
  assert.equal(entry!.gloss, DEMO_WORD_MIXED.gloss, '뜻풀이가 사전과 다르다 — 시연이 아닌 창작이 된다');
  assert.notEqual(DEMO_WORD_MIXED.id, DEMO_WORD.id, '섞인 바퀴가 OFF 바퀴와 같은 낱말을 쓴다 — 다른 책이어야 한다');
});

test('섞인 바퀴 보기 3장이 전부 사전·그림에 실재하고 정답이 가운데다', () => {
  assert.equal(DEMO_CHOICES_MIXED.length, 3, '실제 활동의 보기 수(CHOICE_COUNT)와 같아야 한다');
  for (const c of DEMO_CHOICES_MIXED) {
    const entry = entryFor(c.id);
    assert.ok(entry, `사전에 없는 보기 id: ${c.id}`);
    assert.equal(entry!.word, c.word, `보기 낱말이 사전과 다르다: ${c.id}`);
    assert.ok(existsSync(resolve(ART_DIR, `${c.id}.webp`)), `부록 그림 없음: ${c.id}.webp`);
  }
  const hits = DEMO_CHOICES_MIXED.filter((c) => c.id === DEMO_WORD_MIXED.id);
  assert.equal(hits.length, 1, '정답이 보기에 없거나 중복이다');
  assert.equal(DEMO_CHOICES_MIXED[1]!.id, DEMO_WORD_MIXED.id, '정답이 가운데에 없다');
});

test('섞인 바퀴 보기 3장이 실제 문항 생성기(buildListenQuestions)가 그 책에 대해 내는 출력과 같다', () => {
  const set = mixedWordSet();
  assert.ok(set, '선택기가 null을 냈다 — 이 책 배경에 낱말 풀이 모자란다');
  const q = buildListenQuestions(set!, 1).find((q) => q.answer.id === DEMO_WORD_MIXED.id);
  assert.ok(q, `실제 생성기가 ${DEMO_WORD_MIXED.id}를 정답으로 내는 문항이 없다`);
  const wrongIds = new Set(DEMO_CHOICES_MIXED.filter((c) => c.id !== DEMO_WORD_MIXED.id).map((c) => c.id));
  const realWrongIds = new Set(q!.choices.filter((c) => c.id !== DEMO_WORD_MIXED.id).map((c) => c.id));
  assert.deepEqual(wrongIds, realWrongIds, '오답 둘이 실제 문항 생성기 출력과 다르다 — 지어낸 보기다');
});

test('섞인 바퀴 무대 낱말 다섯이 실제 선택기(selectAppendixWords)의 출력과 순서까지 같다', () => {
  const set = mixedWordSet();
  assert.ok(set, '선택기가 null을 냈다');
  assert.deepEqual(
    DEMO_STAGE_WORDS_MIXED.map((w) => w.id),
    set!.all.map((w) => w.id),
    '선택기 출력과 순서가 다르다 — 런타임이 실제로 보여줄 세트와 어긋난다',
  );
  assert.ok(DEMO_STAGE_WORDS_MIXED.some((w) => w.id === DEMO_WORD_MIXED.id), '목표 낱말이 무대에 없다');
  for (const w of DEMO_STAGE_WORDS_MIXED) {
    const entry = entryFor(w.id);
    assert.ok(entry, `사전에 없는 무대 낱말 id: ${w.id}`);
    assert.equal(entry!.word, w.word, `무대 낱말이 사전과 다르다: ${w.id}`);
    assert.ok(existsSync(resolve(ART_DIR, `${w.id}.webp`)), `무대 낱말 그림 없음: ${w.id}.webp`);
  }
});

test('섞인 바퀴 목표 낱말이 그 책(magic-s0B) 산문에 실제로 나온다', () => {
  const book = MIXED_BOOK!;
  assert.ok(
    book.pages.some((p) => p.content.includes(DEMO_WORD_MIXED.word)),
    `${DEMO_WORD_MIXED.word}가 magic-s0B 산문에 없다`,
  );
});

test('추가 질문 둘이 실제 질문 생성기의 출력과 같다', () => {
  // "질문들도 다양하게"(편집장 2026-08-06)의 근거가 **생성기 출력**이어야 시연이다 —
  // 지어낸 변주면 광고다. 낱말은 무대 다섯 안에서 고른다(화면 정합).
  assert.ok(DEMO_TALK_MORE.length >= 2, '다양함을 보여주려면 둘은 있어야 한다');
  for (const m of DEMO_TALK_MORE) {
    assert.ok(DEMO_STAGE_WORDS.some((w) => w.word === m.word), `무대에 없는 낱말의 질문: ${m.word}`);
    assert.notEqual(m.word, DEMO_WORD.word, '주인공 낱말 질문은 DEMO_TALK가 원본이다 — 중복 금지');
    const entry = allWordEntries().find((w) => w.word === m.word);
    assert.ok(entry, `사전에 없는 낱말: ${m.word}`);
    const prompt = promptForWord({ word: entry!.word, pos: entry!.pos });
    assert.equal(
      talkQuestionFor(prompt, '', { word: entry!.word, pos: entry!.pos }),
      m.question,
      `질문 생성기가 바뀌었다 — 랜딩 추가 질문(${m.word})도 함께 갱신할 것`,
    );
  }
});

test('비트 장 이름이 부록 여정의 이름과 같다', () => {
  for (const beat of DEMO_BEATS) {
    const slot = APPENDIX_SLOTS.find((s) => s.index === beat.slot);
    assert.ok(slot, `부록에 없는 슬롯: ${beat.slot}`);
    assert.equal(slot!.title, beat.title, `장 이름이 부록과 다르다(슬롯 ${beat.slot})`);
  }
});

/** 🔴 4장 축소(2026-08-06) 후로 랜딩은 부록의 **전부**를 보여준다 — 고르지 않으므로 빠뜨릴 수 없다. */
test('비트가 부록 네 장을 빠짐없이 보여준다', () => {
  assert.deepEqual(DEMO_BEATS.map((b) => b.slot), APPENDIX_SLOTS.map((s) => s.index));
  assert.equal(DEMO_BEATS.length, APPENDIX_SLOTS.length);
});

test('비트 안내문이 실제 화면 문자열이다', () => {
  const listen = readFileSync(LISTEN_AND_FIND, 'utf8');
  const stack = readFileSync(SYLLABLE_STACK, 'utf8');
  const sources: Record<number, string> = { 1: listen, 2: listen, 3: stack };
  for (const beat of DEMO_BEATS) {
    // 안내문이 없는 장(슬롯 1·2·3 — 제품에서 폐지됨 2026-08-14)은 대조할 것이 없다.
    // 질문하기 장의 안내문은 TALK_PROMPTS label이라 위 테스트가 이미 대조했다.
    if (!beat.cue || !(beat.slot in sources)) continue;
    assert.ok(
      sources[beat.slot]?.includes(`"${beat.cue}"`),
      `화면에 없는 안내문(슬롯 ${beat.slot}): "${beat.cue}" — 지어낸 문장이면 시연이 아니라 광고다`,
    );
  }
});

test('책 문장의 쪽수가 그 산문의 실제 쪽이다', () => {
  // 캡션이 "내 책 {page}쪽"이라 쪽수가 틀리면 랜딩이 없는 쪽을 가리킨다.
  // 산문 파일은 페이지 주석(`/* pN */`)으로 쪽을 표시한다 — 그 문장 앞의 가장 가까운 표시를 읽는다.
  const sentence = `${DEMO_QUOTE.before}${DEMO_QUOTE.word}${DEMO_QUOTE.after}`;
  const prose = readFileSync(BOOK_PROSE, 'utf8');
  const at = prose.indexOf(sentence);
  assert.ok(at > 0, '산문에서 문장을 못 찾았다');
  const marks = [...prose.slice(0, at).matchAll(/\/\*\s*p(\d+)\s*\*\//g)];
  assert.ok(marks.length > 0, '문장 앞에 쪽 표시가 없다');
  assert.equal(Number(marks[marks.length - 1][1]), DEMO_QUOTE.page, '캡션 쪽수가 산문의 쪽과 다르다');
});

/**
 * 🔴 이 테스트가 이 파일에서 가장 중요하다 — **이미 한 번 일어난 사고**를 막는다.
 *
 * 부록 낱말은 본문에서 추출하는 게 아니라 테마·배경·분기로 고른다(`selectAppendixWords`).
 * 그래서 "책에 나온 낱말"류는 허위 표시이고, 결제 시트에서 2026-08-05에 제거됐다(F3).
 * 그런데 그 금지어 목록이 `checkoutProduct.test.ts` **안에만** 있어서 결제 시트 밖에서는
 * 아무도 볼 수 없었고, 하루 뒤 이 랜딩 섹션이 같은 문구를 첫 화면에 다시 심었다(검수에서 잡힘).
 *
 * 목록은 이제 `checkoutProduct.ts`가 원본이고, 여기서는 **렌더되는 문자열**을 그 목록으로 잰다.
 * 소스를 통째로 읽지 않고 화면에 나가는 리터럴만 재는 이유: 주석에는 금지어가 나와야 한다
 * (왜 금지인지 설명해야 하므로). 잴 대상은 사람이 읽는 문장이지 설명이 아니다.
 */
test('랜딩에 나가는 부록 문구가 낱말 출처를 거짓으로 말하지 않는다', () => {
  const rendered = [
    ...DEMO_BEATS.flatMap((b) => (b.cue ? [b.cue] : [])),
    DEMO_TALK.question,
    ...DEMO_TALK_MORE.map((m) => m.question),
    DEMO_WORD.gloss,
    DEMO_WORD_MIXED.gloss,
    // 컴포넌트/섹션이 직접 쓰는 액자 문구 — 데이터가 아니라 JSX 리터럴이라 따로 훑는다.
    ...literalsIn(resolve(ROOT, 'src/components/AppendixDemo.tsx')),
    ...literalsIn(resolve(ROOT, 'src/pages/HomePage.tsx')),
  ];
  for (const s of rendered) {
    for (const banned of APPENDIX_WORD_BANNED_PHRASES) {
      assert.ok(
        !s.includes(banned),
        `부록 문구 "${banned}"는 허위 — 낱말은 본문 추출이 아니라 테마·배경 기반 선택이다. 걸린 문장: "${s}"`,
      );
    }
  }
});

test('시연 문자열에 이모지가 없다 (DESIGN.md §9)', () => {
  const emoji = /\p{Extended_Pictographic}/u;
  const strings = [
    DEMO_WORD.word,
    DEMO_WORD.gloss,
    DEMO_TALK.label,
    DEMO_TALK.question,
    ...DEMO_TALK_MORE.flatMap((m) => [m.word, m.question]),
    ...DEMO_CHOICES.map((c) => c.word),
    ...DEMO_STAGE_WORDS.map((c) => c.word),
    ...DEMO_BEATS.flatMap((b) => (b.cue ? [b.title, b.cue] : [b.title])),
    DEMO_WORD_MIXED.word,
    DEMO_WORD_MIXED.gloss,
    ...DEMO_CHOICES_MIXED.map((c) => c.word),
    ...DEMO_STAGE_WORDS_MIXED.map((c) => c.word),
  ];
  for (const s of strings) assert.ok(!emoji.test(s), `이모지가 들어 있다: "${s}"`);
});
