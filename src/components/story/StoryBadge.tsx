/**
 * Story Badge Component
 * Visual badge for story status (In Progress, Completed, etc.)
 */

import { cn } from '@/lib/utils';
import { Clock, Check, Lock } from 'lucide-react';

type BadgeStatus = 'in_progress' | 'completed' | 'locked';

interface StoryBadgeProps {
  status: BadgeStatus;
  className?: string;
}

const badgeConfig = {
  in_progress: {
    label: '진행 중 ✏️',
    icon: Clock,
    className: 'bg-gradient-to-br from-sky/30 to-lilac/20 text-sky-foreground border-sky/40 shadow-sm',
  },
  completed: {
    label: '완성 ⭐',
    icon: Check,
    className: 'bg-gradient-to-br from-mint/30 to-sky/20 text-mint-foreground border-mint/40 shadow-sm',
  },
  locked: {
    label: '잠김 🔒',
    icon: Lock,
    className: 'bg-gradient-to-br from-muted/30 to-muted/20 text-muted-foreground border-muted/40 shadow-sm',
  },
};

export const StoryBadge = ({ status, className }: StoryBadgeProps) => {
  const config = badgeConfig[status];
  const Icon = config.icon;

  return (
    <div
      className={cn(
        'inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold border-2 backdrop-blur-sm animate-scale-in',
        config.className,
        className
      )}
    >
      <Icon className="w-4 h-4" />
      <span>{config.label}</span>
    </div>
  );
};
