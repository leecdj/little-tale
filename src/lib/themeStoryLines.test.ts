import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { STORY_THEMES } from './storyThemes.ts';
import { THEME_MOMENT, THEME_SHORT, THEME_STORY_LINE, THEME_STORY_SHORT } from './themeStoryLines.ts';

/**
 * [2026-10-22 견본 3] 테마 한 줄 세 벌(순간 · 이야기 · 이름)이 6테마와 한 칸도 어긋나지 않는다 —
 * 랜딩 «순간» 카드와 두 리포트 «오늘 밤» 칸이 같은 원본을 쓴다(한 사실 = 한 곳).
 */
test('순간·이야기·이름이 STORY_THEMES 여섯과 정확히 짝이 맞는다', () => {
  const themes = STORY_THEMES.map((t) => t.value).sort();
  for (const m of [THEME_MOMENT, THEME_STORY_LINE, THEME_STORY_SHORT, THEME_SHORT]) assert.deepEqual(Object.keys(m).sort(), themes);
  for (const t of STORY_THEMES) assert.equal(THEME_SHORT[t.value as keyof typeof THEME_SHORT], t.label, `${t.value} 짧은 이름 ≠ STORY_THEMES.label`);
});

test('🔴 문안 계약 — « »·괄호 인용 없음 · 탓하는 «자꾸» 없음 · 순간과 이야기가 같은 말을 되풀이하지 않는다', () => {
  for (const [k, moment] of Object.entries(THEME_MOMENT)) {
    const story = THEME_STORY_LINE[k as keyof typeof THEME_STORY_LINE];
    for (const s of [moment, story]) assert.ok(!/[«»「」『』]/.test(s), `${k}: ${s}`);
    assert.ok(!moment.includes('자꾸'), `${k} 순간이 아이를 탓한다`);
    const short = THEME_STORY_SHORT[k as keyof typeof THEME_STORY_SHORT];
    for (const line of [story, short]) assert.ok(!line.startsWith(THEME_SHORT[k as keyof typeof THEME_SHORT]), `${k} 이야기 줄이 테마 이름으로 시작한다(편집장 «모험 이야기 없애고»): ${line}`);
    assert.ok(short.length <= 30, `${k} ★1 타일 줄이 길다(${short.length}자 — 폰 2열 두 줄 안): ${short}`);
  }
});

test('랜딩 배선 — 한국어 기본 판은 순간 카드·책장, 영어 판은 옛 6주제 칸', () => {
  const page = readFileSync('src/pages/QuestHome.tsx', 'utf8');
  assert.ok(page.includes("directLp && lang === 'ko'") && page.includes('THEME_MOMENT[v]') && page.includes('THEME_STORY_LINE[v]'), '순간 카드가 원본을 안 읽는다');
  assert.ok(page.includes("directLp && lang !== 'ko'") && page.includes('D.themesTitle'), '영어 판 6주제 칸이 사라졌다');
  assert.ok(page.includes("cn('qh-books', shelfLp && 'qh-shelf')"), '책장 틀이 없다');
  assert.ok(page.includes('openThemeQuest(t.value)'), '카드를 눌러도 그 주제로 시작하지 않는다');
});
