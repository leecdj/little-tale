/**
 * RewardAnimation Component
 * 어린이 친화적 보상/축하 애니메이션
 * 완료, 성공, 칭찬 시 사용
 */

import { useEffect, useState } from 'react';
import { cn } from '@/lib/utils';
import { Star, Sparkles, Heart, PartyPopper } from 'lucide-react';

interface RewardAnimationProps {
  type?: 'stars' | 'confetti' | 'hearts' | 'sparkles';
  message?: string;
  subMessage?: string;
  show: boolean;
  onComplete?: () => void;
  duration?: number;
}

export const RewardAnimation = ({
  type = 'stars',
  message = '정말 잘했어요!',
  subMessage,
  show,
  onComplete,
  duration = 2500,
}: RewardAnimationProps) => {
  const [isVisible, setIsVisible] = useState(false);
  const [particles, setParticles] = useState<Array<{ id: number; x: number; y: number; delay: number; size: number }>>([]);

  useEffect(() => {
    if (show) {
      setIsVisible(true);
      
      // 파티클 생성
      const newParticles = Array.from({ length: 20 }, (_, i) => ({
        id: i,
        x: Math.random() * 100,
        y: Math.random() * 100,
        delay: Math.random() * 0.5,
        size: 16 + Math.random() * 24,
      }));
      setParticles(newParticles);

      const timer = setTimeout(() => {
        setIsVisible(false);
        onComplete?.();
      }, duration);

      return () => clearTimeout(timer);
    }
  }, [show, duration, onComplete]);

  if (!isVisible) return null;

  const getParticleContent = (index: number) => {
    const items = {
      stars: ['⭐', '🌟', '✨', '💫'],
      confetti: ['🎉', '🎊', '🎈', '🎁'],
      hearts: ['❤️', '💖', '💕', '💗'],
      sparkles: ['✨', '💎', '🌈', '⚡'],
    };
    return items[type][index % items[type].length];
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center pointer-events-none">
      {/* 배경 오버레이 */}
      <div className="absolute inset-0 bg-gradient-to-b from-primary/10 via-transparent to-lilac/10 animate-fade-in" />
      
      {/* 파티클들 */}
      {particles.map((particle) => (
        <div
          key={particle.id}
          className="absolute animate-bounce"
          style={{
            left: `${particle.x}%`,
            top: `${particle.y}%`,
            fontSize: `${particle.size}px`,
            animationDelay: `${particle.delay}s`,
            animationDuration: '1s',
          }}
        >
          {getParticleContent(particle.id)}
        </div>
      ))}

      {/* 중앙 메시지 */}
      <div className="relative z-10 flex flex-col items-center gap-4 animate-scale-in">
        {/* 아이콘 */}
        <div className="relative">
          <div className="w-24 h-24 rounded-full bg-gradient-to-br from-primary via-peach to-lilac flex items-center justify-center shadow-2xl animate-bounce">
            {type === 'stars' && <Star className="w-12 h-12 text-white fill-white" />}
            {type === 'confetti' && <PartyPopper className="w-12 h-12 text-white" />}
            {type === 'hearts' && <Heart className="w-12 h-12 text-white fill-white" />}
            {type === 'sparkles' && <Sparkles className="w-12 h-12 text-white" />}
          </div>
          {/* 주변 별들 */}
          <Star className="absolute -top-2 -right-2 w-8 h-8 text-amber-400 fill-amber-400 animate-ping" />
          <Star className="absolute -bottom-1 -left-3 w-6 h-6 text-primary fill-primary animate-pulse" />
        </div>

        {/* 텍스트 */}
        <div className="text-center space-y-2 px-6 py-4 bg-white/90 backdrop-blur-sm rounded-3xl shadow-xl">
          <p className="text-2xl sm:text-3xl font-black bg-gradient-to-r from-primary via-peach to-lilac bg-clip-text text-transparent">
            {message}
          </p>
          {subMessage && (
            <p className="text-base text-muted-foreground font-medium">
              {subMessage}
            </p>
          )}
        </div>
      </div>
    </div>
  );
};
