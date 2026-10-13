/**
 * metricSheet.ts — 지표 사전(`metricDefs.ts`)을 표 모양으로 편다. **순수**.
 * 엑셀(`scripts/export_metrics_xlsx.ts` → docs/metrics/admin-metrics.xlsx)과 관리자 «지표 사전» 탭이 **같은 줄**을 읽는다.
 * [2026-10-13 편집장 «어드민 데이터를 다 긁어 중복을 보고, 엑셀에 지표를 정해 DB처럼 연동»]
 * 원본은 코드의 사전 하나 — 엑셀·화면은 거기서 만들어진다(엑셀을 고쳐도 화면은 안 바뀐다. 바꿀 땐 사전을 고치고 다시 뽑는다).
 */
import { METRICS, METRIC_SOURCE, METRIC_SCREENS, METRIC_CONFLICTS, HOME_TAB_LABEL, type MetricId } from './metricDefs.ts';

export const DICT_HEADER = ['ID', '이름', '업계 용어', '뜻', '계산식', '단위', '어디서 오나', '원본 화면', '쓰는 화면'] as const;

export function dictRows(): string[][] {
  return (Object.keys(METRICS) as MetricId[]).map((id) => {
    const m = METRICS[id] as { label: string; term?: string; help: string; formula: string; unit: string; home: keyof typeof HOME_TAB_LABEL };
    return [id, m.label, m.term ?? '', m.help, m.formula, m.unit, METRIC_SOURCE[id], HOME_TAB_LABEL[m.home], METRIC_SCREENS[id].join('\n')];
  });
}

export const SCREEN_HEADER = ['화면 · 칸', '지표', 'ID'] as const;
export function screenRows(): string[][] {
  const out: string[][] = [];
  for (const id of Object.keys(METRICS) as MetricId[]) for (const sc of METRIC_SCREENS[id]) out.push([sc, METRICS[id].label, id]);
  return out.sort((a, b) => a[0].localeCompare(b[0], 'ko'));
}

export const CONFLICT_HEADER = ['무엇', '전', '지금'] as const;
export const conflictRows = (): string[][] => METRIC_CONFLICTS.map((c) => [c.what, c.before, c.now]);

/** 사전 전체의 규칙 — 엑셀 첫 시트·화면 맨 위. */
export const METRIC_RULES: readonly string[] = [
  '세는 단위: «명» = 한 브라우저 창 1번 · «건» = 결제 기록 1건 · «번» = 메타 노출·클릭 · «원» · «%».',
  '방문 = 첫 화면을 연 창 − 메타 검토 접속. 광고별 방문은 안 나간 광고 0, 링크 클릭이 오면 그 수를 넘지 않게.',
  '퍼널의 큰 %는 늘 «광고 방문 대비». 앞 단계 대비는 작은 글씨로만.',
  '결제·매출 전체는 결제 원장 하나. 광고별 결제만 꼬리표가 붙은 퍼널 카운터.',
  '«만들기 시작» = ★1 주제 고름. ★3에서 1분·15분 고른 것은 «1분·15분 고름».',
  '측정 시작 = 10/13 리셋(SQL 20261013200000을 돌린 시각). 그 전 숫자는 보관 표로 옮겼다 — 화면엔 리셋 뒤 숫자만.',
  '«광고» 탭 = 지금 광고만(꼬리표 t8 이상 또는 켜짐). 새 광고는 꼬리표 숫자를 올려 건다(t9a…).',
];

/** 엑셀이 여는 CSV(UTF-8 BOM) — 관리자 «엑셀로 받기». */
export function toCsv(header: readonly string[], rows: readonly string[][]): string {
  const esc = (v: string) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
  return '﻿' + [header, ...rows].map((r) => r.map(esc).join(',')).join('\r\n');
}
