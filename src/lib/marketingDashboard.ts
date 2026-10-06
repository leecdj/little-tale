/**
 * marketingDashboard.ts — 마케팅 현황판 HTML을 가져오는 **유일한 창구**.
 *
 * 왜 화면과 분리하나: 이 경로의 규칙은 "주소를 번들에 두지 않는다" 한 줄이고, 그것은
 * 화면 로직이 아니라 **보안 계약**이다. 여기 모아 두면 가드 테스트가 한 파일만 보면 된다
 * (`supabase/functions/_shared/mktDashboardWiring.test.ts`).
 *
 * 🔴 이 파일에 R2 주소를 적지 말 것. 주소는 Edge 비밀값 `MKT_DASHBOARD_URL`에만 있고,
 *    프런트는 함수 이름만 안다. 번들은 공개다.
 *
 * 2026-10-14 본 구현(명세 v2 = docs/superpowers/specs/2026-10-06-mkt-admin-spec-v2.md)이
 * 들어오면 이 모듈과 Edge 함수는 함께 사라진다 — **임시 창구다.**
 */
import { supabase } from '@/integrations/supabase/client';
import { readInvokeError } from '@/lib/invokeError';

export type MarketingDashboardFailure =
  /** 비밀값 미설정 — "깨졌다"가 아니라 "아직 연결 안 됨"으로 보여야 한다. */
  | 'not_configured'
  /** 관리자가 아니다(또는 로그인 아님). 화면은 더 말하지 않는다. */
  | 'forbidden'
  /** R2를 못 읽었다 — 우리 쪽 문제가 아닐 수 있다. */
  | 'upstream'
  | 'unknown';

export interface MarketingDashboard {
  /** 공개 버킷을 경유한 **신뢰하지 않는** HTML. 스크립트 불가 sandbox iframe으로만 띄운다. */
  html: string;
  bytes: number;
  fetchedAt: string;
}

export class MarketingDashboardError extends Error {
  constructor(readonly reason: MarketingDashboardFailure) {
    super(reason);
  }
}

/** 서버가 보낸 사유 문자열 → 화면이 분기할 수 있는 코드. 모르면 뭉개지 말고 unknown. */
function classify(status: number | undefined, message: string): MarketingDashboardFailure {
  if (status === 401 || status === 403) return 'forbidden';
  if (status === 503) return 'not_configured';
  if (status === 502 || /upstream/i.test(message)) return 'upstream';
  return 'unknown';
}

export async function fetchMarketingDashboard(): Promise<MarketingDashboard> {
  const { data, error } = await supabase.functions.invoke('mkt-dashboard', { body: {} });
  if (error) {
    const { body, status } = await readInvokeError(error);
    const message = typeof body?.error === 'string' ? body.error : '';
    throw new MarketingDashboardError(classify(status, message));
  }
  const payload = data as Partial<MarketingDashboard> | null;
  if (!payload || typeof payload.html !== 'string' || !payload.html) {
    throw new MarketingDashboardError('unknown');
  }
  return {
    html: payload.html,
    bytes: typeof payload.bytes === 'number' ? payload.bytes : payload.html.length,
    fetchedAt: typeof payload.fetchedAt === 'string' ? payload.fetchedAt : new Date().toISOString(),
  };
}
