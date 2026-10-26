import test from 'node:test';
import assert from 'node:assert/strict';
import { QUEST_HANDOFF_KEY, QUEST_HANDOFF_TTL_MS, saveQuestHandoff, takeQuestHandoff } from './questHandoff.ts';

const mem = () => { const m = new Map<string, string>(); return { m, s: { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); }, removeItem: (k: string) => { m.delete(k); } } }; };

test('결과 → 랜딩: 이름과 출처를 넘기고, 꺼내면 지운다', () => {
  const { m, s } = mem();
  saveQuestHandoff(s, { name: '  서아 ', from: 'creport' }, 1000);
  assert.deepEqual(takeQuestHandoff(s, 2000), { name: '서아', from: 'creport', theme: undefined, mode: 'quick' });
  assert.equal(m.has(QUEST_HANDOFF_KEY), false);
  assert.equal(takeQuestHandoff(s, 2000), null, '두 번째 방문은 시트를 열지 않는다');
});

test('[E2-A] 주제·방법을 넘긴다 — 모르는 주제는 버리고, 방법 기본은 1분', () => {
  const { m, s } = mem();
  saveQuestHandoff(s, { name: '민준', from: 'creport', theme: 'family', mode: 'together' }, 0);
  assert.deepEqual(takeQuestHandoff(s, 0), { name: '민준', from: 'creport', theme: 'family', mode: 'together' });
  m.set(QUEST_HANDOFF_KEY, JSON.stringify({ name: '', from: 'ptest', theme: 'evil', mode: 'x', at: 0 }));
  assert.deepEqual(takeQuestHandoff(s, 0), { name: '', from: 'ptest', theme: undefined, mode: 'quick' });
});

test('15분이 지나면 버린다 · 손상·모르는 출처는 null', () => {
  const { m, s } = mem();
  saveQuestHandoff(s, { name: '', from: 'ptest' }, 0);
  assert.equal(takeQuestHandoff(s, QUEST_HANDOFF_TTL_MS + 1), null);
  m.set(QUEST_HANDOFF_KEY, '{broken'); assert.equal(takeQuestHandoff(s, 0), null);
  m.set(QUEST_HANDOFF_KEY, JSON.stringify({ name: 'x', from: 'evil', at: 0 })); assert.equal(takeQuestHandoff(s, 0), null);
});

test('이름은 제어문자를 지우고 12자로 자른다', () => {
  const { s } = mem();
  saveQuestHandoff(s, { name: '가\u0000나다라마바사아자차카타파하', from: 'creport' }, 0);
  assert.equal(takeQuestHandoff(s, 0)?.name, '가나다라마바사아자차카타');
});

import { readFileSync } from 'node:fs';
test('🔴 배선 — 두 결과 화면이 표식을 세우고, 랜딩이 꺼내 ★1을 연다(producer ↔ consumer)', () => {
  const CR = readFileSync('src/pages/ChildReport.tsx', 'utf8');
  const PT = readFileSync('src/pages/ParentingTest.tsx', 'utf8');
  const QH = readFileSync('src/pages/QuestHome.tsx', 'utf8');
  assert.ok(CR.includes("saveQuestHandoff(sessionStorage, { name: childName, from: 'creport', theme: report.grow.theme, mode }"));
  /* [2026-10-22 v2 D6-A] 양육 결과도 아이 이름(선택 · 기질에서 넣은 이름 미리 채움)을 싣는다. */
  assert.ok(PT.includes("saveQuestHandoff(sessionStorage, { name: n, from: 'ptest', mode, theme: result?.report.book.theme }"), '[PR2 #7] 양육 결과도 주제·이름을 싣는다');
  assert.ok(QH.includes('takeQuestHandoff(sessionStorage, Date.now())') && QH.includes('setPreMode(h.mode'), '랜딩이 표식을 안 꺼낸다 — orphan');
});

test('[2026-10-26 리포트→랜딩 회신 A·B] 리포트에서 온 손님만 — 띠를 보이고 «방법» 단계를 건너뛴다 · 랜딩에서 들어오면 표식을 지운다', () => {
  const QH = readFileSync('src/pages/QuestHome.tsx', 'utf8');
  assert.ok(QH.includes("if (h.theme) setFromReport(h.from === 'ptest' ? 'ptest' : 'creport');"), '리포트 표식을 세우지 않는다');
  assert.ok(QH.includes('if (fromReport && preMode) { pickMode(preMode); return; }'), '리포트에서 고른 방법으로 바로 시작하지 않는다(«어떻게 만들까요?»를 또 묻는다)');
  assert.ok(QH.includes('c.fromReport(fromReport, name.trim(), themeName(theme))'), '리포트 띠가 없다');
  /* 랜딩 버튼·#create 로 다시 열면 리포트 표식이 남아 있으면 안 된다(띠·건너뛰기가 엉뚱한 손님에게 붙는다). */
  /* + 주제를 직접 고르면(pickTheme) 지운다 — 뒤로 가 다른 주제를 고르면 리포트가 골라 준 동화가 아니다(검수 경고). */
  assert.equal((QH.match(/setFromReport\(null\)/g) ?? []).length, 4, '랜딩 진입 세 곳 + 주제 직접 고르기 중 표식을 안 지우는 곳이 있다');
});
