/**
 * Hint Popup Component
 * Shows helpful hints with a gentle animation
 * Appears when user clicks hint button
 */

import { useEffect } from 'react';
import { Lightbulb, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';

interface HintPopupProps {
  hint: string;
  isOpen: boolean;
  onClose: () => void;
  className?: string;
}

export const HintPopup = ({ hint, isOpen, onClose, className }: HintPopupProps) => {
  // Auto-close after 8 seconds
  useEffect(() => {
    if (isOpen) {
      const timer = setTimeout(() => {
        onClose();
      }, 8000);
      return () => clearTimeout(timer);
    }
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className={cn(
        'fixed bottom-24 left-1/2 -translate-x-1/2 z-40 max-w-md w-full mx-4',
        'animate-scale-in',
        className
      )}
    >
      <div className="bg-gradient-to-br from-sky to-lilac text-white rounded-[24px] p-6 shadow-2xl">
        <div className="flex items-start gap-3">
          <div className="flex-shrink-0 w-10 h-10 bg-white/20 rounded-full flex items-center justify-center animate-bounce-gentle">
            <Lightbulb className="w-5 h-5" />
          </div>
          
          <div className="flex-1">
            <h3 className="font-bold text-lg mb-2">힌트! 💡</h3>
            <p className="text-sm leading-relaxed opacity-95">{hint}</p>
          </div>

          <Button
            variant="ghost"
            size="icon"
            onClick={onClose}
            className="flex-shrink-0 text-white hover:bg-white/20 h-8 w-8"
          >
            <X className="w-4 h-4" />
          </Button>
        </div>
      </div>
    </div>
  );
};
