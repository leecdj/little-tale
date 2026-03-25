import { useState, useEffect } from 'react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { EmotionType, EMOTION_CONFIG, SelStoryChapter } from '@/lib/emotionTypes';
import { BookOpen, Send, CheckCircle } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import * as selStoryApi from '@/api/selStory';

interface SelStoryCreatorSectionProps {
  storyId: string;
  initialTitle: string;
  emotion: EmotionType;
  childText: string;
  onComplete: (chapters: SelStoryChapter[]) => void;
}

export const SelStoryCreatorSection = ({ 
  storyId, 
  initialTitle, 
  emotion, 
  childText,
  onComplete 
}: SelStoryCreatorSectionProps) => {
  const [title, setTitle] = useState(initialTitle);
  const [chapters, setChapters] = useState<SelStoryChapter[]>([]);
  const [currentPrompt, setCurrentPrompt] = useState('이야기를 어떻게 시작할까요?');
  const [userInput, setUserInput] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [isComplete, setIsComplete] = useState(false);
  const { toast } = useToast();

  const emotionConfig = EMOTION_CONFIG[emotion];

  const handleAddChapter = async () => {
    if (!userInput.trim()) {
      toast({
        title: '답변을 입력해주세요',
        variant: 'destructive',
      });
      return;
    }

    setIsGenerating(true);
    try {
      const result = await selStoryApi.generateNextSelChapter({
        storyId,
        currentChapters: chapters,
        childInput: userInput,
      });

      setChapters(prev => [...prev, result.nextChapter]);
      setCurrentPrompt(result.nextPrompt);
      setUserInput('');

      if (chapters.length >= 19) {
        setIsComplete(true);
      }
    } catch (error) {
      toast({
        title: '챕터 생성 실패',
        description: '다시 시도해주세요.',
        variant: 'destructive',
      });
    } finally {
      setIsGenerating(false);
    }
  };

  const handleComplete = () => {
    if (chapters.length < 15) {
      toast({
        title: '이야기가 너무 짧아요',
        description: '최소 15개의 챕터를 만들어주세요.',
        variant: 'destructive',
      });
      return;
    }

    onComplete(chapters);
  };

  return (
    <Card className="p-6 sm:p-8 rounded-3xl shadow-lg" id="story-creator">
      <div className="mb-6">
        <h2 className="text-2xl sm:text-3xl font-bold mb-4">
          감정을 담은 동화 만들기 ✨
        </h2>
        
        {/* Emotion Summary */}
        <div className="flex items-center gap-3 p-4 rounded-2xl bg-gradient-to-r from-primary/10 to-secondary/10 mb-4">
          <span className="text-4xl">{emotionConfig.emoji}</span>
          <div>
            <p className="font-semibold">{emotionConfig.label}</p>
            <p className="text-sm text-muted-foreground">"{childText}"</p>
          </div>
        </div>

        {/* Title */}
        <div className="mb-4">
          <label className="text-sm text-muted-foreground mb-2 block">동화책 제목</label>
          <Input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="text-lg font-semibold rounded-2xl"
            placeholder="동화책 제목을 입력하세요"
          />
        </div>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        {/* Left: Conversation Area */}
        <div className="space-y-4">
          <Card className="p-4 rounded-2xl bg-muted/30">
            <h3 className="font-semibold mb-3">🎭 AI와 함께 이야기 만들기</h3>
            
            {chapters.length > 0 && (
              <div className="mb-4 p-3 rounded-xl bg-background">
                <p className="text-sm text-muted-foreground mb-2">마지막 장면</p>
                <p className="text-sm">{chapters[chapters.length - 1].text}</p>
              </div>
            )}

            <div className="mb-4">
              <p className="font-medium mb-3">{currentPrompt}</p>
              <Textarea
                value={userInput}
                onChange={(e) => setUserInput(e.target.value)}
                placeholder="여기에 답변을 입력하세요..."
                className="min-h-[100px] rounded-2xl"
                disabled={isGenerating || isComplete}
              />
            </div>

            <Button
              onClick={handleAddChapter}
              disabled={isGenerating || isComplete || !userInput.trim()}
              className="w-full rounded-full gap-2"
            >
              <Send className="w-4 h-4" />
              {isGenerating ? '생성 중...' : '다음 장면 만들기'}
            </Button>
          </Card>

          {/* Progress */}
          <div className="text-center p-4 rounded-2xl bg-muted/30">
            <p className="text-sm text-muted-foreground mb-2">진행 상황</p>
            <p className="text-2xl font-bold">
              {chapters.length} / 20-25 페이지
            </p>
            {chapters.length >= 15 && (
              <Button
                onClick={handleComplete}
                className="mt-4 rounded-full gap-2"
                size="lg"
              >
                <CheckCircle className="w-5 h-5" />
                동화 완성하기
              </Button>
            )}
          </div>
        </div>

        {/* Right: Chapter List */}
        <div>
          <Card className="p-4 rounded-2xl bg-muted/30 max-h-[600px] overflow-y-auto">
            <h3 className="font-semibold mb-4 flex items-center gap-2">
              <BookOpen className="w-5 h-5" />
              만들어진 챕터
            </h3>
            
            {chapters.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-8">
                아직 만들어진 챕터가 없어요
              </p>
            ) : (
              <div className="space-y-3">
                {chapters.map((chapter) => (
                  <Card key={chapter.chapterNumber} className="p-3 rounded-xl border-2">
                    <div className="flex items-start gap-3">
                      <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
                        <span className="text-sm font-bold">{chapter.chapterNumber}</span>
                      </div>
                      <div className="flex-1">
                        <p className="font-semibold text-sm mb-1">{chapter.title}</p>
                        <p className="text-xs text-muted-foreground line-clamp-2">
                          {chapter.text}
                        </p>
                      </div>
                    </div>
                  </Card>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>
    </Card>
  );
};
