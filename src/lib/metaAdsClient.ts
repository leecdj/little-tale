/**
 * metaAdsClient — 관리자 «광고» 탭이 메타 광고 숫자를 받는 곳(`admin-meta-ads` Edge).
 * 실패를 셋으로 가른다: 아직 연결 안 됨(비밀값 없음) · 메타가 거부(토큰 만료·권한) · 그 밖. 빈 표를 «깨졌다»로 오진하지 않게.
 */
import { supabase } from '@/integrations/supabase/client';
import { readInvokeError } from '@/lib/invokeError';

export interface MetaAdRow {
  adId: string; adName: string; adsetName: string; campaignName: string;
  src: string | null;
  spend: number; impressions: number; reach: number; clicks: number;
}

export type MetaAdsResult =
  | { status: 'ok'; rows: MetaAdRow[] }
  | { status: 'not_configured' }
  | { status: 'meta_auth' }
  | { status: 'error' };

export async function fetchMetaAds(since: string, until: string): Promise<MetaAdsResult> {
  try {
    const { data, error } = await supabase.functions.invoke('admin-meta-ads', { body: { since, until } });
    if (error) {
      const { body, status } = await readInvokeError(error);
      const msg = typeof body?.error === 'string' ? body.error : '';
      if (status === 503) return { status: 'not_configured' };
      if (/meta auth/.test(msg)) return { status: 'meta_auth' };
      return { status: 'error' };
    }
    const rows = (data as { rows?: MetaAdRow[] } | null)?.rows;
    return Array.isArray(rows) ? { status: 'ok', rows } : { status: 'error' };
  } catch {
    return { status: 'error' };
  }
}
