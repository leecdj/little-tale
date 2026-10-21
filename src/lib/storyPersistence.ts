import { supabase } from '@/integrations/supabase/client';
import { funnelReferral, funnelSource } from '@/lib/funnelClient';
import { readInvokeError } from './invokeError';
import type { CreateOrderResult } from './paymentOrder';
export { isAlreadyPaidOrder } from './paymentOrder';
export type { CreateOrderResult } from './paymentOrder';
import type { Json } from '@/integrations/supabase/types';

/** 진행중 동화 영속화 페이로드 (DB stories 컬럼에 매핑). json 필드는 Json 타입. */
export interface ProgressPayload {
  title: string;
  theme: string;
  /** 아이가 **고른** 언어(step3). 책은 이 언어로 나온다. */
  language: string;
  /**
   * 그 대화가 **실제로 진행된** 언어 — 서버가 정한다(`resolveChatLanguage`).
   *
   * 🔴 `language`와 **다른 축**이다. `EN_CHAT`이 꺼져 있으면 아이가 English를 골라도 챗은
   *    한국어다. 하나로 합치면 이어하기 복원에서 «버블은 한국어, 틀만 영어»가 된다 —
   *    20260804040000이 퍼널에서 겪은 「한 컬럼에 두 축」과 같은 사고다.
   *
   * 왜 DB까지 가야 하나(검수 지적 2026-09-02): 진행중 목록의 소스는 ADR-0031 §4로
   * **DB 하나뿐**이라, 책장 「이어하기」로 완주한 이야기를 열면 이 값 말고는 언어를 알 길이
   * 없다(서버 왕복이 없다). 로컬 저장분만 고치면 주 경로가 그대로 비어 있다.
   */
  chatLanguage?: string;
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
  /**
   * 캐릭터 화풍 슬롯(0–2). **사용자가 고른 값이 아니라 StoryStudio의 무작위 배정**이라
   * (`pickRandomStyleIdx`), 화풍별 결제율이 교란 없는 실험으로 읽힌다.
   * ⚠️ variationSeed와 같은 이유로 **숫자일 때만** 싣는다 — 마이그레이션 20260805000000의
   * `GRANT UPDATE (art_style_index)` 이전에 이 키를 보내면 update 전체가 실패한다.
   * 이어하기 세션은 값을 안 실어 DB의 원래 배정을 보존한다(0으로 덮어쓰면 통계가 왜곡된다).
   */
  artStyleIndex?: number | null;
}

function profileId(): string | null {
  return localStorage.getItem('anon_child_profile_id');
}

/**
 * 새 이야기의 DB row를 **만든다**. storyId 반환(실패 시 null).
 *
 * 🔴 재사용을 없앴다 (2026-08-02, 감사 §F-③A 선행 ② 잔여 종결)
 *
 * 옛 이름은 `getOrCreate`였고, "프로필의 최신 unpaid in-progress row를 재사용"했다.
 * 그 한 줄이 감사 P0-2의 본체다 — 이야기 A를 만들다 나간 뒤 B를 시작하면 **B가 A의 row를
 * 이어받아 덮어썼다.** 로컬에는 A·B가 각각 남으므로 **두 기록이 한 DB row를 가리키고**,
 * 그래서 A를 지우면 B의 내용·그림이 함께 사라진다(ADR-0012 §2의 근본 원인).
 * `MyLibrary`가 진행중 삭제에서 `dbStoryId`를 **일부러 안 넘기는** 우회도 이것 때문이었다.
 *
 * 필터를 더 붙여 막을 수 없다는 것이 요점이다. 앞선 두 가드(`payment_status='unpaid'`,
 * `pages === 0`)는 **재사용의 최악 사례만** 잘라냈을 뿐, "빈 진행중 책이 두 권"이라는
 * 정상 상황에서는 여전히 한쪽을 덮었다. 재사용 자체가 전제 오류였다:
 * **한 기록 = 한 row**여야 로컬↔DB가 1:1이 되고, 그래야 책장을 DB에서 읽을 수 있다.
 *
 * ✅ 이 변경으로 구조적으로 불가능해지는 것 — 앞선 가드들이 "필터로" 막던 것들:
 *   · 돈 낸 책 row를 새 이야기가 덮어쓰기 → 그 뒤 409 already_paid로 **두 번째 책 무료**
 *   · 미리보기 도달 row를 이어받아 "새 제목 + 헌 내용" 오염 카드
 *   · 한 row를 공유하던 두 기록 → 한쪽 삭제 시 다른 쪽 소멸
 *
 * 대가: 시작하고 버린 챗이 빈 row로 남는다. 그건 **초안이지 결함이 아니고**, 30일 unpaid
 * purge가 치운다(③-B에서 cron 배선). 덮어써서 지우는 것보다 남겨서 치우는 쪽이 안전하다.
 *
 * ⚠️ 동시 호출은 호출부의 `creatingDbRef`가 막는다(`StoryStudio.tsx`) — 그게 없으면
 * 디바운스 두 발이 겹쳐 빈 row가 둘 생긴다.
 */
