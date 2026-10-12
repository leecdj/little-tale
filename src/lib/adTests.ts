/**
 * adTests.ts — «테스트 = 광고 하나» 규칙. 순수 모듈(`node --test` 그물 안).
 *
 * [2026-10-13 편집장 «메타 광고 제목에 테스트하는 소재·랜딩을 넣어서(분리하지 말고) — 랜딩 A에 광고 B·C·D,
 *  차트로 한눈에 비교»]
 *
 * 메타 광고 이름 규칙: `L7 · 아이가먼저 · t7a` = 랜딩 버전 · 소재 · 링크 꼬리표(`?src=`).
 * 구분자는 «·», «/», «|», « - » 아무거나. 랜딩이나 소재를 바꾸면 광고를 **복제해 새 이름으로** 건다 —
 * 한 광고의 광고비·결과가 한 조합에만 묶이게(진짜 A/B).
 *
 * 이름에 L이 없는 옛 광고는 `LEGACY_LANDING`(꼬리표 → 버전)으로, 그것도 없으면 «L?»로 둔다.
 */
import type { AdColumn } from './adFunnelCost';

/** 랜딩 버전 목록 — 랜딩을 바꿀 때마다 Claude가 한 줄 더하고 `ad_test_log`에도 적는다. */
export const LANDING_VERSIONS: readonly { id: string; since: string; note: string }[] = [
  { id: 'L6', since: '2026-10-12T21:20:00+09:00', note: '광고 첫 줄을 랜딩 맨 위에 · 17~21시엔 수십 번 바뀜(T6는 이 버전으로 묶음)' },
  { id: 'L7', since: '2026-10-12T23:45:00+09:00', note: '대화 카드 «위로해 준 적 있어?» · 1분 주황 카드 · 데스크탑 가격 칸 버튼' },
  /** 같은 시기 동시에 도는 «메시지 다른 판» — 광고 링크 `?lp=e`(`landingVariant.ts`). */
  { id: 'L7E', since: '2026-10-13T02:00:00+09:00', note: '엄마표 영어 메시지 판(?lp=e) · 1분 책은 영어로' },
];
/** 꼬리표 없는 기본 랜딩 — 광고 이름 예시에 쓴다. */
export const CURRENT_LANDING = 'L7';

/** 이름 규칙 전에 건 광고 — 꼬리표로 랜딩 버전을 정한다. */
const LEGACY_LANDING: Record<string, string> = { t6a: 'L6', t6m: 'L6' };

export interface ParsedAdName { landing: string; creative: string }

export function parseAdName(name: string, src: string | null): ParsedAdName {
  const parts = name.split(/\s*[·|/]\s*|\s+-\s+/).map((p) => p.trim()).filter(Boolean);
  const li = parts.findIndex((p) => /^L\d+[a-z]?$/i.test(p));
  const landing = li >= 0 ? parts[li].toUpperCase() : (src && LEGACY_LANDING[src]) || 'L?';
  const rest = parts.filter((p, i) => i !== li && !(src && p.toLowerCase() === src.toLowerCase()));
  return { landing, creative: rest.join(' · ') || name || src || '이름 없음' };
}

export interface TestCombo extends ParsedAdName { col: AdColumn }

/** 랜딩 버전별로 묶는다 — 버전은 최신 먼저, 버전 안은 광고비 많은 순. */
export function groupByLanding(cols: readonly AdColumn[]): { landing: string; combos: TestCombo[] }[] {
  const map = new Map<string, TestCombo[]>();
  for (const col of cols) {
    if (col.key === '__all') continue;
    const p = parseAdName(col.names[0] ?? col.title, col.src);
    map.set(p.landing, [...(map.get(p.landing) ?? []), { ...p, col }]);
  }
  const num = (l: string) => { const m = /^L(\d+)/.exec(l); return m ? Number(m[1]) : -1; };
  return [...map.entries()]
    .sort((a, b) => num(b[0]) - num(a[0]))
    .map(([landing, combos]) => ({ landing, combos: combos.sort((a, b) => b.col.spend - a.col.spend) }));
}
