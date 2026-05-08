import { useState, useEffect, useRef } from 'react';
import { Character, StoryBible, createStoryBible } from '@/lib/bookTypes';
import { Button } from '@/components/ui/button';
import { Loader2, Check, ArrowLeft } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { uploadPortraitToStorage } from '@/lib/uploadPortrait';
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
  const isMountedRef = useRef(true);
  const activeRunIdRef = useRef(0);
  const characterUuidRef = useRef<string>(crypto.randomUUID());
  const [images, setImages] = useState<(string | null)[]>(
    initialImages && initialImages.length > 0 ? initialImages : [null, null, null]
  );
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [isLoading, setIsLoading] = useState(!initialImages);
  const [loadingSlots, setLoadingSlots] = useState<boolean[]>(
    initialImages && initialImages.length > 0 ? [false, false, false] : [true, true, true]
  );
  const [slotErrors, setSlotErrors] = useState<boolean[]>([false, false, false]);
  const [loadedSlots, setLoadedSlots] = useState<boolean[]>(
    initialImages && initialImages.length > 0 ? [true, true, true] : [false, false, false]
  );
  const { toast } = useToast();
  const typeLabelMap: Record<string, string> = {
    child: '어린이',
    rabbit: '토끼',
    cat: '고양이',
    dog: '강아지',
    fox: '여우',
    bear: '곰',
    lion: '사자',
    dinosaur: '공룡',
    fairy: '요정',
    wizard: '마법사',
  };
  const typeLabel = character.customTypeDescription?.trim() || typeLabelMap[character.type] || character.type;

  const buildFunctionHeaders = async (): Promise<Record<string, string>> => {
    const headers: Record<string, string> = {};
    const apikey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
    if (typeof apikey === 'string' && apikey.trim()) {
      headers.apikey = apikey.trim();
    }

    const { data } = await supabase.auth.getSession();
    const accessToken = data.session?.access_token;
    if (accessToken) {
      headers.Authorization = `Bearer ${accessToken}`;
    }
    return headers;
  };

  useEffect(() => {
    isMountedRef.current = true;
    if (!initialImages || initialImages.length === 0) {
      generateCharacterImages();
    }
    return () => {
      isMountedRef.current = false;
      // Invalidate pending async callbacks from previous run.
      activeRunIdRef.current += 1;
    };
  }, []);

  const generateCharacterImages = async () => {
    const runId = activeRunIdRef.current + 1;
    activeRunIdRef.current = runId;

    if (!isMountedRef.current) return;
    setIsLoading(true);
    setLoadingSlots([true, true, true]);
    setSlotErrors([false, false, false]);
    setLoadedSlots([false, false, false]);
    setImages([null, null, null]);

    let completedCount = 0;
    const markDone = () => {
      completedCount += 1;
      if (completedCount === 3 && isMountedRef.current && activeRunIdRef.current === runId) {
        setIsLoading(false);
      }
    };

    const generateSingleVariant = async (i: number) => {
      try {
        const headers = await buildFunctionHeaders();
        const { data, error } = await supabase.functions.invoke('generate-character-images', {
          headers,
          body: {
            variantIndex: i,
            character: {
              name: character.name,
              type: character.type,
              characterType: character.characterType,
              species: character.species,
              speciesKo: character.speciesKo,
              customTypeDescription: character.customTypeDescription,
              signatureItem: character.signatureItem,
              accentColor: character.accentColor,
            },
          },
        });

        if (error) {
          throw error;
        }

        const imageDataUrl: string | undefined =
          (data?.image && typeof data.image === 'string' ? data.image : undefined) ||
          (Array.isArray(data?.images) ? data.images[i] : undefined);

        if (!imageDataUrl) {
          throw new Error('Invalid response format');
        }

        if (!isMountedRef.current || activeRunIdRef.current !== runId) return;

        const { data: sessionData } = await supabase.auth.getSession();
        const userId = sessionData.session?.user?.id;
        if (!userId) {
          throw new Error('세션 오류 — 페이지를 새로 고침해주세요');
        }

        const uploadResult = await uploadPortraitToStorage(
          imageDataUrl,
          userId,
          characterUuidRef.current,
          i,
        );
        if (!uploadResult.ok) {
          throw new Error(`Storage upload failed: ${uploadResult.error}`);
        }
        const publicUrl = uploadResult.publicUrl;

        if (!isMountedRef.current || activeRunIdRef.current !== runId) return;

        setImages((prev) => {
          const next = [...prev];
          next[i] = publicUrl;
          return next;
        });
        setLoadedSlots((prev) => {
          const next = [...prev];
          next[i] = true;
          return next;
        });
        setSlotErrors((prev) => {
          const next = [...prev];
          next[i] = false;
          return next;
        });
      } catch (error) {
        console.error(`Error generating variant ${i}:`, error);
        if (isMountedRef.current && activeRunIdRef.current === runId) {
          setSlotErrors((prev) => {
            const next = [...prev];
            next[i] = true;
            return next;
          });
          toast({
            title: `스타일 ${i + 1} 생성 실패`,
            description: '잠시 후 다시 시도해주세요.',
            variant: 'destructive',
          });
        }
      } finally {
        if (isMountedRef.current && activeRunIdRef.current === runId) {
          setLoadingSlots((prev) => {
            const next = [...prev];
            next[i] = false;
            return next;
          });
        }
        markDone();
      }
    };

    for (let i = 0; i < 3; i++) {
      void generateSingleVariant(i);
    }
  };

  const retrySingleVariant = async (i: number) => {
    if (!isMountedRef.current) return;
    setLoadingSlots((prev) => {
      const next = [...prev];
      next[i] = true;
      return next;
    });
    setSlotErrors((prev) => {
      const next = [...prev];
      next[i] = false;
      return next;
    });

    try {
      const headers = await buildFunctionHeaders();
      const { data, error } = await supabase.functions.invoke('generate-character-images', {
        headers,
        body: {
          variantIndex: i,
          character: {
            name: character.name,
            type: character.type,
            characterType: character.characterType,
            species: character.species,
            speciesKo: character.speciesKo,
            customTypeDescription: character.customTypeDescription,
            signatureItem: character.signatureItem,
            accentColor: character.accentColor,
          },
        },
      });

      if (error) throw error;
      const imageDataUrl: string | undefined =
        (data?.image && typeof data.image === 'string' ? data.image : undefined) ||
        (Array.isArray(data?.images) ? data.images[i] : undefined);
      if (!imageDataUrl) throw new Error('Invalid response format');
      if (!isMountedRef.current) return;

      const { data: sessionData } = await supabase.auth.getSession();
      const userId = sessionData.session?.user?.id;
      if (!userId) {
        throw new Error('세션 오류 — 페이지를 새로 고침해주세요');
      }

      const uploadResult = await uploadPortraitToStorage(
        imageDataUrl,
        userId,
        characterUuidRef.current,
        i,
      );
      if (!uploadResult.ok) {
        throw new Error(`Storage upload failed: ${uploadResult.error}`);
      }
      const publicUrl = uploadResult.publicUrl;

      if (!isMountedRef.current) return;

      setImages((prev) => {
        const next = [...prev];
        next[i] = publicUrl;
        return next;
      });
      setLoadedSlots((prev) => {
        const next = [...prev];
        next[i] = true;
        return next;
      });
    } catch (error) {
      console.error(`Retry failed for variant ${i}:`, error);
      if (!isMountedRef.current) return;
      setSlotErrors((prev) => {
        const next = [...prev];
        next[i] = true;
        return next;
      });
      toast({
        title: `스타일 ${i + 1} 재시도 실패`,
        description: '잠시 후 다시 시도해주세요.',
        variant: 'destructive',
      });
    } finally {
      if (!isMountedRef.current) return;
      setLoadingSlots((prev) => {
        const next = [...prev];
        next[i] = false;
        return next;
      });
    }
  };

  const handleConfirm = () => {
    if (selectedIndex !== null) {
      const selectedImageUrl = images[selectedIndex];
      if (!selectedImageUrl) return;
      
      // Create Story Bible with the selected image as Visual Anchor
      const storyBible = createStoryBible(character, selectedImageUrl, selectedIndex);
      
      if (import.meta.env.DEV) {
        console.log('Story Bible created:', {
          characterName: storyBible.characterName,
          visualAnchor: storyBible.visualAnchor.description,
          consistencyRules: storyBible.consistencyRules.length
        });
      }
      
      onConfirm(selectedIndex, images.map((image) => image ?? ''), storyBible);
    }
  };

  return (
    <div className="w-full bg-card rounded-xl  border border-border/60 overflow-hidden">
      {/* Header — consistent with BookCreationCard */}
      <div className="px-5 sm:px-6 pt-5 sm:pt-6 pb-4">
        <div className="flex items-center gap-3 mb-3">
          <div className="flex gap-1.5">
            <div className="w-2 h-2 rounded-full bg-primary" />
            <div className="w-2 h-2 rounded-full bg-primary" />
            <div className="w-2 h-2 rounded-full bg-muted" />
          </div>
          <span className="text-xs font-medium text-muted-foreground">Step 2 / 3</span>
        </div>
        <h2 className="text-xl sm:text-2xl font-bold text-foreground">
          {character.name}의 모습을 골라요 🎨
        </h2>
        <p className="text-sm text-muted-foreground mt-1">
          3가지 스타일 중 마음에 드는 걸 선택해주세요
        </p>
      </div>

      <div className="px-5 sm:px-6 pb-6 space-y-5">
        {/* 캐릭터 요약 - 한 줄 표시 */}
        <div className="flex items-center gap-3 p-3 bg-gradient-to-r from-muted/50 to-muted/30 rounded-xl border border-border/60">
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
              {typeLabel} • {character.signatureItem}
              {character.accentColor && ` • ${character.accentColor}`}
            </p>
          </div>
        </div>

        {/* Progress headline */}
        {isLoading && (
          <div className="flex items-center justify-center gap-3 rounded-xl border border-border/60 bg-gradient-to-r from-peach/10 via-lilac/10 to-primary/10 px-4 py-3">
            <Loader2 className="w-4 h-4 text-primary animate-spin" />
            <p className="text-sm font-bold text-foreground">
              캐릭터 스타일을 만들고 있어요! ({Math.min(loadedSlots.filter(Boolean).length + 1, 3)}/3)
            </p>
          </div>
        )}

        <div className="grid grid-cols-3 gap-3 sm:gap-4">
          {[0, 1, 2].map((index) => {
            const imageUrl = images[index];
            const isSlotLoading = loadingSlots[index];
            const isReady = !!imageUrl;
            const hasError = slotErrors[index] && !isReady && !isSlotLoading;
            const isSelected = selectedIndex === index;

            return (
              <button
                key={index}
                type="button"
                onClick={() => {
                  if (isReady) setSelectedIndex(index);
                }}
                className={cn(
                  "relative rounded-xl overflow-hidden border transition-all duration-300",
                  "hover:scale-105 active:scale-95 aspect-[3/4]",
                  isSelected ? "shadow-xl shadow-primary/30 scale-105 ring-2 ring-primary/30" : "border-border/60",
                  !isReady && "cursor-not-allowed opacity-90"
                )}
              >
                {/* Error UI */}
                {hasError && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-gradient-to-br from-rose-50/80 to-orange-50/80 px-2">
                    <p className="text-[11px] font-semibold text-rose-600 text-center">생성 실패</p>
                    <div
                      role="button"
                      tabIndex={0}
                      onClick={(e) => {
                        e.stopPropagation();
                        void retrySingleVariant(index);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          e.stopPropagation();
                          void retrySingleVariant(index);
                        }
                      }}
                      className="px-2.5 py-1.5 rounded-md bg-primary text-primary-foreground text-[11px] font-semibold"
                    >
                      다시 시도
                    </div>
                  </div>
                )}

                {/* Skeleton shimmer */}
                {!isReady && !hasError && (
                  <div className="absolute inset-0">
                    <div className="h-full w-full bg-gradient-to-br from-peach/15 via-lilac/10 to-primary/10" />
                    <div className="absolute inset-0 animate-pulse bg-gradient-to-r from-transparent via-white/25 to-transparent" />
                    {isSlotLoading && (
                      <div className="absolute inset-0 flex items-center justify-center">
                        <div className="w-10 h-10 rounded-full bg-white/60 backdrop-blur-sm border border-border/60 flex items-center justify-center">
                          <Loader2 className="w-5 h-5 text-primary animate-spin" />
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Image with fade-in */}
                {isReady && (
                  <img
                    src={imageUrl}
                    alt={`${character.name} 스타일 ${index + 1}`}
                    className={cn(
                      "w-full h-full object-cover transition-opacity duration-500",
                      loadedSlots[index] ? "opacity-100" : "opacity-0"
                    )}
                  />
                )}

                {/* 선택 오버레이 */}
                {isSelected && (
                  <div className="absolute inset-0 bg-primary/20 flex items-center justify-center">
                    <div className="w-12 h-12 bg-primary rounded-full flex items-center justify-center shadow-lg animate-scale-in">
                      <Check className="w-7 h-7 text-primary-foreground stroke-[3]" />
                    </div>
                  </div>
                )}

                {/* 스타일 번호 */}
                <div
                  className={cn(
                    "absolute top-2 left-2 w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold shadow",
                    isSelected ? "bg-primary text-primary-foreground" : "bg-background/80 text-foreground"
                  )}
                >
                  {index + 1}
                </div>
              </button>
            );
          })}
        </div>

        {/* 선택 안내 */}
        {selectedIndex === null && (
          <p className="text-center text-sm text-muted-foreground animate-pulse">
            👆 완성된 스타일을 터치해서 선택해주세요!
          </p>
        )}

        <div className="flex gap-3 pt-2">
          <Button onClick={onBack} variant="outline" size="lg" className="px-4">
            <ArrowLeft className="w-4 h-4" />
          </Button>
          <Button
            onClick={handleConfirm}
            disabled={selectedIndex === null}
            size="lg"
            className="flex-1 bg-gradient-to-r from-primary to-peach text-primary-foreground font-bold shadow-md"
          >
            다음으로 ✨
          </Button>
        </div>
      </div>
    </div>
  );
};
