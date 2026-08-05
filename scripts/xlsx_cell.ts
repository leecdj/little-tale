/**
 * xlsx_cell.ts — 엑셀 셀 값을 텍스트로 읽는 한 곳.
 *
 * 셀 값은 문자열만이 아니다. 이 처리를 빠뜨리면 수식 칸이 "[object Object]"로 읽혀
 * **전 칸이 수정된 것처럼** 보인다(챗 워크북에서 실제로 겪은 모양).
 */
import type ExcelJS from "exceljs";

/**
 * 셀의 텍스트.
 *  - 자동연결 칸 = `{ formula, result }` → **대표칸이 진실**이므로 편집분으로 세지 않는다(null 반환).
 *  - 서식 붙여넣기 = `{ richText: [...] }` → 조각을 이어 붙인다.
 */
export function cellText(v: ExcelJS.CellValue): string | null {
  if (v === null || v === undefined) return "";
  if (typeof v === "string") return v;
  if (typeof v === "object") {
    if ("formula" in v || "sharedFormula" in v) return null;   // 자동연결 — 대표칸이 담당
    if ("richText" in v) return (v.richText as Array<{ text: string }>).map((t) => t.text).join("");
    if ("text" in v) return String((v as { text: unknown }).text);
  }
  return String(v);
}
