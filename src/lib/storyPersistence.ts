import { supabase } from '@/integrations/supabase/client';
import { readInvokeError } from './invokeError';
import { pagesLengthOf } from './libraryCardKind';
import type { CreateOrderResult } from './paymentOrder';
export { isAlreadyPaidOrder } from './paymentOrder';
export type { CreateOrderResult } from './paymentOrder';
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
  /**
   * [ADR-0019] 저작 재유도의 결손 입력(0-3). 결제 시 서버가 이 값 + answers로
   * buildAuthoredBookOutputs를 재실행해 유료 본문을 만든다 — 값이 어긋나면 다른 책이 나온다
   * (서버 체크섬이 잡아 LLM 폴백). ⚠️ 마이그레이션 20260731100000 적용 전엔 이 키를 보내면
   * GRANT 부재로 update 전체가 실패하므로 숫자일 때만 싣는다(saveProgress).
   */
  variationSeed?: number | null;
}

function profileId(): string | null {
  return localStorage.getItem('anon_child_profile_id');
}

/** in-progress story row를 생성하거나(없으면) 기존 것을 반환. storyId 반환(없으면 null). */
export async function getOrCreateInProgressStory(initial: ProgressPayload): Promise<string | null> {
  const pid = profileId();
  if (!pid) return null;

  // 이미 진행중인 게 있으면 재사용 (가장 최신)
  //
  // 🔴 `payment_status='unpaid'` 필수 — paid + in-progress는 **정상 상태**다(결제 후 본문
  // 배달 중이거나, 배달 실패로 canMarkCompleted(4,20)=false라 in-progress로 고착된 책).
  // 이 조건이 없으면 새 이야기가 **돈 낸 책 row를 재사용해 덮어쓴다.** 그러면:
  //   ① 결제한 책이 소멸하고
  //   ② 새 이야기를 결제할 때 create-payment-order가 그 row를 paid로 보고 409 already_paid를
  //      반환 → 프런트가 "이미 산 책"으로 해석해 잠금을 풀어 **두 번째 책이 무료**가 된다.
  // #651(이중과금 차단)은 "같은 row = 같은 책"을 전제하는데, 덮어쓰기가 그 전제를 깬다.
  // 상세 = docs/audits/2026-07-30-payment-account-flow.md §B P0-4.
  //
  // ⚠️ 같은 필터를 loadInProgress에 넣지 말 것 — 거기는 **결제 상태 복원**이 소비자라
  // (StoryStudio.tsx: payment_status==='paid'면 hasPaid 복원) paid row를 찾아야 한다.
  const { data: existing, error: selErr } = await supabase
    .from('stories')
    .select('id, pages')
    .eq('child_profile_id', pid)
    .eq('status', 'in-progress')
    .eq('payment_status', 'unpaid')
    .order('last_saved_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (selErr) console.error('getOrCreateInProgressStory select failed', selErr);
  // [ADR-0030 · P0-2 최소 가드] 미리보기 도달(pages ≥ 1) row는 재사용하지 않는다.
  // 재사용하면 saveProgress가 제목·캐릭터·messages는 새 책으로 덮는데 **pages는 안 건드려**,
  // 책장 preview-ready 카드가 "새 책 제목 + 헌 책 미리보기 텍스트"의 오염 카드가 된다(검수 실증).
  // 그 책은 자기 row를 보존하고(덮어쓰기 소멸 방지 — 감사 P0-2), 새 이야기는 새 row로 간다.
  // 잔여 절반("최신 in-progress" 휴리스틱 5곳 id 기반 정리)은 감사 §F-② 3번.
  if (existing?.id && pagesLengthOf((existing as { pages?: unknown }).pages) === 0) return existing.id;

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
      // [②-4] fact_pack·outline_20은 **주어졌을 때만** 쓴다 — 구 코드는 매 자동저장마다
      // null로 덮어써, 결제 배달의 DB 폴백(generate-story-pages:184 — 세션 소실 시 유일한
      // 재유도 입력원)이 항상 죽어 있었다. undefined = 보존, 명시적 null = 의도적 클리어.
      ...(p.factPack !== undefined ? { fact_pack: p.factPack } : {}),
      ...(p.outline20 !== undefined ? { outline_20: p.outline20 } : {}),
      ...(typeof p.variationSeed === 'number' ? { variation_seed: p.variationSeed } : {}),
      last_saved_at: new Date().toISOString(),
    })
    .eq('id', storyId);
  if (error) console.error('saveProgress failed', error);
}

