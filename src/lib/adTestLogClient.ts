/**
 * adTestLogClient — `ad_test_log` 읽기·쓰기(관리자 «광고» 탭의 테스트 기록).
 * `plannerClient`와 같은 길: RPC 없이 표를 직접, 관문은 RLS(`is_admin_human()`).
 */
import { supabase } from '@/integrations/supabase/client';

export type AdTestKind = 'ad_on' | 'ad_off' | 'landing' | 'creative' | 'note';
export interface AdTestLogRow { id: string; at: string; kind: AdTestKind; target: string; reason: string; source: 'human' | 'ai' }

export const AD_TEST_KIND_LABEL: Record<AdTestKind, string> = {
  ad_on: '광고 켬', ad_off: '광고 끔', landing: '랜딩 바꿈', creative: '소재 바꿈', note: '메모',
};

type PgError = { message: string; code?: string };
const table = () => (supabase as unknown as {
  from: (t: string) => {
    select: (c: string) => { order: (c: string, o: { ascending: boolean }) => Promise<{ data: unknown; error: PgError | null }> };
    insert: (v: unknown) => { select: (c: string) => Promise<{ data: unknown; error: PgError | null }> };
    delete: () => { eq: (c: string, v: string) => Promise<{ error: PgError | null }> };
  };
}).from('ad_test_log');

const COLS = 'id,at,kind,target,reason,source';

/** 표가 아직 없을 때(SQL 붙여넣기 전) — 화면이 «SQL을 넣어 주세요»로 안내한다. */
export class AdTestLogNotReadyError extends Error {}

function fail(err: PgError): never {
  if (err.code === 'PGRST205' || err.code === '42P01' || (!err.code && /relation .*ad_test_log.* does not exist/i.test(err.message))) {
    throw new AdTestLogNotReadyError(err.message);
  }
  throw new Error(err.message);
}

export async function fetchAdTestLog(): Promise<AdTestLogRow[]> {
  const { data, error } = await table().select(COLS).order('at', { ascending: false });
  if (error) fail(error);
  return Array.isArray(data) ? (data as AdTestLogRow[]) : [];
}

export async function addAdTestLog(input: { at: string; kind: AdTestKind; target: string; reason: string; source?: 'human' | 'ai' }): Promise<AdTestLogRow> {
  const { data, error } = await table().insert({ ...input, target: input.target.trim(), reason: input.reason.trim(), source: input.source ?? 'human' }).select(COLS);
  if (error) fail(error);
  const rows = (data as AdTestLogRow[] | null) ?? [];
  if (rows.length === 0) throw new Error('추가된 줄을 돌려받지 못했습니다');
  return rows[0];
}

export async function removeAdTestLog(id: string): Promise<void> {
  const { error } = await table().delete().eq('id', id);
  if (error) fail(error);
}
