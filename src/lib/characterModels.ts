/**
 * 캐릭터 표준 shape — **이 제품에 프리셋 캐릭터는 없다. 전원 커스텀이다.**
 *
 * ⚠️ 타입 이름이 `BuiltIn*`인 것은 역사적 잔재다.
 * 2026-07-31 이전에는 프리셋 6종(루니·포포·투비·코코·밀리·리리)이 있었고, 이 타입은 그것들의
 * shape였다. 프리셋은 **앱 UI 어디에서도 도달 불가**한 상태로 남아 있었다 — 유일한 진입로가
 * `StoryStudio`의 `?character=` 쿼리 파라미터였는데 그 링크를 만드는 코드가 0건이었다.
 * 즉 URL을 손으로 쳐야만 닿았다. 편집장 결정(2026-07-31)으로 프리셋과 PNG 6장(≈14MB)을 삭제했다.
 *
 * **타입은 남긴다** — 커스텀 캐릭터도 `convertToBuiltInCharacter`로 이 shape가 되어
 * 7개 파일이 소비한다(StoryStudio·PreviewStory·StudioChatLog·storyStorage·bookTypes·DesignPreview).
 * 이름만 바꾸는 리네임은 7파일을 건드리므로 런칭 후 cleanup에서 한다.
 */

/**
 * 캐릭터 식별자. 프리셋이 사라져 실제 값은 `'custom'` 하나뿐이다.
 * (예전엔 프리셋 6종의 union이라 `id: 'custom' as BuiltInCharacterId` 같은 **거짓 캐스트**가
 *  필요했다 — 이제 캐스트 없이 참이다.)
 */
export type BuiltInCharacterId = 'custom';

export interface BuiltInCharacter {
  id: BuiltInCharacterId;
  name: string;
  /** 지은이(아이) 이름 — 표지 "지은이: OO". 첫 화면에서 입력, character에 실려 흐름. */
  authorName?: string;
  description: string;
  color: string;
  imageUrl?: string;
  /**
   * 그 초상의 Vision 얼굴 상자(정규화 0..1). `imageUrl`과 **한 쌍**이다 — 다른 초상의 상자를
   * 쓰면 엉뚱한 곳을 확대한다. 그래서 둘 다 같은 곳(`resolveCharacterPortrait*`)에서 나온다.
   */
  portraitFaceBox?: { x: number; y: number; w: number; h: number };
  intro: string;
  personality: string;
  dream: string;
  likes: string;
}
