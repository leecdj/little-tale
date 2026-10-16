import { isInternalDevice, isInternalSession, isNonProductionHost } from '@/lib/internalAccount';
import { isMetaPixelEnabled } from '@/lib/metaPixelFlag';
/* 🔴 판정 코어는 **import 없는 파일**로 뺐다 — `node --test` 에서 행동으로 시험하기 위해서다
   (1차 검수: 소스 문자열 자[尺]는 판정을 뒤집는 미끼를 통과시켰다). */
import { pixelPathAllowed, referrerAllowed } from '@/lib/metaPixelPaths';
export { pixelPathAllowed, referrerAllowed } from '@/lib/metaPixelPaths';
import type { ClientFunnelStage } from '@/lib/funnelClient';

/**
 * 메타 픽셀 — **광고 최적화 신호 전용**. 스위치는 `metaPixelFlag.ts` 하나다.
 *
 * 🔴 **관리자 숫자의 진실은 여기가 아니다.** 우리 퍼널(`funnelClient.ts` → `track-funnel`)이
 *    정본이고, 픽셀은 「메타에게 누구에게 광고를 보여 줄지 가르치는」 용도로만 쓴다.
 *
 * ## 이 파일이 지키는 단 하나의 약속
 *
 * **아이 이름·사진·책 내용·책 식별자가 메타로 가지 않는다.** 처리방침에 그렇게 적었으므로
 * 이건 취향이 아니라 **계약**이다. 브라우저 픽셀은 이벤트 인자만이 아니라 **주소(`dl`)와
 * 리퍼러(`rl`)를 제 마음대로 같이 보내고, 그 둘을 갈아 끼울 수단이 없다.** 그래서 방어가
 * 인자 검사가 아니라 **「어디서 쏘는가」와 「어디서 왔는가」** 양쪽이다.
 *
 * ## 🔴 1차 검수(2026-10-16)가 뚫은 구멍 넷 — 전부 여기서 막는다
 *
 * ① **차단 목록(deny-list)이었다.** 새 라우트가 생기면 기본이 「샌다」였고, 실제로
 *    `/login?returnTo=%2Fpreview%2F<id>` 가 이미 구멍이었다. ⇒ **허용 목록**으로 뒤집었다.
 * ② **SPA 자동 PageView 를 안 막았다.** 픽셀은 제 스스로 history 를 후킹해, 앱이 부르지
 *    않아도 경로가 바뀌면 PageView 를 보낸다 — 우리 경로 검사를 **통째로 우회**한다.
 *    `autoConfig=false` 는 이걸 덮지 않는다. ⇒ `fbq.disablePushState = true`.
 * ③ **리퍼러로 샜다.** 책 화면에서 `location.href='/'` 로 나가면(로그아웃·오류 복구) 다음
 *    PageView 의 `rl` 에 책 주소가 실린다. ⇒ 리퍼러 경로도 같은 자로 잰다.
 * ④ **Purchase 가 navigate 와 경쟁했다.** 경로 검사가 `await` 앞이라, await 가 풀릴 땐 이미
 *    `/preview/:id` 였다 — 안 나가거나(사실상 0건) 책 주소를 달고 나갔다. ⇒ `await` **뒤에
 *    다시** 재고, 호출부는 발사가 끝날 때까지 **navigate 를 미룬다**(상한 시간 있음).
 */

/** Aside 가 만든 데이터셋(광고 계정 act_495075140606034). 공개 식별자라 번들에 실려도 된다. */
export const META_PIXEL_ID = '1077688605135509';

/** 지금 이 화면에서 쏴도 되는가 — **주소와 리퍼러를 둘 다** 본다(판정은 `metaPixelPaths.ts`). */
function hereAllowed(): boolean {
  if (typeof location === 'undefined') return false;
  if (!pixelPathAllowed(location.pathname)) return false;
  return referrerAllowed(typeof document === 'undefined' ? '' : document.referrer, location.origin);
}

/** 우리 단계 → 메타 표준 이벤트. 목록에 없으면 **안 보낸다**(모르는 것을 지어내지 않는다). */
const STAGE_EVENT: Partial<Record<ClientFunnelStage, string>> = {
  landing_view: 'PageView',
  landing_cta_clicked: 'Lead',
  quick_book_ready: 'ViewContent',
  together_book_ready: 'ViewContent',
  paywall_shown: 'InitiateCheckout',
  checkout_opened: 'InitiateCheckout',
};

export const metaEventFor = (stage: ClientFunnelStage): string | undefined => STAGE_EVENT[stage];

type Fbq = ((...args: unknown[]) => void) & {
  queue?: unknown[]; loaded?: boolean; version?: string; push?: unknown;
  callMethod?: unknown; disablePushState?: boolean; allowDuplicatePageViews?: boolean;
};
const win = () => (typeof window === 'undefined' ? undefined : (window as unknown as { fbq?: Fbq; _fbq?: Fbq }));

let booted = false;

/**
 * 메타 표준 스니펫. 순서가 **전부 계약**이다:
 *   `disablePushState` → `autoConfig=false` → `init`
 * 뒤집히면 ⑴픽셀이 SPA 이동마다 혼자 PageView 를 보내거나 ⑵자동 수집이 한 번 돌고 나서 꺼진다.
 */
