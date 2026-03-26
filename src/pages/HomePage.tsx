import { useState, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Character, StoryChapter, StoryBible } from '@/lib/bookTypes';
import { TopNav } from '@/components/TopNav';
import { BookCreationCard } from '@/components/BookCreationCard';
import { CharacterImageSelection } from '@/components/CharacterImageSelection';
import { StoryDetailsCard } from '@/components/StoryDetailsCard';

import { Button } from '@/components/ui/button';
import { BookOpen, Heart, ChevronRight, Shield, Clock, Star, MessageCircle, Palette, Package, CheckCircle2 } from 'lucide-react';
import { useAppNavigation } from '@/hooks/useNavigation';
import { useIsMobile } from '@/hooks/use-mobile';
import { cn } from '@/lib/utils';
import heroIllustration from '@/assets/hero-illustration.jpg';
import storybookSample1 from '@/assets/storybook-sample-1.jpg';
import storybookSample2 from '@/assets/storybook-sample-2.jpg';
import storybookSample3 from '@/assets/storybook-sample-3.jpg';
import storybookSample4 from '@/assets/storybook-sample-4.jpg';

const HomePage = () => {
  const navigate = useNavigate();
  const { navigateTo } = useAppNavigation();
  const isMobile = useIsMobile();
  const creationRef = useRef<HTMLDivElement>(null);
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [character, setCharacter] = useState<Character | null>(null);
  const [theme, setTheme] = useState('');
  const [language, setLanguage] = useState('ko');
  const [level, setLevel] = useState('sprout');
  const [chapters, setChapters] = useState<StoryChapter[]>([]);
  const [storyBible, setStoryBible] = useState<StoryBible | null>(null);
  const [characterImages, setCharacterImages] = useState<string[]>([]);

  const scrollToCreation = () => {
    creationRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleStep1Complete = useCallback(() => setStep(2), []);
  const handleStep2Complete = useCallback((selectedIndex: number, images: string[], bible: StoryBible) => {
    if (character) setCharacter({ ...character, avatarImageUrl: images[selectedIndex] });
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

      {/* ========== HERO — Parents-first value proposition ========== */}
      <section className="relative overflow-hidden">
        {/* Subtle background pattern */}
        <div className="absolute inset-0 storybook-pattern pointer-events-none" />
        
        <div className="relative max-w-6xl mx-auto px-4 sm:px-6 py-10 sm:py-16 lg:py-20">
          <div className="grid lg:grid-cols-2 gap-8 lg:gap-14 items-center">
            {/* Text — always first */}
            <div className="space-y-6 sm:space-y-7">
              {/* Social proof badge */}
              <div className="inline-flex items-center gap-2 bg-primary/8 text-primary rounded-full px-3.5 py-1.5 text-xs sm:text-sm font-medium">
                <Star className="w-3.5 h-3.5 fill-current" />
                <span>1,200+명의 아이가 동화책을 만들었어요</span>
              </div>

              <h1 className="text-3xl sm:text-4xl lg:text-[2.75rem] font-extrabold leading-[1.2] tracking-tight text-foreground">
                우리 아이가 직접 만드는
                <br />
                <span className="bg-gradient-to-r from-primary via-peach to-primary bg-clip-text text-transparent bg-[length:200%] animate-[gradient_3s_ease-in-out_infinite]">
                  세상에 하나뿐인 동화책
                </span>
              </h1>

              <p className="text-base sm:text-lg text-muted-foreground leading-relaxed max-w-lg">
                AI 친구와 나눈 이야기가{' '}
                <strong className="text-foreground">5개 언어 동화책</strong>이 되어
                <br className="sm:hidden" />
                {' '}<strong className="text-foreground">실물 책</strong>으로 완성돼요.
              </p>

              {/* Language badges */}
              <div className="flex gap-1 sm:gap-1.5 flex-nowrap overflow-x-auto no-scrollbar justify-start">
                {['🇰🇷 한국어', '🇺🇸 English', '🇯🇵 日本語', '🇨🇳 中文', '🇪🇸 Español'].map((lang) => (
                  <span key={lang} className="px-2 sm:px-2.5 py-0.5 sm:py-1 rounded-full bg-primary/8 text-foreground text-xs sm:text-sm font-medium whitespace-nowrap flex-shrink-0">
                    {lang}
                  </span>
                ))}
              </div>

              {/* Trust badges */}
              <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted-foreground">
                <div className="flex items-center gap-1.5">
                  <Shield className="w-4 h-4 text-secondary" />
                  <span>아이 안전 콘텐츠</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Clock className="w-4 h-4 text-secondary" />
                  <span>약 30분 소요</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Heart className="w-4 h-4 text-secondary" />
                  <span>5~9세 맞춤</span>
                </div>
              </div>

              {/* Primary CTA */}
              <div className="flex flex-col sm:flex-row gap-3 pt-1">
                <Button
                  size="lg"
                  onClick={scrollToCreation}
                  className="bg-gradient-to-r from-primary to-peach text-primary-foreground font-bold shadow-lg hover:shadow-xl transition-shadow"
                >
                  무료로 시작하기
                  <ChevronRight className="w-4 h-4 ml-1" />
                </Button>
                <Button
                  size="lg"
                  variant="outline"
                  onClick={scrollToCreation}
                  className="border-border"
                >
                  어떻게 만드나요?
                </Button>
              </div>
            </div>

            {/* Hero Image */}
            <div className="hidden sm:block relative">
              <div className="relative rounded-2xl overflow-hidden shadow-xl border border-border/30">
                <img
                  src={heroIllustration}
                  alt="부모와 아이가 함께 동화책을 읽는 모습"
                  className="w-full h-auto"
                  width={1200}
                  height={800}
                />
                {/* Floating badge */}
                <div className="absolute bottom-4 left-4 bg-card/90 backdrop-blur-md rounded-xl px-4 py-2.5 shadow-lg border border-border/50">
                  <div className="flex items-center gap-2">
                    <div className="flex -space-x-1.5">
                      <div className="w-6 h-6 rounded-full bg-primary/20 flex items-center justify-center text-xs">🧒</div>
                      <div className="w-6 h-6 rounded-full bg-peach/20 flex items-center justify-center text-xs">🐰</div>
                      <div className="w-6 h-6 rounded-full bg-lilac/20 flex items-center justify-center text-xs">🦊</div>
                    </div>
                    <span className="text-xs font-medium text-foreground">아이들이 사랑하는 이야기</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ========== HOW IT WORKS — Visual, numbered steps ========== */}
      <section className="px-4 sm:px-6 py-12 sm:py-16 bg-muted/25">
        <div className="max-w-[900px] mx-auto">
          <div className="text-center mb-8 sm:mb-10">
            <h2 className="text-xl sm:text-2xl font-bold text-foreground mb-2">
              3단계로 완성되는 특별한 동화책
            </h2>
            <p className="text-sm text-muted-foreground">
              아이와 나눈 이야기가 한 권의 동화책이 돼요
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            {[
              {
                num: '1',
                title: 'AI 친구와 대화해요',
                desc: '캐릭터와 테마를 선택하면 AI 친구가 이야기를 이어가요',
                meta: '약 20분',
                icon: (
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
                    <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" fill="hsl(12, 80%, 62%)" opacity="0.3" stroke="hsl(12, 60%, 30%)" strokeWidth="1.3" strokeLinejoin="round"/>
                    <path d="M8 10h8M8 13h5" stroke="hsl(12, 60%, 30%)" strokeWidth="1.2" strokeLinecap="round"/>
                  </svg>
                ),
              },
              {
                num: '2',
                title: '삽화가 그려져요',
                desc: 'AI가 각 장면에 어울리는 아름다운 그림을 그려줘요',
                meta: '자동 생성',
                icon: (
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
                    <circle cx="12" cy="12" r="8" fill="hsl(12, 80%, 62%)" opacity="0.2" stroke="hsl(12, 60%, 30%)" strokeWidth="1.3"/>
                    <path d="M9 12c1-2 5-2 6 0" stroke="hsl(12, 60%, 30%)" strokeWidth="1.2" strokeLinecap="round"/>
                    <circle cx="9.5" cy="10" r="1" fill="hsl(12, 60%, 30%)"/>
                    <circle cx="14.5" cy="10" r="1" fill="hsl(12, 60%, 30%)"/>
                    <path d="M8 16c1.5 1.5 6.5 1.5 8 0" stroke="hsl(12, 60%, 30%)" strokeWidth="1.2" strokeLinecap="round"/>
                  </svg>
                ),
              },
              {
                num: '3',
                title: '실물 책이 도착해요',
                desc: '우리 아이가 만든 단 한 권의 책이 집으로 배송돼요',
                meta: '3~5일 배송',
                icon: (
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
                    <path d="M21 8l-3-4H6L3 8h18Z" fill="hsl(12, 80%, 62%)" opacity="0.35" stroke="hsl(12, 60%, 30%)" strokeWidth="1.2" strokeLinejoin="round"/>
                    <path d="M3 8v10a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V8" stroke="hsl(12, 60%, 30%)" strokeWidth="1.3"/>
                    <path d="M9 13l2 2 4-4" stroke="hsl(12, 60%, 30%)" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"/>
                  </svg>
                ),
              },
            ].map((item, i) => (
              <div
                key={i}
                className="relative bg-card rounded-xl border border-border/60 transition-all duration-200 hover:-translate-y-[3px] hover:border-primary"
                style={{ padding: '1.5rem 1.4rem' }}
              >
                {/* Top accent bar */}
                <div className="absolute top-0 left-0 right-0 h-[3px] bg-primary rounded-t-xl" />

                {/* Step number badge */}
                <div className="absolute top-0 left-[1.2rem] -translate-y-1/2 w-7 h-7 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-[13px] font-bold shadow-sm z-10">
                  {item.num}
                </div>

                {/* Header: icon badge + title */}
                <div className="flex items-center gap-3 mb-3 mt-4">
                  <div className="w-10 h-10 rounded-[10px] bg-primary/10 flex items-center justify-center flex-shrink-0">
                    {item.icon}
                  </div>
                  <h3 className="text-[15px] font-medium text-foreground">{item.title}</h3>
                </div>

                {/* Description */}
                <p className="text-sm text-muted-foreground leading-relaxed">{item.desc}</p>

                {/* Meta info */}
                <div className="flex items-center gap-1 mt-4 text-primary">
                  <Clock className="w-3.5 h-3.5" />
                  <span className="text-xs font-medium">{item.meta}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ========== CREATION CARD — the main funnel ========== */}
      <section ref={creationRef} id="create" className="px-4 sm:px-6 py-12 sm:py-16 scroll-mt-16">
        <div className="max-w-6xl mx-auto">
          <div className="grid lg:grid-cols-[1.1fr,1fr] gap-8 lg:gap-12 items-start">
            {/* Creation Card */}
            <div>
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

            {/* Side info — visible on desktop, hidden on mobile to reduce noise */}
            <div className="hidden lg:block lg:sticky lg:top-24 space-y-6">
              <div className="bg-card rounded-2xl p-6 border border-border/50 shadow-card">
                <h3 className="font-bold text-foreground mb-4 text-lg">완성되면 이런 책이 돼요 📖</h3>
                <div className="grid grid-cols-2 gap-3">
                  {[storybookSample1, storybookSample2, storybookSample3, storybookSample4].map((src, i) => (
                    <div key={i} className="rounded-xl overflow-hidden border border-border/30">
                      <img src={src} alt={`샘플 ${i + 1}`} className="w-full aspect-square object-cover" loading="lazy" />
                    </div>
                  ))}
                </div>
              </div>

              {/* What's included */}
              <div className="bg-card rounded-2xl p-6 border border-border/50 shadow-card">
                <h3 className="font-bold text-foreground mb-3 text-base">포함된 내용</h3>
                <ul className="space-y-2.5">
                  {[
                    '20페이지 풀컬러 동화책',
                    'AI가 그린 맞춤 삽화',
                    '고품질 하드커버 인쇄',
                    '전국 무료 배송',
                  ].map((item, i) => (
                    <li key={i} className="flex items-center gap-2.5 text-sm text-foreground/80">
                      <CheckCircle2 className="w-4 h-4 text-secondary flex-shrink-0" />
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ========== SAMPLE BOOKS — mobile gallery ========== */}
      <section className="lg:hidden px-4 sm:px-6 py-10 sm:py-14 bg-muted/25">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-lg sm:text-xl font-bold text-center mb-2 text-foreground">
            아이들이 만든 동화책
          </h2>
          <p className="text-xs sm:text-sm text-muted-foreground text-center mb-6">이런 책이 우리 집에 도착해요</p>
          <div className="grid grid-cols-2 gap-3">
            {[storybookSample1, storybookSample2, storybookSample3, storybookSample4].map((src, i) => (
              <div key={i} className="rounded-xl overflow-hidden border border-border/50 shadow-card">
                <img src={src} alt={`동화책 샘플 ${i + 1}`} className="w-full aspect-square object-cover" loading="lazy" />
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ========== PARENT VALUE — Why parents love it ========== */}
      <section className="px-4 sm:px-6 py-12 sm:py-16">
        <div className="max-w-[860px] mx-auto">
          <div className="text-center mb-8">
            <h2 className="text-xl sm:text-2xl font-bold text-foreground mb-2">
              왜 부모님들이 Little Tale을 선택할까요?
            </h2>
            <p className="text-sm text-muted-foreground">아이의 성장에 진짜 도움이 되는 경험이에요</p>
          </div>

          <div className="grid grid-cols-2 gap-3.5">
            {[
              {
                title: '창의력 & 상상력 발달',
                desc: <>아이의 선택으로 이야기가 시작돼요.<br /> 스스로 상상하며 이야기를 완성해요.</>,
                tag: '창의력',
                icon: (
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
                    <path d="M12 2C9.5 2 7.5 4 7.5 6.5c0 1.2.5 2.3 1.3 3.1L8 11h8l-.8-1.4c.8-.8 1.3-1.9 1.3-3.1C16.5 4 14.5 2 12 2Z" fill="hsl(12, 80%, 62%)"/>
                    <rect x="8" y="11" width="8" height="2" rx="1" fill="hsl(12, 60%, 30%)" opacity="0.5"/>
                    <rect x="9" y="14" width="6" height="2" rx="1" fill="hsl(12, 60%, 30%)" opacity="0.5"/>
                    <path d="M10 16h4v1.5a2 2 0 0 1-4 0V16Z" fill="hsl(12, 80%, 62%)"/>
                  </svg>
                ),
              },
              {
                title: '읽기 습관 형성',
                desc: <>내가 만든 이야기라 더 자주 읽어요.<br /> 읽다 보면 자연스럽게 다른 언어에 익숙해져요.</>,
                tag: '언어 발달',
                icon: (
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
                    <path d="M4 5c0-1 .9-1 2-1h4v16H6c-1.1 0-2-.9-2-2V5Z" fill="hsl(12, 80%, 62%)" opacity="0.35"/>
                    <path d="M20 5c0-1-.9-1-2-1h-4v16h4c1.1 0 2-.9 2-2V5Z" fill="hsl(12, 80%, 62%)" opacity="0.35"/>
                    <rect x="10" y="4" width="4" height="16" fill="hsl(12, 60%, 30%)" opacity="0.4"/>
                    <path d="M7 8h3M7 11h3M7 14h2" stroke="hsl(12, 60%, 30%)" strokeWidth="1.2" strokeLinecap="round"/>
                    <path d="M14 8h3M14 11h3M14 14h2" stroke="hsl(12, 60%, 30%)" strokeWidth="1.2" strokeLinecap="round"/>
                  </svg>
                ),
              },
              {
                title: '특별한 가족 추억',
                desc: <>아이가 주인공인 세상에 하나뿐인 책.<br /> 평생 간직할 소중한 선물이 돼요.</>,
                tag: '가족 경험',
                icon: (
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
                    <path d="M12 19s-7-4.5-7-9a5 5 0 0 1 7-4.6A5 5 0 0 1 19 10c0 4.5-7 9-7 9Z" fill="hsl(12, 80%, 62%)" opacity="0.4" stroke="hsl(12, 60%, 30%)" strokeWidth="1.3"/>
                    <path d="M12 10c0-1 .8-1.8 2-1.8" stroke="hsl(12, 60%, 30%)" strokeWidth="1.2" strokeLinecap="round"/>
                  </svg>
                ),
              },
              {
                title: '안전한 AI 경험',
                desc: <>아이에게 안전한 내용만 담겨요.<br /> 부모님이 안심하고 사용할 수 있어요.</>,
                tag: '안전 보장',
                icon: (
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
                    <path d="M12 3L5 6v5c0 4.4 3 8.4 7 9.4 4-1 7-5 7-9.4V6L12 3Z" fill="hsl(12, 80%, 62%)" opacity="0.3" stroke="hsl(12, 60%, 30%)" strokeWidth="1.3" strokeLinejoin="round"/>
                    <path d="M9 12l2 2 4-4" stroke="hsl(12, 60%, 30%)" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/>
                  </svg>
                ),
              },
            ].map((item, i) => (
              <div
                key={i}
                className="relative bg-card rounded-xl border border-border/60 overflow-hidden transition-all duration-200 hover:-translate-y-[3px] hover:border-primary"
                style={{ padding: '1.5rem 1.4rem' }}
              >
                {/* Top accent bar */}
                <div className="absolute top-0 left-0 right-0 h-[3px] bg-primary" />

                {/* Header: icon badge + title */}
                <div className="flex items-center gap-3 mb-3">
                  <div className="w-10 h-10 rounded-[10px] bg-primary/10 flex items-center justify-center flex-shrink-0">
                    {item.icon}
                  </div>
                  <h3 className="text-[15px] font-medium text-foreground">{item.title}</h3>
                </div>

                {/* Description */}
                <p className="text-sm text-muted-foreground leading-relaxed">{item.desc}</p>

                {/* Tag */}
                <span className="inline-block mt-4 text-[11px] rounded-full bg-primary/10 text-primary px-2.5 py-0.5">
                  {item.tag}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ========== TESTIMONIALS ========== */}
      <section className="px-4 sm:px-6 py-12 sm:py-16 bg-muted/25">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-xl sm:text-2xl font-bold text-center mb-8 text-foreground">
            부모님 후기
          </h2>
          <div className="grid sm:grid-cols-3 gap-4">
            {[
              { text: '"아이가 직접 만든 이야기가 실제 책이 되어 도착했을 때, 정말 감동적이었어요. 아이가 자기 책을 자랑스러워해요."', name: '수진 님', detail: '6세 엄마', highlight: '감동적' },
              { text: '"상상력이 풍부한 우리 아이에게 딱 맞는 서비스예요. 매주 새로운 이야기를 만들자고 해요."', name: '민호 님', detail: '7세 아빠', highlight: '딱 맞는' },
              { text: '"아이의 표현력이 눈에 띄게 늘었어요. 이야기를 만드는 과정 자체가 교육이 되더라고요."', name: '지은 님', detail: '5세 엄마', highlight: '표현력' },
            ].map((review, i) => (
              <div key={i} className="bg-card rounded-2xl p-5 border border-border/50 shadow-card">
                <div className="flex gap-0.5 mb-3">
                  {[...Array(5)].map((_, j) => (
                    <Star key={j} className="w-3.5 h-3.5 text-primary fill-primary" />
                  ))}
                </div>
                <p className="text-sm text-foreground/80 mb-4 leading-relaxed">{review.text}</p>
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-full bg-gradient-to-br from-primary/15 to-peach/15 flex items-center justify-center text-sm">
                    {review.name[0]}
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-foreground">{review.name}</p>
                    <p className="text-[11px] text-muted-foreground">{review.detail}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ========== FAQ ========== */}
      <section className="px-4 sm:px-6 py-12 sm:py-16">
        <div className="max-w-2xl mx-auto">
          <h2 className="text-xl sm:text-2xl font-bold text-center mb-8 text-foreground">자주 묻는 질문</h2>
          <div className="space-y-3">
            {[
              { q: '어떤 연령대에 적합한가요?', a: '5~9세 아이들에게 가장 적합합니다. 연령에 따라 질문 난이도가 자동 조절돼요.' },
              { q: '부모가 함께해야 하나요?', a: '처음에는 함께 시작하시고, 익숙해지면 아이 혼자도 충분해요. 부모님은 완성된 이야기를 함께 읽으며 대화할 수 있어요.' },
              { q: '책이 완성되기까지 얼마나 걸리나요?', a: '이야기 만들기는 약 30분, 실물 책은 주문 후 3~5일 내 배송됩니다.' },
              { q: 'AI가 만드는 내용이 안전한가요?', a: '네, 아이에게 적합한 콘텐츠만 생성되도록 안전 필터가 적용되어 있습니다.' },
              { q: '한 번 만들면 수정할 수 있나요?', a: '이야기 완성 전까지 언제든 수정 가능하고, 중간 저장도 지원합니다.' },
            ].map((faq, i) => (
              <div key={i} className="bg-card rounded-xl p-4 sm:p-5 border border-border/50 shadow-card">
                <h3 className="font-semibold text-foreground text-sm mb-1.5">{faq.q}</h3>
                <p className="text-sm text-muted-foreground leading-relaxed">{faq.a}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ========== FINAL CTA ========== */}
      <section className="px-4 sm:px-6 py-14 sm:py-20 bg-gradient-to-br from-primary/6 via-peach/6 to-lilac/6">
        <div className="max-w-xl mx-auto text-center">
          
          <h2 className="text-xl sm:text-2xl font-bold mb-3 text-foreground whitespace-nowrap">
            우리 아이 이야기가 동화책이 되는 순간
          </h2>
          <p className="text-sm sm:text-base text-muted-foreground mb-6 leading-relaxed">
            무료로 시작해보세요.<br className="sm:hidden" />카드 등록 없이 바로 만들 수 있어요.
          </p>
          <Button
            size="lg"
            onClick={scrollToCreation}
            className="bg-gradient-to-r from-primary to-peach text-primary-foreground font-bold shadow-lg hover:shadow-xl transition-shadow"
          >
            <BookOpen className="w-4 h-4 mr-2" />
            동화책 만들기
            <ChevronRight className="w-4 h-4 ml-1" />
          </Button>
          <p className="text-xs text-muted-foreground mt-4">
            ⏱️ 약 30분이면 완성 • 💳 결제는 나중에
          </p>
        </div>
      </section>

      {/* ========== MOBILE STICKY CTA ========== */}
      <div className="fixed bottom-0 left-0 right-0 z-40 lg:hidden safe-bottom bg-card/95 backdrop-blur-xl border-t border-border/50 px-4 py-3">
        <Button
          size="lg"
          onClick={scrollToCreation}
          className="w-full h-12 bg-gradient-to-r from-primary to-peach text-primary-foreground font-bold shadow-md"
        >
          지금 동화책 만들기
          <ChevronRight className="w-4 h-4 ml-1" />
        </Button>
      </div>

      {/* Bottom spacer for sticky CTA on mobile */}
      <div className="h-16 lg:hidden" />
    </div>
  );
};

export default HomePage;
