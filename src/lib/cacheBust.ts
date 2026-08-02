/**
 * 재사용 가능한 Storage 경로의 public URL에 버전 쿼리를 붙여, 브라우저/CDN이
 * (덮어쓰기 전) 이전 이미지를 캐시로 서빙하는 것을 방지한다.
 *
 * 배경(버그): story-images 경로는 storyKey(= in-progress story id)로 키된다. 같은 경로에
 * upsert하면 getPublicUrl이 동일 URL을 반환하는데, 업로드에 cacheControl을 지정하지 않아
 * 기본(3600s) 캐시가 걸린다 → 브라우저가 이전 이미지를 서빙한다.
 * 업로드마다 버전을 부여해 URL을 유니크하게 만들어 stale 서빙을 차단한다.
 *
 * ⚠️ [2026-08-02] 원래 이 주석은 원인을 **story id 재사용**으로 짚었다("새 캐릭터가 이전
 * 캐릭터의 story id를 물려받는다"). 그 재사용은 `createInProgressStory`에서 제거됐으므로
 * 그 경로는 더 이상 없다. 다만 **같은 이야기 안에서 캐릭터를 다시 뽑는** 경우는 여전히
 * 같은 경로에 upsert하므로 이 방어는 유효하다 — 원인만 좁아졌다.
 */
export function withCacheBust(url: string, version: number = Date.now()): string {
  if (typeof url !== "string" || url.length === 0) return url;
  const sep = url.includes("?") ? "&" : "?";
  return `${url}${sep}v=${version}`;
}
