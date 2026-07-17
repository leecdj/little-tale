/**
 * [QA] URL ?seed=0..3 → companion 변주시드 고정 (실플레이 QA용 — 시드별 배경/goal 재현).
 * 범위 밖·미지정은 null → 호출부가 기존 랜덤 유지. 변주 선택일 뿐이라 결제·콘텐츠 게이트 무관(전 환경 허용).
 */
export function seedFromSearch(search: string): number | null {
  const raw = new URLSearchParams(search).get("seed")?.trim();
  return raw != null && /^[0-3]$/.test(raw) ? Number(raw) : null;
}
