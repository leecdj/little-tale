import { Button } from "@/components/ui/button";
import { ArrowLeft, Printer, Edit, ChevronLeft, ChevronRight, Save, Download, ShoppingBag } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useState, useEffect, useRef, useCallback, forwardRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import HTMLFlipBook from "react-pageflip";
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
import { useIsMobile } from "@/hooks/use-mobile";

// Each page must be a forwardRef component for react-pageflip
const BookPage = forwardRef<HTMLDivElement, {
  page: { number: number; content: string; imageUrl?: string; isGeneratingImage?: boolean };
  totalPages: number;
}>(({ page, totalPages }, ref) => (
  <div ref={ref} className="book-page">
    <div className="h-full flex flex-col bg-gradient-to-br from-amber-50 via-white to-amber-50 dark:from-gray-800 dark:via-gray-900 dark:to-gray-800 p-4 sm:p-6 md:p-8 relative overflow-hidden">
      {/* Book spine effect */}
      <div className="absolute left-0 top-0 bottom-0 w-3 bg-gradient-to-r from-amber-200/30 to-transparent dark:from-gray-700/30" />

      {/* Illustration */}
      <div className="flex-1 flex items-center justify-center mb-3 sm:mb-4">
        <div className="w-full aspect-[4/3] bg-gradient-to-br from-lilac/15 via-sky/15 to-mint/15 rounded-lg flex items-center justify-center overflow-hidden border border-muted-foreground/10">
          {page.isGeneratingImage ? (
            <div className="flex flex-col items-center gap-2">
              <div className="w-6 h-6 border-3 border-primary/20 border-t-primary rounded-full animate-spin" />
              <p className="text-muted-foreground/60 text-xs font-serif">이미지 생성 중...</p>
            </div>
          ) : page.imageUrl ? (
            <img
              src={page.imageUrl}
              alt={`페이지 ${page.number} 삽화`}
              className="w-full h-full object-cover rounded-lg"
            />
          ) : (
            <p className="text-muted-foreground/50 text-xs font-serif">🎨</p>
          )}
        </div>
      </div>

      {/* Text */}
      <div className="flex-shrink-0">
        <p className="text-xs sm:text-sm md:text-base leading-relaxed text-foreground/85 font-serif text-center">
          {page.content}
        </p>
      </div>

      {/* Page number */}
      <div className="mt-3 text-center flex-shrink-0">
        <span className="text-[10px] sm:text-xs text-muted-foreground/60 font-serif">
          {page.number} / {totalPages}
        </span>
      </div>
    </div>
  </div>
));
BookPage.displayName = "BookPage";

// Cover page
const CoverPage = forwardRef<HTMLDivElement, { title: string; author: string }>(
  ({ title, author }, ref) => (
    <div ref={ref} className="book-page" data-density="hard">
      <div className="h-full flex flex-col items-center justify-center bg-gradient-to-br from-primary/20 via-lilac/20 to-peach/20 p-6 sm:p-10 relative">
        <div className="absolute inset-0 bg-gradient-to-br from-primary/5 to-transparent" />
        <div className="relative text-center space-y-4 sm:space-y-6">
          <div className="text-4xl sm:text-5xl">📖</div>
          <h2 className="text-lg sm:text-2xl md:text-3xl font-bold text-foreground font-serif leading-tight">
            {title}
          </h2>
          <div className="w-16 h-0.5 bg-primary/30 mx-auto" />
          <p className="text-sm sm:text-base text-muted-foreground font-serif">
            {author}
          </p>
        </div>
      </div>
    </div>
  )
);
CoverPage.displayName = "CoverPage";

// Back cover
const BackCover = forwardRef<HTMLDivElement, { title: string }>(
  ({ title }, ref) => (
    <div ref={ref} className="book-page" data-density="hard">
      <div className="h-full flex flex-col items-center justify-center bg-gradient-to-br from-mint/20 via-sky/20 to-lilac/20 p-6 sm:p-10">
        <div className="text-center space-y-4">
          <div className="text-3xl sm:text-4xl">✨</div>
          <h3 className="text-base sm:text-lg font-bold text-foreground font-serif">{title}</h3>
          <p className="text-xs sm:text-sm text-muted-foreground font-serif">— 끝 —</p>
        </div>
      </div>
    </div>
  )
);
BackCover.displayName = "BackCover";

