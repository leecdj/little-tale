import { supabase } from '@/integrations/supabase/client';
import type { Json } from '@/integrations/supabase/types';

/** 진행중 동화 영속화 페이로드 (DB stories 컬럼에 매핑). json 필드는 Json 타입. */
export interface ProgressPayload {
  title: string;
  theme: string;
  language: string;
  characterData: Json;
  messages: Json;
  answers: Json;
  currentQuestion: number;
  storyBible?: Json;
  factPack?: Json;
  outline20?: Json;
}

function profileId(): string | null {
  return localStorage.getItem('anon_child_profile_id');
}

/** in-progress story row를 생성하거나(없으면) 기존 것을 반환. storyId 반환(없으면 null). */
export async function getOrCreateInProgressStory(initial: ProgressPayload): Promise<string | null> {
  const pid = profileId();
  if (!pid) return null;

  // 이미 진행중인 게 있으면 재사용 (가장 최신)
  const { data: existing, error: selErr } = await supabase
    .from('stories')
    .select('id')
    .eq('child_profile_id', pid)
    .eq('status', 'in-progress')
    .order('last_saved_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (selErr) console.error('getOrCreateInProgressStory select failed', selErr);
  if (existing?.id) return existing.id;

  const { data, error } = await supabase
    .from('stories')
    .insert({
      child_profile_id: pid,
      title: initial.title || '새 이야기',
      theme: initial.theme,
      language: initial.language,
      character_data: initial.characterData ?? {},
      messages: initial.messages ?? [],
      answers: initial.answers ?? [],
      current_question: initial.currentQuestion ?? 1,
      status: 'in-progress',
      payment_status: 'unpaid',
    })
    .select('id')
    .single();
  if (error) {
    console.error('createInProgressStory failed', error);
    return null;
  }
  return data.id;
}

/** 진행중 상태 write-through (debounce 호출). */
export async function saveProgress(storyId: string, p: ProgressPayload): Promise<void> {
  const { error } = await supabase
    .from('stories')
    .update({
      title: p.title,
      messages: p.messages,
      answers: p.answers,
      current_question: p.currentQuestion,
      character_data: p.characterData ?? {},
      story_bible: p.storyBible ?? null,
      fact_pack: p.factPack ?? null,
      outline_20: p.outline20 ?? null,
      last_saved_at: new Date().toISOString(),
    })
    .eq('id', storyId);
  if (error) console.error('saveProgress failed', error);
}

/**
 * 현재 익명 프로필의 진행중 동화를 결제완료로 표시 (storyId 없이 Checkout에서 호출).
 * 기존 in-progress row만 update — 없으면 no-op(insert 안 함). Phase 3에서 서버측 강제 추가.
 */
export async function markInProgressPaid(): Promise<boolean> {
  const pid = profileId();
  if (!pid) return false;
  const { error } = await supabase
    .from('stories')
    .update({ payment_status: 'paid', last_saved_at: new Date().toISOString() })
    .eq('child_profile_id', pid)
    .eq('status', 'in-progress');
  if (error) { console.error('markInProgressPaid failed', error); return false; }
  return true;
}

/** 결제 완료 표시 (내구성 — Phase 3에서 서버측 강제 추가). 성공 여부 반환(critical). */
export async function setPaid(storyId: string): Promise<boolean> {
  const { error } = await supabase
    .from('stories')
    .update({ payment_status: 'paid', last_saved_at: new Date().toISOString() })
    .eq('id', storyId);
  if (error) { console.error('setPaid failed', error); return false; }
  return true;
}

/** 완성본 저장. 성공 여부 반환(critical). */
export async function completeStory(
  storyId: string,
  finalTitle: string,
  pages: Json,
  coverImageUrl: string | null,
): Promise<boolean> {
  const { error } = await supabase
    .from('stories')
    .update({
      final_title: finalTitle,
      pages,
      cover_image_url: coverImageUrl,
      status: 'completed',
      last_saved_at: new Date().toISOString(),
    })
    .eq('id', storyId);
  if (error) { console.error('completeStory failed', error); return false; }
  return true;
}

export interface InProgressRow {
  id: string;
  payment_status: string;
  dbUpdatedAt: number;
  row: Record<string, unknown>;
}

/** 이 프로필의 가장 최근 진행중 동화를 DB에서 로드 (복원용). */
export async function loadInProgress(): Promise<InProgressRow | null> {
  const pid = profileId();
  if (!pid) return null;
  const { data } = await supabase
    .from('stories')
    .select('*')
    .eq('child_profile_id', pid)
    .eq('status', 'in-progress')
    .order('last_saved_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!data) return null;
  const row = data as Record<string, unknown>;
  const savedAt = (row.last_saved_at as string) || (row.updated_at as string) || '';
  return {
    id: data.id,
    payment_status: (row.payment_status as string) ?? 'unpaid',
    dbUpdatedAt: savedAt ? new Date(savedAt).getTime() : 0,
    row,
  };
}
