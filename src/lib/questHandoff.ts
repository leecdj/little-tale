/**
 * questHandoff — 테스트 결과(아이 기질 리포트 · 양육 테스트) → 랜딩의 **1분 바로 만들기**로 곧장 넘기는 세션 표식.
 *
 * [2026-10-21 리드 마그넷 패널 결정 D1-A] 결과 화면의 책 버튼이 랜딩 첫 화면에 떨어지면 부모는 이름을 다시 치고,
 * 「아이와 함께」만 보고 «나중에»로 미룬다. 그래서 버튼은 표식만 세우고 랜딩으로 가고, 랜딩(`QuestHome`)은 표식을 보면
 * 퀘스트 시트(★1)를 바로 열고 **이름을 채우고 1분 카드를 짚어 둔다**. 아이가 자고 있어도 부모 혼자 끝낼 수 있는 길이다.
 *
 * 🔴 세션에만 둔다 · 서버로 보내지 않는다(퍼널 PII 0 계약). 꺼내면서 지운다 — 다음 방문이 또 시트를 열지 않게.
 * 15분 지나면 버린다 — 결과를 보고 한참 뒤 랜딩에 돌아온 사람에게 시트가 불쑥 열리지 않게.
 */
export const QUEST_HANDOFF_KEY = 'quest_handoff_v1';
export const QUEST_HANDOFF_TTL_MS = 15 * 60 * 1000;
const NAME_MAX = 12;

const THEMES = ['adventure', 'magic', 'friendship', 'family', 'growth', 'nature'] as const;
export type HandoffTheme = (typeof THEMES)[number];

export interface QuestHandoff {
  /** 결과 화면에서 받은 아이 이름(없으면 빈 문자열). */
  name: string;
  from: 'creport' | 'ptest';
  /**
   * [2026-10-21 벤치마크 회신 E2-A] 결과의 «지금 키워 주면 좋은 것»에 맞춘 동화 주제 — 있으면 랜딩이 ★1(주제)을 건너
   * ★2(주인공 · 이름 채움)부터 연다(D7-A와 같은 효과). 없으면 ★1부터.
   */
  theme?: HandoffTheme;
  /** 마지막 «방법» 단계에서 짚어 둘 카드 — 15분 «아이와 직접»(주 버튼) / 1분 «맛보기»(보조). 기본 1분. */
  mode?: 'quick' | 'together';
}

type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

const cleanName = (raw: unknown): string =>
  // eslint-disable-next-line no-control-regex
  typeof raw === 'string' ? raw.replace(/[\u0000-\u001f\u007f]/g, '').replace(/\s+/g, ' ').trim().slice(0, NAME_MAX) : '';

export function saveQuestHandoff(store: Store | null | undefined, h: QuestHandoff, now: number): void {
  try { store?.setItem(QUEST_HANDOFF_KEY, JSON.stringify({ name: cleanName(h.name), from: h.from, theme: h.theme, mode: h.mode, at: now })); } catch { /* 표식 없이도 랜딩은 열린다 */ }
}

/** 꺼내면서 지운다. 손상·만료·모르는 출처면 null. */
export function takeQuestHandoff(store: Store | null | undefined, now: number): QuestHandoff | null {
  let raw: string | null = null;
  try {
    raw = store?.getItem(QUEST_HANDOFF_KEY) ?? null;
    store?.removeItem(QUEST_HANDOFF_KEY);
  } catch { return null; }
  if (!raw) return null;
  try {
    const v = JSON.parse(raw) as { name?: unknown; from?: unknown; at?: unknown; theme?: unknown; mode?: unknown };
    if (v.from !== 'creport' && v.from !== 'ptest') return null;
    if (typeof v.at !== 'number' || now - v.at > QUEST_HANDOFF_TTL_MS || now < v.at) return null;
    const theme = (THEMES as readonly unknown[]).includes(v.theme) ? (v.theme as HandoffTheme) : undefined;
    const mode = v.mode === 'together' ? 'together' : 'quick';
    return { name: cleanName(v.name), from: v.from, theme, mode };
  } catch { return null; }
}
