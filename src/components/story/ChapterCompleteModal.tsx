/**
 * Chapter Complete Modal
 * Celebration modal when a chapter is completed
 * Shows briefly with a sparkle effect
 */

import { useEffect } from 'react';
import { Star } from 'lucide-react';
import { cn } from '@/lib/utils';

interface ChapterCompleteModalProps {
  chapterNumber: number;
  isOpen: boolean;
  onClose: () => void;
}

export const ChapterCompleteModal = ({
  chapterNumber,
  isOpen,
  onClose,
}: ChapterCompleteModalProps) => {
  // Auto-close after 2.5 seconds
  useEffect(() => {
    if (isOpen) {
      const timer = setTimeout(() => {
        onClose();
      }, 2500);
      return () => clearTimeout(timer);
    }
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/20 backdrop-blur-sm z-50 animate-fade-in"
        onClick={onClose}
      />

      {/* Modal */}
      <div className="fixed inset-0 z-50 flex items-center justify-center pointer-events-none">
        <div
          className={cn(
            'bg-gradient-to-br from-peach via-lilac to-sky text-white rounded-[32px] p-12',
            'shadow-2xl animate-scale-in pointer-events-auto',
            'max-w-md mx-4 text-center relative overflow-hidden'
          )}
        >
          {/* Star decorations */}
          <div className="absolute top-4 right-4 animate-bounce-gentle">
            <Star className="w-8 h-8 text-white/80 fill-white/40" />
          </div>
          <div className="absolute bottom-4 left-4 animate-bounce-gentle" style={{ animationDelay: '300ms' }}>
            <Star className="w-6 h-6 text-white/60 fill-white/30" />
          </div>

          <div className="text-6xl mb-4">🎉</div>
          <h2 className="text-3xl font-bold mb-2">잘했어요!</h2>
          <p className="text-xl opacity-95">
            챕터 {chapterNumber}가 완성되었어요
          </p>
        </div>
      </div>
    </>
  );
};
