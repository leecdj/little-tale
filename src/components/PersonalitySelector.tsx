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
      {TRAITS.map((trait) => (
        <button
          key={trait.label}
          type="button"
          onClick={() => toggleTrait(trait.label)}
          className={cn(
            "flex items-center gap-2.5 p-3 rounded-xl border transition-all text-sm font-medium touch-target",
            "active:scale-[0.97]",
            selectedTraits.includes(trait.label)
              ? "border-primary bg-primary/8 text-foreground shadow-sm ring-1 ring-primary/20"
              : "border-border bg-card hover:bg-muted/40 text-foreground/70"
          )}
        >
          <span className="text-xl">{trait.emoji}</span>
          <span>{trait.label}</span>
        </button>
      ))}
    </div>
  );
};
