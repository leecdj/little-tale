import { useParams, useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ArrowLeft, BookOpen, Mic, Video, Download, Edit } from 'lucide-react';
import { TopNav } from '@/components/TopNav';

const StoryDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();

  // Mock story data - Replace with API call
  const story = {
    id: Number(id),
    title: '용의 비밀 정원',
    coverUrl: undefined,
    answeredQuestions: 12,
    totalQuestions: 30,
    lastUpdated: '2일 전',
    status: 'in_progress' as 'in_progress' | 'completed',
    description: '용기를 내어 비밀 정원을 탐험하는 루니의 모험 이야기',
    createdAt: '2024년 1월 15일',
    character: '루니',
  };

  const isComplete = story.status === 'completed' || story.answeredQuestions >= story.totalQuestions;

  const handleNavigate = (section: string) => {
    if (section === 'home') {
      navigate('/');
    } else if (section === 'top') {
      navigate('/dashboard');
    } else if (section === 'dashboard') {
      navigate('/dashboard');
    } else if (section === 'emotion') {
      navigate('/emotion');
    } else if (section === 'create') {
      navigate('/');
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-lilac/10 via-background to-mint/10">
      <TopNav onNavigate={handleNavigate} hideNavButtons />

      <main className="container mx-auto px-4 py-8 max-w-6xl">
        {/* Back Button */}
        <Button
          variant="ghost"
          onClick={() => navigate('/dashboard')}
          className="mb-4 gap-2 hover:gap-3 transition-all"
        >
          <ArrowLeft className="w-4 h-4" />
          내 대시보드로
        </Button>

        {/* Story Header */}
        <div className="grid lg:grid-cols-2 gap-8 lg:gap-12 mb-12">
          {/* Cover - Larger */}
          <div className="flex justify-center lg:justify-end">
            <Card className="aspect-[3/4] w-full max-w-md rounded-3xl overflow-hidden shadow-2xl">
              {story.coverUrl ? (
                <img src={story.coverUrl} alt={story.title} className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full bg-gradient-to-br from-lilac/20 via-sky/20 to-mint/20 flex items-center justify-center">
                  <BookOpen className="w-24 h-24 text-muted-foreground/30" />
                </div>
              )}
            </Card>
          </div>

          {/* Info */}
          <div className="space-y-6 flex flex-col justify-center">
            <div>
              <div className="flex items-center gap-2 mb-4">
                <span className="px-4 py-1.5 rounded-full bg-primary/10 text-primary text-sm font-bold">
                  {isComplete ? '✓ 완료' : '✏️ 작성 중'}
                </span>
                {story.character && (
                  <span className="px-4 py-1.5 rounded-full bg-secondary/10 text-secondary text-sm font-bold">
                    주인공: {story.character}
                  </span>
                )}
              </div>
              <h1 className="text-3xl lg:text-4xl font-bold mb-4 leading-tight">{story.title}</h1>
              <p className="text-base text-muted-foreground mb-6 leading-relaxed">{story.description}</p>
              
              <div className="flex items-center gap-3 text-sm text-muted-foreground">
                <span>{story.createdAt}</span>
                <span>•</span>
                <span>수정: {story.lastUpdated}</span>
              </div>
            </div>

            {/* Progress */}
            <Card className="p-6 rounded-2xl bg-gradient-to-br from-primary/5 to-secondary/5 border-primary/10">
              <div className="flex items-center justify-between mb-4">
                <span className="text-sm font-bold text-muted-foreground">답변 진행도</span>
                <span className="text-3xl font-bold bg-gradient-to-r from-primary to-secondary bg-clip-text text-transparent">
                  {story.answeredQuestions} / {story.totalQuestions}
                </span>
              </div>
              <div className="space-y-2">
                <div className="w-full bg-muted/50 rounded-full h-3 overflow-hidden shadow-inner">
                  <div
                    className="h-full bg-gradient-to-r from-primary via-secondary to-accent transition-all duration-500 shadow-sm"
                    style={{ width: `${(story.answeredQuestions / story.totalQuestions) * 100}%` }}
                  />
                </div>
                <p className="text-xs text-muted-foreground text-right font-medium">
                  {Math.round((story.answeredQuestions / story.totalQuestions) * 100)}% 완료
                </p>
              </div>
            </Card>

            {/* Action Buttons */}
            <div className="space-y-3 pt-2">
              {!isComplete && (
                <Button
                  onClick={() => navigate(`/story-studio/${story.id}`)}
                  size="lg"
                  className="w-full gap-2 rounded-2xl shadow-lg h-12 text-base font-bold"
                >
                  <Edit className="w-5 h-5" />
                  질문 계속하기
                </Button>
              )}
              
              <div className="relative">
                <Button
                  onClick={() => isComplete && navigate(`/preview/${story.id}`)}
                  disabled={!isComplete}
                  size="lg"
                  variant={isComplete ? "default" : "outline"}
                  className="w-full gap-2 rounded-2xl h-12 text-base font-bold disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <BookOpen className="w-5 h-5" />
                  {isComplete ? '완성된 동화책 읽기' : '동화책 읽기'}
                </Button>
                {!isComplete && (
                  <p className="text-xs text-muted-foreground text-center mt-2.5 flex items-center justify-center gap-1">
                    <span className="text-base">💡</span>
                    <span>{story.totalQuestions}개 질문을 모두 완료하면 동화책을 읽을 수 있어요</span>
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Special Features - Only show when complete */}
        {isComplete && (
          <div>
            <h2 className="text-xl font-bold mb-4 text-center">완성된 동화책으로 더 많은 것을</h2>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <Card
                className="p-4 rounded-xl cursor-pointer hover:shadow-lg transition-all hover:scale-[1.02] bg-gradient-to-br from-blue-50 to-blue-100 border-blue-200"
                onClick={() => navigate(`/voice-reader/${story.id}`)}
              >
                <div className="text-center space-y-2">
                  <div className="w-12 h-12 mx-auto rounded-full bg-blue-500/20 flex items-center justify-center">
                    <Mic className="w-6 h-6 text-blue-600" />
                  </div>
                  <h3 className="font-bold text-sm">음성 읽기</h3>
                  <p className="text-xs text-muted-foreground leading-tight">
                    AI가 읽어주는<br />동화
                  </p>
                </div>
              </Card>

              <Card
                className="p-4 rounded-xl cursor-pointer hover:shadow-lg transition-all hover:scale-[1.02] bg-gradient-to-br from-purple-50 to-purple-100 border-purple-200"
                onClick={() => navigate(`/animation/${story.id}`)}
              >
                <div className="text-center space-y-2">
                  <div className="w-12 h-12 mx-auto rounded-full bg-purple-500/20 flex items-center justify-center">
                    <Video className="w-6 h-6 text-purple-600" />
                  </div>
                  <h3 className="font-bold text-sm">애니메이션</h3>
                  <p className="text-xs text-muted-foreground leading-tight">
                    움직이는<br />동화 만들기
                  </p>
                </div>
              </Card>

              <Card className="p-4 rounded-xl cursor-pointer hover:shadow-lg transition-all hover:scale-[1.02] bg-gradient-to-br from-green-50 to-green-100 border-green-200">
                <div className="text-center space-y-2">
                  <div className="w-12 h-12 mx-auto rounded-full bg-green-500/20 flex items-center justify-center">
                    <BookOpen className="w-6 h-6 text-green-600" />
                  </div>
                  <h3 className="font-bold text-sm">실물 책</h3>
                  <p className="text-xs text-muted-foreground leading-tight">
                    진짜 책으로<br />제작하기
                  </p>
                </div>
              </Card>

              <Card className="p-4 rounded-xl cursor-pointer hover:shadow-lg transition-all hover:scale-[1.02] bg-gradient-to-br from-orange-50 to-orange-100 border-orange-200">
                <div className="text-center space-y-2">
                  <div className="w-12 h-12 mx-auto rounded-full bg-orange-500/20 flex items-center justify-center">
                    <Download className="w-6 h-6 text-orange-600" />
                  </div>
                  <h3 className="font-bold text-sm">PDF 다운로드</h3>
                  <p className="text-xs text-muted-foreground leading-tight">
                    내 기기에<br />저장하기
                  </p>
                </div>
              </Card>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};

export default StoryDetail;