/**
 * [ADR-0019] stories.pages **원자 병합** — 서버 RPC(merge_story_pages, FOR UPDATE 행잠금)로
 * pageNumber 단위 병합한다. 쓰기 주체가 4곳(백업·sync·complete·서버 배달)이라 전체 치환
 * UPDATE는 lost update를 만든다(설계검토 v2 위험 2-A: 이미지 URL 유실 vs 본문 16장 유실).
 * 규칙: incoming의 비어있지 않은 필드가 이기고, 없는 페이지·필드는 기존 값 보존 —
 * 부분 배열로 호출해도 남의 페이지를 지울 수 없다.
 */
export async function mergePagesToDb(
  storyId: string,
  pages: Array<{ pageNumber: number; content: string; imagePrompt?: string | null; imageUrl?: string | null; sceneSpec?: unknown }>,
): Promise<boolean> {
  const { error } = await supabase.rpc('merge_story_pages', {
    p_story_id: storyId,
    p_pages: pages as unknown as Json,
  });
  if (error) { console.error('mergePagesToDb failed', error); return false; }
  return true;
}

/**
 * 주문 원장 발급 — create-payment-order Edge. Toss 결제창을 열기 전에 호출해
 * 서버가 금액·대상 스토리를 먼저 기록한다(금액 위조 차단의 전제 — 보안 10단계 ②).
 * 반환된 orderId·amount를 그대로 결제창에 넘긴다(클라 재계산 금지).
 */
export async function createPaymentOrder(storyId?: string): Promise<CreateOrderResult> {
  const { data, error } = await supabase.functions.invoke('create-payment-order', {
    body: { storyId: storyId ?? undefined },
  });
  if (error) {
    // 🔴 409 already_paid는 "실패"가 아니라 **다른 행동을 하라는 신호**다 — 이미 산 책이니
    //    결제창을 열지 말고 그 책으로 보내야 한다(서버가 이중과금을 막는 지점).
    //    ⚠️ functions.invoke의 error.context는 **소비되지 않은 Response**라 body가
    //    ReadableStream이다. clone().text()로 읽지 않으면 사유가 통째로 뭉개진다(F9 교훈).
    const { body: parsed } = await readInvokeError(error);
    if (parsed?.error === 'already_paid') {
      return {
        ok: false,
        alreadyPaid: true,
        ...(typeof parsed.storyId === 'string' ? { paidStoryId: parsed.storyId } : {}),
      };
    }
    console.error('createPaymentOrder failed', error);
    return { ok: false };
  }
  const d = data as { ok?: boolean; orderId?: string; storyId?: string; amount?: number } | null;
  if (!d?.ok || typeof d.orderId !== 'string' || typeof d.storyId !== 'string' || typeof d.amount !== 'number') {
    return { ok: false };
  }
  return { ok: true, orderId: d.orderId, storyId: d.storyId, amount: d.amount };
}

/**
 * 결제 승인 — 서버측 confirm-payment Edge(service role)로 payment_status='paid' 마킹.
 * 클라이언트는 더 이상 stories.payment_status를 직접 UPDATE하지 않는다(RLS로 봉쇄됨).
 * storyId 없으면 서버가 유저의 in-progress row를 해석해 마킹한다.
 *
 * ⚠️ mock 단계(TOSS_SECRET_KEY 미주입): confirm-payment는 소유권만 검증한다.
 * 키 주입 시 toss 인자(paymentKey·orderId·amount)로 원장 대조 + Toss 실검증이 켜진다.
 */
export async function confirmPayment(
  storyId?: string,
  toss?: { paymentKey: string; orderId: string; amount: number },
): Promise<{ ok: boolean; storyId?: string }> {
  const { data, error } = await supabase.functions.invoke('confirm-payment', {
    body: { storyId: storyId ?? undefined, ...(toss ?? {}) },
  });
  if (error) { console.error('confirmPayment failed', error); return { ok: false }; }
  const d = data as { ok?: boolean; storyId?: string } | null;
  // 서버가 해석·마킹한 storyId를 반환 — storyId 없이 결제한 경우(레거시) 호출측이 이를
  // dbStoryId로 채워야 이후 유료 페이지 이미지 요청이 서버 결제 게이트(402)를 통과한다.
  return { ok: !!d?.ok, storyId: typeof d?.storyId === 'string' ? d.storyId : undefined };
}


/**
 * @deprecated confirmPayment()로 대체됨(서버측 강제). 직접 UPDATE는 RLS REVOKE로 막혀 있어 실패한다.
 * 결제 완료 표시. 성공 여부 반환(critical).
 */
export async function setPaid(storyId: string): Promise<boolean> {
  const { error } = await supabase
    .from('stories')
    .update({ payment_status: 'paid', last_saved_at: new Date().toISOString() })
    .eq('id', storyId);
  if (error) { console.error('setPaid failed', error); return false; }
  return true;
}