export function initMetaPixel(): void {
  const w = win();
  if (booted || !w || !isMetaPixelEnabled()) return;
  if (isNonProductionHost() || isInternalDevice()) return;
  if (!hereAllowed()) return;
  booted = true;

  if (!w.fbq) {
    const n: Fbq = Object.assign(
      (...args: unknown[]) => {
        if (n.callMethod) (n.callMethod as (...a: unknown[]) => void)(...args);
        else (n.queue ??= []).push(args);
      },
      { queue: [] as unknown[], loaded: true, version: '2.0' },
    );
    n.push = n; // 표준 스니펫과 같은 모양 — 메타 스크립트가 이 속성을 본다
    w.fbq = n;
    w._fbq ??= n;
  }
  /* 🔴 스크립트가 로드되기 **전에** 세팅해야 효과가 있다 — 로드 후면 이미 후킹이 끝난다. */
  w.fbq!.disablePushState = true;        // SPA 이동마다 픽셀이 혼자 PageView 를 보내는 것을 막는다
  w.fbq!.allowDuplicatePageViews = false;
  w.fbq!('set', 'autoConfig', false, META_PIXEL_ID); // 버튼 글자 수집 끔 — init **앞**이어야 한다
  w.fbq!('init', META_PIXEL_ID);                     // 둘째 인자 없음 = 고급 매칭 안 씀

  if (!document.querySelector('script[data-lt-fbq]')) {
    const s = document.createElement('script');
    s.async = true;
    s.src = 'https://connect.facebook.net/en_US/fbevents.js';
    s.setAttribute('data-lt-fbq', '1');
    document.head.appendChild(s);
  }
}

/** 이벤트 id — 나중에 서버 전송(전환 API)을 붙일 때 중복 제거에 쓴다. */
function eventIdFor(seed?: string): string {
  /* 🔴 [검수] 난수로 만들면 서버가 같은 결제에 **같은 id** 를 못 낸다 — 중복 제거가 애초에
     불가능해진다(주석의 의도와 정반대였다). 씨앗이 있으면 **결정론적**으로 만든다. */
  if (seed) {
    let h = 0x811c9dc5;
    for (let i = 0; i < seed.length; i++) { h ^= seed.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
    return `lt_${seed.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40)}_${h.toString(36)}`;
  }
  try {
    if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  } catch { /* noop */ }
  return `e${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
}

/** 보내는 자리는 **여기 하나**다 — 늘어나면 전수로 지킬 수 없다(자[尺]가 개수를 센다). */
function send(event: string, params: Record<string, unknown> | undefined, seed?: string): boolean {
  const w = win();
  if (!w?.fbq) return false;
  w.fbq('track', event, params ?? {}, { eventID: eventIdFor(seed) });
  return true;
}

/**
 * 퍼널 단계 하나를 메타에도 알린다. **`trackFunnel` 의 모든 가드를 통과한 뒤에만** 불린다.
 * 🔴 인자에 단계 이름조차 싣지 않는다 — 표준 이벤트 이름만 간다.
 */
export function trackMetaStage(stage: ClientFunnelStage): void {
  if (!isMetaPixelEnabled()) return;
  const event = metaEventFor(stage);
  if (!event) return;
  if (!hereAllowed()) return;
  initMetaPixel();
  send(event, undefined);
}

/**
 * 결제 확정 — `/payment/success`(허용 목록) 에서 서버 승인 뒤 **1회**.
 *
 * 🔴 **`Promise<boolean>` 을 돌려주는 이유**(검수 ④): 호출부가 이 함수를 `void` 로 버리고
 *    곧바로 `navigate('/preview/:id')` 하면, `await` 가 풀릴 때 주소는 이미 책 주소다 —
 *    안 나가거나 책 주소를 달고 나간다. 그래서 호출부는 **이 약속이 끝날 때까지 기다린다**.
 * ⚠️ 쿼리도 문제다 — `/payment/success?paymentKey=…&orderId=…` 를 픽셀이 `dl` 에 통째로
 *    싣는다. 그래서 발사 **전에** 주소에서 쿼리를 걷는다(`history.replaceState`). 화면은
 *    그대로고, 이 페이지는 쿼리를 이미 다 읽은 뒤다.
 */
export async function trackMetaPurchase(amountKrw: number, orderId: string): Promise<boolean> {
  if (!isMetaPixelEnabled()) return false;
  if (!Number.isFinite(amountKrw) || amountKrw <= 0) return false;
  if (isNonProductionHost() || isInternalDevice()) return false;
  if (!hereAllowed()) return false;
  if (await isInternalSession()) return false;
  /* 🔴 `await` **뒤에 다시** 잰다 — 그 사이에 화면이 넘어갔을 수 있다(검수 ④의 그 창). */
  if (!hereAllowed()) return false;

  const key = `ltMetaPurchase:${orderId}`;
  try {
    if (sessionStorage.getItem(key) === '1') return false; // confirm 은 멱등 — 재시도로 두 번 올 수 있다
  } catch { /* 저장소가 막혔으면 중복 위험을 안고 보낸다 — 0건보다 낫다 */ }

  /* 주소에서 결제 쿼리를 걷는다 — 픽셀이 `dl` 로 통째 전송하기 **전에**. */
  try {
    if (location.search) history.replaceState(history.state, '', location.pathname);
  } catch { /* noop */ }

  initMetaPixel();
  const sent = send('Purchase', { value: amountKrw, currency: 'KRW' }, orderId);
  /* 🔴 **보낸 뒤에** 중복 키를 찍는다 — 앞에 찍으면 못 보낸 경우에도 재시도가 막힌다(검수). */
  if (sent) { try { sessionStorage.setItem(key, '1'); } catch { /* noop */ } }
  return sent;
}
