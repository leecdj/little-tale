import { useParams, useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ArrowLeft, Play, Download, Share2 } from 'lucide-react';
import { TopNav } from '@/components/TopNav';
import { AnimationGeneratorPanel } from '@/components/AnimationGeneratorPanel';

const AnimationView = () => {
  const { id } = useParams();
  const navigate = useNavigate();

  const handleNavigate = (section: string) => {
    if (section === 'home') {
      navigate('/');
    } else if (section === 'top' || section === 'dashboard') {
      navigate('/dashboard');
    } else if (section === 'emotion') {
      navigate('/emotion');
    } else if (section === 'create') {
      navigate('/');
    }
  };

  // Mock chapters for animation
  const chapters = [
    { chapterNumber: 1, title: '1장: 비밀 정원 발견', text: '루니는 반짝이는 문을 발견했어요.', imageUrl: undefined },
    { chapterNumber: 2, title: '2장: 마법의 열쇠', text: '정원 안으로 들어가보기로 했어요.', imageUrl: undefined },
    { chapterNumber: 3, title: '3장: 신비한 만남', text: '아름다운 요정을 만났답니다.', imageUrl: undefined },
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-lilac/10 via-background to-mint/10">
      <TopNav onNavigate={handleNavigate} />

      <main className="container mx-auto px-4 py-8 max-w-6xl">
        <Button
          variant="ghost"
          onClick={() => navigate(`/story/${id}`)}
          className="mb-4 gap-2"
        >
          <ArrowLeft className="w-4 h-4" />
          책 상세로 돌아가기
        </Button>

        <div className="mb-6">
          <h1 className="text-3xl sm:text-4xl font-bold mb-3">
            애니메이션 만들기 🎬
          </h1>
          <p className="text-lg text-muted-foreground">
            이야기 속 장면을 움직이는 애니메이션으로 만들어보세요!
          </p>
        </div>

        <AnimationGeneratorPanel storyId={id || 'mock-story'} chapters={chapters} />
      </main>
    </div>
  );
};

export default AnimationView;
