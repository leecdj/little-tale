import { supabase } from "@/integrations/supabase/client";

/**
 * [2026-10-10 편집장 «사진 주인공이 너무 느리다»] 사진을 **고른 순간** 엔진의 ①(기본 주인공)을 미리 그린다.
 * ①은 옷(마법사·요정…) 선택과 무관해서, 손님이 이름을 쓰고 1분/15분을 누르는 동안 끝난다.
 * 그리기 때는 이 그림을 같이 보내 엔진이 ②(옷 입히기)만 한다 — 웜 기준 ~8초.
 *
 * 🔴 들고 있는 것은 **그림**(엔진이 그린 기본 주인공)이지 사진이 아니다. 메모리에만 두고(새로고침이면 사라진다),
 *    쓰거나 사진이 바뀌면 버린다. 실패·시간 초과는 조용히 null — 그때는 종전처럼 두 단계를 한 번에 그린다.
 * 이 요청이 GPU도 깨운다(따로 «깨우기»가 필요 없다).
 */
let pending: { photo: string; promise: Promise<string | null> } | null = null;

export function startChildPhotoBase(photo: string): void {
  if (pending?.photo === photo) return;
  const promise = supabase.functions
    .invoke("child-photo-hero", { body: { mode: "base", photo } })
    .then(({ data, error }) => {
      const base = (data as { base?: unknown } | null)?.base;
      return !error && typeof base === "string" && base.startsWith("data:image/") ? base : null;
    })
    .catch(() => null);
  pending = { photo, promise };
}

/** 그 사진의 미리 그린 ①을 기다려 받는다(최대 waitMs). 한 번 쓰면 버린다. 없거나 다른 사진이면 null. */
export async function takeChildPhotoBase(photo: string, waitMs: number): Promise<string | null> {
  const p = pending;
  pending = null;
  if (!p || p.photo !== photo) return null;
  return Promise.race([p.promise, new Promise<null>((r) => setTimeout(() => r(null), waitMs))]);
}

export function dropChildPhotoBase(): void {
  pending = null;
}

const WARM_KEY = "lt-photo-gpu-warm";
/**
 * [2026-10-12 편집장 «사진 넣을 때 ①·② 열리는 게 너무 오래 걸린다»] 사진 GPU는 5분 쉬면 잠들고 깨는 데 ~1분(콜드 62초).
 * 손님이 주인공 단계(★2)에 들어오는 순간 미리 깨운다 — 이름 쓰고 사진 고르는 동안 일어난다. 세션 1번만(비용: 깨운 뒤 5분 켜짐).
 * 실패는 조용히 무시(사진 그리기는 그대로 동작 — 조금 늦을 뿐).
 */
export function warmChildPhotoGpu(): void {
  try {
    if (sessionStorage.getItem(WARM_KEY)) return;
    sessionStorage.setItem(WARM_KEY, "1");
  } catch {
    return;
  }
  void supabase.functions.invoke("child-photo-hero", { body: { mode: "warm" } }).catch(() => null);
}
