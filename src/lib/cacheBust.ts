/**
 * 재사용 가능한 Storage 경로의 public URL에 버전 쿼리를 붙여, 브라우저/CDN이
 * (덮어쓰기 전) 이전 이미지를 캐시로 서빙하는 것을 방지한다.
 *
 * 배경(버그): story-images 경로는 storyKey(= 재사용될 수 있는 in-progress story id)로 키된다.
 * `getOrCreateInProgressStory`는 같은 child_profile의 가장 최신 in-progress 스토리를 재사용하므로,
 * 새 캐릭터가 이전 캐릭터의 story id를 물려받아 같은 경로에 upsert하고 getPublicUrl은 동일 URL을
 * 반환한다. 업로드에 cacheControl을 지정하지 않아 기본(3600s) 캐시가 걸리므로, 동일 URL이면
 * 브라우저가 이전 캐릭터의 이미지를 서빙한다 → "새 캐릭터 미리보기 티저에 지난 캐릭터 이미지".
 * 업로드마다 버전을 부여해 URL을 유니크하게 만들어 stale 서빙을 차단한다.
 */
export function withCacheBust(url: string, version: number = Date.now()): string {
  if (typeof url !== "string" || url.length === 0) return url;
  const sep = url.includes("?") ? "&" : "?";
  return `${url}${sep}v=${version}`;
}
