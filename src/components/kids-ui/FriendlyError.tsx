/**
 * FriendlyError Component
 * 어린이 친화적 에러 화면
 * 무섭지 않고 다시 시도하도록 격려
 */

import { cn } from '@/lib/utils';
import { BigButton } from './BigButton';
import { RefreshCw, Home, HelpCircle } from 'lucide-react';

interface FriendlyErrorProps {
  type?: 'network' | 'notfound' | 'generic';
  title?: string;
  message?: string;
  onRetry?: () => void;
  onGoHome?: () => void;
  showHelp?: boolean;
  className?: string;
}

export const FriendlyError = ({
  type = 'generic',
  title,
  message,
  onRetry,
  onGoHome,
  showHelp = false,
  className,
}: FriendlyErrorProps) => {
  const variants = {
    network: {
      emoji: '📡',
      defaultTitle: '앗, 연결이 안 돼요!',
      defaultMessage: '인터넷이 잠깐 쉬는 것 같아요. 다시 해볼까요?',
    },
    notfound: {
      emoji: '🔍',
      defaultTitle: '앗, 못 찾겠어요!',
      defaultMessage: '이 페이지는 숨바꼭질 중인 것 같아요.',
    },
    generic: {
      emoji: '😅',
      defaultTitle: '앗, 문제가 생겼어요!',
      defaultMessage: '걱정 마세요! 다시 한번 해보면 될 거예요.',
    },
  };

  const v = variants[type];
  const displayTitle = title || v.defaultTitle;
  const displayMessage = message || v.defaultMessage;

  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center py-16 px-6 text-center',
        className
      )}
    >
      {/* 이모지 캐릭터 */}
      <div className="relative mb-6">
        <div className="w-32 h-32 rounded-full bg-gradient-to-br from-muted/50 to-muted/30 flex items-center justify-center shadow-lg">
          <span className="text-6xl animate-bounce">{v.emoji}</span>
        </div>
        {/* 물음표 장식 */}
        <div className="absolute -top-2 -right-2 w-10 h-10 rounded-full bg-amber-100 flex items-center justify-center shadow-md animate-pulse">
          <span className="text-xl">❓</span>
        </div>
      </div>

      {/* 메시지 */}
      <div className="space-y-2 mb-8 max-w-sm">
        <h2 className="text-2xl sm:text-3xl font-black text-foreground">
          {displayTitle}
        </h2>
        <p className="text-base text-muted-foreground font-medium">
          {displayMessage}
        </p>
      </div>

      {/* 액션 버튼들 */}
      <div className="flex flex-col sm:flex-row gap-3 w-full max-w-sm">
        {onRetry && (
          <BigButton
            variant="primary"
            className="flex-1"
            emoji="🔄"
            onClick={onRetry}
          >
            다시 해볼래요!
          </BigButton>
        )}
        {onGoHome && (
          <BigButton
            variant="outline"
            className="flex-1"
            onClick={onGoHome}
          >
            <Home className="w-5 h-5 mr-2" />
            처음으로
          </BigButton>
        )}
      </div>

      {/* 도움말 */}
      {showHelp && (
        <button className="mt-6 inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors">
          <HelpCircle className="w-4 h-4" />
          <span>도움이 필요하면 부모님께 말해주세요</span>
        </button>
      )}
    </div>
  );
};
