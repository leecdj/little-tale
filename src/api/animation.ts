export interface AnimationRequest {
  storyId: string;
  pageNumber: number;
  sceneText: string;
  imageUrl: string;
  effects: string[];
}

export async function generateSceneAnimation(
  params: AnimationRequest
): Promise<string> {
  // Simulate API delay
  await new Promise((resolve) => setTimeout(resolve, 3000));

  console.log('Generating animation for:', params);

  // Mock: return a placeholder video URL
  // In production, this would call a video generation API
  return 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4';
}

export const animationEffects = [
  { value: 'blink', label: '깜빡이기', emoji: '👁️' },
  { value: 'walk', label: '걷기', emoji: '🚶' },
  { value: 'sparkle', label: '반짝이기', emoji: '✨' },
  { value: 'float', label: '둥둥 떠다니기', emoji: '🎈' },
  { value: 'wave', label: '손 흔들기', emoji: '👋' },
];
