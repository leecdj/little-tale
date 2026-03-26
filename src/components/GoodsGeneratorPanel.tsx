import { useState } from 'react';
import { Character, GoodsPreview } from '@/lib/bookTypes';
import { generateGoodsPreview, goodsTypes } from '@/api/goods';
import { Button } from '@/components/ui/button';
import { Wand2, ShoppingCart, Package } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

interface GoodsGeneratorPanelProps {
  character: Character | null;
}

export const GoodsGeneratorPanel = ({ character }: GoodsGeneratorPanelProps) => {
  const [isGenerating, setIsGenerating] = useState(false);
  const [goodsPreviews, setGoodsPreviews] = useState<GoodsPreview[]>([]);
  const { toast } = useToast();

  const handleGenerateGoods = async () => {
    if (!character) {
      toast({
        title: '주인공을 먼저 만들어주세요',
        description: '굿즈를 만들려면 먼저 캐릭터가 필요해요!',
        variant: 'destructive',
      });
      return;
    }

    setIsGenerating(true);
    try {
      const previews = await generateGoodsPreview(character);
      setGoodsPreviews(previews);
      toast({
        title: '굿즈 미리보기 완성!',
        description: `${character.name}의 굿즈가 준비되었어요 🎉`,
      });
    } catch (error) {
      console.error('Failed to generate goods:', error);
      toast({
        title: '오류가 발생했어요',
        description: '다시 시도해주세요',
        variant: 'destructive',
      });
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <section id="goods-generator" className="py-12 px-4 bg-muted/30">
      <div className="max-w-6xl mx-auto space-y-8">
        {/* Character Info and Generate Button */}
        {character && (
          <div className="flex items-center justify-center gap-4">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-full bg-gradient-to-br from-primary/20 to-secondary/20 flex items-center justify-center text-xl">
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
              <div>
                <h3 className="text-base font-semibold">{character.name}</h3>
                <p className="text-xs text-muted-foreground">
                  {character.traits.slice(0, 2).join(', ')}
                </p>
              </div>
            </div>
            <Button
              onClick={handleGenerateGoods}
              disabled={isGenerating}
              size="sm"
              className="gap-2"
            >
              {isGenerating ? (
                <>
                  <div className="animate-spin">⏳</div>
                  생성 중...
                </>
              ) : (
                <>
                  <Wand2 className="w-4 h-4" />
                  미리보기 생성
                </>
              )}
            </Button>
          </div>
        )}

        {/* Goods Types Grid */}
        {!character && (
          <div className="space-y-6">
            {/* Individual Items Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
              {goodsTypes.map((type) => (
                <div
                  key={type.value}
                  className="text-center p-6 rounded-xl bg-gradient-to-br from-primary/10 to-secondary/10 border hover:scale-105 transition-all duration-200"
                >
                  <div className="text-4xl mb-3">{type.emoji}</div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Goods Preview Grid */}
        {goodsPreviews.length > 0 && (
          <div className="space-y-6">
            {/* Package Offer */}
            <div className="relative bg-gradient-to-br from-primary/10 via-secondary/10 to-accent/10 rounded-xl p-6 border border-border/60">
              <div className="absolute top-3 right-3">
                <span className="bg-primary text-primary-foreground text-xs font-bold px-3 py-1 rounded-full">
                  ₩12,600 할인
                </span>
              </div>
              <div className="flex items-center justify-between mb-6">
                <div className="flex items-center gap-4">
                  <Package className="w-12 h-12 text-primary" />
                  <div>
                    <h3 className="text-xl font-bold mb-1">굿즈 패키지 (5종 세트)</h3>
                    <p className="text-sm text-muted-foreground">모든 굿즈를 한 번에!</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-sm text-muted-foreground line-through">₩32,500</p>
                  <p className="text-3xl font-bold text-primary">₩19,900</p>
                </div>
              </div>
              
              {/* Preview Grid */}
              <div className="grid grid-cols-3 sm:grid-cols-5 gap-3 mb-4">
                {goodsPreviews.map((goods, idx) => {
                  const goodsInfo = goodsTypes.find(g => g.value === goods.type);
                  const colors = [
                    'from-peach/20 to-primary/20 border-border/60',
                    'from-lilac/20 to-secondary/20 border-border/60',
                    'from-mint/20 to-accent/20 border-border/60',
                    'from-sky/20 to-primary/20 border-border/60',
                    'from-secondary/20 to-lilac/20 border-border/60'
                  ];
                  return (
                    <div
                      key={idx}
                      className={`relative rounded-xl bg-gradient-to-br ${colors[idx % 5]} border border-border/60 overflow-hidden`}
                    >
                      <div className="aspect-square overflow-hidden">
                        <img
                          src={goods.imageUrl}
                          alt={goods.title}
                          className="w-full h-full object-cover"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
              
              <Button size="lg" className="w-full gap-2">
                <ShoppingCart className="w-5 h-5" />
                패키지 구매하기 - ₩19,900
              </Button>
            </div>

            {/* Individual Purchase Option */}
            <div className="text-center">
              <p className="text-sm text-muted-foreground mb-4">또는 개별 구매도 가능해요</p>
              <Button variant="outline" className="gap-2">
                <ShoppingCart className="w-4 h-4" />
                개별 구매하러 가기
              </Button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
