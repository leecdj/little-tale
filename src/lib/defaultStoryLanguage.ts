/** 브라우저 언어가 영어면 English를 미리 고른다. 그 밖은 한국어. */
export function defaultStoryLanguage(): 'ko' | 'en' {
  try {
    return (navigator?.language ?? '').toLowerCase().startsWith('en') ? 'en' : 'ko';
  } catch {
    return 'ko';
  }
}
