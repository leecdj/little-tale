/**
 * Sorting Controls Component
 * Allows users to sort stories by different criteria
 */

import { Button } from '@/components/ui/button';
import { ArrowUpDown } from 'lucide-react';
import { cn } from '@/lib/utils';

export type SortOption = 'newest' | 'in_progress' | 'completed';

interface SortingControlsProps {
  value: SortOption;
  onChange: (option: SortOption) => void;
  className?: string;
}

const sortOptions = [
  { value: 'newest' as SortOption, label: '최신순' },
  { value: 'in_progress' as SortOption, label: '진행 중' },
  { value: 'completed' as SortOption, label: '완성작' },
];

export const SortingControls = ({ value, onChange, className }: SortingControlsProps) => {
  return (
    <div className={cn('flex items-center gap-2 flex-wrap bg-card/60 backdrop-blur-sm px-4 py-2 rounded-[16px] border-2 border-border/50 shadow-md', className)}>
      <div className="flex items-center gap-1.5 text-sm text-muted-foreground font-semibold">
        <ArrowUpDown className="w-3.5 h-3.5" />
        <span>정렬:</span>
      </div>
      {sortOptions.map((option) => (
        <Button
          key={option.value}
          variant={value === option.value ? 'default' : 'outline'}
          size="sm"
          onClick={() => onChange(option.value)}
          className={cn(
            "transition-all rounded-[16px]",
            value === option.value && "shadow-lg scale-105"
          )}
        >
          {option.label}
        </Button>
      ))}
    </div>
  );
};
