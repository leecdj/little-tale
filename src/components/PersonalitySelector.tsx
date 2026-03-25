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
    <div className="grid grid-cols-2 gap-2">
      {TRAITS.map((trait) => (
        <button
          key={trait.label}
          type="button"
          onClick={() => toggleTrait(trait.label)}
          className={cn(
            "flex items-center gap-2 p-2.5 rounded-xl border-2 transition-all text-sm font-medium",
            selectedTraits.includes(trait.label)
              ? "border-primary bg-primary/10 text-primary shadow-sm"
              : "border-border/50 bg-muted/30 hover:bg-muted/50 text-foreground"
          )}
        >
          <span className="text-lg">{trait.emoji}</span>
          <span>{trait.label}</span>
        </button>
      ))}
    </div>
  );
};
