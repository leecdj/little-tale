import { useState, useEffect } from 'react';
import { Character, StoryBible, createStoryBible } from '@/lib/bookTypes';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Loader2, Check, ArrowLeft, Sparkles, Star, Palette } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { cn } from '@/lib/utils';

interface CharacterImageSelectionProps {
  character: Character;
  onBack: () => void;
  onConfirm: (selectedImageIndex: number, images: string[], storyBible: StoryBible) => void;
  initialImages?: string[];
}

export const CharacterImageSelection = ({
  character,
  onBack,
  onConfirm,
  initialImages,
}: CharacterImageSelectionProps) => {
  const [images, setImages] = useState<string[]>(initialImages || []);
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [isLoading, setIsLoading] = useState(!initialImages);
  const { toast } = useToast();

  useEffect(() => {
    if (!initialImages || initialImages.length === 0) {
      generateCharacterImages();
    }
  }, []);

  const generateCharacterImages = async () => {
    try {
      setIsLoading(true);
      
      // Send structured character data for better prompt building
      const { data, error } = await supabase.functions.invoke('generate-character-images', {
        body: { 
          character: {
            name: character.name,
            type: character.type,
            traits: character.traits,
            ability: character.ability,
            customTypeDescription: character.customTypeDescription
          }
        },
      });

      if (error) {
        console.error('Edge function error:', error);
        throw error;
      }

      if (data?.images && Array.isArray(data.images)) {
        setImages(data.images);
        
        if (data.fallback) {
          toast({
            title: '테스트 모드',
            description: '샘플 이미지로 진행합니다.',
          });
        }
      } else {
        throw new Error('Invalid response format');
      }
    } catch (error) {
      console.error('Error generating character images:', error);
      
      // Use mock images as fallback
      const mockImages = [
        "https://images.unsplash.com/photo-1578662996442-48f60103fc96?w=400&h=400&fit=crop",
        "https://images.unsplash.com/photo-1579187707643-35646d22b596?w=400&h=400&fit=crop",
        "https://images.unsplash.com/photo-1580927752452-89d86da3fa0a?w=400&h=400&fit=crop",
      ];
      setImages(mockImages);
      
      toast({
        title: '테스트 모드',
        description: '샘플 이미지로 진행합니다.',
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleConfirm = () => {
    if (selectedIndex !== null) {
      const selectedImageUrl = images[selectedIndex];
      
      // Create Story Bible with the selected image as Visual Anchor
      const storyBible = createStoryBible(character, selectedImageUrl);
      
      console.log('Story Bible created:', {
        characterName: storyBible.characterName,
        visualAnchor: storyBible.visualAnchor.description,
        consistencyRules: storyBible.consistencyRules.length
      });
      
      onConfirm(selectedIndex, images, storyBible);
    }
  };

  return (
    <Card className="w-full mx-auto bg-gradient-to-b from-card via-card to-muted/20 backdrop-blur-sm shadow-xl border-2 border-primary/10 rounded-3xl overflow-hidden">
      <CardHeader className="pb-4 px-5 sm:px-6 pt-6 bg-gradient-to-r from-primary/10 via-peach/10 to-lilac/10">
        <div className="flex items-center gap-2 mb-2">
          <div className="flex items-center justify-center w-8 h-8 rounded-full bg-primary/20">
            <Palette className="w-4 h-4 text-primary" />
          </div>
          <span className="text-sm font-bold text-primary">
            Step 2
          </span>
          <div className="flex gap-1 ml-auto">
            <div className="w-3 h-3 rounded-full bg-primary" />
            <div className="w-3 h-3 rounded-full bg-primary" />
            <div className="w-3 h-3 rounded-full bg-muted" />
          </div>
        </div>
        <CardTitle className="text-2xl sm:text-3xl font-black bg-gradient-to-r from-primary via-peach to-lilac bg-clip-text text-transparent">
          {character.name}의 모습을 골라요! 🎨
        </CardTitle>
        <CardDescription className="text-sm text-muted-foreground">
          3가지 스타일 중 마음에 드는 걸 선택해주세요
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-5 px-5 sm:px-6 py-6">
        {/* 캐릭터 요약 - 더 컴팩트하고 귀엽게 */}
        <div className="flex items-center gap-3 p-3 bg-gradient-to-r from-muted/50 to-muted/30 rounded-2xl border border-border/30">
          <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center text-2xl">
            {character.type === 'child' ? '🧒' :
             character.type === 'rabbit' ? '🐰' :
             character.type === 'cat' ? '🐱' :
             character.type === 'dog' ? '🐶' :
             character.type === 'fox' ? '🦊' :
             character.type === 'bear' ? '🐻' :
             character.type === 'lion' ? '🦁' :
             character.type === 'dinosaur' ? '🦖' :
             character.type === 'fairy' ? '🧚' : '🧙'}
          </div>
          <div className="flex-1 min-w-0">
            <p className="font-bold text-foreground truncate">{character.name}</p>
            <p className="text-xs text-muted-foreground truncate">
              {character.traits.slice(0, 2).join(', ')}
              {character.ability && ` • ${character.ability}`}
            </p>
          </div>
        </div>

        {isLoading ? (
          <div className="flex flex-col items-center justify-center py-16 space-y-5">
            <div className="relative">
              <div className="w-24 h-24 rounded-full bg-gradient-to-r from-primary/20 via-peach/20 to-lilac/20 animate-pulse" />
              <Loader2 className="w-12 h-12 text-primary animate-spin absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2" />
            </div>
            <div className="text-center space-y-2">
              <p className="text-lg font-bold text-foreground">그림을 그리고 있어요... 🎨</p>
              <p className="text-sm text-muted-foreground">AI가 {character.name}를 멋지게 그리는 중!</p>
            </div>
            <div className="flex gap-2">
              <Sparkles className="w-5 h-5 text-primary animate-bounce" />
              <Sparkles className="w-5 h-5 text-peach animate-bounce delay-100" />
              <Sparkles className="w-5 h-5 text-lilac animate-bounce delay-200" />
            </div>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-3 gap-3 sm:gap-4">
              {images.map((imageUrl, index) => (
                <button
                  key={index}
                  type="button"
                  onClick={() => setSelectedIndex(index)}
                  className={cn(
                    "relative rounded-2xl overflow-hidden border-4 transition-all duration-300",
                    "hover:scale-105 active:scale-95 aspect-square",
                    selectedIndex === index
                      ? "border-primary shadow-xl shadow-primary/30 scale-105"
                      : "border-border/50 hover:border-primary/50"
                  )}
                >
                  <img
                    src={imageUrl}
                    alt={`${character.name} 스타일 ${index + 1}`}
                    className="w-full h-full object-cover"
                  />
                  {/* 선택 오버레이 */}
                  {selectedIndex === index && (
                    <div className="absolute inset-0 bg-primary/20 flex items-center justify-center">
                      <div className="w-12 h-12 bg-primary rounded-full flex items-center justify-center shadow-lg animate-scale-in">
                        <Check className="w-7 h-7 text-primary-foreground stroke-[3]" />
                      </div>
                    </div>
                  )}
                  {/* 스타일 번호 */}
                  <div className={cn(
                    "absolute top-2 left-2 w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold shadow",
                    selectedIndex === index
                      ? "bg-primary text-primary-foreground"
                      : "bg-background/80 text-foreground"
                  )}>
                    {index + 1}
                  </div>
                </button>
              ))}
            </div>

            {/* 선택 안내 */}
            {selectedIndex === null && (
              <p className="text-center text-sm text-muted-foreground animate-pulse">
                👆 마음에 드는 스타일을 터치해주세요!
              </p>
            )}

            <div className="flex gap-3 pt-4">
              <Button
                onClick={onBack}
                variant="outline"
                size="lg"
                className="h-14 px-4 rounded-2xl border-2 border-primary/30 hover:bg-primary/10"
              >
                <ArrowLeft className="w-6 h-6" />
              </Button>
              <Button
                onClick={handleConfirm}
                disabled={selectedIndex === null}
                size="lg"
                className={cn(
                  "flex-1 text-lg h-14 font-bold shadow-lg rounded-2xl",
                  "bg-gradient-to-r from-primary via-peach to-lilac hover:from-primary/90 hover:via-peach/90 hover:to-lilac/90",
                  "disabled:from-muted disabled:to-muted disabled:text-muted-foreground"
                )}
              >
                다음으로! ✨
                <Star className="ml-2 w-5 h-5 fill-current" />
              </Button>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
};
