import { useState } from 'react';
import { EmotionType } from '@/lib/bookTypes';
import { generateSelStarterScene, SelStarterScene } from '@/api/sel';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Sparkles, Heart } from 'lucide-react';

interface EmotionStartPanelProps {
  onEmotionSelect: (scene: SelStarterScene, emotion: EmotionType) => void;
}

const emotions: { value: EmotionType; label: string; emoji: string; color: string }[] = [
  { value: 'joy', label: '기쁨', emoji: '😀', color: 'bg-yellow-100 hover:bg-yellow-200 border-yellow-300' },
  { value: 'worry', label: '걱정', emoji: '😟', color: 'bg-blue-100 hover:bg-blue-200 border-blue-300' },
  { value: 'anger', label: '화남', emoji: '😡', color: 'bg-red-100 hover:bg-red-200 border-red-300' },
  { value: 'excitement', label: '설렘', emoji: '✨', color: 'bg-purple-100 hover:bg-purple-200 border-purple-300' },
];

export const EmotionStartPanel = ({ onEmotionSelect }: EmotionStartPanelProps) => {
  const [selectedEmotion, setSelectedEmotion] = useState<EmotionType | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [preview, setPreview] = useState<SelStarterScene | null>(null);

  const handleEmotionClick = async (emotion: EmotionType) => {
    setSelectedEmotion(emotion);
    setIsLoading(true);
    setPreview(null);

    try {
      const scene = await generateSelStarterScene(emotion);
      setPreview(scene);
    } catch (error) {
      console.error('Failed to generate scene:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleContinueWithEmotion = () => {
    if (preview && selectedEmotion) {
      onEmotionSelect(preview, selectedEmotion);
    }
  };

  return (
    <section id="emotion-start" className="py-16 px-4 bg-gradient-to-b from-muted/20 to-background">
      <div className="max-w-5xl mx-auto space-y-8">
        {/* Header */}
        <div className="text-center space-y-4">
          <div className="flex items-center justify-center gap-2">
            <Heart className="w-8 h-8 text-primary" />
            <h2 className="text-4xl font-bold">감정으로 이야기 시작하기</h2>
          </div>
          <p className="text-lg text-muted-foreground">
            오늘 우리 아이는 어떤 감정인가요? 감정에 맞는 이야기로 시작해보세요!
          </p>
        </div>

        {/* Emotion Buttons */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {emotions.map((emotion) => (
            <Button
              key={emotion.value}
              onClick={() => handleEmotionClick(emotion.value)}
              disabled={isLoading}
              className={`h-32 flex-col gap-3 text-lg font-semibold transition-all ${emotion.color} text-foreground`}
              variant="outline"
            >
              <span className="text-5xl">{emotion.emoji}</span>
              <span>{emotion.label}</span>
            </Button>
          ))}
        </div>

        {/* Loading State */}
        {isLoading && (
          <Card className="bg-card/80 backdrop-blur-sm">
            <CardContent className="py-12 text-center">
              <div className="animate-spin inline-block mb-4">
                <Sparkles className="w-12 h-12 text-primary" />
              </div>
              <p className="text-lg text-muted-foreground">
                감정에 맞는 이야기를 준비하고 있어요...
              </p>
            </CardContent>
          </Card>
        )}

        {/* Preview */}
        {preview && !isLoading && (
          <Card className="bg-gradient-to-br from-primary/5 to-secondary/5 border-primary/20">
            <CardHeader>
              <CardTitle className="text-2xl flex items-center gap-2">
                <span className="text-3xl">{emotions.find((e) => e.value === selectedEmotion)?.emoji}</span>
                {emotions.find((e) => e.value === selectedEmotion)?.label} 이야기 미리보기
              </CardTitle>
              <CardDescription className="text-base">
                이 감정으로 시작하는 이야기예요
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Intro Text */}
              <p className="text-lg leading-relaxed">{preview.intro}</p>

              {/* Preview Image */}
              <div className="relative aspect-[16/9] rounded-xl overflow-hidden">
                <img
                  src={preview.imageUrl}
                  alt="Story scene preview"
                  className="w-full h-full object-cover"
                />
              </div>

              {/* Continue Button */}
              <Button
                onClick={handleContinueWithEmotion}
                size="lg"
                className="w-full text-lg h-14"
              >
                <Sparkles className="mr-2 w-5 h-5" />
                이 감정으로 이야기 계속하기
              </Button>
            </CardContent>
          </Card>
        )}
      </div>
    </section>
  );
};
