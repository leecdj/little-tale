import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import type { WordEntry } from './appendix/appendixTypes.ts';
import { EN_DISTINCTIVE, EN_UNIVERSAL } from './appendix/wordDictionaryEn.ts';
import { APPENDIX_SLOTS_EN } from './appendix/appendixJourney.ts';
import { promptForWordEn, talkQuestionForEn } from './appendix/parentTalkEn.ts';
import { buildRhymeRound } from './appendix/rhymeCollect.ts';
import { DEMO_BEATS } from './appendixDemoBeats.ts';
import {
  DEMO_BEATS_EN,
  DEMO_CHOICES_EN,
  DEMO_QUOTE_CAPTION_EN,
  DEMO_QUOTE_EN,
  DEMO_RHYME_CUE_EN,
  DEMO_RHYME_EN,
  DEMO_STAGE_WORDS_EN,
  DEMO_TALK_EN,
  DEMO_TALK_MORE_EN,
  DEMO_WORD_EN,
} from './appendixDemoBeats.en.ts';

/**
 * 랜딩 낱말놀이 시연 **영어판**이 조용히 낡는 것을 막는 계약 테스트.
 * 한국어판(`appendixDemoBeats.test.ts`)과 같은 계약이고, 원본만 영어 쪽을 본다.
 *
 * ⚠️ 프록시가 아니라 계약이다 — 깨지면 "랜딩의 영어 시연이 거짓말 중"이라는 뜻이다.
 */

const ROOT = resolve(import.meta.dirname, '../..');
const ART_DIR = resolve(ROOT, 'public/assets/appendix');
const BOOK_PROSE_EN = resolve(ROOT, 'supabase/functions/_shared/prompts/companionBookProse.en.ts');
const RHYME_COLLECT = resolve(ROOT, 'src/components/appendix/RhymeCollect.tsx');
const LISTEN_AND_FIND = resolve(ROOT, 'src/components/appendix/ListenAndFind.tsx');

const allEn = (): WordEntry[] => [...Object.values(EN_DISTINCTIVE).flat(), ...EN_UNIVERSAL];
const entryFor = (id: string) => allEn().find((w) => w.id === id);

test('주인공 낱말이 영어 사전에 그대로 있다 (낱말·뜻)', () => {
  const entry = entryFor(DEMO_WORD_EN.id);
  assert.ok(entry, `영어 사전에 없는 id: ${DEMO_WORD_EN.id}`);
  assert.equal(entry!.word, DEMO_WORD_EN.word);
  assert.equal(entry!.gloss, DEMO_WORD_EN.gloss, '뜻풀이가 사전과 다르다 — 시연이 아닌 창작이 된다');
});

test('보기 3장이 전부 사전에 실재하고 그림이 있다', () => {
  assert.equal(DEMO_CHOICES_EN.length, 3, '실제 활동의 보기 수(CHOICE_COUNT)와 같아야 한다');
  for (const c of DEMO_CHOICES_EN) {
    const entry = entryFor(c.id);
    assert.ok(entry, `영어 사전에 없는 보기 id: ${c.id}`);
    assert.equal(entry!.word, c.word, `보기 낱말이 사전과 다르다: ${c.id}`);
    assert.ok(existsSync(resolve(ART_DIR, `${c.id}.webp`)), `보기 그림 없음: ${c.id}.webp`);
  }
  assert.ok(
    DEMO_CHOICES_EN.some((c) => c.id === DEMO_WORD_EN.id),
    '보기 셋에 정답이 없다',
  );
});

test('무대 낱말이 다섯이고 전부 사전·그림이 실재한다', () => {
  assert.equal(DEMO_STAGE_WORDS_EN.length, 5);
  assert.ok(DEMO_STAGE_WORDS_EN.some((w) => w.id === DEMO_WORD_EN.id), '주인공 낱말이 무대에 없다');
  assert.equal(new Set(DEMO_STAGE_WORDS_EN.map((w) => w.id)).size, 5, '무대 낱말이 중복된다');
  for (const w of DEMO_STAGE_WORDS_EN) {
    const entry = entryFor(w.id);
    assert.ok(entry, `영어 사전에 없는 무대 낱말 id: ${w.id}`);
    assert.equal(entry!.word, w.word, `무대 낱말이 사전과 다르다: ${w.id}`);
    assert.ok(existsSync(resolve(ART_DIR, `${w.id}.webp`)), `무대 낱말 그림 없음: ${w.id}.webp`);
  }
});

