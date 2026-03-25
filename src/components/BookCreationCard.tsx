import { useState } from 'react';
import { Character, CharacterType } from '@/lib/bookTypes';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Sparkles, ArrowRight, Star, Wand2, ArrowLeft } from 'lucide-react';
import { PersonalitySelector } from '@/components/PersonalitySelector';
import { cn } from '@/lib/utils';
interface BookCreationCardProps {
  character: Character | null;
  setCharacter: (character: Character) => void;
  onNext: () => void;
}
const CHARACTER_TYPES: {
  value: CharacterType;
  label: string;
  emoji: string;
}[] = [{
  value: 'child',
  label: '어린이',
  emoji: '🧒'
}, {
  value: 'rabbit',
  label: '토끼',
  emoji: '🐰'
}, {
  value: 'cat',
  label: '고양이',
  emoji: '🐱'
}, {
  value: 'dog',
  label: '강아지',
  emoji: '🐶'
}, {
  value: 'fox',
  label: '여우',
  emoji: '🦊'
}, {
  value: 'bear',
  label: '곰',
  emoji: '🐻'
}, {
  value: 'lion',
  label: '사자',
  emoji: '🦁'
}, {
  value: 'dinosaur',
  label: '공룡',
  emoji: '🦖'
}, {
  value: 'fairy',
  label: '요정',
  emoji: '🧚'
}, {
  value: 'wizard',
  label: '마법사',
  emoji: '🧙'
}];
const ABILITIES = [{
  label: '조금 날 수 있어요',
  emoji: '🦋'
}, {
  label: '동물과 대화해요',
  emoji: '🐾'
}, {
  label: '물건을 빛나게 해요',
  emoji: '✨'
}, {
  label: '투명해질 수 있어요',
  emoji: '👻'
}, {
  label: '마법 가루를 만들어요',
  emoji: '🪄'
}, {
  label: '순간이동을 할 수 있어요',
  emoji: '⚡'
}, {
  label: '물을 조종할 수 있어요',
  emoji: '💧'
}, {
  label: '빛을 발산해요',
  emoji: '🌟'
}];
type CreationStep = 'name' | 'personality';
export const BookCreationCard = ({
  character,
  setCharacter,
  onNext
}: BookCreationCardProps) => {
  const [creationStep, setCreationStep] = useState<CreationStep>('name');
  const [localCharacter, setLocalCharacter] = useState<Partial<Character>>(character || {
    traits: []
  });
  const [customType, setCustomType] = useState('');
  const [customAbility, setCustomAbility] = useState('');
  const [selectedAbilityIndex, setSelectedAbilityIndex] = useState<number | null>(null);
  const canProceedToPersonality = (localCharacter.type || customType) && localCharacter.name;
  const canFinish = canProceedToPersonality && localCharacter.traits && localCharacter.traits.length > 0;
  const handleGoToPersonality = () => {
    if (!canProceedToPersonality) return;
    setCreationStep('personality');
  };
  const handleBackToName = () => {
    setCreationStep('name');
  };
  const handleFinish = () => {
    if (!canFinish) return;
    const finalCharacter = {
      ...localCharacter,
      type: (localCharacter.type || 'child') as CharacterType,
      customTypeDescription: customType || undefined
    };
    setCharacter(finalCharacter as Character);
    onNext();
  };

  // Step indicators
  const StepIndicator = () => <div className="flex gap-1 ml-auto">
      <div className={cn("w-3 h-3 rounded-full transition-colors", creationStep === 'name' ? "bg-primary" : "bg-primary/40")} />
      <div className={cn("w-3 h-3 rounded-full transition-colors", creationStep === 'personality' ? "bg-primary" : "bg-muted")} />
      <div className="w-3 h-3 rounded-full bg-muted" />
    </div>;
  return <Card className="w-full mx-auto bg-gradient-to-b from-card via-card to-muted/20 backdrop-blur-sm shadow-xl border-2 border-primary/10 rounded-3xl overflow-hidden">
      {/* 헤더 */}
      <CardHeader className="pb-4 px-5 sm:px-6 pt-6 bg-gradient-to-r from-primary/10 via-peach/10 to-lilac/10">
        <div className="flex items-center gap-2 mb-2">
          <div className="flex items-center justify-center w-8 h-8 rounded-full bg-primary/20">
            <Sparkles className="w-4 h-4 text-primary" />
          </div>
          <span className="text-sm font-bold text-primary">
            Step 1{creationStep === 'personality' ? '-2' : '-1'}
          </span>
          <StepIndicator />
        </div>
        <CardTitle className="text-2xl sm:text-3xl font-black bg-gradient-to-r from-primary via-peach to-lilac bg-clip-text text-transparent">
          {creationStep === 'name' ? '주인공을 만들어봐요! ✨' : '성격과 능력을 골라요! 💫'}
        </CardTitle>
        <CardDescription className="text-sm text-muted-foreground">
          {creationStep === 'name' ? '어떤 주인공으로 이야기를 만들까요?' : `${localCharacter.name}은(는) 어떤 성격일까요?`}
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-6 px-5 sm:px-6 py-6">
        {/* ===== Step 1-1: 종류 + 이름 ===== */}
        {creationStep === 'name' && <>
            {/* 캐릭터 종류 */}
            <div className="space-y-3">
              <Label className="text-base font-bold text-foreground flex items-center gap-2">
                <span className="text-xl">🎭</span> 주인공 종류
              </Label>
              <div className="grid grid-cols-5 gap-2 sm:gap-3">
                {CHARACTER_TYPES.map(({
              value,
              label,
              emoji
            }) => <button key={value} type="button" onClick={() => {
              setLocalCharacter({
                ...localCharacter,
                type: value
              });
              setCustomType('');
            }} className={cn("relative flex flex-col items-center justify-center p-2 sm:p-3 rounded-2xl border-2 transition-all duration-300", "hover:scale-105 active:scale-95 aspect-square touch-manipulation", localCharacter.type === value && !customType ? "bg-gradient-to-br from-primary/20 to-peach/20 border-primary shadow-lg" : "bg-muted/30 border-border/50 hover:border-primary/50")}>
                    <span className="text-3xl sm:text-4xl mb-1 drop-shadow-sm">{emoji}</span>
                    <span className="text-[10px] sm:text-xs font-bold text-foreground/80">{label}</span>
                    {localCharacter.type === value && !customType && <div className="absolute -top-1 -right-1">
                        <Star className="w-5 h-5 text-primary fill-primary drop-shadow" />
                      </div>}
                  </button>)}
              </div>
              <Input value={customType} onChange={e => {
            const value = e.target.value;
            setCustomType(value);
            if (value) {
              setLocalCharacter({
                ...localCharacter,
                type: undefined
              });
            }
          }} className="text-sm h-12 rounded-2xl border-2 border-dashed border-primary/30 bg-primary/5 placeholder:text-muted-foreground/60 focus:border-primary" placeholder="또는 직접 입력해봐요 예 : 꽃잎 옷을 입은 마법사" />
            </div>

            <div className="border-t-2 border-dashed border-border/30" />

            {/* 캐릭터 이름 */}
            <div className="space-y-3">
              <Label htmlFor="character-name" className="text-base font-bold text-foreground flex items-center gap-2">
                <span className="text-xl">📛</span> 주인공 이름
              </Label>
              <Input id="character-name" placeholder="예: 루비, 코코, 또롱이, 별이 🌈" value={localCharacter.name || ''} onChange={e => setLocalCharacter({
            ...localCharacter,
            name: e.target.value
          })} className="text-sm h-12 rounded-2xl border-2 border-primary/20 bg-gradient-to-r from-muted/30 to-muted/10 placeholder:text-muted-foreground/60 focus:border-primary font-medium" />
            </div>

            {/* 다음 버튼 */}
            <Button onClick={handleGoToPersonality} disabled={!canProceedToPersonality} size="lg" className={cn("w-full text-lg h-14 font-bold shadow-lg rounded-2xl", "bg-gradient-to-r from-primary via-peach to-lilac hover:from-primary/90 hover:via-peach/90 hover:to-lilac/90", "disabled:from-muted disabled:to-muted disabled:text-muted-foreground")}>
              다음으로! 💫
              <ArrowRight className="ml-2 w-6 h-6" />
            </Button>
          </>}

        {/* ===== Step 1-2: 성격 + 능력 ===== */}
        {creationStep === 'personality' && <>

            {/* 성격 선택 */}
            <div className="space-y-3">
              <Label className="text-base font-bold text-foreground flex items-center gap-2">
                <span className="text-xl">💫</span> 성격
                <span className="text-xs text-muted-foreground font-normal ml-1">(2개 선택)</span>
              </Label>
              <PersonalitySelector selectedTraits={localCharacter.traits || []} onTraitsChange={traits => setLocalCharacter({
            ...localCharacter,
            traits
          })} maxTraits={2} showCategories={false} />
            </div>

            <div className="border-t-2 border-dashed border-border/30" />

            {/* 특별한 능력 */}
            <div className="space-y-3">
              <Label className="text-base font-bold text-foreground flex items-center gap-2">
                <Wand2 className="w-5 h-5 text-primary" />
                특별한 능력
                <span className="text-xs text-muted-foreground font-normal ml-1">(선택사항)</span>
              </Label>
              <div className="grid grid-cols-2 gap-2">
                {ABILITIES.map((ability, index) => <button key={ability.label} type="button" onClick={() => {
              if (selectedAbilityIndex === index) {
                setSelectedAbilityIndex(null);
                setLocalCharacter({
                  ...localCharacter,
                  ability: ''
                });
              } else {
                setSelectedAbilityIndex(index);
                setLocalCharacter({
                  ...localCharacter,
                  ability: ability.label
                });
                setCustomAbility('');
              }
            }} className={cn("flex items-center gap-2 p-3 rounded-xl border-2 transition-all duration-200 text-left", "hover:scale-[1.02] active:scale-[0.98] touch-manipulation min-h-[60px]", selectedAbilityIndex === index && !customAbility ? "bg-gradient-to-r from-lilac/20 to-sky/20 border-primary shadow-md" : "bg-muted/20 border-border/40 hover:border-primary/40")}>
                    <span className="text-2xl">{ability.emoji}</span>
                    <span className="text-xs sm:text-sm font-medium text-foreground/80 line-clamp-2">{ability.label}</span>
                  </button>)}
              </div>
              <Input placeholder="✨ 나만의 특별한 능력을 만들어봐요!" value={customAbility} onChange={e => {
            setCustomAbility(e.target.value);
            setSelectedAbilityIndex(null);
            if (e.target.value) {
              setLocalCharacter({
                ...localCharacter,
                ability: e.target.value
              });
            }
          }} className="text-sm h-12 rounded-2xl border-2 border-dashed border-lilac/40 bg-lilac/5 placeholder:text-muted-foreground/60 focus:border-lilac" />
            </div>

            {/* 버튼 그룹 */}
            <div className="flex gap-3">
              <Button onClick={handleBackToName} variant="outline" size="lg" className="h-14 px-4 rounded-2xl border-2 border-primary/30 hover:bg-primary/10">
                <ArrowLeft className="w-6 h-6" />
              </Button>
              <Button onClick={handleFinish} disabled={!canFinish} size="lg" className={cn("flex-1 text-lg h-14 font-bold shadow-lg rounded-2xl", "bg-gradient-to-r from-primary via-peach to-lilac hover:from-primary/90 hover:via-peach/90 hover:to-lilac/90", "disabled:from-muted disabled:to-muted disabled:text-muted-foreground")}>
                다음으로! 🎨
                <ArrowRight className="ml-2 w-6 h-6" />
              </Button>
            </div>
          </>}
      </CardContent>
    </Card>;
};