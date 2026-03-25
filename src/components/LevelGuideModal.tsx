import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

interface LevelGuideModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export const LevelGuideModal = ({ open, onOpenChange }: LevelGuideModalProps) => {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[85vh] p-0 rounded-3xl border-2 border-primary/20 overflow-hidden">
        <DialogHeader className="px-6 pt-6 pb-4 bg-gradient-to-r from-primary/10 via-peach/10 to-lilac/10">
          <DialogTitle className="text-xl font-black text-foreground flex items-center gap-2">
            📚 레벨 상세 가이드
          </DialogTitle>
          <DialogDescription className="text-sm text-muted-foreground">
            부모님을 위한 레벨별 차이점 안내
          </DialogDescription>
        </DialogHeader>
        
        <ScrollArea className="max-h-[60vh] px-6 pb-6">
          <div className="space-y-6 pt-4">
            {/* 새싹 레벨 */}
            <div className="p-4 rounded-2xl bg-gradient-to-br from-mint/20 to-primary/10 border-2 border-mint/30">
              <div className="flex items-center gap-3 mb-4">
                <span className="text-4xl">🌱</span>
                <div>
                  <h3 className="font-black text-lg text-foreground">새싹 레벨</h3>
                  <Badge variant="secondary" className="bg-mint/30 text-mint-foreground">4-6세</Badge>
                </div>
              </div>
              
              <div className="space-y-3 text-sm">
                <div className="bg-background/60 rounded-xl p-3">
                  <h4 className="font-bold text-foreground mb-1">🧒 발달 단계</h4>
                  <p className="text-muted-foreground leading-relaxed">
                    Piaget의 <strong>전조작기</strong> 단계입니다.<br/>
                    자기중심적 사고, 마법적 사고가 특징이에요.
                  </p>
                </div>
                
                <div className="bg-background/60 rounded-xl p-3">
                  <h4 className="font-bold text-foreground mb-1">💬 질문 개수</h4>
                  <p className="text-muted-foreground"><strong>15개</strong>의 짧고 간단한 질문</p>
                </div>
                
                <div className="bg-background/60 rounded-xl p-3">
                  <h4 className="font-bold text-foreground mb-1">📝 글 분량</h4>
                  <ul className="text-muted-foreground space-y-1">
                    <li>• 총 <strong>400-600단어</strong></li>
                    <li>• 페이지당 <strong>1-2문장</strong> (30-50자)</li>
                    <li>• 문장 길이: <strong>15-20자</strong></li>
                  </ul>
                </div>
                
                <div className="bg-background/60 rounded-xl p-3">
                  <h4 className="font-bold text-foreground mb-1">📖 어휘 수준</h4>
                  <p className="text-muted-foreground leading-relaxed">
                    기초 어휘 500단어 수준<br/>
                    의성어/의태어, 반복 표현 활용
                  </p>
                </div>
                
                <div className="bg-background/60 rounded-xl p-3">
                  <h4 className="font-bold text-foreground mb-1">⏱️ 집중 시간</h4>
                  <p className="text-muted-foreground">
                    페이지당 <strong>30초-1분</strong> (총 3-5분)
                  </p>
                </div>
                
                <div className="bg-background/60 rounded-xl p-3">
                  <h4 className="font-bold text-foreground mb-1">💫 갈등 수준</h4>
                  <p className="text-muted-foreground leading-relaxed">
                    "작은 곤란" 수준 (무서움/폭력 없음)<br/>
                    예: 길을 잃음, 물건 잃어버림, 친구와 오해
                  </p>
                </div>
              </div>
            </div>
            
            {/* 튼튼 레벨 */}
            <div className="p-4 rounded-2xl bg-gradient-to-br from-peach/20 to-lilac/10 border-2 border-peach/30">
              <div className="flex items-center gap-3 mb-4">
                <span className="text-4xl">🌟</span>
                <div>
                  <h3 className="font-black text-lg text-foreground">튼튼 레벨</h3>
                  <Badge variant="secondary" className="bg-peach/30 text-peach-foreground">6-8세</Badge>
                </div>
              </div>
              
