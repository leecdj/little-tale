import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { StoryChapter, VoiceStyle } from '@/lib/bookTypes';
import { generateTtsAudio, voiceOptions } from '@/api/tts';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { ChevronLeft, ChevronRight, Volume2, Pause, Home } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

// Mock story data - in production, fetch from API
const mockStory: StoryChapter[] = [
  {
    chapterNumber: 1,
    title: '이야기의 시작',
    text: '옛날 옛적에, 작은 마을에 용감한 친구가 살고 있었어요. 매일 신나는 모험을 꿈꾸던 친구는 오늘도 창문을 열고 하늘을 바라보았답니다.',
    imageUrl: 'https://images.unsplash.com/photo-1518709268805-4e9042af9f23?w=800&h=600',
  },
  {
    chapterNumber: 2,
    title: '새로운 친구',
    text: '숲 속을 걷다가 반짝이는 무언가를 발견했어요. 가까이 다가가자, 작은 요정이 손을 흔들며 인사를 건넸답니다.',
    imageUrl: 'https://images.unsplash.com/photo-1516540811014-71c092e7d1aa?w=800&h=600',
  },
  {
    chapterNumber: 3,
    title: '마법의 숲',
    text: '요정의 안내를 따라 깊은 숲으로 들어가자, 나무들이 노래를 부르고 꽃들이 춤을 추었어요. 정말 신비로운 곳이었답니다.',
    imageUrl: 'https://images.unsplash.com/photo-1513542789411-b6a5d4f31634?w=800&h=600',
  },
];

const VoiceReader = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { toast } = useToast();
  
  const [currentPage, setCurrentPage] = useState(0);
  const [selectedVoice, setSelectedVoice] = useState<VoiceStyle>('mother');
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const currentChapter = mockStory[currentPage];
  const totalPages = mockStory.length;

  const handleVoiceChange = (voice: VoiceStyle) => {
    setSelectedVoice(voice);
    if (isPlaying) {
      handleStop();
    }
  };

  const handlePlay = async () => {
    if (!currentChapter) return;

    setIsLoading(true);
    try {
      const audioUrl = await generateTtsAudio({
        storyId: id || 'mock-story',
        pageNumber: currentPage + 1,
        text: currentChapter.text,
        voiceStyle: selectedVoice,
      });

      if (audioRef.current) {
        audioRef.current.src = audioUrl;
        audioRef.current.play();
        setIsPlaying(true);
      }
    } catch (error) {
      console.error('Failed to generate audio:', error);
      toast({
        title: '오류가 발생했어요',
        description: '음성을 생성할 수 없어요',
        variant: 'destructive',
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleStop = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    setIsPlaying(false);
  };

  const handleAudioEnd = () => {
    setIsPlaying(false);
    // Auto advance to next page
    if (currentPage < totalPages - 1) {
      setTimeout(() => {
        setCurrentPage((prev) => prev + 1);
      }, 500);
    }
  };

  const goToPreviousPage = () => {
    if (currentPage > 0) {
      handleStop();
      setCurrentPage((prev) => prev - 1);
    }
  };

  const goToNextPage = () => {
    if (currentPage < totalPages - 1) {
      handleStop();
      setCurrentPage((prev) => prev + 1);
    }
  };

  useEffect(() => {
    const audio = new Audio();
    audio.addEventListener('ended', handleAudioEnd);
    audioRef.current = audio;

    return () => {
      audio.removeEventListener('ended', handleAudioEnd);
      audio.pause();
    };
  }, [currentPage]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-lilac/10 via-background to-mint/10">
      {/* Header */}
      <header className="sticky top-0 z-50 bg-card/80 backdrop-blur-sm border-b border-border">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigate(-1)}
              className="gap-2"
            >
              <ChevronLeft className="w-4 h-4" />
              뒤로가기
            </Button>
            <div className="text-sm text-muted-foreground">
              {currentPage + 1} / {totalPages}
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigate('/')}
              className="gap-2"
            >
              <Home className="w-4 h-4" />
              홈
            </Button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-5xl mx-auto px-4 py-8 space-y-8">
        {/* Voice Selection */}
        <Card>
          <CardContent className="py-6">
            <h3 className="text-lg font-semibold mb-4">목소리 선택하기</h3>
            <div className="flex flex-wrap gap-2">
              {voiceOptions.map((voice) => (
                <Button
                  key={voice.value}
                  variant={selectedVoice === voice.value ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => handleVoiceChange(voice.value)}
                  className="gap-2"
                >
                  <span>{voice.emoji}</span>
                  <span>{voice.label}</span>
                </Button>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Story Page */}
        <Card className="overflow-hidden">
          <CardContent className="p-0">
            {/* Image */}
            <div className="relative aspect-[16/10] bg-gradient-to-br from-primary/5 to-secondary/5">
              <img
                src={currentChapter.imageUrl}
                alt={currentChapter.title}
                className="w-full h-full object-cover animate-fade-in"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
              <div className="absolute bottom-6 left-6 right-6">
                <h2 className="text-3xl font-bold text-white mb-2">
                  {currentChapter.title}
                </h2>
              </div>
            </div>

            {/* Text */}
            <div className="p-8 space-y-6">
              <p className="text-xl leading-relaxed">{currentChapter.text}</p>

              {/* Controls */}
              <div className="flex items-center justify-between pt-4 border-t">
                <Button
                  variant="outline"
                  onClick={goToPreviousPage}
                  disabled={currentPage === 0}
                >
                  <ChevronLeft className="mr-2 w-4 h-4" />
                  이전
                </Button>

                <Button
                  size="lg"
                  onClick={isPlaying ? handleStop : handlePlay}
                  disabled={isLoading}
                  className="gap-2"
                >
                  {isLoading ? (
                    <>
                      <div className="animate-spin">⏳</div>
                      음성 준비 중...
                    </>
                  ) : isPlaying ? (
                    <>
                      <Pause className="w-5 h-5" />
                      멈추기
                    </>
                  ) : (
                    <>
                      <Volume2 className="w-5 h-5" />
                      읽어주기
                    </>
                  )}
                </Button>

                <Button
                  variant="outline"
                  onClick={goToNextPage}
                  disabled={currentPage === totalPages - 1}
                >
                  다음
                  <ChevronRight className="ml-2 w-4 h-4" />
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Progress Indicator */}
        <div className="flex gap-1 justify-center">
          {mockStory.map((_, idx) => (
            <div
              key={idx}
              className={`h-2 rounded-full transition-all ${
                idx === currentPage
                  ? 'w-8 bg-primary'
                  : idx < currentPage
                  ? 'w-2 bg-primary/50'
                  : 'w-2 bg-muted'
              }`}
            />
          ))}
        </div>
      </main>
    </div>
  );
};

export default VoiceReader;
