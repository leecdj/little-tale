import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { ArrowLeft, ShoppingCart, BookOpen, Check } from 'lucide-react';
import { useCart } from '@/contexts/CartContext';
import { toast } from 'sonner';
import { bookTypes } from '@/api/goods';

interface StoryPage {
  number: number;
  content: string;
  imageUrl?: string;
}

interface Storybook {
  id: string;
  title: string;
  cover_image_url?: string;
  pages: StoryPage[];
}

type Step = 'select-story' | 'select-type';

const BookShop = () => {
  const navigate = useNavigate();
  const { addItem, totalItems } = useCart();
  const [currentStep, setCurrentStep] = useState<Step>('select-story');
  const [storybooks, setStorybooks] = useState<Storybook[]>([]);
  const [selectedStory, setSelectedStory] = useState<Storybook | null>(null);

  useEffect(() => { loadStorybooks(); }, []);

  const loadStorybooks = async () => {
    try {
      const storedStorybook = sessionStorage.getItem('generatedStorybook');
      if (storedStorybook) {
        const storybook = JSON.parse(storedStorybook);
        const pages: StoryPage[] = (storybook.pages || []).map((p: { pageNumber?: number; content?: string; imageUrl?: string }, i: number) => ({
          number: p.pageNumber || i + 1,
          content: p.content || '',
          imageUrl: p.imageUrl,
        }));
        setStorybooks([{
          id: 'current',
          title: storybook.title || '나만의 동화책',
          cover_image_url: pages[0]?.imageUrl,
          pages,
        }]);
      }
    } catch (error) {
      console.error('Error loading storybooks:', error);
      toast.error('동화책을 불러오는데 실패했습니다');
    }
  };

  const handleStorySelect = (story: Storybook) => {
    setSelectedStory(story);
    setCurrentStep('select-type');
  };

  const handleBookTypeSelect = (bookType: typeof bookTypes[0]) => {
    if (!selectedStory) return;
    addItem({
      type: 'book',
      title: `${selectedStory.title} (${bookType.label})`,
      price: bookType.price,
      image: selectedStory.cover_image_url,
      quantity: 1,
      metadata: { storyId: selectedStory.id, bookType: bookType.value }
    });
    toast.success('장바구니에 추가되었습니다!');
    setCurrentStep('select-story');
    setSelectedStory(null);
  };

  const handleBack = () => {
    if (currentStep === 'select-type') {
      setCurrentStep('select-story');
      setSelectedStory(null);
    } else {
      navigate('/');
    }
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Sticky header */}
      <header className="sticky top-0 z-50 bg-card/90 backdrop-blur-xl border-b border-border/50">
        <div className="max-w-4xl mx-auto px-4 h-14 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" onClick={handleBack} className="h-9 w-9 p-0 rounded-xl">
              <ArrowLeft className="w-4 h-4" />
            </Button>
            <h1 className="text-base font-bold text-foreground">책 주문</h1>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate('/cart')}
            className="h-9 px-3 rounded-xl gap-1.5"
          >
            <ShoppingCart className="w-4 h-4" />
            {totalItems > 0 && (
              <span className="bg-primary text-primary-foreground text-xs font-bold px-1.5 py-0.5 rounded-md">
                {totalItems}
              </span>
            )}
          </Button>
        </div>
      </header>

      <div className="max-w-4xl mx-auto px-4 py-6 sm:py-8">
        {/* Progress dots */}
        <div className="flex items-center justify-center gap-3 mb-6">
          <div className="flex items-center gap-2">
            <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold ${
              currentStep === 'select-story' ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'
            }`}>1</div>
            <span className="text-xs font-medium text-muted-foreground hidden sm:inline">동화책 선택</span>
          </div>
          <div className="w-8 h-px bg-border" />
          <div className="flex items-center gap-2">
            <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold ${
              currentStep === 'select-type' ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'
            }`}>2</div>
            <span className="text-xs font-medium text-muted-foreground hidden sm:inline">책 종류</span>
          </div>
        </div>

        {/* Step 1: Select Story */}
        {currentStep === 'select-story' && (
          <div>
            <div className="text-center mb-6">
              <h2 className="text-xl sm:text-2xl font-bold text-foreground">어떤 동화책으로 만들까요?</h2>
              <p className="text-sm text-muted-foreground mt-1">완성된 동화책을 선택해주세요</p>
            </div>

            {storybooks.length === 0 ? (
              <div className="text-center py-16">
                <BookOpen className="w-12 h-12 mx-auto mb-3 text-muted-foreground/30" />
                <h3 className="text-lg font-bold text-foreground mb-1.5">완성된 동화책이 없어요</h3>
                <p className="text-sm text-muted-foreground mb-5">먼저 동화책을 만들어주세요</p>
                {/* `className="bg-primary text-primary-foreground"`를 걷었다 [2026-08-23 · A4 후속].
                    A4가 `default` variant를 그라데이션으로 바꿨는데 이 두 줄이 **className으로 되덮어**
                    평평한 코랄로 남아 있었다(tailwind-merge는 나중 것이 이긴다). variant 기본값에 맡긴다. */}
                <Button onClick={() => navigate('/')}>
                  동화책 만들기
                </Button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {storybooks.map(story => (
                  <button
                    key={story.id}
                    onClick={() => handleStorySelect(story)}
                    className="bg-card rounded-xl border border-border/60  hover: transition-all overflow-hidden text-left active:scale-[0.98]"
                  >
                    <div className="aspect-square relative">
                      {story.cover_image_url ? (
                        <img src={story.cover_image_url} alt={story.title} className="w-full h-full object-cover" />
                      ) : (
                        <div className="w-full h-full bg-gradient-to-br from-lilac/15 to-mint/15 flex items-center justify-center">
                          <BookOpen className="w-12 h-12 text-muted-foreground/20" />
                        </div>
                      )}
                    </div>
                    <div className="p-4">
                      <h3 className="font-bold text-sm text-foreground line-clamp-2">{story.title}</h3>
                      <p className="text-xs text-muted-foreground mt-1">{story.pages.length}페이지</p>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Step 2: Select Type */}
        {currentStep === 'select-type' && selectedStory && (
          <div>
            {/* Selected story summary */}
            <div className="bg-card rounded-xl p-4 border border-border/60  mb-6 flex items-center gap-3.5">
              {selectedStory.cover_image_url && (
                <img src={selectedStory.cover_image_url} alt={selectedStory.title}
                  className="w-14 h-18 object-cover rounded-xl flex-shrink-0" />
              )}
              <div className="min-w-0">
                <h3 className="font-bold text-sm text-foreground truncate">{selectedStory.title}</h3>
                <p className="text-xs text-muted-foreground">{selectedStory.pages.length}페이지</p>
              </div>
            </div>

            <h2 className="text-lg sm:text-xl font-bold text-center text-foreground mb-5">어떤 책으로 만들까요?</h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {bookTypes.map(book => (
                <button
                  key={book.value}
                  onClick={() => handleBookTypeSelect(book)}
                  className="bg-card rounded-xl p-5 border border-border/60  hover: transition-all text-left active:scale-[0.98]"
                >
                  <div className="flex gap-4">
                    <div className="w-24 h-32 sm:w-28 sm:h-36 rounded-xl overflow-hidden flex-shrink-0 border border-border/60">
                      <img src={book.sampleImage} alt={book.label} className="w-full h-full object-cover" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <h4 className="font-bold text-base text-foreground mb-1">{book.label}</h4>
                      <span className="inline-flex items-center bg-primary/10 text-primary text-sm font-bold px-2.5 py-0.5 rounded-lg mb-3">
                        ₩{book.price.toLocaleString()}
                      </span>
                      <ul className="space-y-1.5">
                        {book.features.map((feature, idx) => (
                          <li key={idx} className="flex items-center gap-1.5 text-xs text-muted-foreground">
                            <Check className="w-3 h-3 text-secondary flex-shrink-0" />
                            {feature}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </button>
              ))}
            </div>

            {totalItems > 0 && (
              <div className="mt-6 text-center">
                <Button onClick={() => navigate('/cart')} size="lg" className="gap-2">
                  <ShoppingCart className="w-4 h-4" />
                  장바구니로 ({totalItems}개)
                </Button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default BookShop;
