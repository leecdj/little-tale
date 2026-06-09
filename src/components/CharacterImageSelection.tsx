import { useState, useEffect, useRef } from 'react';
import { Character, StoryBible, createStoryBible } from '@/lib/bookTypes';
import { Button } from '@/components/ui/button';
import { Check, ArrowLeft, ChevronLeft, ChevronRight, RefreshCw } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { uploadPortraitToStorage } from '@/lib/uploadPortrait';
import { cn } from '@/lib/utils';
import { ImageGenLoader } from '@/components/ImageGenLoader';
import { shuffleOrder, showPrevButton, rightButton, MAX_STYLES } from '@/lib/characterCarousel';

interface RevealedStyle { styleIdx: number; imageUrl: string; }

interface CharacterImageSelectionProps {
  character: Character;
  onBack: () => void;
  onConfirm: (selectedImageIndex: number, images: string[], storyBible: StoryBible) => void;
  initialImages?: string[];
}

export const CharacterImageSelection = ({ character, onBack, onConfirm, initialImages }: CharacterImageSelectionProps) => {
  const isMountedRef = useRef(true);
  const runIdRef = useRef(0);
  const characterUuidRef = useRef<string>(crypto.randomUUID());
  const orderRef = useRef<number[]>(shuffleOrder([Math.random(), Math.random()]));
  const prefetchRef = useRef<{ styleIdx: number; promise: Promise<string | null> } | null>(null);

  const [revealed, setRevealed] = useState<RevealedStyle[]>([]);
  const [pos, setPos] = useState(0);
  const [isGenerating, setIsGenerating] = useState(true);
  const [error, setError] = useState(false);
  const { toast } = useToast();

  const typeLabelMap: Record<string, string> = {
    child: '어린이', rabbit: '토끼', cat: '고양이', dog: '강아지', fox: '여우',
    bear: '곰', lion: '사자', dinosaur: '공룡', fairy: '요정', wizard: '마법사',
  };
  const typeLabel = character.customTypeDescription?.trim() || typeLabelMap[character.type] || character.type;

  const buildFunctionHeaders = async (): Promise<Record<string, string>> => {
    const headers: Record<string, string> = {};
    const apikey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
    if (typeof apikey === 'string' && apikey.trim()) headers.apikey = apikey.trim();
    const { data } = await supabase.auth.getSession();
    const accessToken = data.session?.access_token;
    if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
    return headers;
  };

  /** Generate one style by its real style index → public URL, or null on failure. */
  const generateVariant = async (styleIdx: number): Promise<string | null> => {
    try {
      const headers = await buildFunctionHeaders();
      const { data, error } = await supabase.functions.invoke('generate-character-images', {
        headers,
        body: {
          variantIndex: styleIdx,
          character: {
            name: character.name, type: character.type, characterType: character.characterType,
            species: character.species, speciesKo: character.speciesKo,
            customTypeDescription: character.customTypeDescription,
            signatureItem: character.signatureItem, accentColor: character.accentColor,
          },
        },
      });
      if (error) throw error;
      const imageDataUrl: string | undefined =
        (data?.image && typeof data.image === 'string' ? data.image : undefined) ||
        (Array.isArray(data?.images) ? data.images[styleIdx] : undefined);
      if (!imageDataUrl) throw new Error('Invalid response format');
      const { data: sessionData } = await supabase.auth.getSession();
      const userId = sessionData.session?.user?.id;
      if (!userId) throw new Error('세션 오류 — 페이지를 새로 고침해주세요');
      const uploadResult = await uploadPortraitToStorage(imageDataUrl, userId, characterUuidRef.current, styleIdx);
      if (uploadResult.ok) return uploadResult.publicUrl;
      throw new Error('Storage upload failed');
    } catch (e) {
      console.error(`Error generating style ${styleIdx}:`, e);
      return null;
    }
  };

  /** First styleIdx in the shuffled order not yet in `arr` (null if all revealed). */
  const nextUnseen = (arr: RevealedStyle[]): number | null => {
    const seen = new Set(arr.map((r) => r.styleIdx));
    for (const s of orderRef.current) if (!seen.has(s)) return s;
    return null;
  };

  /** Background-generate the next unseen style (1 ahead). */
  const startPrefetch = (currentRevealed: RevealedStyle[]) => {
    const styleIdx = nextUnseen(currentRevealed);
    if (styleIdx === null) return;
    if (prefetchRef.current?.styleIdx === styleIdx) return;
    prefetchRef.current = { styleIdx, promise: generateVariant(styleIdx) };
  };

  // Mount: restore from initialImages (back-nav, no regeneration) OR reveal the first style.
  useEffect(() => {
    isMountedRef.current = true;
    const run = ++runIdRef.current;
    const restored: RevealedStyle[] = (initialImages ?? [])
      .map((url, styleIdx) => ({ styleIdx, imageUrl: url }))
      .filter((r) => !!r.imageUrl);
    if (restored.length > 0) {
      setRevealed(restored);
      setPos(0);
      setIsGenerating(false);
      startPrefetch(restored);
      return () => { isMountedRef.current = false; runIdRef.current += 1; };
    }
    (async () => {
      const first = orderRef.current[0];
      const url = await generateVariant(first);
      if (!isMountedRef.current || runIdRef.current !== run) return;
      if (!url) { setError(true); setIsGenerating(false); return; }
      const next: RevealedStyle[] = [{ styleIdx: first, imageUrl: url }];
      setRevealed(next);
      setPos(0);
      setIsGenerating(false);
      startPrefetch(next);
    })();
    return () => { isMountedRef.current = false; runIdRef.current += 1; };
  }, []);

  const handleRight = async () => {
    const btn = rightButton(revealed.length, pos);
    if (btn === 'next') { setPos((p) => p + 1); return; }
    if (btn !== 'regen') return;
    const styleIdx = nextUnseen(revealed);
    if (styleIdx === null) return;
    const pf = prefetchRef.current?.styleIdx === styleIdx ? prefetchRef.current.promise : generateVariant(styleIdx);
    setIsGenerating(true);
    const url = await pf;
    if (!isMountedRef.current) return;
    setIsGenerating(false);
    prefetchRef.current = null;
    if (!url) {
      toast({ title: '생성 실패', description: '잠시 후 다시 시도해주세요.', variant: 'destructive' });
      return;
    }
    const next = [...revealed, { styleIdx, imageUrl: url }];
    setRevealed(next);
    setPos(next.length - 1);
    startPrefetch(next);
  };

  const handlePrev = () => { if (showPrevButton(pos)) setPos((p) => p - 1); };

  const handleRetryFirst = () => {
    setError(false);
    setIsGenerating(true);
    const run = ++runIdRef.current;
    (async () => {
      const first = orderRef.current[0];
      const url = await generateVariant(first);
      if (!isMountedRef.current || runIdRef.current !== run) return;
      if (!url) { setError(true); setIsGenerating(false); return; }
      const next: RevealedStyle[] = [{ styleIdx: first, imageUrl: url }];
      setRevealed(next);
      setPos(0);
      setIsGenerating(false);
      startPrefetch(next);
    })();
  };

  const handleConfirm = () => {
    const current = revealed[pos];
    if (!current) return;
    const storyBible = createStoryBible(character, current.imageUrl, current.styleIdx);
    const images3 = ['', '', ''];
    revealed.forEach((r) => { images3[r.styleIdx] = r.imageUrl; });
    onConfirm(current.styleIdx, images3, storyBible);
  };

  const current = revealed[pos];
  const rightKind = rightButton(revealed.length, pos);

  return (
    <div className="w-full bg-card rounded-xl border border-border/60 overflow-hidden">
      <div className="px-5 sm:px-6 pt-5 sm:pt-6 pb-4">
        <div className="flex items-center gap-3 mb-3">
          <div className="flex gap-1.5">
            <div className="w-2 h-2 rounded-full bg-primary" />
            <div className="w-2 h-2 rounded-full bg-primary" />
            <div className="w-2 h-2 rounded-full bg-muted" />
          </div>
          <span className="text-xs font-medium text-muted-foreground">Step 2 / 3</span>
        </div>
        <h2 className="text-xl sm:text-2xl font-bold text-foreground">{character.name}의 모습을 골라요 🎨</h2>
        <p className="text-sm text-muted-foreground mt-1">마음에 들 때까지 ‘재생성’으로 다른 스타일을 볼 수 있어요</p>
      </div>

      <div className="px-5 sm:px-6 pb-6 space-y-5">
        {/* 캐릭터 요약 */}
        <div className="flex items-center gap-3 p-3 bg-gradient-to-r from-muted/50 to-muted/30 rounded-xl border border-border/60">
          <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center text-2xl">
            {character.type === 'child' ? '🧒' : character.type === 'rabbit' ? '🐰' : character.type === 'cat' ? '🐱' :
             character.type === 'dog' ? '🐶' : character.type === 'fox' ? '🦊' : character.type === 'bear' ? '🐻' :
             character.type === 'lion' ? '🦁' : character.type === 'dinosaur' ? '🦖' : character.type === 'fairy' ? '🧚' : '🧙'}
          </div>
          <div className="flex-1 min-w-0">
            <p className="font-bold text-foreground truncate">{character.name}</p>
            <p className="text-xs text-muted-foreground truncate">
              {typeLabel} • {character.signatureItem}{character.accentColor && ` • ${character.accentColor}`}
            </p>
          </div>
        </div>

        {/* 캐러셀: ‹ 이전  [이미지/로더]  재생성 › */}
        <div className="flex items-center gap-2 sm:gap-3">
          <Button
            type="button" variant="outline" size="icon"
            onClick={handlePrev}
            className={cn('h-11 w-11 shrink-0 rounded-full', !showPrevButton(pos) && 'invisible')}
            aria-label="이전 스타일"
          >
            <ChevronLeft className="w-5 h-5" />
          </Button>

          <div className="relative flex-1 aspect-[3/4] rounded-xl overflow-hidden border border-border/60 bg-muted/20">
            {error ? (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-gradient-to-br from-rose-50/80 to-orange-50/80 px-3">
                <p className="text-sm font-semibold text-rose-600">생성 실패</p>
                <Button type="button" size="sm" onClick={handleRetryFirst}>다시 시도</Button>
              </div>
            ) : isGenerating || !current ? (
              <ImageGenLoader />
            ) : (
              <img src={current.imageUrl} alt={`${character.name} 스타일`} className="w-full h-full object-cover" />
            )}
            {/* 진행 점 (몇 번째 스타일인지) */}
            {!error && revealed.length > 0 && (
              <div className="absolute bottom-2 left-1/2 -translate-x-1/2 flex gap-1.5">
                {Array.from({ length: MAX_STYLES }).map((_, i) => (
                  <span key={i} className={cn('w-1.5 h-1.5 rounded-full', i === pos ? 'bg-primary' : 'bg-white/70 border border-border/50')} />
                ))}
              </div>
            )}
          </div>

          <Button
            type="button" variant="outline" size="icon"
            onClick={handleRight}
            disabled={isGenerating || rightKind === 'none'}
            className={cn('h-11 w-11 shrink-0 rounded-full', rightKind === 'none' && 'invisible')}
            aria-label={rightKind === 'next' ? '다음 스타일' : '다른 스타일 생성'}
          >
            {rightKind === 'next' ? <ChevronRight className="w-5 h-5" /> : <RefreshCw className="w-5 h-5" />}
          </Button>
        </div>

        {!error && (
          <p className="text-center text-sm text-muted-foreground">
            {rightKind === 'regen' ? '🔄 오른쪽 버튼으로 다른 스타일을 볼 수 있어요' : '마음에 들면 아래 버튼으로 시작해요!'}
          </p>
        )}

        <div className="flex gap-3 pt-2">
          <Button onClick={onBack} variant="outline" size="lg" className="px-4">
            <ArrowLeft className="w-4 h-4" />
          </Button>
          <Button
            onClick={handleConfirm}
            disabled={!current || isGenerating}
            size="lg"
            className="flex-1 bg-gradient-to-r from-primary to-peach text-primary-foreground font-bold shadow-md"
          >
            <Check className="w-4 h-4 mr-1" /> 이 캐릭터로 시작 ✨
          </Button>
        </div>
      </div>
    </div>
  );
};
