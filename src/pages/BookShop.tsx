import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ArrowLeft, ShoppingCart, BookOpen, Check } from 'lucide-react';
import { useCart } from '@/contexts/CartContext';
import { useAuth } from '@/hooks/useAuth';
import { useChildProfile } from '@/contexts/ChildProfileContext';
import { supabase } from '@/integrations/supabase/client';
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
  const { user } = useAuth();
  const { activeProfile } = useChildProfile();
  const [currentStep, setCurrentStep] = useState<Step>('select-story');
  const [storybooks, setStorybooks] = useState<Storybook[]>([]);
  const [selectedStory, setSelectedStory] = useState<Storybook | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (user && activeProfile) {
      loadStorybooks();
    } else {
      setIsLoading(false);
    }
  }, [user, activeProfile]);

  const loadStorybooks = async () => {
    if (!activeProfile) return;

    try {
      setIsLoading(true);
      const { data, error } = await supabase
        .from('stories')
        .select('id, title, cover_image_url, messages')
        .eq('child_profile_id', activeProfile.id)
        .eq('status', 'completed')
        .order('created_at', { ascending: false });

      if (error) throw error;

      const storybooksData: Storybook[] = (data || []).map(story => {
        const messages = story.messages as any[];
        const pages: StoryPage[] = [];
        
        messages.forEach((msg) => {
          if (msg.role === 'assistant' && msg.pages) {
            msg.pages.forEach((page: any) => {
              pages.push({
                number: page.pageNumber || pages.length + 1,
                content: page.content || '',
                imageUrl: page.imageUrl
              });
            });
          }
        });

        return {
          id: story.id,
          title: story.title,
          cover_image_url: story.cover_image_url,
          pages: pages.slice(0, 20)
        };
      });

      setStorybooks(storybooksData);
    } catch (error) {
      console.error('Error loading storybooks:', error);
      toast.error('동화책을 불러오는데 실패했습니다');
    } finally {
      setIsLoading(false);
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
      metadata: {
        storyId: selectedStory.id,
        bookType: bookType.value
      }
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
    <div className="min-h-screen bg-gradient-to-br from-lilac/10 via-background to-mint/10">
        {/* Header */}
        <div className="border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 sticky top-0 z-10">
          <div className="container mx-auto px-4 py-3 flex items-center justify-between">
            <Button variant="ghost" onClick={handleBack} className="gap-2">
              <ArrowLeft className="w-4 h-4" />
              뒤로
            </Button>
            <h1 className="text-xl font-bold">책 만들기</h1>
            <Button 
              variant="outline" 
              onClick={() => navigate('/cart')}
              className="gap-2"
            >
              <ShoppingCart className="w-4 h-4" />
              {totalItems > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-primary text-primary-foreground text-xs font-bold">
                  {totalItems}
                </span>
              )}
            </Button>
          </div>
        </div>

        <main className="container mx-auto px-4 py-8 max-w-6xl">
          {/* Progress Steps */}
          <div className="mb-8 flex items-center justify-center gap-4">
            <div className={`flex items-center gap-2 ${currentStep === 'select-story' ? 'text-primary font-bold' : 'text-muted-foreground'}`}>
              <div className={`w-8 h-8 rounded-full flex items-center justify-center ${currentStep === 'select-story' ? 'bg-primary text-primary-foreground' : 'bg-muted'}`}>
                1
              </div>
              <span className="hidden sm:inline">동화책 선택</span>
            </div>
            <div className="w-8 h-px bg-border" />
            <div className={`flex items-center gap-2 ${currentStep === 'select-type' ? 'text-primary font-bold' : 'text-muted-foreground'}`}>
              <div className={`w-8 h-8 rounded-full flex items-center justify-center ${currentStep === 'select-type' ? 'bg-primary text-primary-foreground' : 'bg-muted'}`}>
                2
              </div>
              <span className="hidden sm:inline">책 종류 선택</span>
            </div>
          </div>

          {/* Step 1: Select Story */}
          {currentStep === 'select-story' && (
            <div className="mb-12">
              <div className="mb-8 text-center">
                <h2 className="text-2xl font-bold text-foreground">
                  어떤 동화책으로 책을 만들까요?
                </h2>
                <p className="text-sm text-muted-foreground">
                  완성된 동화책을 선택해주세요
                </p>
              </div>
            {!user || !activeProfile ? (
              <Card className="w-full mx-auto bg-card/98 backdrop-blur-sm shadow-lg border border-border/50">
                <CardContent className="p-12 text-center">
                  <BookOpen className="w-16 h-16 mx-auto mb-4 text-muted-foreground/50" />
                  <h3 className="text-xl font-bold mb-2">동화책을 선택하려면</h3>
                  <p className="text-muted-foreground mb-6">
                    로그인하고 프로필을 선택해주세요
                  </p>
                  <div className="flex gap-2 justify-center">
                    {!user && (
                      <Button onClick={() => navigate('/login')} size="lg">
                        로그인
                      </Button>
                    )}
                    {user && !activeProfile && (
                      <Button onClick={() => navigate('/dashboard')} size="lg">
                        프로필 선택
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            ) : isLoading ? (
              <div className="text-center py-12">
                <div className="animate-spin w-12 h-12 border-4 border-primary border-t-transparent rounded-full mx-auto mb-4" />
                <p className="text-muted-foreground">동화책을 불러오는 중...</p>
              </div>
            ) : storybooks.length === 0 ? (
              <Card className="w-full mx-auto bg-card/98 backdrop-blur-sm shadow-lg border border-border/50">
                <CardContent className="p-12 text-center">
                  <BookOpen className="w-16 h-16 mx-auto mb-4 text-muted-foreground/50" />
                  <h3 className="text-xl font-bold mb-2">완성된 동화책이 없습니다</h3>
                  <p className="text-muted-foreground mb-6">
                    먼저 스토리 스튜디오에서 동화책을 만들어보세요!
                  </p>
                  <Button onClick={() => navigate('/')} size="lg" className="gap-2">
                    동화책 만들러 가기
                  </Button>
                </CardContent>
              </Card>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {storybooks.map(story => (
                  <Card
                    key={story.id}
                    className="overflow-hidden cursor-pointer hover:shadow-xl transition-all hover:scale-105 bg-card/98 backdrop-blur-sm border border-border/50"
                    onClick={() => handleStorySelect(story)}
                  >
                    <div className="aspect-[3/4] relative">
                      {story.cover_image_url ? (
                        <img
                          src={story.cover_image_url}
                          alt={story.title}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full bg-gradient-to-br from-lilac/20 via-sky/20 to-mint/20 flex items-center justify-center">
                          <BookOpen className="w-16 h-16 text-muted-foreground/30" />
                        </div>
                      )}
                    </div>
                    <div className="p-4">
                      <h3 className="font-bold text-lg line-clamp-2">{story.title}</h3>
                      <p className="text-sm text-muted-foreground mt-1">
                        {story.pages.length}개 페이지
                      </p>
                    </div>
                  </Card>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Step 2: Select Type */}
        {currentStep === 'select-type' && selectedStory && (
          <div className="mb-12">
            <Card className="w-full mx-auto bg-card/98 backdrop-blur-sm shadow-lg border border-border/50 mb-8">
              <CardHeader className="pb-3 px-6 border-b border-border/30">
                <div className="flex items-center gap-4">
                  {selectedStory.cover_image_url && (
                    <img
                      src={selectedStory.cover_image_url}
                      alt={selectedStory.title}
                      className="w-20 h-24 object-cover rounded-lg"
                    />
                  )}
                  <div>
                    <CardTitle className="text-lg mb-1">{selectedStory.title}</CardTitle>
                    <CardDescription className="text-sm">
                      {selectedStory.pages.length}개 페이지
                    </CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="px-6 py-4">
                <h2 className="text-2xl font-bold text-center">
                  어떤 책으로 만들까요?
                </h2>
              </CardContent>
            </Card>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {bookTypes.map(book => (
                <Card
                  key={book.value}
                  className="p-6 cursor-pointer hover:shadow-xl transition-all hover:scale-105 bg-card/98 backdrop-blur-sm border border-border/50"
                  onClick={() => handleBookTypeSelect(book)}
                >
                  <div className="flex gap-4">
                    <div className="w-32 h-40 rounded-lg overflow-hidden flex-shrink-0">
                      <img
                        src={book.sampleImage}
                        alt={book.label}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="flex-1">
                      <h4 className="font-bold text-xl mb-2">{book.label}</h4>
                      <p className="text-3xl font-bold text-primary mb-4">
                        ₩{book.price.toLocaleString()}
                      </p>
                      <ul className="space-y-2 text-sm">
                        {book.features.map((feature, index) => (
                          <li key={index} className="flex items-center gap-2">
                            <Check className="w-4 h-4 text-primary" />
                            {feature}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </Card>
              ))}
            </div>

            <Card className="mt-8 p-6 bg-gradient-to-br from-primary/5 to-secondary/5 text-center">
              <p className="text-sm text-muted-foreground mb-4">
                💡 다른 동화책도 만들고 싶다면 뒤로 가기를 눌러주세요!
              </p>
              <Button onClick={() => navigate('/cart')} size="lg" className="gap-2">
                <ShoppingCart className="w-4 h-4" />
                장바구니로 ({totalItems}개)
              </Button>
            </Card>
          </div>
        )}

        {/* Book Preview Section - Always Visible */}
        <div className="relative border-t pt-6 mt-6">
          <div className="absolute inset-0 bg-gradient-to-br from-lilac/5 via-sky/5 to-mint/5 -z-10 rounded-3xl" />
          
          <div className="mb-8">
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {bookTypes.map((book, index) => (
              <Card 
                key={book.value} 
                className="relative overflow-hidden group hover:shadow-2xl transition-all duration-300 hover:scale-[1.02] border-2 hover:border-primary/50 bg-card/98 backdrop-blur-sm"
                style={{ animationDelay: `${index * 0.1}s` }}
              >
                <div className="absolute inset-0 bg-gradient-to-br from-primary/5 via-transparent to-secondary/5 opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
                
                <div className="flex gap-4 p-6 relative">
                  <div className="w-32 h-40 rounded-xl overflow-hidden flex-shrink-0 shadow-lg ring-2 ring-border group-hover:ring-primary/50 transition-all duration-300">
                    <img
                      src={book.sampleImage}
                      alt={book.label}
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
                    />
                  </div>
                  
                  <div className="flex-1">
                    <div className="mb-3">
                      <h4 className="font-bold text-xl mb-1 group-hover:text-primary transition-colors">
                        {book.label}
                      </h4>
                      <div className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-primary text-primary-foreground text-sm font-bold shadow-lg">
                        ₩{book.price.toLocaleString()}
                      </div>
                    </div>
                    
                    <ul className="space-y-2 text-sm">
                      {book.features.map((feature, idx) => (
                        <li 
                          key={idx} 
                          className="flex items-center gap-2 text-muted-foreground group-hover:text-foreground transition-colors"
                          style={{ animationDelay: `${(index * 0.1) + (idx * 0.05)}s` }}
                        >
                          <div className="w-5 h-5 rounded-full bg-primary/10 flex items-center justify-center group-hover:bg-primary/20 transition-colors">
                            <Check className="w-3 h-3 text-primary" />
                          </div>
                          {feature}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        </div>
      </main>
    </div>
  );
};

export default BookShop;
