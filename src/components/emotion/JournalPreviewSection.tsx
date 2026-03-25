import { useEffect, useState } from 'react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ChevronLeft, ChevronRight, Calendar, CheckSquare, Square } from 'lucide-react';
import { useEmotion } from '@/contexts/EmotionContext';
import { useToast } from '@/hooks/use-toast';
import { useNavigate } from 'react-router-dom';
import { EMOTION_CONFIG } from '@/lib/emotionTypes';

export const JournalPreviewSection = () => {
  const [currentPage, setCurrentPage] = useState(0);
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedLogs, setSelectedLogs] = useState<string[]>([]);
  const { emotionState } = useEmotion();
  const { toast } = useToast();
  const navigate = useNavigate();
  
  const ITEMS_PER_PAGE = 8;

  // Sort logs by date (newest first)
  const sortedLogs = [...emotionState.emotionLogs].sort((a, b) => 
    new Date(b.date).getTime() - new Date(a.date).getTime()
  );
  
  const totalPages = Math.ceil(sortedLogs.length / ITEMS_PER_PAGE);
  const startIndex = currentPage * ITEMS_PER_PAGE;
  const visibleLogs = sortedLogs.slice(startIndex, startIndex + ITEMS_PER_PAGE);

  const handleToggleSelection = (logId: string) => {
    setSelectedLogs(prev => {
      if (prev.includes(logId)) {
        return prev.filter(id => id !== logId);
      }
      if (prev.length >= 20) {
        toast({
          title: '최대 20개까지 선택 가능해요',
          description: '다른 일기를 선택하려면 먼저 선택 해제해주세요.',
          variant: 'destructive',
        });
        return prev;
      }
      return [...prev, logId];
    });
  };
  
  const handleViewLog = (logId: string) => {
    if (selectionMode) return;
    // TODO: 일기 상세보기 모달 또는 페이지로 이동
    console.log('View log:', logId);
  };

  const handleCreatePhysicalBook = () => {
    if (selectedLogs.length === 0) {
      toast({
        title: '일기를 선택해주세요',
        description: '실물로 만들 일기를 선택해주세요 (최대 20개)',
        variant: 'destructive',
      });
      return;
    }

    navigate('/checkout?type=journal&selected=' + selectedLogs.join(','));
  };

  return (
    <div className="max-w-4xl mx-auto mt-12">
      <Card className="p-8 rounded-3xl shadow-lg border-border/50 bg-card/95 backdrop-blur-sm min-h-[600px] flex flex-col">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-xl font-bold text-foreground">
            나의 그림 일기장 📖
          </h2>
          <Button
            variant={selectionMode ? 'default' : 'outline'}
            size="sm"
            onClick={() => {
              setSelectionMode(!selectionMode);
              setSelectedLogs([]);
            }}
            className="rounded-full gap-2 px-4 text-xs"
          >
            <CheckSquare className="w-4 h-4" />
            {selectionMode ? `선택 완료 (${selectedLogs.length}/20)` : '실물 제작 선택'}
          </Button>
        </div>

        {selectionMode && selectedLogs.length > 0 && (
          <div className="mb-4 p-4 rounded-2xl bg-gradient-to-br from-primary/10 to-lilac/5 border-2 border-primary/20">
            <div className="flex items-center justify-between flex-wrap gap-3">
              <p className="text-sm font-semibold text-foreground">
                {selectedLogs.length}개 일기 선택됨
              </p>
              <Button
                onClick={handleCreatePhysicalBook}
                size="sm"
                className="rounded-full shadow-md text-xs"
              >
                실물 일기장 만들기
              </Button>
            </div>
          </div>
        )}

        {sortedLogs.length === 0 ? (
          <div className="text-center py-12 text-muted-foreground flex-1 flex flex-col items-center justify-center">
            <Calendar className="w-12 h-12 mx-auto mb-3 opacity-40" />
            <p className="text-base font-medium mb-1">아직 작성한 일기가 없어요</p>
            <p className="text-xs">매일 감정을 기록하면 멋진 그림 일기가 쌓여요!</p>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-4 gap-3 flex-1 mb-4">
              {visibleLogs.map((log) => {
                const emotionConfig = EMOTION_CONFIG[log.emotion];
                const logDate = new Date(log.date);
                const isSelected = selectedLogs.includes(log.id);
                
                return (
                  <Card 
                    key={log.id} 
                    onClick={() => selectionMode ? handleToggleSelection(log.id) : handleViewLog(log.id)}
                    className={`p-3 rounded-2xl border-2 transition-all cursor-pointer relative ${
                      isSelected
                        ? 'border-primary bg-primary/10 shadow-md' 
                        : 'border-border hover:border-primary/50 hover:shadow-lg bg-card/50 backdrop-blur-sm'
                    }`}
                  >
                    {selectionMode && (
                      <div className="absolute top-2 right-2">
                        {isSelected ? (
                          <CheckSquare className="w-4 h-4 text-primary" />
                        ) : (
                          <Square className="w-4 h-4 text-muted-foreground" />
                        )}
                      </div>
                    )}
                    
                    <div className="aspect-square rounded-xl bg-gradient-to-br from-peach/20 to-lilac/20 flex items-center justify-center mb-2">
                      <span className="text-4xl">{emotionConfig.emoji}</span>
                    </div>
                    
                    <div className="text-center">
                      <p className="text-xs font-semibold text-foreground mb-0.5">
                        {logDate.getMonth() + 1}/{logDate.getDate()}
                      </p>
                      <p className="text-xs text-muted-foreground truncate">
                        {emotionConfig.label}
                      </p>
                    </div>
                  </Card>
                );
              })}
            </div>

            {totalPages > 1 && (
              <div className="flex items-center justify-center gap-4">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setCurrentPage(prev => Math.max(0, prev - 1))}
                  disabled={currentPage === 0}
                  className="rounded-full"
                >
                  <ChevronLeft className="w-4 h-4" />
                </Button>
                
                <span className="text-xs text-muted-foreground">
                  {currentPage + 1} / {totalPages}
                </span>
                
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setCurrentPage(prev => Math.min(totalPages - 1, prev + 1))}
                  disabled={currentPage === totalPages - 1}
                  className="rounded-full"
                >
                  <ChevronRight className="w-4 h-4" />
                </Button>
              </div>
            )}
          </>
        )}
      </Card>
    </div>
  );
};
