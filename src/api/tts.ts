import { VoiceStyle } from '@/lib/bookTypes';

export interface TtsAudioRequest {
  storyId: string;
  pageNumber: number;
  text: string;
  voiceStyle: VoiceStyle;
}

export async function generateTtsAudio(
  params: TtsAudioRequest
): Promise<string> {
  // Simulate API delay
  await new Promise((resolve) => setTimeout(resolve, 2000));

  // Mock: return a placeholder audio URL
  // In production, this would call Lovable AI or ElevenLabs API
  console.log('Generating TTS for:', params);
  
  // Return a mock audio URL (silent audio for demo purposes)
  return 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=';
}

export const voiceOptions: { value: VoiceStyle; label: string; emoji: string }[] = [
  { value: 'mother', label: '엄마 목소리', emoji: '👩' },
  { value: 'father', label: '아빠 목소리', emoji: '👨' },
  { value: 'teacher', label: '선생님 목소리', emoji: '👩‍🏫' },
  { value: 'grandma', label: '할머니 목소리', emoji: '👵' },
  { value: 'animal', label: '귀여운 동물', emoji: '🐻' },
];
