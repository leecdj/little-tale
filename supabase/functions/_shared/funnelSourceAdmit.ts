/**
 * funnelSourceAdmit.ts — 목록 밖 유입 꼬리표를 «하루 상한 안에서» 제 이름으로 받는다.
 *
 * [2026-10-09 데이터 정합 감사] 근거는 `clientFunnelStages.ts`의 `unregisteredFunnelSource` 주석.
 * DB 함수 `admit_funnel_source`(마이그레이션 20261009150000)가 «이미 받은 꼬리표이거나, 오늘
 * 새로 받은 꼬리표가 상한 미만»일 때만 true를 준다 — URL로 아무 문자열이나 밀어 넣어도
 * 카운터 키는 하루 몇 개 이상 늘지 않는다.
 *
 * 🔴 계측은 본 흐름을 죽이지 않는다 — 조회가 실패하면 종전처럼 `other`로 접는다.
 */
import { unregisteredFunnelSource } from "./clientFunnelStages.ts";

type RpcClient = {
  rpc: (fn: string, args: Record<string, unknown>) => PromiseLike<{ data: unknown; error: unknown }>;
};

/** `normalized`는 `normalizeFunnelSource(raw)`의 결과. `other`일 때만 DB에 묻는다. */
export async function admitFunnelSource(admin: RpcClient, raw: unknown, normalized: string): Promise<string> {
  const candidate = unregisteredFunnelSource(raw);
  if (normalized !== "other" || !candidate) return normalized;
  try {
    const { data, error } = await admin.rpc("admit_funnel_source", { p_tag: candidate });
    return !error && data === true ? candidate : "other";
  } catch {
    return "other";
  }
}
