import { cn } from '@/lib/utils';

const TRAITS = [
  { label: '용감한', emoji: '🦁' },
  { label: '호기심 많은', emoji: '🔍' },
  { label: '친절한', emoji: '💕' },
  { label: '장난꾸러기', emoji: '😜' },
  { label: '똑똑한', emoji: '🧠' },
  { label: '수줍은', emoji: '🌸' },
  { label: '씩씩한', emoji: '💪' },
  { label: '상상력 풍부한', emoji: '🌈' },
];

interface PersonalitySelectorProps {
  selectedTraits: string[];
  onTraitsChange: (traits: string[]) => void;
  maxTraits?: number;
  showCategories?: boolean;
}

export const PersonalitySelector = ({
  selectedTraits,
  onTraitsChange,
  maxTraits = 2,
}: PersonalitySelectorProps) => {
  const toggleTrait = (trait: string) => {
    if (selectedTraits.includes(trait)) {
      onTraitsChange(selectedTraits.filter(t => t !== trait));
    } else if (selectedTraits.length < maxTraits) {
      onTraitsChange([...selectedTraits, trait]);
    }
  };

  return (
    <div className="grid grid-cols-2 gap-2.5">
      {TRAITS.map((trait) => {
        const isSelected = selectedTraits.includes(trait.label);
        return (
          <button
            key={trait.label}
            type="button"
            onClick={() => toggleTrait(trait.label)}
            className={cn(
              "flex items-center gap-2.5 p-3 rounded-xl border border-border/60 transition-all text-sm font-medium touch-target",
              "active:scale-[0.97]",
              isSelected
                ? "bg-gradient-to-r from-peach/20 via-lilac/15 to-primary/10 text-foreground shadow-md ring-2 ring-peach/30 border-peach/30"
                : "bg-card hover:bg-muted/40 text-foreground/70"
            )}
          >
            <span className="text-xl">{trait.emoji}</span>
            <span>{trait.label}</span>
          </button>
        );
      })}
    </div>
  );
};
