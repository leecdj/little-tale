/**
 * internalAccount.ts — 운영자 본인 계정·기기를 성과 지표에서 뺀다(프런트 쪽).
 *
 * [2026-10-09 편집장] «admin 대시보드 성과를 추적할 때 내 계정까지 같이 있어 헷갈린다 — [비공개 메일]은 항상 제외».
 * 퍼널 카운터는 (날·단계) 합계라 나중에 못 뺀다 → **보내기 전에** 뺀다.
 * - 이 계정으로 로그인한 세션이면 보내지 않는다.
 * - 그리고 그 기기에 «내부 기기» 표식을 남긴다 — 로그아웃 뒤·익명으로 랜딩을 둘러봐도 그 기기는 계속 안 센다
 *   (운영자가 자기 랜딩을 확인하는 방문이 «방문·CTA»를 부풀리던 자리).
 * 서버(`supabase/functions/_shared/internalAccounts.ts`)·DB(`internal_accounts`)와 **같은 목록**이다.
 */
import { supabase } from "@/integrations/supabase/client";

/* [2026-10-10 편집장 «person6@example.com도 운영자 계정»] 폰 카카오 테스트 계정 · QA 재현 계정. 서버 `_shared/internalAccounts.ts`와 같은 목록. */
export const INTERNAL_EMAILS: readonly string[] = ["[비공개 메일]", "person6@example.com", "claude-qa-quickpay@littletale.co.kr"];

const DEVICE_KEY = "lt_internal_device";

/**
 * [2026-10-09 데이터 정합 감사] 진짜 손님이 오는 주소 — 이 밖(로컬 개발 서버·Vercel 미리보기)에서는
 * 퍼널을 보내지 않는다. 감사 실측: 개발 중 새로고침이 전부 실서비스 카운터에 쌓이고 있었다.
 * 서버 `_shared/internalAccounts.ts`의 `PRODUCTION_HOSTS`와 **같은 목록**이다(서버도 Origin으로 한 번 더 거른다).
 */
export const PRODUCTION_HOSTS: readonly string[] = ["littletale.co.kr", "www.littletale.co.kr"];

/** 지금 주소가 실서비스가 아닌가. 판단할 수 없으면 false(= 종전처럼 센다 — 서버가 한 번 더 거른다). */
export function isNonProductionHost(): boolean {
  try { return !PRODUCTION_HOSTS.includes(window.location.hostname.toLowerCase()); } catch { return false; }
}

export const isInternalEmail = (email: string | null | undefined): boolean =>
  !!email && INTERNAL_EMAILS.includes(email.trim().toLowerCase());

/** 이 기기가 운영자 기기로 표시됐나. 저장소가 막힌 브라우저에선 false(= 종전처럼 센다). */
export function isInternalDevice(): boolean {
  try { return localStorage.getItem(DEVICE_KEY) === "1"; } catch { return false; }
}

/** 운영자 계정이면 기기에 표식을 남기고 true. */
export function markIfInternal(email: string | null | undefined): boolean {
  if (!isInternalEmail(email)) return false;
  try { localStorage.setItem(DEVICE_KEY, "1"); } catch { /* noop */ }
  return true;
}

/** 지금 세션이 운영자 계정인가 — 그렇다면 기기 표식도 남긴다. getSession은 로컬 저장소 읽기라 네트워크 왕복이 없다. */
export async function isInternalSession(): Promise<boolean> {
  try {
    const { data } = await supabase.auth.getSession();
    return markIfInternal(data.session?.user?.email);
  } catch {
    return false;
  }
}