/**
 * 🔴 이 테스트가 영어판의 **존재 이유**다.
 * 한국어 주인공(`폭신한`)의 영어 사전 값은 `fluffy`인데 영어 산문 1쪽은 `Soft leaves…`라
 * 그 낱말이 문장에 없다. 그래서 영어 주인공을 `path`로 골랐다 — 이 테스트가 그 조건을 지킨다.
 */
test('책 문장이 영어 산문에 그대로 있고, 빈칸이 주인공 낱말이다', () => {
  const sentence = `${DEMO_QUOTE_EN.before}${DEMO_QUOTE_EN.word}${DEMO_QUOTE_EN.after}`;
  const prose = readFileSync(BOOK_PROSE_EN, 'utf8');
  assert.ok(prose.includes(sentence), `영어 산문에 없는 문장: "${sentence}"`);
  assert.equal(DEMO_QUOTE_EN.word, DEMO_WORD_EN.word, '엉뚱한 낱말에 구멍을 팠다');
  assert.ok(
    /[A-Za-z]/.test(DEMO_QUOTE_EN.before + DEMO_QUOTE_EN.after),
    '남는 부분에 글자가 없다 — 낱말이 곧 문장 전체면 빈칸이 안 파인다',
  );
});

test('책 문장 캡션이 실제 화면의 영어 형식이다', () => {
  const src = readFileSync(LISTEN_AND_FIND, 'utf8');
  assert.ok(
    src.includes('`My book, p.${'),
    '실제 화면의 영어 캡션 형식이 바뀌었다 — 시연 캡션도 함께 갱신할 것',
  );
  assert.equal(DEMO_QUOTE_CAPTION_EN, `My book, p.${DEMO_QUOTE_EN.page}`);
});

test('부모 질문이 실제 영어 질문 생성기의 출력과 같다', () => {
  const entry = entryFor(DEMO_WORD_EN.id)!;
  const prompt = promptForWordEn(entry);
  assert.equal(prompt.label, DEMO_TALK_EN.label, '갈래가 바뀌었다 — 랜딩 라벨도 함께 갱신할 것');
  assert.equal(
    talkQuestionForEn(prompt, '', entry),
    DEMO_TALK_EN.question,
    '질문 생성기가 바뀌었다 — 랜딩 문구도 함께 갱신할 것',
  );
});

test('추가 질문 둘이 실제 생성기 출력이고 무대 낱말이다', () => {
  assert.ok(DEMO_TALK_MORE_EN.length >= 2, '다양함을 보여주려면 둘은 있어야 한다');
  for (const m of DEMO_TALK_MORE_EN) {
    assert.ok(DEMO_STAGE_WORDS_EN.some((w) => w.word === m.word), `무대에 없는 낱말의 질문: ${m.word}`);
    assert.notEqual(m.word, DEMO_WORD_EN.word, '주인공 질문은 DEMO_TALK_EN이 원본이다 — 중복 금지');
    const entry = allEn().find((w) => w.word === m.word);
    assert.ok(entry, `영어 사전에 없는 낱말: ${m.word}`);
    assert.equal(
      talkQuestionForEn(promptForWordEn(entry!), '', entry!),
      m.question,
      `질문 생성기가 바뀌었다 — 랜딩 추가 질문(${m.word})도 함께 갱신할 것`,
    );
  }
});

/** 세 갈래가 한 화면에 다 서는가 — 한국어판과 같은 조건(품사가 갈래를 정한다). */
test('무대 다섯이 fetch·act·share 세 갈래를 전부 세운다', () => {
  const kinds = new Set(
    DEMO_STAGE_WORDS_EN.map((w) => promptForWordEn(entryFor(w.id)!).kind),
  );
  for (const k of ['fetch', 'act', 'share']) {
    assert.ok(kinds.has(k as never), `무대에 ${k} 갈래가 없다 — 질문이 한 틀로만 보인다`);
  }
});