export async function createInProgressStory(initial: ProgressPayload): Promise<string | null> {
  const pid = profileId();
  if (!pid) return null;

  const { data, error } = await supabase
    .from('stories')
    .insert({
      child_profile_id: pid,
      title: initial.title || '새 이야기',
      theme: initial.theme,
      language: initial.language,
      ...(initial.chatLanguage ? { chat_language: initial.chatLanguage } : {}),
      character_data: initial.characterData ?? {},
      messages: initial.messages ?? [],
      answers: initial.answers ?? [],
      current_question: initial.currentQuestion ?? 1,
      status: 'in-progress',
      payment_status: 'unpaid',
      ...(typeof initial.artStyleIndex === 'number' ? { art_style_index: initial.artStyleIndex } : {}),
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
      ...(typeof p.artStyleIndex === 'number' ? { art_style_index: p.artStyleIndex } : {}),
      /* 🔴 **갱신에도 싣는다.** 첫 저장은 Q1 답변 직후라 서버 응답 전일 수 있고, 그때
         굳으면 영어 세션이 «ko»로 저장된 채 영원히 안 고쳐진다(로컬 저장분과 같은 이유).
         값이 없을 때 안 싣는 것은 art_style_index와 같은 규칙 — 이어하기 세션이 DB의
         원래 값을 0/빈 값으로 덮어쓰지 않게 한다. */
      ...(p.chatLanguage ? { chat_language: p.chatLanguage } : {}),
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
export async function createPaymentOrder(
  storyId?: string,
  /**
   * 🔴 **상품 키만 보낸다. 금액은 보내지 않는다.**
   *    금액의 진실은 서버 카탈로그(`_shared/pricing.ts`)이고, 여기서 금액을 실으면
   *    본문을 고쳐 5권을 9,900원에 사는 길이 열린다. 서버는 모르는 키를 400으로 끊는다.
   *    생략하면 서버가 'single' 로 읽는다 — 묶음 이전과 같은 동작이다.
   */
  productKey?: string,
): Promise<CreateOrderResult> {
  const { data, error } = await supabase.functions.invoke('create-payment-order', {
    // [공유 귀속 2026-08-04] 이 세션을 데려온 공유 링크를 함께 넘긴다. 서버가 토큰을
    // share id로 바꿔 원장에 남긴다 — 그래야 K가 "같은 기간 비율"이 아니라
    // **"이 결제가 낳은 결제"**가 된다. 없으면 undefined로 빠지고 결제는 그대로 진행된다.
    /**
     * [결제 귀속 2026-10-06] `source`를 함께 넘긴다 — 서버가 원장에 박아 두면
     * `payment_confirmed`가 출처를 달고 쌓인다. 종전엔 결제가 전부 `direct`였다.
     * 🔴 **왜 결제 성공 화면이 아니라 여기인가**: 출처는 `sessionStorage`에 살고, 인스타
     *    인앱 → 외부 브라우저 전환에서 세션이 갈린다. 결제는 대개 그 전환 뒤에 끝나므로
     *    성공 화면에서 쏘면 가장 중요한 단계가 가장 잘 소실된다. 결제창을 열기 전인 이
     *    자리가 출처가 아직 살아 있는 마지막 지점이다.
     * 🔴 서버는 이 값을 **신뢰하지 않는다** — `normalizeFunnelSource`로 접는다(금액과 같은 원칙).
     *
     * [묶음 2026-10-06] `productKey`도 같은 몸통에 실린다(단품 / 3권 / 5권).
     * 🔴 **금액은 안 보낸다.** 서버가 상품 카탈로그에서 꺼내 쓴다 — 클라이언트가 금액을
     *    말할 수 있으면 1원으로 책을 여는 길이 생긴다. 보내는 것은 «무엇을 사는가»뿐이다.
     */
    body: {
      storyId: storyId ?? undefined,
      referredByShare: funnelReferral(),
      source: funnelSource(),
      productKey,
    },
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
 * 이용권 한 장으로 이 책을 연다 (묶음 Task 9).
 *
 * 서버 RPC(`spend_story_credit`)가 **한 트랜잭션**으로 소유권 확인 · 책 잠금 · lot 잠금 ·
 * 차감 · `paid` 마킹을 한다. 둘로 나누면 사이에서 실패했을 때 **이용권만 사라지고 책은
 * 안 열린다**(결제 기록도 없어 환불 근거가 애매해진다).
 *
 * ## 돌아오는 값 셋 — 호출부가 **다르게** 다뤄야 한다
 *
 *   `opened`   한 장 빠졌고 책이 열렸다 → 이야기를 잇는다
 *   `already`  **이미 열려 있던 책**이라 한 장도 안 빠졌다 → 이야기를 잇는다(차감 없음).
 *              다른 탭이 먼저 열었거나, 같은 탭에서 두 번 눌렀을 때 온다.
 *   `none`     쓸 이용권이 없다(402) → **벽을 띄운다.**
 *              🔴 이건 **정상 분기**다. 화면이 「1권 남음」으로 읽었어도 그 사이 다른 탭이
 *                 먼저 썼을 수 있다 — 잔량 판정은 화면이 하고 **진실은 서버가 쥔다.**
 *   `error`    네트워크·서버 오류 → 벽을 띄운다(안전한 쪽).
 */
export async function spendStoryCredit(
  storyId: string,
): Promise<{ result: 'opened' | 'already' | 'none' | 'error' }> {
  const { data, error } = await supabase.functions.invoke('spend-credit', {
    body: { storyId },
  });
  if (error) {
    // ⚠️ `error.context`는 **소비되지 않은 Response**라 body가 ReadableStream이다 —
    //    clone().text()로 읽지 않으면 402인지 500인지 구분이 통째로 뭉개진다(F9 교훈).
    const { status } = await readInvokeError(error);
    if (status === 402) return { result: 'none' };
    console.error('spendStoryCredit failed', error);
    return { result: 'error' };
  }
  const d = data as { ok?: boolean; already?: boolean } | null;
  if (!d?.ok) return { result: 'error' };
  return { result: d.already === true ? 'already' : 'opened' };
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
): Promise<{ ok: boolean; storyId?: string; productKey?: string }> {
  const { data, error } = await supabase.functions.invoke('confirm-payment', {
    body: { storyId: storyId ?? undefined, ...(toss ?? {}) },
  });
  if (error) { console.error('confirmPayment failed', error); return { ok: false }; }
  const d = data as { ok?: boolean; storyId?: string; productKey?: string | null } | null;
  // 서버가 해석·마킹한 storyId를 반환 — storyId 없이 결제한 경우(레거시) 호출측이 이를
  // dbStoryId로 채워야 이후 유료 페이지 이미지 요청이 서버 결제 게이트(402)를 통과한다.
  // [ADR-0070] `productKey` 는 원장 값 — 착지가 책/리포트를 가르는 근거(옛 함수가 배포 전이면 undefined → 표식 폴백).
  return {
    ok: !!d?.ok,
    storyId: typeof d?.storyId === 'string' ? d.storyId : undefined,
    productKey: typeof d?.productKey === 'string' ? d.productKey : undefined,
  };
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
 * 진행중 동화 **전부**를 DB에서 로드 (책장 목록용).
 *
 * 🔴 왜 `loadInProgress`와 따로인가 (2026-08-03, ADR-0031 §4)
 * 저쪽은 **한 책을 정확히 복원**하는 것이 일이라 `.limit(1)`이 맞다. 여기는 **목록**이라
 * 그 제한이 곧 결함이다 — 책장 진행중 탭이 localStorage를 소스로 쓰던 이유가 이것이었다
 * (DB에서는 한 권밖에 못 가져오니 나머지를 로컬에서 채웠다). 그래서 "다른 기기에서 만들던
 * 이야기"라는 **기기 개념의 카드**가 생겼다 — 로컬에 없고 DB에만 있는 그 한 권을 부르는 이름이다.
 *
 * 로그인이 전제인 지금 그 구분은 의미가 없다. 계정에 붙은 책은 어느 기기에서 만들었든 내 책이다.
 *
 * ⚠️ `payment_status` 필터를 넣지 않는다 — 분류는 `libraryCardKind`가 한다(paid는 완성 탭
 * 슬롯 소관). 여기서 걸러 버리면 그 판정이 볼 것을 못 본다.
 */
/**
 * 목록이 실제로 쓰는 컬럼 **전부**. `select('*')`를 대체한다.
 *
 * 🔴 왜 좁혔나 (2026-08-15): `*`는 `pages`(본문 JSONB — 완성본 실측 25,246 B/권)를
 * 카드마다 통째로 받아 **길이와 첫 삽화 URL 두 가지**만 뽑고 버렸다. 완성 탭은
 * 2026-08-04에 같은 수술로 응답을 59배 줄였는데(`page_count` 계산 필드) 진행중 탭만
 * 안 받았다. 이제 두 계산 필드가 그 두 값을 직접 준다:
 *   · `page_count`            → `pagesLengthOf`  (20260804110000)
 *   · `first_page_image_url`  → `firstPageImageUrlOf` (20260815000000)
 *
 * ⚠️ 아래 목록은 **소비처 전수 grep**의 합집합이다(`dbResume.dbRowToSavedStory` +
 *    `MyLibrary.inProgressTask`). 하나라도 빠지면 이어하기가 조용히 죽는다 —
 *    복원이 null이 되면 카드가 **목록에서 사라지지** 에러가 나지 않는다(fail-closed).
 *    그래서 `inProgressListColumns.test.ts`가 이 목록과 소비처를 대조해 잠근다.
 *
 * ⚠️ `messages`는 여기 남는다. 이어하기 복원이 쓰고, 그 복원 가능 여부가 곧 카드 표시
 *    조건이다. 탭 시점으로 미루려면 새 조회 경로 + 새 실패 화면이 필요해 분리했다 —
 *    필요 여부는 지연 SLI(`lat_library_*`)가 답한다.
 *
 * ⚠️ **문자열 리터럴이어야 한다.** supabase-js는 select 문자열을 컴파일 타임에 파싱해
 *    row 타입을 만든다 — 배열을 `join()`한 런타임 값을 넘기면 추론이 `GenericStringError[]`로
 *    떨어져 TS2352가 난다(2026-08-15에 밟았다). 그래서 배열이 아니라 한 줄 상수다.
 *
 * 🔴 **계산 필드가 없는 DB를 만나면 목록이 비어 보인다**(검수 지적 2026-08-15).
 *    PostgREST는 select 목록의 컬럼이 하나라도 없으면 요청 **전체**를 400(42703)으로
 *    떨구고, 아래 `if (error) return []`이 그걸 삼킨다. 즉 "일부 카드가 잘못 분류"가
 *    아니라 **진행중 카드가 전부 사라진다.** 그래서 순서가 있다 —
 *    마이그레이션을 **먼저** 적용하고 프런트를 나중에 배포한다(되돌릴 때는 역순).
 *    이 성질은 `page_count`(2026-08-04) 때부터 있었고 여기서 한 칸 넓어졌을 뿐이다.
 */
// 한 줄인 이유는 위 ⚠️ 참조 — 쪼개서 `+`로 이으면 TS가 literal 타입을 잃고 추론이 깨진다.
// 끝의 둘(page_count·first_page_image_url)이 `pages`를 대체한 계산 필드다.
// 🔴 `chat_language`가 여기 빠지면 **복원이 영영 undefined를 받는다** — 컬럼도 있고
//    매퍼도 읽는데 조회가 안 실어 오는, 아무도 못 보는 실패다(검수가 잡은 그 구멍의 사촌).
const IN_PROGRESS_LIST_COLUMNS = 'id, payment_status, last_saved_at, updated_at, final_title, title, theme, language, chat_language, character_data, story_bible, messages, answers, current_question, variation_seed, page_count, first_page_image_url';

export async function loadAllInProgress(explicitProfileId?: string | null): Promise<InProgressRow[]> {
  // 호출부가 이미 프로필을 **확정해서** 넘겼으면 그것을 쓴다(책장). localStorage 재조회는
  // "쓰는 쪽이 아직 안 썼을 수도 있는 값"을 다시 믿는 일이라, 확정된 값이 있으면 그게 우선이다.
  const pid = explicitProfileId ?? profileId();
  if (!pid) return [];
  const { data, error } = await supabase
    .from('stories')
    .select(IN_PROGRESS_LIST_COLUMNS)
    .eq('child_profile_id', pid)
    .eq('status', 'in-progress')
    .order('last_saved_at', { ascending: false });
  if (error) {
    console.error('loadAllInProgress failed', error);
    return [];
  }
  return ((data ?? []) as Record<string, unknown>[]).map((row) => {
    const savedAt = (row.last_saved_at as string) || (row.updated_at as string) || '';
    return {
      id: row.id as string,
      payment_status: (row.payment_status as string) ?? 'unpaid',
      dbUpdatedAt: savedAt ? new Date(savedAt).getTime() : 0,
      row,
    };
  });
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

  // 3) 부록 진행 저장본 — 책이 사라지면 함께 사라져야 한다.
  //
  // 🔴 이 정리는 저장소가 `localStorage`가 되면서 **필수가 됐다**(PRD-P1-002 A안 2026-08-08).
  //    `sessionStorage` 시절엔 탭을 닫으면 알아서 사라져 고아가 생길 수 없었다. 이제는
  //    지우지 않으면 **없는 책의 진행이 기기에 영구히 남는다** — purge-storage가 서버 쪽
  //    고아를 청소하듯, 기기 쪽 고아는 여기서 끊는다.
  // ⚠️ DB·스토리지 결과와 무관하게 시도한다. 부분 실패 후 재시도해도 멱등이고,
  //    "행은 못 지웠는데 진행만 지워진" 상태는 사용자에게 해롭지 않다(활동은 다시 하면 된다).
  if (plan.dbStoryId) {
    try {
      const { clearAppendixProgressFor } = await import('./appendix/appendixBus');
      clearAppendixProgressFor(plan.dbStoryId);
    } catch { /* 정리 실패가 삭제 자체를 되돌릴 이유는 아니다 */ }
  }

  return result;
}