/**
 * 완성본 저장. 성공 여부 반환(critical).
 * [ADR-0019] pages는 전체 치환이 아니라 **원자 병합**(merge_story_pages) — 서버 배달이 방금
 * 써 둔 본문·다른 경로의 이미지 URL과 경합해도 서로를 지우지 않는다(설계검토 v2 위험 2-A).
 */
export async function completeStory(
  storyId: string,
  finalTitle: string,
  pages: Json,
  coverImageUrl: string | null,
): Promise<boolean> {
  const merged = await mergePagesToDb(
    storyId,
    (Array.isArray(pages) ? pages : []) as Array<{ pageNumber: number; content: string }>,
  );
  if (!merged) { console.error('completeStory: pages 병합 실패'); return false; }
  const { error } = await supabase
    .from('stories')
    .update({
      // 빈 제목·빈 표지로 기존 값을 지우지 않는다 — stale closure·부분 상태에서 불려도 안전
      ...(finalTitle ? { final_title: finalTitle } : {}),
      ...(coverImageUrl ? { cover_image_url: coverImageUrl } : {}),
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

/**
 * 진행중 동화를 DB에서 로드 (복원용).
 *
 * [②-3 · ADR-0031 선행] `storyId`를 알면 **그 row를 정확히** 읽는다 — "프로필 최신" 휴리스틱은
 * row가 여럿일 때(재사용 제외·재사용 폐기 이후의 정상 상태) **다른 책**의 payment_status로
 * hasPaid를 세팅하고 다른 책의 fact_pack을 재적재한다(감사 §F-② 3번 잔여). id 없는 호출
 * (책장 카드 후보 조회)만 최신 휴리스틱을 유지한다.
 * ⚠️ payment_status 필터를 넣지 말 것 — 소비자가 결제 상태 복원이다(paidRowReuse 계약 2).
 */
export async function loadInProgress(storyId?: string): Promise<InProgressRow | null> {
  const pid = profileId();
  if (!pid) return null;
  let query = supabase
    .from('stories')
    .select('*')
    .eq('child_profile_id', pid)
    .eq('status', 'in-progress');
  query = storyId ? query.eq('id', storyId) : query.order('last_saved_at', { ascending: false });
  const { data } = await query.limit(1).maybeSingle();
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

/**
 * 스토리 완전 삭제 — DB row + 소유 스토리지 객체.
 *
 * ⚠️ 이 함수 이전의 삭제(`deleteSavedStory`)는 **localStorage만** 지우면서
 *    "삭제되었습니다" 토스트를 띄웠다. DB row와 Storage 객체는 그대로 남아
 *    사용자에게 사실과 다른 상태를 보여줬다(2026-07-18 발견).
 *
 * 삭제 대상 계산은 `buildStoryDeletionPlan`(순수 함수, 테스트로 잠김)이 담당한다.
 * 특히 전역 공유 TTS 캐시(`story-tts/q9/`)는 계획에 절대 포함되지 않는다 —
 * 한 유저의 삭제가 전 유저의 씨딩 코퍼스를 파괴하는 것을 막기 위함.
 *
 * @returns 부분 실패를 호출부가 알 수 있도록 결과를 상세히 반환한다.
 *          (조용한 성공 표시가 이 버그의 원인이었으므로 침묵하지 않는다.)
 */
export interface DeleteStoryResult {
  dbRowDeleted: boolean;
  /** 실제로 지운 스토리지 객체 수(클라이언트 실행분). */
  storageObjectsDeleted: number;
  /** service_role 엣지가 처리해야 해서 이번에 못 지운 대상(예: story-tts). */
  deferredToServer: string[];
  errors: string[];
}

export async function deleteStoryEverywhere(input: {
  dbStoryId?: string | null;
  userId?: string | null;
}): Promise<DeleteStoryResult> {
  const { buildStoryDeletionPlan, isSafeToDelete } = await import('./storyDeletionPlan');
  const plan = buildStoryDeletionPlan(input);
  const result: DeleteStoryResult = {
    dbRowDeleted: false,
    storageObjectsDeleted: 0,
    deferredToServer: [],
    errors: [],
  };

  // 계획 단계에서 빠진 것을 조용히 넘기지 않는다.
  // userId가 없으면 story-images 프리픽스가 불완전해 계획에서 제외되는데(fail-closed),
  // 이걸 침묵하면 "그림은 안 지워졌는데 삭제됨"이라고 말하게 된다.
  if (plan.dbStoryId && !input.userId) {
    result.errors.push('로그인 정보를 확인할 수 없어 그림 파일을 지우지 못했습니다.');
  }

  // 1) 스토리지 먼저 — DB row를 먼저 지우면 실패 시 경로를 다시 찾을 방법이 없다.
  for (const target of plan.storage) {
    if (!isSafeToDelete(target)) {
      result.errors.push(`안전검사 실패로 건너뜀: ${target.bucket}/${target.prefix}`);
      continue;
    }
    if (target.executor === 'server') {
      // story-tts는 storage.objects 정책이 0건이라 브라우저에서 list/delete 불가.
      result.deferredToServer.push(`${target.bucket}/${target.prefix}`);
      continue;
    }
    try {
      const dir = target.prefix.replace(/\/$/, '');
      // ⚠️ 페이지네이션 필수 — 업로드 경로가 매번 uploadId를 새로 달아
      //    재사용되지 않으므로(uploadStoryImage.ts, PR#97 캐시버스트 경위)
      //    재생성·재시도가 쌓이면 한 스토리 폴더가 수백 개가 될 수 있다.
      //    한 페이지만 지우고 "완료"라고 보고하면 이 수정의 취지가 무너진다.
      const PAGE = 100;
      const MAX_PAGES = 200; // 정직한 상한 — 무한루프보다 "남았을 수 있음" 보고가 낫다
      let offset = 0;
      let guard = 0;
      for (;;) {
        const { data: listed, error: listErr } = await supabase.storage
          .from(target.bucket)
          .list(dir, { limit: PAGE, offset });
        if (listErr) { result.errors.push(`목록 조회 실패(${target.bucket}): ${listErr.message}`); break; }
        const batch = listed ?? [];
        const paths = batch.filter((o) => o.name).map((o) => `${dir}/${o.name}`);
        if (paths.length > 0) {
          const { data: removed, error: rmErr } = await supabase.storage
            .from(target.bucket)
            .remove(paths);
          if (rmErr) { result.errors.push(`삭제 실패(${target.bucket}): ${rmErr.message}`); break; }
          // ⚠️ 요청 수가 아니라 **실제 삭제된 수**를 센다.
          //    DB 쪽에서 고친 "요청≠실행" 함정의 스토리지판이다.
          const actual = removed?.length ?? 0;
          result.storageObjectsDeleted += actual;
          if (actual < paths.length) {
            result.errors.push(
              `일부 파일이 지워지지 않음(${target.bucket}): 요청 ${paths.length} / 삭제 ${actual}`,
            );
            break;
          }
        }
        if (batch.length < PAGE) break; // 마지막 페이지
        // 지운 만큼 앞이 당겨지므로 offset은 올리지 않는다(같은 창을 다시 읽는다).
        if (paths.length === 0) offset += PAGE; // 이름 없는 엔트리만 있던 창 — 전진
        if (++guard > MAX_PAGES) {
          result.errors.push(`삭제 반복 상한 도달(${target.bucket}) — 남은 파일이 있을 수 있습니다.`);
          break;
        }
      }
    } catch (e) {
      result.errors.push(`스토리지 삭제 예외(${target.bucket}): ${String(e)}`);
    }
  }

  // 2) DB row — RLS DELETE 정책이 소유자만 허용한다(20251116143812).
  //
  // ⚠️ **반환 행으로 실측한다.** Supabase는 RLS가 행을 걸러내면 error=null +
  //    0행을 준다 — 에러가 없다고 지워진 게 아니다. 이 코드베이스에 이미
  //    같은 함정이 기록돼 있다(auth.ts: "에러 없이 0행 = silent no-op").
  //    error만 보고 성공 처리하면 세션 만료 시 아무것도 안 지우고 "삭제됨"을
  //    띄우게 되어, 이 수정이 고치려던 바로 그 거짓말이 재발한다.
  if (plan.dbStoryId) {
    const { data, error } = await supabase
      .from('stories')
      .delete()
      .eq('id', plan.dbStoryId)
      .select('id');
    if (error) {
      result.errors.push(`DB 삭제 실패: ${error.message}`);
    } else if (!data || data.length === 0) {
      // 0행은 두 가지다: ① 이미 지워짐(멱등 — 성공으로 봐야 함)
      //                  ② RLS가 막음(진짜 실패)
      // 재조회로 구분한다. 목록 자체가 같은 RLS로 걸러지므로, 목록에 보였다면
      // 우리에게 보이는 행이다 ⇒ 지금 안 보이면 실제로 사라진 것.
      // (이 구분이 없으면 스토리지만 실패한 재시도에서 "0행"이 영구 에러가 되어
      //  사용자가 목록에서 항목을 영영 못 지운다.)
      const { data: still } = await supabase
        .from('stories')
        .select('id')
        .eq('id', plan.dbStoryId)
        .maybeSingle();
      if (still) {
        result.errors.push('DB 삭제가 0행 — 권한이 없어 지우지 못했습니다.');
      } else {
        result.dbRowDeleted = true; // 이미 없음 = 멱등 성공
      }
    } else {
      result.dbRowDeleted = true;
    }
  }

  return result;
}