test('운 판이 실제 rhymeCollect 생성기의 출력과 같다', () => {
  const five = DEMO_STAGE_WORDS_EN.map((w) => entryFor(w.id)!);
  const set = { distinctive: five.slice(0, 3), universal: five.slice(3), all: five };
  const round = buildRhymeRound(set, '/3', 0);
  assert.ok(round, '운 판이 안 선다 — 무대 다섯에 운 가족이 있는 낱말이 없다');
  assert.equal(round!.anchor.word, DEMO_RHYME_EN.anchor, '오늘의 소리가 바뀌었다');
  assert.equal(round!.rime, DEMO_RHYME_EN.rime);
  assert.deepEqual([...round!.answer], [...DEMO_RHYME_EN.answer], '모을 낱말이 바뀌었다');
  assert.deepEqual([...round!.board], [...DEMO_RHYME_EN.board], '판 배치가 바뀌었다 — 결정론 섞기 결과');
});

test('운 판 안내문이 실제 화면 문자열이다 (지어낸 문장이면 광고다)', () => {
  const src = readFileSync(RHYME_COLLECT, 'utf8');
  assert.ok(
    src.includes(DEMO_RHYME_CUE_EN),
    `화면에 없는 안내문: "${DEMO_RHYME_CUE_EN}"`,
  );
});

test('비트 장 이름이 영어 부록 여정의 이름과 같다', () => {
  for (const beat of DEMO_BEATS_EN) {
    const slot = APPENDIX_SLOTS_EN.find((s) => s.index === beat.slot);
    assert.ok(slot, `영어 부록에 없는 슬롯: ${beat.slot}`);
    assert.equal(slot!.title, beat.title, `장 이름이 부록과 다르다(슬롯 ${beat.slot})`);
  }
});

test('비트가 영어 부록 네 장을 빠짐없이 보여준다', () => {
  assert.deepEqual(DEMO_BEATS_EN.map((b) => b.slot), APPENDIX_SLOTS_EN.map((s) => s.index));
});

/**
 * 🔴 `AppendixDemo`가 기대는 **불변식**이다.
 * 재생 타이머(`% DEMO_BEATS.length`)와 마지막 장 판정(`LAST.beat`)이 한국어 배열 길이를
 * 기준으로 잡혀 있어서, 두 언어의 장수가 갈리면 영어에서 장이 건너뛰거나 마지막 장이
 * 짧아진다. 장수를 바꿀 일이 생기면 **여기가 먼저 붉어져야 한다.**
 */
test('두 언어의 장수가 같다 (재생 타이머가 이 값에 기댄다)', () => {
  assert.equal(
    DEMO_BEATS_EN.length,
    DEMO_BEATS.length,
    '한국어와 영어의 장수가 다르다 — AppendixDemo의 재생 타이머를 함께 고칠 것',
  );
});

/** 3장만 놀이가 갈린다 — 그 갈림이 이 시연에서 영어가 존재하는 이유다. */
test('3장만 한국어와 이름이 다르고 나머지 셋은 같은 일을 한다', () => {
  const differing = DEMO_BEATS_EN.filter((b, i) => b.title !== DEMO_BEATS[i].title);
  assert.equal(differing.length, 4, '이름은 네 장 모두 그 언어의 말이다');
  const koStack = DEMO_BEATS.find((b) => b.slot === 3)!;
  const enRhyme = DEMO_BEATS_EN.find((b) => b.slot === 3)!;
  assert.equal(koStack.title, '글자 쌓기');
  assert.equal(enRhyme.title, 'Same sound');
});

/** 영어 사전은 음절이 비어 있다 — 글자 쌓기가 영어에서 성립하지 않는 구조적 이유. */
test('영어 무대 낱말에는 음절이 없다 (그래서 3장이 운 놀이다)', () => {
  for (const w of DEMO_STAGE_WORDS_EN) {
    assert.equal(
      entryFor(w.id)!.syllables.length,
      0,
      `${w.word}에 음절이 생겼다 — 3장 선택(운 vs 글자 쌓기)을 다시 판단할 것`,
    );
  }
});
