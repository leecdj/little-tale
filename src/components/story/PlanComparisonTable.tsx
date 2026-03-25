/**
 * Plan Comparison Table Component
 * Shows detailed feature comparison between plans
 */

import { Check, X, Lock } from 'lucide-react';
import { cn } from '@/lib/utils';

interface PlanFeature {
  name: string;
  basic: boolean | string;
  premium: boolean | string;
  isPremiumOnly?: boolean;
}

const features: PlanFeature[] = [
  { name: '매월 제작 가능한 책 수', basic: '3권', premium: '10권' },
  { name: '디지털 사본', basic: true, premium: true },
  { name: '이메일 지원', basic: true, premium: true },
  { name: '우선 지원', basic: false, premium: true, isPremiumOnly: true },
  { name: '신기능 조기 액세스', basic: false, premium: true, isPremiumOnly: true },
  { name: 'AI 이미지 생성', basic: '기본', premium: '고급', isPremiumOnly: true },
];

export const PlanComparisonTable = () => {
  return (
    <div className="bg-card rounded-[24px] p-6 shadow-lg overflow-x-auto">
      <h3 className="text-xl font-bold text-foreground mb-6 text-center">
        요금제 비교
      </h3>
      
      <table className="w-full">
        <thead>
          <tr className="border-b border-border">
            <th className="text-left py-3 px-4 font-semibold text-foreground">기능</th>
            <th className="text-center py-3 px-4 font-semibold text-foreground">베이직</th>
            <th className="text-center py-3 px-4 font-semibold text-primary">
              프리미엄
            </th>
          </tr>
        </thead>
        <tbody>
          {features.map((feature, index) => (
            <tr
              key={index}
              className={cn(
                'border-b border-border/50 hover:bg-muted/30 transition-colors',
                index % 2 === 0 && 'bg-muted/10'
              )}
            >
              <td className="py-3 px-4 text-foreground">
                <div className="flex items-center gap-2">
                  {feature.isPremiumOnly && (
                    <Lock className="w-3 h-3 text-primary" />
                  )}
                  <span>{feature.name}</span>
                </div>
              </td>
              <td className="text-center py-3 px-4">
                {typeof feature.basic === 'boolean' ? (
                  feature.basic ? (
                    <Check className="w-5 h-5 text-mint mx-auto" />
                  ) : (
                    <X className="w-5 h-5 text-muted-foreground mx-auto" />
                  )
                ) : (
                  <span className="text-sm text-muted-foreground">{feature.basic}</span>
                )}
              </td>
              <td className="text-center py-3 px-4">
                {typeof feature.premium === 'boolean' ? (
                  feature.premium ? (
                    <Check className="w-5 h-5 text-primary mx-auto" />
                  ) : (
                    <X className="w-5 h-5 text-muted-foreground mx-auto" />
                  )
                ) : (
                  <span className="text-sm font-semibold text-primary">{feature.premium}</span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};
