import { useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Character, StoryChapter, StoryBible } from '@/lib/bookTypes';
import { TopNav } from '@/components/TopNav';
import { BookCreationCard } from '@/components/BookCreationCard';
import { CharacterImageSelection } from '@/components/CharacterImageSelection';
import { StoryDetailsCard } from '@/components/StoryDetailsCard';
import { AnimationGeneratorPanel } from '@/components/AnimationGeneratorPanel';
import { Button } from '@/components/ui/button';
import { Sparkles, BookOpen, Heart } from 'lucide-react';
import { useAppNavigation } from '@/hooks/useNavigation';
import storybookSample1 from '@/assets/storybook-sample-1.jpg';
import storybookSample2 from '@/assets/storybook-sample-2.jpg';
import storybookSample3 from '@/assets/storybook-sample-3.jpg';
import storybookSample4 from '@/assets/storybook-sample-4.jpg';

const HomePage = () => {
  const navigate = useNavigate();
  const { navigateTo } = useAppNavigation();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [character, setCharacter] = useState<Character | null>(null);
  const [theme, setTheme] = useState('');
  const [language, setLanguage] = useState('ko');
  const [level, setLevel] = useState('sprout');
  const [chapters, setChapters] = useState<StoryChapter[]>([]);
  const [storyBible, setStoryBible] = useState<StoryBible | null>(null);
  const [characterImages, setCharacterImages] = useState<string[]>([]);
  
  // Step 1: Character creation complete → Go to Step 2 (Image Selection)
  const handleStep1Complete = useCallback(() => {
    setStep(2);
  }, []);
  
  // Step 2: Character image selected → Go to Step 3 (Story Details)
  const handleStep2Complete = useCallback((selectedIndex: number, images: string[], bible: StoryBible) => {
    if (character) {
      // Update character with selected avatar
      setCharacter({
        ...character,
        avatarImageUrl: images[selectedIndex]
      });
    }
    setCharacterImages(images);
    setStoryBible(bible);
    setStep(3);
  }, [character]);
  
  // Step 3: Story details complete → Navigate to StoryStudio
  const handleStep3Complete = useCallback((finalTheme: string, finalLanguage: string, finalLevel: string) => {
    navigate('/story-studio/new', {
      state: {
        character,
        theme: finalTheme,
        language: finalLanguage,
        level: finalLevel,
        storyBible  // Pass Story Bible to StoryStudio
      }
    });
  }, [navigate, character, storyBible]);
  
  const handleBackToStep1 = useCallback(() => setStep(1), []);
  const handleBackToStep2 = useCallback(() => setStep(2), []);
  return <div className="min-h-screen bg-gradient-to-br from-lilac/10 via-background to-mint/10">
      {/* Top Navigation */}
      <TopNav onNavigate={navigateTo} />

      {/* Hero Section */}
      <section id="hero" className="py-16 sm:py-20 px-4 bg-gradient-to-b from-background via-peach/5 to-lilac/8">
        <div className="max-w-7xl mx-auto">
          <div className="grid lg:grid-cols-[1.3fr,1fr] gap-6 lg:gap-10 items-center">
            {/* Left: Step Cards */}
            <div className="order-2 lg:order-1">
              {step === 1 && <BookCreationCard character={character} setCharacter={setCharacter} onNext={handleStep1Complete} />}

              {step === 2 && character && (
                <CharacterImageSelection 
                  character={character} 
                  onBack={handleBackToStep1}
                  onConfirm={handleStep2Complete}
                  initialImages={characterImages.length > 0 ? characterImages : undefined}
                />
              )}

              {step === 3 && character && <StoryDetailsCard character={character} theme={theme} setTheme={setTheme} language={language} setLanguage={setLanguage} level={level} setLevel={setLevel} onBack={handleBackToStep2} onStartStory={handleStep3Complete} />}
            </div>

            {/* Right: Hero Text & Features */}
            <div className="order-1 lg:order-2 space-y-6 lg:pl-20">
              <h1 className="text-4xl sm:text-5xl md:text-6xl font-bold leading-tight">
                우리 아이만의
                <br />
                <span className="bg-gradient-to-r from-primary via-secondary to-accent bg-clip-text text-transparent">
                  특별한 동화책
                </span>
              </h1>
              <p className="text-lg sm:text-xl text-muted-foreground leading-relaxed">
                AI와 함께하는 우리 아이의 창작 경험
                <br />
                주인공부터 이야기 흐름까지, 아이가 선택해요
              </p>
              <div className="flex flex-wrap gap-4 text-sm text-muted-foreground">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-primary" />
                  <span>AI 맞춤 제작</span>
                </div>
                <div className="flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-primary" />
                  <span>20페이지</span>
                </div>
                <div className="flex items-center gap-2">
                  <Heart className="w-4 h-4 text-primary" />
                  <span>책 언어 5개 지원</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>



      {/* Features Section */}
      <section className="py-10 sm:py-12 px-4 bg-gradient-to-b from-lilac/8 via-lilac/10 to-peach/8">
        <div className="container max-w-6xl mx-auto">
          <h2 className="text-2xl sm:text-3xl font-bold text-center mb-8 sm:mb-10 text-foreground md:text-3xl">
            Little Tale은 이렇게 만들어요
          </h2>
          
          <div className="grid md:grid-cols-3 gap-5">
            <div className="bg-card rounded-2xl p-5 border border-peach/20 hover:border-peach/40 transition-all duration-300 hover:shadow-xl">
              <div className="w-12 h-12 bg-gradient-to-br from-peach to-primary rounded-2xl flex items-center justify-center mb-4 shadow-lg">
                <Sparkles className="w-6 h-6 text-white" />
              </div>
              <h3 className="font-bold mb-3 text-foreground text-base">말하는 대로 펼쳐져요</h3>
              <p className="text-muted-foreground leading-relaxed text-sm">
                AI 친구와 대화하다 보면 아이의 상상이 자연스럽게 동화 속 장면으로 펼쳐져요
              </p>
            </div>
            
            <div className="bg-card rounded-2xl p-5 border border-lilac/20 hover:border-lilac/40 transition-all duration-300 hover:shadow-xl">
              <div className="w-12 h-12 bg-gradient-to-br from-lilac to-sky rounded-2xl flex items-center justify-center mb-4 shadow-lg">
                <BookOpen className="w-6 h-6 text-white" />
              </div>
              <h3 className="font-bold mb-3 text-foreground text-base">이야기가 차근차근 완성돼요</h3>
              <p className="text-muted-foreground leading-relaxed text-sm">
                대화를 이어갈 때마다 새로운 장면이 하나씩 자라며 동화가 점점 완성돼요
              </p>
            </div>
            
            <div className="bg-card rounded-2xl p-5 border border-mint/20 hover:border-mint/40 transition-all duration-300 hover:shadow-xl">
              <div className="w-12 h-12 bg-gradient-to-br from-mint to-secondary rounded-2xl flex items-center justify-center mb-4 shadow-lg">
                <Heart className="w-6 h-6 text-white" />
              </div>
              <h3 className="font-bold mb-3 text-foreground text-base">하나뿐인 책으로 찾아와요</h3>
              <p className="text-muted-foreground leading-relaxed text-sm">
                완성된 모험은 오래 간직하도록 실물 동화책이 되어 우리 집에 찾아와요
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Example Books Section */}
      <section className="py-10 sm:py-12 px-4 bg-gradient-to-b from-peach/8 via-mint/10 to-mint/8">
        <div className="container max-w-5xl mx-auto">
          <div className="text-center mb-8">
            <h2 className="text-2xl sm:text-3xl font-bold mb-4 text-foreground md:text-3xl">​아이들이 만든 동화책이에요</h2>
          </div>
          <div className="grid grid-cols-3 gap-4 sm:gap-6">
            <div className="group bg-card rounded-2xl overflow-hidden border border-border/50 hover:border-peach/50 transition-all duration-300 hover:shadow-xl">
              <div className="aspect-square overflow-hidden">
                <img 
                  src={storybookSample1} 
                  alt="아이들의 동화책 샘플 1" 
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                />
              </div>
            </div>
            
            <div className="group bg-card rounded-2xl overflow-hidden border border-border/50 hover:border-lilac/50 transition-all duration-300 hover:shadow-xl">
              <div className="aspect-square overflow-hidden">
                <img 
                  src={storybookSample2} 
                  alt="아이들의 동화책 샘플 2" 
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                />
              </div>
            </div>
            
            <div className="group bg-card rounded-2xl overflow-hidden border border-border/50 hover:border-mint/50 transition-all duration-300 hover:shadow-xl">
              <div className="aspect-square overflow-hidden">
                <img 
                  src={storybookSample3} 
                  alt="아이들의 동화책 샘플 3" 
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Animation Generator Panel */}
      <AnimationGeneratorPanel storyId="mock-story" chapters={chapters} />

      {/* Testimonials Section */}
      <section className="py-10 sm:py-12 px-4 bg-gradient-to-b from-sky/8 via-lilac/5 to-background">
        <div className="container max-w-6xl mx-auto">
          <h2 className="text-2xl sm:text-3xl font-bold text-center mb-8 text-foreground md:text-3xl">
            부모님들이 직접 말하는 Little Tale
          </h2>
          
          <div className="grid md:grid-cols-3 gap-5 sm:gap-6">
            <div className="bg-card rounded-2xl p-6 sm:p-7 border border-border/50 hover:shadow-xl transition-all duration-300">
              <div className="flex gap-1 mb-4">
                {[...Array(5)].map((_, i) => <Sparkles key={i} className="w-4 h-4 text-peach fill-peach" />)}
              </div>
              <p className="text-sm sm:text-base text-foreground/80 mb-4 leading-relaxed">
                "아이가 직접 만든 이야기가 실제 책이 되어 도착했을 때, 정말 감동적이었어요. 매일 밤 자기 전에 읽어달라고 해요!"
              </p>
              <p className="text-xs sm:text-sm font-semibold text-foreground">수진 님 • 6세 엄마</p>
            </div>
            
            <div className="bg-card rounded-2xl p-6 sm:p-7 border border-border/50 hover:shadow-xl transition-all duration-300">
              <div className="flex gap-1 mb-4">
                {[...Array(5)].map((_, i) => <Sparkles key={i} className="w-4 h-4 text-lilac fill-lilac" />)}
              </div>
              <p className="text-sm sm:text-base text-foreground/80 mb-4 leading-relaxed">
                "상상력이 풍부한 우리 아이에게 딱 맞는 서비스예요. AI와 대화하면서 자연스럽게 이야기를 만들어가는 모습이 너무 좋아요."
              </p>
              <p className="text-xs sm:text-sm font-semibold text-foreground">민호 님 • 7세 아빠</p>
            </div>
            
            <div className="bg-card rounded-2xl p-6 sm:p-7 border border-border/50 hover:shadow-xl transition-all duration-300">
              <div className="flex gap-1 mb-4">
                {[...Array(5)].map((_, i) => <Sparkles key={i} className="w-4 h-4 text-mint fill-mint" />)}
              </div>
              <p className="text-sm sm:text-base text-foreground/80 mb-4 leading-relaxed">
                "아이의 창의력이 눈에 띄게 늘었어요. 매일 새로운 캐릭터와 모험을 상상하며 즐거워하는 모습을 보니 뿌듯합니다."
              </p>
              <p className="text-xs sm:text-sm font-semibold text-foreground">지은 님 • 5세 엄마</p>
            </div>
          </div>
        </div>
      </section>

      {/* FAQ Section */}
      <section className="py-10 sm:py-12 px-4 bg-gradient-to-b from-background to-lilac/5">
        <div className="container max-w-4xl mx-auto">
          <h2 className="text-2xl sm:text-3xl font-bold text-center mb-8 text-foreground md:text-3xl">자주 묻는 질문</h2>
          
          <div className="space-y-3">
            <div className="bg-card rounded-2xl p-5 border border-border/50">
              <h3 className="font-bold text-foreground mb-2 text-sm">어떤 연령대에 적합한가요?</h3>
              <p className="text-sm text-foreground/70">5세부터 10세까지의 아이들에게 가장 적합합니다. AI가 아이의 언어 수준에 맞춰 대화를 이끌어가요.</p>
            </div>
            
            <div className="bg-card rounded-2xl p-5 border border-border/50">
              <h3 className="font-bold text-foreground mb-2 text-sm">책이 완성되기까지 얼마나 걸리나요?</h3>
              <p className="text-sm text-foreground/70">이야기 만들기는 보통 30분에서 1시간 정도 소요되며, 실물 책은 제작 후 3-5일 내에 배송됩니다.</p>
            </div>
            
            <div className="bg-card rounded-2xl p-5 border border-border/50">
              <h3 className="font-bold text-foreground mb-2 text-sm">구독 플랜은 어떻게 되나요?</h3>
              <p className="text-sm text-foreground/70">월간 구독으로 한 달에 2권의 동화책을 만들 수 있으며, 추가 책은 개별 구매도 가능합니다.</p>
            </div>
            
            <div className="bg-card rounded-2xl p-5 border border-border/50">
              <h3 className="font-bold text-foreground mb-2 text-sm">부모가 함께 참여해야 하나요?</h3>
              <p className="text-sm text-foreground/70">처음에는 부모님이 함께 시작하시는 것을 권장하지만, 아이가 익숙해지면 혼자서도 충분히 즐길 수 있어요.</p>
            </div>
          </div>
        </div>
      </section>

      {/* Final CTA Section */}
      <section className="py-12 sm:py-20 px-4 bg-gradient-to-br from-peach/15 via-lilac/15 to-sky/10 relative overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_50%,rgba(255,159,127,0.06),transparent_60%),radial-gradient(circle_at_70%_50%,rgba(200,160,255,0.06),transparent_60%)]" />
        <div className="container mx-auto max-w-3xl text-center relative z-10 px-4">
          <h2 className="text-2xl sm:text-3xl md:text-4xl font-bold mb-8 text-foreground">
            지금 바로 시작해보세요
          </h2>
          <p className="text-base sm:text-lg text-foreground/70 mb-10 max-w-xl mx-auto">
            우리 아이만의 특별한 동화책을 만들어보세요
          </p>
          
          <Button variant="default" size="lg" onClick={() => window.scrollTo({
          top: 0,
          behavior: 'smooth'
        })} className="h-12 sm:h-14 px-8 sm:px-10 text-base sm:text-lg rounded-full">
            <BookOpen className="w-5 h-5 mr-2" />
            동화책 만들기
          </Button>
        </div>
      </section>


    </div>;
};
export default HomePage;