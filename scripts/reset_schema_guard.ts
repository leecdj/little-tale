/**
 * reset_schema_guard.ts — 리셋 스크립트가 **낡았는지 DB에게 묻는** 부분의 순수 로직.
 *
 * 왜 별도 파일인가: `reset_all_user_data.ts`는 최상위에서 `.env`를 읽고 실제 삭제까지
 * 수행하는 스크립트라, 테스트가 그걸 import하면 스크립트가 돌아버린다. 되돌릴 수 없는
 * 삭제를 하는 파일은 **구조를 흔들지 않는 것**이 안전하므로, 판정 로직만 여기로 뺀다.
 *
 * 왜 이 가드가 생겼나 (2026-08-05): `emotion_journals`가 삭제 목록에 없어 **유일하게
 * 살아남는 테이블**이었다. 한 줄 추가로 그 건은 닫히지만 원인은 오타가 아니라
 * "테이블이 늘어도 아무도 안 알려준다"는 구조다. 목록을 손으로 관리하는 한 같은 누락이
 * 반복되므로, 사람의 기억이 아니라 대조로 막는다.
 */

/** PostgREST OpenAPI 스펙에서 우리가 관심 있는 부분만. */
export interface OpenApiSpec {
  paths?: Record<string, unknown>;
}

/**
 * PostgREST가 노출하는 **테이블/뷰 이름** 전수.
 *
 * `paths`에는 세 종류가 섞여 온다:
 *   `/`          루트(스펙 자신)      → 뺀다
 *   `/rpc/이름`   DB 함수              → 뺀다 (지울 대상이 아니다)
 *   `/이름`       테이블 또는 뷰       → 이것만 남긴다
 *
 * 스펙을 못 읽으면 null. **빈 배열과 구분해야 한다** — 빈 배열은 "테이블이 없다"이고
 * null은 "확인 못 했다"라서, 둘을 섞으면 조회 실패가 "전부 알고 있다"로 둔갑한다.
 */
export function tablesFromOpenApi(spec: OpenApiSpec | null | undefined): string[] | null {
  if (!spec || !spec.paths || typeof spec.paths !== "object") return null;
  return Object.keys(spec.paths)
    .filter((p) => p.startsWith("/") && p !== "/" && !p.startsWith("/rpc/"))
    .map((p) => p.slice(1))
    .filter((name) => name.length > 0)
    .sort();
}

/**
 * 우리가 모르는 테이블 = 노출된 것 − (지울 것 ∪ 일부러 남길 것).
 * 빈 배열이면 목록이 최신이다.
 */
export function unknownTables(
  exposed: readonly string[],
  toDelete: readonly string[],
  keep: readonly string[] = [],
): string[] {
  const known = new Set([...toDelete, ...keep]);
  return exposed.filter((t) => !known.has(t));
}
