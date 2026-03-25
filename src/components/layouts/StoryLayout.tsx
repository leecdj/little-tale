/**
 * Story Layout Component
 * Two-column layout for Story Studio: chat area + storyboard panel
 * Mobile-responsive: storyboard collapses to bottom drawer on small screens
 * Use this as WeWeb custom component for story creation pages
 */

import { ReactNode, useState } from 'react';
import { Button } from '@/components/ui/button';
import { ChevronUp, ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';
import { theme } from '@/lib/theme';

interface StoryLayoutProps {
  chatArea: ReactNode;
  storyboard: ReactNode;
  className?: string;
}

export const StoryLayout = ({ chatArea, storyboard, className }: StoryLayoutProps) => {
  const [isMobileStoryboardOpen, setIsMobileStoryboardOpen] = useState(false);

  return (
    <div className={cn('flex flex-col lg:flex-row h-full overflow-hidden', className)}>
      {/* Chat Area - takes priority on mobile */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {chatArea}
      </div>

      {/* Desktop Storyboard - right sidebar */}
      <aside className="hidden lg:block w-80 bg-card/80 backdrop-blur-sm border-l border-border overflow-y-auto">
        {storyboard}
      </aside>

      {/* Mobile Storyboard - collapsible bottom drawer */}
      <div className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-card/95 backdrop-blur-sm border-t border-border shadow-2xl">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setIsMobileStoryboardOpen(!isMobileStoryboardOpen)}
          className="w-full py-3 rounded-none hover:bg-muted/50"
        >
          {isMobileStoryboardOpen ? (
            <>
              <ChevronDown className="w-4 h-4 mr-2" />
              <span>스토리보드 닫기</span>
            </>
          ) : (
            <>
              <ChevronUp className="w-4 h-4 mr-2" />
              <span>스토리보드 보기</span>
            </>
          )}
        </Button>
        
        <div
          className={cn(
            'overflow-y-auto transition-all duration-300',
            isMobileStoryboardOpen ? 'max-h-[50vh]' : 'max-h-0'
          )}
        >
          <div className="p-4">
            {storyboard}
          </div>
        </div>
      </div>
    </div>
  );
};
