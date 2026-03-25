import { useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Character, StoryChapter, StoryBible } from '@/lib/bookTypes';
import { TopNav } from '@/components/TopNav';
import { BookCreationCard } from '@/components/BookCreationCard';
import { CharacterImageSelection } from '@/components/CharacterImageSelection';
import { StoryDetailsCard } from '@/components/StoryDetailsCard';

import { Button } from '@/components/ui/button';
import { Sparkles, BookOpen, Heart, ChevronRight } from 'lucide-react';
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

  const handleStep1Complete = useCallback(() => setStep(2), []);

  const handleStep2Complete = useCallback((selectedIndex: number, images: string[], bible: StoryBible) => {
    if (character) {
      setCharacter({ ...character, avatarImageUrl: images[selectedIndex] });
    }
    setCharacterImages(images);
    setStoryBible(bible);
    setStep(3);
  }, [character]);

  const handleStep3Complete = useCallback((finalTheme: string, finalLanguage: string, finalLevel: string) => {
    navigate('/story-studio/new', {
      state: { character, theme: finalTheme, language: finalLanguage, level: finalLevel, storyBible }
    });
  }, [navigate, character, storyBible]);

  const handleBackToStep1 = useCallback(() => setStep(1), []);
  const handleBackToStep2 = useCallback(() => setStep(2), []);

  return (
    <div className="min-h-screen bg-background">
      <TopNav onNavigate={navigateTo} />

      {/* Hero Section — mobile-first, creation card is primary */}
      <section className="px-4 sm:px-6 py-8 sm:py-12 lg:py-16">
        <div className="max-w-6xl mx-auto">
          <div className="grid lg:grid-cols-[1.2fr,1fr] gap-8 lg:gap-12 items-start">
            {/* Creation Card — appears first on mobile */}
            <div className="order-2 lg:order-1">
              {step === 1 && (
                <BookCreationCard character={character} setCharacter={setCharacter} onNext={handleStep1Complete} />
              )}
              {step === 2 && character && (
                <CharacterImageSelection
                  character={character}
                  onBack={handleBackToStep1}
                  onConfirm={handleStep2Complete}
                  initialImages={characterImages.length > 0 ? characterImages : undefined}
                />
              )}
              {step === 3 && character && (
                <StoryDetailsCard
                  character={character}
                  theme={theme} setTheme={setTheme}
                  language={language} setLanguage={setLanguage}
                  level={level} setLevel={setLevel}
                  onBack={handleBackToStep2}
                  onStartStory={handleStep3Complete}
                />
              )}
            </div>

            {/* Hero Text — brief value prop */}
            <div className="order-1 lg:order-2 lg:sticky lg:top-24 space-y-5">
              <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold leading-tight tracking-tight text-foreground">
                우리 아이만의
                <br />
                <span className="bg-gradient-to-r from-primary to-peach bg-clip-text text-transparent">
                  특별한 동화책
                </span>
              </h1>
              <p className="text-base sm:text-lg text-muted-foreground leading-relaxed max-w-md">
                AI와 대화하며 아이가 직접 만드는 이야기.
                <br className="hidden sm:block" />
                세상에 하나뿐인 동화책이 집으로 찾아와요.
              </p>
              <div className="flex flex-wrap gap-3 text-sm text-muted-foreground">
                <div className="flex items-center gap-1.5 bg-muted/50 rounded-lg px-3 py-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-primary" />
                  <span>AI 맞춤 제작</span>
                </div>
                <div className="flex items-center gap-1.5 bg-muted/50 rounded-lg px-3 py-1.5">
                  <BookOpen className="w-3.5 h-3.5 text-primary" />
                  <span>20페이지</span>
                </div>
                <div className="flex items-center gap-1.5 bg-muted/50 rounded-lg px-3 py-1.5">
                  <Heart className="w-3.5 h-3.5 text-primary" />
                  <span>실물 책 배송</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* How it works — clean 3-step */}
      <section className="px-4 sm:px-6 py-12 sm:py-16 bg-muted/30">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-xl sm:text-2xl font-bold text-center mb-8 text-foreground">
            이렇게 만들어요
          </h2>
          <div className="grid sm:grid-cols-3 gap-4 sm:gap-6">
            {[
              { emoji: '💬', title: 'AI와 대화해요', desc: 'AI 친구와 대화하며 이야기가 자연스럽게 완성돼요' },
              { emoji: '🎨', title: '그림이 그려져요', desc: '각 장면마다 AI가 아름다운 삽화를 그려줘요' },
              { emoji: '📖', title: '책이 도착해요', desc: '완성된 동화책이 실물로 우리 집에 찾아와요' },
            ].map((item, i) => (
              <div key={i} className="bg-card rounded-xl p-5 sm:p-6 border border-border/50 text-center sm:text-left">
                <div className="text-3xl mb-3">{item.emoji}</div>
                <h3 className="font-semibold text-foreground mb-1.5 text-sm sm:text-base">{item.title}</h3>
                <p className="text-sm text-muted-foreground leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Sample Books */}
      <section className="px-4 sm:px-6 py-12 sm:py-16">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-xl sm:text-2xl font-bold text-center mb-2 text-foreground">
            아이들이 만든 동화책
          </h2>
          <p className="text-sm text-muted-foreground text-center mb-8">실제로 만들어진 동화책이에요</p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
            {[storybookSample1, storybookSample2, storybookSample3, storybookSample4].map((src, i) => (
              <div key={i} className="group rounded-xl overflow-hidden border border-border/50 bg-card shadow-card hover:shadow-card-hover transition-shadow">
                <div className="aspect-square overflow-hidden">
                  <img
                    src={src}
                    alt={`동화책 샘플 ${i + 1}`}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    loading="lazy"
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Testimonials */}
      <section className="px-4 sm:px-6 py-12 sm:py-16 bg-muted/30">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-xl sm:text-2xl font-bold text-center mb-8 text-foreground">
            부모님들의 후기
          </h2>
          <div className="grid sm:grid-cols-3 gap-4">
            {[
              { text: '"아이가 직접 만든 이야기가 실제 책이 되어 도착했을 때, 정말 감동적이었어요."', name: '수진 님', detail: '6세 엄마' },
              { text: '"상상력이 풍부한 우리 아이에게 딱 맞는 서비스예요. 매일 새로운 이야기를 만들어요."', name: '민호 님', detail: '7세 아빠' },
              { text: '"아이의 창의력이 눈에 띄게 늘었어요. 매일 새로운 캐릭터와 모험을 상상해요."', name: '지은 님', detail: '5세 엄마' },
            ].map((review, i) => (
              <div key={i} className="bg-card rounded-xl p-5 border border-border/50">
                <div className="flex gap-0.5 mb-3">
                  {[...Array(5)].map((_, j) => (
                    <span key={j} className="text-primary text-sm">★</span>
                  ))}
                </div>
                <p className="text-sm text-foreground/80 mb-4 leading-relaxed">{review.text}</p>
                <p className="text-xs font-semibold text-foreground">
                  {review.name} <span className="text-muted-foreground font-normal">• {review.detail}</span>
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="px-4 sm:px-6 py-12 sm:py-16">
        <div className="max-w-2xl mx-auto">
          <h2 className="text-xl sm:text-2xl font-bold text-center mb-8 text-foreground">자주 묻는 질문</h2>
          <div className="space-y-3">
            {[
              { q: '어떤 연령대에 적합한가요?', a: '5세부터 10세까지의 아이들에게 가장 적합합니다.' },
              { q: '책이 완성되기까지 얼마나 걸리나요?', a: '이야기 만들기는 약 30분, 실물 책은 3-5일 내 배송됩니다.' },
              { q: '부모가 함께 참여해야 하나요?', a: '처음엔 함께 시작하시고, 익숙해지면 아이 혼자도 충분해요.' },
            ].map((faq, i) => (
              <div key={i} className="bg-card rounded-xl p-4 sm:p-5 border border-border/50">
                <h3 className="font-semibold text-foreground text-sm mb-1.5">{faq.q}</h3>
                <p className="text-sm text-muted-foreground leading-relaxed">{faq.a}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="px-4 sm:px-6 py-12 sm:py-16 bg-gradient-to-br from-primary/8 via-peach/8 to-lilac/8">
        <div className="max-w-xl mx-auto text-center">
          <h2 className="text-xl sm:text-2xl font-bold mb-3 text-foreground">
            지금 바로 시작해보세요
          </h2>
          <p className="text-sm sm:text-base text-muted-foreground mb-6">
            우리 아이만의 특별한 동화책을 만들어보세요
          </p>
          <Button
            size="lg"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className="h-12 px-8 bg-primary text-primary-foreground shadow-md"
          >
            <BookOpen className="w-4.5 h-4.5 mr-2" />
            동화책 만들기
            <ChevronRight className="w-4 h-4 ml-1" />
          </Button>
        </div>
      </section>
    </div>
  );
};

export default HomePage;