              <div className="space-y-3 text-sm">
                <div className="bg-background/60 rounded-xl p-3">
                  <h4 className="font-bold text-foreground mb-1">🧒 발달 단계</h4>
                  <p className="text-muted-foreground leading-relaxed">
                    Piaget의 <strong>구체적 조작기 초기</strong> 단계입니다.<br/>
                    논리적 사고 시작, 타인 관점 이해가 가능해요.
                  </p>
                </div>
                
                <div className="bg-background/60 rounded-xl p-3">
                  <h4 className="font-bold text-foreground mb-1">💬 질문 개수</h4>
                  <p className="text-muted-foreground"><strong>20개</strong>의 심화된 질문</p>
                </div>
                
                <div className="bg-background/60 rounded-xl p-3">
                  <h4 className="font-bold text-foreground mb-1">📝 글 분량</h4>
                  <ul className="text-muted-foreground space-y-1">
                    <li>• 총 <strong>800-1,200단어</strong></li>
                    <li>• 페이지당 <strong>2-4문장</strong> (70-120자)</li>
                    <li>• 문장 길이: <strong>20-35자</strong></li>
                  </ul>
                </div>
                
                <div className="bg-background/60 rounded-xl p-3">
                  <h4 className="font-bold text-foreground mb-1">📖 어휘 수준</h4>
                  <p className="text-muted-foreground leading-relaxed">
                    확장 어휘 2,000단어 수준<br/>
                    추상적 개념(용기, 우정), 비유와 상징 활용
                  </p>
                </div>
                
                <div className="bg-background/60 rounded-xl p-3">
                  <h4 className="font-bold text-foreground mb-1">⏱️ 집중 시간</h4>
                  <p className="text-muted-foreground">
                    페이지당 <strong>1-2분</strong> (총 10-15분)
                  </p>
                </div>
                
                <div className="bg-background/60 rounded-xl p-3">
                  <h4 className="font-bold text-foreground mb-1">💫 갈등 수준</h4>
                  <p className="text-muted-foreground leading-relaxed">
                    "선택/동기/원인-결과" 포함<br/>
                    예: 어려운 선택, 실패 후 다시 시도, 자신감 극복
                  </p>
                </div>
              </div>
            </div>
            
            {/* 비교 요약 */}
            <div className="p-4 rounded-2xl bg-muted/30 border-2 border-border/30">
              <h3 className="font-bold text-foreground mb-3 flex items-center gap-2">
                📊 한눈에 비교
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border/30">
                      <th className="py-2 text-left text-muted-foreground font-medium">항목</th>
                      <th className="py-2 text-center text-mint font-bold">🌱 새싹</th>
                      <th className="py-2 text-center text-peach font-bold">🌟 튼튼</th>
                    </tr>
                  </thead>
                  <tbody className="text-muted-foreground">
                    <tr className="border-b border-border/20">
                      <td className="py-2">연령</td>
                      <td className="py-2 text-center font-medium">4-6세</td>
                      <td className="py-2 text-center font-medium">6-8세</td>
                    </tr>
                    <tr className="border-b border-border/20">
                      <td className="py-2">질문 수</td>
                      <td className="py-2 text-center">15개</td>
                      <td className="py-2 text-center">20개</td>
                    </tr>
                    <tr className="border-b border-border/20">
                      <td className="py-2">총 단어</td>
                      <td className="py-2 text-center">400-600</td>
                      <td className="py-2 text-center">800-1,200</td>
                    </tr>
                    <tr className="border-b border-border/20">
                      <td className="py-2">페이지 문장</td>
                      <td className="py-2 text-center">1-2문장</td>
                      <td className="py-2 text-center">2-4문장</td>
                    </tr>
                    <tr>
                      <td className="py-2">집중 시간</td>
                      <td className="py-2 text-center">3-5분</td>
                      <td className="py-2 text-center">10-15분</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </ScrollArea>
      </DialogContent>
    </Dialog>
  );
};
