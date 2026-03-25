import { useEffect } from 'react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { BookOpen, Eye, Heart } from 'lucide-react';
import { useEmotion } from '@/contexts/EmotionContext';
import { EMOTION_CONFIG } from '@/lib/emotionTypes';

export const SelStoriesSection = () => {
  const { emotionState, refreshSelStories } = useEmotion();

  useEffect(() => {
    refreshSelStories();
  }, []);

  return (
    <Card className="p-6 sm:p-8 rounded-3xl shadow-lg">
      <h2 className="text-2xl sm:text-3xl font-bold mb-6">
        감정을 담은 나의 동화책들 💖
      </h2>

      {emotionState.selStories.length === 0 ? (
        <div className="text-center py-12 text-muted-foreground">
          <BookOpen className="w-12 h-12 mx-auto mb-4 opacity-50" />
          <p>아직 만든 동화책이 없어요</p>
          <p className="text-sm">감정을 선택하고 동화를 만들어보세요!</p>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {emotionState.selStories.map((story) => {
            const emotionConfig = EMOTION_CONFIG[story.mainEmotion];
            const createdDate = new Date(story.createdAt);
            
            return (
              <Card 
                key={story.id} 
                className={`p-5 rounded-2xl border-2 hover:border-primary/50 transition-all overflow-hidden`}
              >
                {/* Cover with emotion color */}
                <div className={`aspect-[3/4] rounded-xl bg-gradient-to-br ${emotionConfig.color} flex items-center justify-center mb-4`}>
                  <div className="text-center">
                    <span className="text-6xl mb-2 block">{emotionConfig.emoji}</span>
                    <p className="text-sm font-semibold px-4">{story.title}</p>
                  </div>
                </div>

                {/* Info */}
                <div className="mb-4">
                  <div className="flex items-center gap-2 mb-2">
                    <Heart className="w-4 h-4 text-primary" />
                    <span className="text-sm font-medium">{emotionConfig.label}</span>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {story.chapters.length}개 챕터 · {createdDate.toLocaleDateString()}
                  </p>
                  {story.avatarName && (
                    <p className="text-xs text-muted-foreground">
                      주인공: {story.avatarName}
                    </p>
                  )}
                </div>

                {/* Actions */}
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    className="flex-1 rounded-full text-xs gap-1"
                  >
                    <Eye className="w-3 h-3" />
                    읽기
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    className="flex-1 rounded-full text-xs"
                  >
                    감정 보기
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </Card>
  );
};
