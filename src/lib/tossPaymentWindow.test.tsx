import { describe, test, expect, beforeEach, afterEach, vi } from "vitest";
import {
  TOSS_WINDOW_NODE_IDS,
  closeTossPaymentWindow,
  trackTossPaymentWindow,
} from "@/lib/tossPaymentWindow";

/**
 * [축 B · 2026-09-05] **결제창을 뒤로가기로 닫으면 화면이 잠긴다** — 그 자리를 잠근다.
 *
 * 재현(Chrome, 라이브와 같은 `test_gck_` 키): `renderPaymentWindow()`는 `document.body`에
 * 디머(`z-index: 9999998` · `pointer-events: auto`)와 전면 iframe을 붙인다.
 *  · 토스 X 버튼으로 닫으면 → 둘 다 사라지고 아래 페이지 클릭이 산다
 *  · `history.back()`(폰 뒤로가기·스와이프백)으로 나가면 → **둘 다 남는다.** 디머 바깥을
 *    눌러도 안 닫히고, 그 아래 뜬 나가기 다이얼로그(`z-50`)는 클릭이 한 번도 닿지 않는다.
 *    복구 경로는 새로고침뿐이었다.
 *
 * 그래서 «누가 치우는가»를 이 모듈 하나로 정한다. 여기 계약이 깨지면 그 잠김이 그대로 돌아온다.
 */

/** 토스가 실제로 붙이는 모양 그대로 — id가 계약의 일부다(안전망이 이 id로 찾는다). */
function mountFakeTossLayer(): void {
  for (const id of TOSS_WINDOW_NODE_IDS) {
    const el = document.createElement("div");
    el.id = id;
    document.body.appendChild(el);
  }
}
const layerNodeCount = () =>
  TOSS_WINDOW_NODE_IDS.filter((id) => document.getElementById(id)).length;

describe("토스 결제창 정리", () => {
  beforeEach(() => {
    closeTossPaymentWindow(); // 모듈 변수 초기화 — 이 함수가 곧 리셋이다
    document.body.innerHTML = "";
  });
  afterEach(() => {
    closeTossPaymentWindow();
    document.body.innerHTML = "";
  });

  test("🔴 닫으면 SDK의 destroy()를 부른다", () => {
    const destroy = vi.fn();
    trackTossPaymentWindow({ destroy });
    closeTossPaymentWindow();
    expect(destroy).toHaveBeenCalledTimes(1);
  });

  test("🔴 뒤로가기(popstate) 한 번에 스스로 걷는다 — 재현된 그 잠김", () => {
    const destroy = vi.fn();
    mountFakeTossLayer();
    trackTossPaymentWindow({ destroy });
    expect(layerNodeCount()).toBe(2);

    window.dispatchEvent(new PopStateEvent("popstate"));

    expect(destroy).toHaveBeenCalledTimes(1);
    expect(layerNodeCount()).toBe(0);
  });

  test("🔴 destroy가 못 걷은 잔존 레이어는 안전망이 걷는다", () => {
    // SDK가 언젠가 정리에 실패하거나 핸들을 못 잡은 경우. 안전망이 없으면 «클릭이 전부
    // 유리막에 먹히는» 상태가 그대로 남는다 — 그게 이 파일이 막는 유일한 증상이다.
    mountFakeTossLayer();
    trackTossPaymentWindow({ destroy: () => { /* 아무것도 안 치운다 */ } });
    closeTossPaymentWindow();
    expect(layerNodeCount()).toBe(0);
  });

  test("🔴 핸들이 없어도 잔존 레이어를 걷는다 — 정리가 핸들에만 매이지 않는다", () => {
    mountFakeTossLayer();
    closeTossPaymentWindow();
    expect(layerNodeCount()).toBe(0);
  });

  test("🔴 두 번 닫아도 destroy는 한 번 — 연타·중복 경로에 안전하다", () => {
    // 시트 닫힘·언마운트·popstate가 같은 순간에 겹친다. 멱등하지 않으면 그중 하나가 던져
    // 나머지 정리가 통째로 멈춘다.
    const destroy = vi.fn();
    trackTossPaymentWindow({ destroy });
    closeTossPaymentWindow();
    closeTossPaymentWindow();
    expect(destroy).toHaveBeenCalledTimes(1);
  });

  test("🔴 destroy가 던져도 잔존 레이어는 걷힌다", () => {
    mountFakeTossLayer();
    trackTossPaymentWindow({ destroy: () => { throw new Error("SDK 내부 오류"); } });
    expect(() => closeTossPaymentWindow()).not.toThrow();
    expect(layerNodeCount()).toBe(0);
  });

  test("🔴 닫은 뒤의 popstate는 아무것도 하지 않는다 — 리스너가 새지 않는다", () => {
    const destroy = vi.fn();
    trackTossPaymentWindow({ destroy });
    closeTossPaymentWindow();
    destroy.mockClear();

    window.dispatchEvent(new PopStateEvent("popstate"));
    expect(destroy).not.toHaveBeenCalled();
  });

  test("🔴 bfcache 복귀(pageshow persisted)에서도 걷는다 — 크로스도큐먼트 뒤로가기", () => {
    // 같은 문서 안의 뒤로가기는 popstate지만, 다른 문서로 나갔다 돌아오는 뒤로가기는
    // bfcache 복원이라 popstate가 안 온다. 그때 살아 돌아오는 결제창은 이미 죽은 창이다.
    mountFakeTossLayer();
    trackTossPaymentWindow({ destroy: () => { /* noop */ } });
    window.dispatchEvent(Object.assign(new Event("pageshow"), { persisted: true }));
    expect(layerNodeCount()).toBe(0);
  });

  test("🔴 pagehide로는 걷지 않는다 — iOS 앱 전환이 살아 있는 결제창을 죽인다", () => {
    // pagehide는 «페이지가 사라진다»가 아니라 «잠깐 감춘다»에도 온다(iOS 앱 전환·탭 전환).
    // 거기서 걷으면 부모가 결제 중에 카드 앱을 다녀오는 사이 창이 사라진다.
    // 진짜로 문서가 사라지는 경우엔 DOM도 함께 사라지므로 걷을 것도 없다.
    const destroy = vi.fn();
    mountFakeTossLayer();
    trackTossPaymentWindow({ destroy });
    window.dispatchEvent(new Event("pagehide"));
    expect(destroy).not.toHaveBeenCalled();
    expect(layerNodeCount()).toBe(2);
  });
});
