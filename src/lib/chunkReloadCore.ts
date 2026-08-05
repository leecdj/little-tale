/**
 * chunkReloadCore.ts — "청크를 못 받았을 때 새로고침해도 되는가"의 **판정 규칙**.
 * 배선(window 이벤트·location)은 `main.tsx`가 진다. 여기는 순수 — 그래야 규칙을 테스트로 잠근다.
 *
 * ## 왜 생겼나 (2026-08-05 로컬 재현)
 * 라우트가 route-lazy면 화면 코드가 별도 청크로 나간다. 그런데 **배포가 나가면 옛 청크 URL이
 * 사라진다** — 게다가 404가 아니라 SPA fallback이 `200 + text/html`을 돌려주므로(프로덕션
 * 실측 4/4) JS 자리에 HTML이 와서 모듈 로드가 깨진다.
 *
 * 결정론적 재현(빌드 A로 탭을 열어두고 서버를 빌드 B로 바꾼 뒤 lazy 라우트로 이동):
 *   `TypeError: Failed to fetch dynamically imported module: …/Terms-DM5KxI3W.js`
 *   → 화면은 AppErrorBoundary("앗, 이야기가 잠깐 멈췄어요")
 *   → **"다시 해보기"로 회복되지 않는다** — React의 `lazy`는 거부된 promise를 물고 있어서
 *      boundary 상태만 리셋해봐야 같은 에러가 다시 난다. 실탈출구는 전체 재적재뿐이다.
 *
 * 위험의 크기: main 머지가 최근 24시간 78회(≈18분 간격)인데 책 만들기 세션은 5~15분이다.
 * 즉 세션과 배포가 겹치는 것이 예외가 아니라 정상이다. 지금 안 터진 이유는 사용자가 없어서다.
 *
 * ## 규칙
 *   1. 마지막 자동 새로고침이 창(30초) 안이면 **하지 않는다.** 두 번째 실패는 배포 때문이
 *      아니라는 뜻이고, 계속 새로고침하면 아이 앞에서 화면이 영원히 깜빡인다.
 *   2. 기록을 못 하면(스토리지 차단) **하지 않는다** — 기록 없이 새로고침하면 1번 규칙이
 *      무력해져 무한 루프가 된다. 이때는 기존 동작(에러 화면 + "처음으로")을 그대로 둔다.
 *      즉 이 판정은 **fail-closed**다: 확신이 없으면 새 동작을 하지 않는다.
 *   3. 저장된 값이 미래면(기기 시계 변경) 신뢰하지 않고 0으로 본다.
 *   4. **오프라인이면 하지 않는다.** 청크를 못 받는 이유는 배포만이 아니다 — 모바일에서
 *      순간 끊기면 같은 실패가 난다. 그때 재적재하면 SPA가 통째로 사라지고 브라우저
 *      오프라인 화면으로 떨어진다. 앱 안에 남아 에러 화면 + "처음으로"를 주는 쪽이 낫다.
 *
 * ⚠️ **스코프**: 이 판정을 `window`의 `vite:preloadError`에 전역으로 걸면 안 된다.
 *    그러면 라우트 청크뿐 아니라 **게임 프리페치**(`registry.ts` — "실패는 조용히 통과"가
 *    계약)·홈 idle 프리로드·Toss SDK 로드까지 함께 걸려, 아이가 아무것도 안 눌렀는데
 *    챗 도중 화면이 재적재된다. 호출부는 **라우트 청크 로드 실패 한 곳뿐**이어야 한다
 *    (`App.tsx`의 `lazyRoute`).
 */

/** 자동 새로고침 시각을 남기는 자리. sessionStorage — 탭을 닫으면 잊는 것이 맞다. */
export const CHUNK_RELOAD_KEY = 'ww_chunk_reload_at';

/**
 * 재시도 억제 창. 배포 직후 한 번 새로고침하면 새 index.html을 받으므로 그걸로 끝난다.
 * 30초는 "느린 회선에서 재적재가 끝나기까지"보다 넉넉하고, 사람이 같은 화면을 다시
 * 시도하기까지보다는 짧다.
 */
export const CHUNK_RELOAD_WINDOW_MS = 30_000;

export interface ChunkReloadDeps {
  now: () => number;
  /** 마지막 자동 새로고침 시각. 못 읽으면 throw해도 된다(판정이 알아서 fail-closed). */
  read: () => string | null;
  write: (value: string) => void;
  /** 지금 온라인인가. 판정 불가면 `true`로 준다(브라우저 기본값과 같게). */
  isOnline: () => boolean;
}

export function shouldReloadForChunkError(deps: ChunkReloadDeps): boolean {
  // 오프라인이면 재적재가 앱을 없앤다 — 스토리지를 건드리기 전에 먼저 막는다.
  try {
    if (!deps.isOnline()) return false;
  } catch {
    /* 판정 불가 — 온라인으로 보고 계속한다 */
  }

  let last = 0;
  try {
    const raw = deps.read();
    last = raw ? Number(raw) : 0;
    if (!Number.isFinite(last)) last = 0;
  } catch {
    // 읽지 못하면 쓰지도 못할 공산이 크다 → 억제 창을 못 지키므로 새로고침하지 않는다.
    return false;
  }

  const now = deps.now();
  if (last > now) last = 0; // 시계가 뒤로 간 경우 — 저장값을 믿지 않는다
  if (now - last < CHUNK_RELOAD_WINDOW_MS) return false;

  try {
    deps.write(String(now));
  } catch {
    return false; // 기록 실패 = 무한 루프 위험 → 하지 않는다
  }
  return true;
}
