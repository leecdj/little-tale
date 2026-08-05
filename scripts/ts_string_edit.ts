/**
 * ts_string_edit.ts — TypeScript 소스의 **문자열 리터럴만** 위치를 특정해 바꾸는 공용 유틸.
 *
 * 왜 정규식이 아닌가: 저작 테이블은 같은 문장이 여러 번 나오고, 따옴표·백틱·이스케이프가 섞여 있다.
 * 정규식 치환은 조용히 엉뚱한 곳을 고친다. AST로 노드를 특정하면 "못 찾으면 throw"(fail-closed)다.
 *
 * 쓰는 곳 (둘 다 companionPalette.ts를 고치므로 구현이 두 벌이면 가정이 갈린다):
 *   - scripts/apply_workbook.ts        — 챗 워크북 → PALETTES_V2
 *   - scripts/apply_book_workbook.ts   — 책 워크북 → PALETTES_V2(제목) · TEASERS · CRISIS
 */
import ts from "typescript";

/** 팩토리 호출 인자 위치 맵 — `g("…", …)` 처럼 값이 함수 인자에 들어 있는 경우. */
export type FactoryArgs = Record<string, Record<string, number>>;

/** 파일 최상위의 `const <name> = { … }` 객체 리터럴. as/satisfies 래핑을 벗긴다. */
export function findConstObject(sf: ts.SourceFile, name: string): ts.ObjectLiteralExpression {
  let found: ts.ObjectLiteralExpression | undefined;
  const visit = (n: ts.Node) => {
    if (found) return;
    if (ts.isVariableDeclaration(n) && n.name.getText(sf) === name && n.initializer) {
      let init: ts.Expression = n.initializer;
      if (ts.isAsExpression(init) || ts.isSatisfiesExpression(init)) init = init.expression;
      if (ts.isObjectLiteralExpression(init)) found = init;
    }
    ts.forEachChild(n, visit);
  };
  ts.forEachChild(sf, visit);
  if (!found) throw new Error(`${name} 객체 리터럴을 찾지 못했다`);
  return found;
}

/** `adventure.episodes[0].senseChat` → 그 값을 담은 문자열 리터럴 노드. */
export function resolveStringNode(
  sf: ts.SourceFile,
  root: ts.ObjectLiteralExpression,
  ref: string,
  factoryArgs: FactoryArgs = {},
): ts.StringLiteralLike {
  const segs = ref.split(/\.|\[(\d+)\]/).filter((s) => s !== undefined && s !== "");
  // `[…] as const` · `(…)` 래핑을 벗긴다 — 저작 테이블은 as const가 흔하다.
  const unwrap = (n: ts.Node): ts.Node => {
    while (ts.isAsExpression(n) || ts.isSatisfiesExpression(n) || ts.isParenthesizedExpression(n)) n = n.expression;
    return n;
  };

  let cur: ts.Node = unwrap(root);
  for (const seg of segs) {
    let next: ts.Node | undefined;

    if (ts.isObjectLiteralExpression(cur)) {
      for (const prop of cur.properties) {
        if (!ts.isPropertyAssignment(prop)) continue;
        const name = ts.isIdentifier(prop.name) || ts.isStringLiteral(prop.name) ? prop.name.text : undefined;
        if (name === seg) { next = prop.initializer; break; }
      }
    } else if (ts.isArrayLiteralExpression(cur)) {
      const idx = Number(seg);
      if (!Number.isNaN(idx)) next = cur.elements[idx];
    } else if (ts.isCallExpression(cur)) {
      const fn = cur.expression.getText(sf);
      const argIdx = factoryArgs[fn]?.[seg];
      if (argIdx === undefined) {
        throw new Error(`${ref}: 팩토리 ${fn}() 의 '${seg}' 인자 위치를 모른다 (FACTORY_ARGS 갱신 필요)`);
      }
      next = cur.arguments[argIdx];
    }

    if (!next) throw new Error(`${ref}: '${seg}' 지점에서 경로가 끊겼다`);
    cur = unwrap(next);
  }
  if (!ts.isStringLiteral(cur) && !ts.isNoSubstitutionTemplateLiteral(cur)) {
    throw new Error(`${ref}: 단순 문자열 리터럴이 아니다(${ts.SyntaxKind[cur.kind]}) — 여기서는 자동 수정 불가`);
  }
  return cur as ts.StringLiteralLike;
}

/**
 * TS 소스에 넣을 문자열 리터럴 — **원본 따옴표를 그대로 쓴다**.
 *
 * 저작 테이블마다 인용 습관이 다르다(companionPalette는 `"`, previewTeaserProse는 `'`).
 * 항상 `"`로 쓰면 한 줄만 고쳐도 따옴표까지 바뀌어 diff가 커지고 리포의 문체가 섞인다.
 */
export function literalFor(node: ts.StringLiteralLike, value: string): string {
  const body = value
    .replace(/\\/g, "\\\\")
    .replace(/\n/g, "\\n")
    .replace(/\r/g, "");
  if (ts.isNoSubstitutionTemplateLiteral(node)) return "`" + body.replace(/`/g, "\\`").replace(/\$\{/g, "\\${") + "`";
  // 원본 첫 글자가 따옴표 종류다. 파스된 노드가 아니면(테스트 등) 큰따옴표로 떨어진다.
  const quote = (() => {
    try { return node.getText()[0] === "'" ? "'" : '"'; } catch { return '"'; }
  })();
  const escaped = quote === "'" ? body.replace(/'/g, "\\'") : body.replace(/"/g, '\\"');
  return quote + escaped + quote;
}

export type Splice = { start: number; end: number; text: string };

/** 뒤에서부터 적용 — 앞을 먼저 바꾸면 뒤 노드의 offset이 밀린다. */
export function applySplices(src: string, splices: Splice[]): string {
  let out = src;
  for (const s of [...splices].sort((a, b) => b.start - a.start)) {
    out = out.slice(0, s.start) + s.text + out.slice(s.end);
  }
  return out;
}
