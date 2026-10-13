/**
 * 지표 사전 → docs/metrics/admin-metrics.xlsx + metrics.json.
 * 사전(`src/lib/metricDefs.ts`)을 고치면: `node scripts/export_metrics_xlsx.ts` — json이 어긋나면 `metricSheet.test.ts`가 막는다.
 */
import ExcelJS from 'exceljs';
import { writeFileSync } from 'node:fs';
import { DICT_HEADER, dictRows, SCREEN_HEADER, screenRows, CONFLICT_HEADER, conflictRows, METRIC_RULES } from '../src/lib/metricSheet.ts';

const wb = new ExcelJS.Workbook();
wb.creator = 'Little Tale admin';
const sheet = (name: string, header: readonly string[], rows: string[][], widths: number[]) => {
  const ws = wb.addWorksheet(name, { views: [{ state: 'frozen', ySplit: 1 }] });
  ws.addRow([...header]).font = { bold: true };
  for (const r of rows) ws.addRow(r);
  ws.columns.forEach((c, i) => { c.width = widths[i] ?? 20; c.alignment = { wrapText: true, vertical: 'top' }; });
  ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: header.length } };
};
sheet('규칙', ['규칙'], METRIC_RULES.map((r) => [r]), [110]);
sheet('지표 사전', DICT_HEADER, dictRows(), [16, 18, 18, 50, 30, 6, 36, 26, 36]);
sheet('화면별 사용', SCREEN_HEADER, screenRows(), [40, 22, 16]);
sheet('겹침·충돌', CONFLICT_HEADER, conflictRows(), [24, 50, 60]);
await wb.xlsx.writeFile('docs/metrics/admin-metrics.xlsx');
writeFileSync('docs/metrics/metrics.json', JSON.stringify({ rules: METRIC_RULES, dict: dictRows(), screens: screenRows(), conflicts: conflictRows() }, null, 2) + '\n');
console.log('ok', dictRows().length, 'metrics');
