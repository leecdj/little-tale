/** story-hints 요청용: ①② 이전 본문만 */
export function stripQuestionForStoryHints(text: string): string {
  return String(text ?? "")
    .split(/[①②]/)[0]
    .trim();
}
