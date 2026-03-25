import { Button } from "@/components/ui/button";
import { ArrowLeft, Printer, Edit, ChevronLeft, ChevronRight, Save, Download, ShoppingBag } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from "@/components/ui/carousel";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";

const PreviewStory = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  
  const [currentPage, setCurrentPage] = useState(1);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [showSaveModal, setShowSaveModal] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [storyTitle, setStoryTitle] = useState("");
  const [authorName, setAuthorName] = useState("어린 작가");
  const [storyPages, setStoryPages] = useState<Array<{
    number: number;
    content: string;
    imagePrompt?: string;
    imageUrl?: string;
    isGeneratingImage?: boolean;
  }>>([]);
  const [characterName, setCharacterName] = useState("");
  const [storyData, setStoryData] = useState<any>(null);

  useEffect(() => {
    window.scrollTo(0, 0);
    
    // Load generated storybook from sessionStorage
    const storedStorybook = sessionStorage.getItem('generatedStorybook');
    const storedCharacter = sessionStorage.getItem('selectedCharacter');
    const storedStoryData = sessionStorage.getItem('storyCreationData');
    
    if (storedStoryData) {
      try {
        setStoryData(JSON.parse(storedStoryData));
      } catch (error) {
        console.error("Error loading story data:", error);
      }
    }
    
    if (storedCharacter) {
      try {
        const character = JSON.parse(storedCharacter);
        setCharacterName(character.name || "");
      } catch (error) {
        console.error("Error loading character:", error);
      }
    }
    
    if (storedStorybook) {
      try {
        const storybook = JSON.parse(storedStorybook);
        setStoryTitle(storybook.title || "나만의 동화책");
        const pages = storybook.pages.map((page: any) => ({
          number: page.pageNumber,
          content: page.content,
          imagePrompt: page.imagePrompt,
          imageUrl: undefined,
          isGeneratingImage: false
        }));
        setStoryPages(pages);
        
        // Start generating images for all pages
        generateAllImages(pages);
      } catch (error) {
        console.error("Error loading storybook:", error);
        // Fallback to mock data
        setStoryTitle("용의 비밀 정원");
        setStoryPages(Array.from({ length: 20 }, (_, i) => ({
          number: i + 1,
          content: "옛날 옛적에, 아주 먼 마법의 땅에 작은 용이 살고 있었습니다. 이 용은 특별한 비밀을 간직한 정원을 지키고 있었어요.",
        })));
      }
    } else {
      // No stored storybook, show fallback
      toast({
        title: "동화책을 불러올 수 없습니다",
        description: "스토리 스튜디오에서 먼저 이야기를 완성해주세요.",
        variant: "destructive",
      });
      setStoryTitle("용의 비밀 정원");
      setStoryPages(Array.from({ length: 20 }, (_, i) => ({
        number: i + 1,
        content: "옛날 옛적에, 아주 먼 마법의 땅에 작은 용이 살고 있었습니다. 이 용은 특별한 비밀을 간직한 정원을 지키고 있었어요.",
      })));
    }
  }, [toast]);

  const generateAllImages = async (pages: typeof storyPages) => {
    // Generate images sequentially to avoid overwhelming the API
    for (let i = 0; i < pages.length; i++) {
      const page = pages[i];
      if (page.imagePrompt && !page.imageUrl) {
        await generateImageForPage(page.number, page.imagePrompt);
        // Small delay between requests
        await new Promise(resolve => setTimeout(resolve, 500));
      }
    }
  };

  const generateImageForPage = async (pageNumber: number, imagePrompt: string) => {
    // Mark as generating
    setStoryPages(prev => prev.map(p => 
      p.number === pageNumber ? { ...p, isGeneratingImage: true } : p
    ));

    try {
      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/generate-page-image`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
          },
          body: JSON.stringify({
            imagePrompt,
            characterName: characterName || "주인공"
          }),
        }
      );

      if (!response.ok) {
        throw new Error("Failed to generate image");
      }

      const data = await response.json();
      
      // Update with generated image
      setStoryPages(prev => prev.map(p => 
        p.number === pageNumber 
          ? { ...p, imageUrl: data.imageUrl, isGeneratingImage: false }
          : p
      ));
    } catch (error) {
      console.error(`Error generating image for page ${pageNumber}:`, error);
      // Mark as failed
      setStoryPages(prev => prev.map(p => 
        p.number === pageNumber ? { ...p, isGeneratingImage: false } : p
      ));
    }
  };

  const handleSaveChanges = () => {
    toast({
      title: "저장 완료!",
      description: "제목과 작가명이 성공적으로 변경되었습니다.",
    });
    
    // Update sessionStorage with new title
    const storedStorybook = sessionStorage.getItem('generatedStorybook');
    if (storedStorybook) {
      try {
        const storybook = JSON.parse(storedStorybook);
        storybook.title = storyTitle;
        sessionStorage.setItem('generatedStorybook', JSON.stringify(storybook));
      } catch (error) {
        console.error("Error updating storybook:", error);
      }
    }
    
    setIsEditDialogOpen(false);
  };

  const handleSaveToDatabase = async (profileId: string) => {
    if (!storyData) {
      toast({
        title: "저장 실패",
        description: "필요한 데이터가 없습니다.",
        variant: "destructive",
      });
      return;
    }

    setIsSaving(true);
    try {
      const { error } = await supabase.from('stories').insert({
        child_profile_id: profileId,
        title: storyTitle,
        theme: storyData.theme || '',
        language: storyData.language || 'ko',
        character_data: storyData.character || {},
        messages: storyData.messages || [],
        answers: storyData.answers || [],
        current_question: storyData.currentQuestion || 30,
        status: 'completed',
        cover_image_url: storyPages[0]?.imageUrl || null,
      });

      if (error) throw error;

      toast({
        title: "✨ 동화책이 저장되었습니다!",
        description: "대시보드에서 언제든지 다시 볼 수 있어요.",
      });

      setShowSaveModal(false);
      
      // Navigate to dashboard after a short delay
      setTimeout(() => {
        navigate('/dashboard');
      }, 1500);
    } catch (error) {
      console.error("Error saving story:", error);
      toast({
        title: "저장 실패",
        description: "다시 시도해주세요.",
        variant: "destructive",
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveClick = () => {
    // Guest flow - no login required
    setShowSaveModal(true);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-lilac/5 via-background to-mint/5">
      {/* Header */}
      <header className="bg-card/90 backdrop-blur-lg border-b border-border/30 sticky top-0 z-10 shadow-sm">
        <div className="container mx-auto px-4 sm:px-6 py-3 sm:py-3.5 flex items-center justify-between">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate(-1)}
            className="h-9 px-3 text-sm hover:bg-muted/40"
          >
            <ArrowLeft className="w-4 h-4 mr-1.5" />
            <span>뒤로가기</span>
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate('/')}
            className="h-9 px-3 text-sm hover:bg-muted/40"
          >
            홈
          </Button>
          <div className="flex items-center gap-2">
            <Button 
              variant="outline" 
              size="sm" 
              className="h-9 px-3 text-sm hover:bg-muted/40"
              onClick={() => setIsEditDialogOpen(true)}
            >
              <Edit className="w-4 h-4 mr-1.5" />
              <span className="hidden sm:inline">제목 / 작가 수정</span>
            </Button>
            <Button 
              variant="default" 
              size="sm" 
              className="h-9 px-3 text-sm"
              onClick={handleSaveClick}
            >
              <Save className="w-4 h-4 mr-1.5" />
              저장하기
            </Button>
            <Button variant="hero" size="sm" onClick={() => navigate("/checkout")} className="h-9 px-4 text-sm shadow-md hover:shadow-lg">
              <Printer className="w-4 h-4 mr-1.5" />
              실물책
            </Button>
          </div>
        </div>
      </header>

      {/* Story Preview */}
      <main className="container mx-auto px-4 py-6 sm:py-8">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-6 sm:mb-8">
            <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold text-foreground mb-2 font-serif leading-tight">
              {storyTitle}
            </h1>
            <p className="text-sm sm:text-base text-muted-foreground font-light">
              {authorName}의 이야기
            </p>
          </div>

          {/* Book Carousel */}
          <div className="relative">
            <Carousel className="w-full" opts={{ align: "center" }}>
              <CarouselContent>
                {storyPages.map((page) => (
                  <CarouselItem key={page.number}>
                    <div className="flex justify-center px-2 sm:px-4">
                      {/* Book Page */}
                      <div className="relative w-full max-w-2xl">
                        {/* Book Shadow */}
                        <div className="absolute inset-0 bg-gradient-to-br from-gray-400/15 to-gray-600/15 rounded-[24px] blur-2xl transform translate-y-2" />
                        
                        {/* Book Page Content */}
                        <div className="relative bg-gradient-to-br from-amber-50/95 via-white to-amber-50/95 dark:from-gray-800 dark:via-gray-900 dark:to-gray-800 rounded-[24px] p-6 sm:p-8 md:p-10 shadow-[0_20px_60px_rgba(0,0,0,0.12)] border border-amber-200/40 dark:border-gray-700/40 min-h-[420px] sm:min-h-[480px] flex flex-col">
                          
                          {/* Illustration Area */}
                          <div className="flex-1 flex items-center justify-center mb-6">
                            <div className="w-full aspect-[4/3] bg-gradient-to-br from-lilac/20 via-sky/20 to-mint/20 rounded-xl flex items-center justify-center border border-dashed border-muted-foreground/15 overflow-hidden">
                              {page.isGeneratingImage ? (
                                <div className="flex flex-col items-center gap-2">
                                  <div className="w-8 h-8 border-4 border-primary/20 border-t-primary rounded-full animate-spin" />
                                  <p className="text-muted-foreground/60 text-sm font-serif">이미지 생성 중...</p>
                                </div>
                              ) : page.imageUrl ? (
                                <img 
                                  src={page.imageUrl} 
                                  alt={`페이지 ${page.number} 삽화`}
                                  className="w-full h-full object-cover rounded-xl"
                                />
                              ) : (
                                <p className="text-muted-foreground/60 text-sm font-serif">이야기 일러스트</p>
                              )}
                            </div>
                          </div>
                          
                          {/* Story Text */}
                          <div className="space-y-2">
                            <p className="text-sm sm:text-base md:text-lg leading-[1.7] text-foreground/85 font-serif text-center px-1">
                              {page.content}
                            </p>
                          </div>
                          
                          {/* Page Number - Bottom */}
                          <div className="mt-6 text-center">
                            <div className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-gradient-to-br from-peach/15 to-lilac/15 border border-peach/20">
                              <span className="text-xs font-semibold text-foreground/70">{page.number}</span>
                            </div>
                          </div>
                          
                          {/* Book Spine Effect */}
                          <div className="absolute left-0 top-0 bottom-0 w-5 bg-gradient-to-r from-amber-200/20 to-transparent dark:from-gray-700/20 rounded-l-[24px]" />
                        </div>
                      </div>
                    </div>
                  </CarouselItem>
                ))}
              </CarouselContent>
              
              {/* Custom Navigation Buttons */}
              <div className="absolute left-2 sm:left-4 top-1/2 -translate-y-1/2">
                <CarouselPrevious className="relative left-0 h-10 w-10 sm:h-11 sm:w-11 rounded-full bg-card/95 backdrop-blur-md border border-border/40 hover:bg-accent/50 hover:scale-[1.02] transition-all shadow-sm">
                  <ChevronLeft className="w-5 h-5" />
                </CarouselPrevious>
              </div>
              <div className="absolute right-2 sm:right-4 top-1/2 -translate-y-1/2">
                <CarouselNext className="relative right-0 h-10 w-10 sm:h-11 sm:w-11 rounded-full bg-card/95 backdrop-blur-md border border-border/40 hover:bg-accent/50 hover:scale-[1.02] transition-all shadow-sm">
                  <ChevronRight className="w-5 h-5" />
                </CarouselNext>
              </div>
            </Carousel>
            
            {/* Page Counter */}
            <div className="mt-6 text-center">
              <p className="text-xs sm:text-sm text-muted-foreground/70 font-serif tracking-wide">
                페이지 {currentPage} / {storyPages.length}
              </p>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="mt-10 sm:mt-12 space-y-4">
            {/* Primary CTA */}
            <div className="text-center bg-gradient-to-br from-peach/10 via-lilac/10 to-sky/10 rounded-[28px] p-6 sm:p-8 md:p-10 border border-border/20">
              <h2 className="text-xl sm:text-2xl md:text-3xl font-bold text-foreground mb-3">
                이야기가 마음에 드시나요?
              </h2>
              <p className="text-sm sm:text-base text-muted-foreground mb-5 sm:mb-6 max-w-lg mx-auto">
                아름다운 실물책을 주문하거나 PDF로 다운로드하세요!
              </p>
              <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
                <Button
                  variant="hero"
                  size="lg"
                  onClick={() => navigate("/checkout")}
                  className="h-11 sm:h-12 px-6 sm:px-8 text-sm sm:text-base shadow-lg hover:shadow-xl w-full sm:w-auto"
                >
                  <Printer className="w-4 h-4 sm:w-5 sm:h-5 mr-2" />
                  실물책 주문하기
                </Button>
                <Button
                  variant="outline"
                  size="lg"
                  onClick={() => {
                    toast({
                      title: "PDF 다운로드 준비 중",
                      description: "결제 완료 후 이메일로 PDF 링크가 발송됩니다.",
                    });
                  }}
                  className="h-11 sm:h-12 px-6 sm:px-8 text-sm sm:text-base w-full sm:w-auto"
                >
                  <Download className="w-4 h-4 sm:w-5 sm:h-5 mr-2" />
                  PDF 다운로드
                </Button>
              </div>
            </div>

            {/* Goods CTA */}
            <div className="text-center bg-gradient-to-br from-mint/10 via-sky/10 to-lilac/10 rounded-[28px] p-6 sm:p-8 border border-border/20">
              <h3 className="text-lg sm:text-xl font-bold text-foreground mb-2">
                {characterName || '주인공'}의 굿즈도 만들어보세요! 🎁
              </h3>
              <p className="text-sm text-muted-foreground mb-4 max-w-md mx-auto">
                스티커, 컬러링북, 퍼즐 등 다양한 굿즈를 만나보세요
              </p>
              <Button
                variant="mint"
                size="lg"
                onClick={() => navigate("/goods-shop")}
                className="h-11 sm:h-12 px-6 sm:px-8 text-sm sm:text-base"
              >
                <ShoppingBag className="w-4 h-4 sm:w-5 sm:h-5 mr-2" />
                굿즈 주문하기
              </Button>
            </div>
          </div>
        </div>
      </main>

      {/* Edit Dialog */}
      <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>제목 / 작가 수정</DialogTitle>
            <DialogDescription>
              이야기의 제목과 작가 이름을 변경할 수 있습니다.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="title">이야기 제목</Label>
              <Input
                id="title"
                value={storyTitle}
                onChange={(e) => setStoryTitle(e.target.value)}
                placeholder="이야기 제목을 입력하세요"
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="author">작가 이름</Label>
              <Input
                id="author"
                value={authorName}
                onChange={(e) => setAuthorName(e.target.value)}
                placeholder="작가 이름을 입력하세요"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsEditDialogOpen(false)}>
              취소
            </Button>
            <Button onClick={handleSaveChanges}>
              저장
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

    </div>
  );
};

export default PreviewStory;