const PreviewStory = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const isMobile = useIsMobile();
  const flipBookRef = useRef<any>(null);

  const [currentPage, setCurrentPage] = useState(0);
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
        generateAllImages(pages);
      } catch (error) {
        console.error("Error loading storybook:", error);
        setStoryTitle("용의 비밀 정원");
        setStoryPages(Array.from({ length: 20 }, (_, i) => ({
          number: i + 1,
          content: "옛날 옛적에, 아주 먼 마법의 땅에 작은 용이 살고 있었습니다. 이 용은 특별한 비밀을 간직한 정원을 지키고 있었어요.",
        })));
      }
    } else {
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
    for (let i = 0; i < pages.length; i++) {
      const page = pages[i];
      if (page.imagePrompt && !page.imageUrl) {
        await generateImageForPage(page.number, page.imagePrompt);
        await new Promise(resolve => setTimeout(resolve, 500));
      }
    }
  };

  const generateImageForPage = async (pageNumber: number, imagePrompt: string) => {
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

      if (!response.ok) throw new Error("Failed to generate image");

      const data = await response.json();
      setStoryPages(prev => prev.map(p => 
        p.number === pageNumber 
          ? { ...p, imageUrl: data.imageUrl, isGeneratingImage: false }
          : p
      ));
    } catch (error) {
      console.error(`Error generating image for page ${pageNumber}:`, error);
      setStoryPages(prev => prev.map(p => 
        p.number === pageNumber ? { ...p, isGeneratingImage: false } : p
      ));
    }
  };

  const handleSaveChanges = () => {
    toast({ title: "저장 완료!", description: "제목과 작가명이 성공적으로 변경되었습니다." });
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
      toast({ title: "저장 실패", description: "필요한 데이터가 없습니다.", variant: "destructive" });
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
      toast({ title: "✨ 동화책이 저장되었습니다!", description: "대시보드에서 언제든지 다시 볼 수 있어요." });
      setShowSaveModal(false);
      setTimeout(() => navigate('/dashboard'), 1500);
    } catch (error) {
      console.error("Error saving story:", error);
      toast({ title: "저장 실패", description: "다시 시도해주세요.", variant: "destructive" });
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveClick = () => setShowSaveModal(true);

  const handleFlip = useCallback((e: any) => {
    setCurrentPage(e.data);
  }, []);

  const goToPrev = () => flipBookRef.current?.pageFlip()?.flipPrev();
  const goToNext = () => flipBookRef.current?.pageFlip()?.flipNext();

  // Total pages = cover + story pages + back cover
  const totalBookPages = storyPages.length + 2;

  // Responsive book dimensions
  const bookWidth = isMobile ? 300 : 500;
  const bookHeight = isMobile ? 420 : 650;

  return (
    <div className="min-h-screen bg-gradient-to-br from-lilac/5 via-background to-mint/5">
      {/* Header */}
      <header className="bg-card/90 backdrop-blur-lg border-b border-border/30 sticky top-0 z-10 shadow-sm">
        <div className="container mx-auto px-4 sm:px-6 py-3 sm:py-3.5 flex items-center justify-between">
          <Button variant="ghost" size="sm" onClick={() => navigate(-1)} className="h-9 px-3 text-sm hover:bg-muted/40">
            <ArrowLeft className="w-4 h-4 mr-1.5" />
            <span className="hidden sm:inline">뒤로가기</span>
          </Button>
          <Button variant="ghost" size="sm" onClick={() => navigate('/')} className="h-9 px-3 text-sm hover:bg-muted/40">
            홈
          </Button>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" className="h-9 px-3 text-sm hover:bg-muted/40" onClick={() => setIsEditDialogOpen(true)}>
              <Edit className="w-4 h-4 mr-1.5" />
              <span className="hidden sm:inline">수정</span>
            </Button>
            <Button variant="default" size="sm" className="h-9 px-3 text-sm" onClick={handleSaveClick}>
              <Save className="w-4 h-4 mr-1.5" />
              <span className="hidden sm:inline">저장</span>
            </Button>
            <Button variant="hero" size="sm" onClick={() => navigate("/checkout")} className="h-9 px-4 text-sm shadow-md hover:shadow-lg">
              <Printer className="w-4 h-4 mr-1.5" />
              <span className="hidden sm:inline">실물책</span>
            </Button>
          </div>
        </div>
      </header>

      {/* Story Preview */}
      <main className="container mx-auto px-4 py-6 sm:py-8">
        <div className="max-w-6xl mx-auto">
          {/* Title */}
          <div className="text-center mb-6 sm:mb-8">
            <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold text-foreground mb-2 font-serif leading-tight">
              {storyTitle}
            </h1>
            <p className="text-sm sm:text-base text-muted-foreground font-light">
              {authorName}의 이야기
            </p>
          </div>

          {/* FlipBook */}
          <div className="flex flex-col items-center">
            {/* Book shadow */}
            <div className="relative">
              <div
                className="absolute inset-0 rounded-xl blur-2xl opacity-20 bg-foreground/30 translate-y-4"
                style={{ width: bookWidth, height: bookHeight }}
              />

              {storyPages.length > 0 && (
                // @ts-ignore - react-pageflip types are incomplete
                <HTMLFlipBook
                  ref={flipBookRef}
                  width={bookWidth}
                  height={bookHeight}
                  size="stretch"
                  minWidth={280}
                  maxWidth={600}
                  minHeight={400}
                  maxHeight={750}
                  showCover={true}
                  mobileScrollSupport={true}
                  onFlip={handleFlip}
                  className="shadow-2xl rounded-xl"
                  style={{}}
                  startPage={0}
                  drawShadow={true}
                  flippingTime={800}
                  usePortrait={isMobile}
                  startZIndex={0}
                  autoSize={true}
                  maxShadowOpacity={0.5}
                  useMouseEvents={true}
                  swipeDistance={30}
                  clickEventForward={true}
                  showPageCorners={true}
                  disableFlipByClick={false}
                >
                  {/* Cover */}
                  <CoverPage title={storyTitle} author={authorName} />

                  {/* Story Pages */}
                  {storyPages.map((page) => (
                    <BookPage key={page.number} page={page} totalPages={storyPages.length} />
                  ))}

                  {/* Back Cover */}
                  <BackCover title={storyTitle} />
                </HTMLFlipBook>
              )}
            </div>

            {/* Navigation Controls */}
            <div className="flex items-center gap-4 mt-6">
              <Button
                variant="outline"
                size="icon"
                onClick={goToPrev}
                disabled={currentPage === 0}
                className="h-10 w-10 rounded-full"
              >
                <ChevronLeft className="w-5 h-5" />
              </Button>
              <p className="text-sm text-muted-foreground font-serif min-w-[100px] text-center">
                {currentPage === 0
                  ? "표지"
                  : currentPage >= totalBookPages - 1
                  ? "뒷표지"
                  : `${currentPage} / ${storyPages.length} 페이지`}
              </p>
              <Button
                variant="outline"
                size="icon"
                onClick={goToNext}
                disabled={currentPage >= totalBookPages - 1}
                className="h-10 w-10 rounded-full"
              >
                <ChevronRight className="w-5 h-5" />
              </Button>
            </div>

            {/* Mobile hint */}
            {isMobile && (
              <p className="text-xs text-muted-foreground/50 mt-2 animate-fade-in">
                👆 좌우로 스와이프해서 넘겨보세요
              </p>
            )}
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
              <Input id="title" value={storyTitle} onChange={(e) => setStoryTitle(e.target.value)} placeholder="이야기 제목을 입력하세요" />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="author">작가 이름</Label>
              <Input id="author" value={authorName} onChange={(e) => setAuthorName(e.target.value)} placeholder="작가 이름을 입력하세요" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsEditDialogOpen(false)}>취소</Button>
            <Button onClick={handleSaveChanges}>저장</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default PreviewStory;
