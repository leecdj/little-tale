import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { SavedStory, getSavedStories, deleteSavedStory } from "@/lib/storyStorage";
import { Trash2, Clock, BookOpen } from "lucide-react";
import { useState, useEffect } from "react";
import { useToast } from "@/hooks/use-toast";

interface SavedStoriesModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onRestore: (story: SavedStory) => void;
}

export const SavedStoriesModal = ({ open, onOpenChange, onRestore }: SavedStoriesModalProps) => {
  const [stories, setStories] = useState<SavedStory[]>([]);
  const { toast } = useToast();

  useEffect(() => {
    if (open) {
      loadStories();
    }
  }, [open]);

  const loadStories = () => {
    const saved = getSavedStories();
    setStories(saved);
  };

  const handleDelete = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    
    try {
      deleteSavedStory(id);
      loadStories();
      toast({
        title: "삭제 완료",
        description: "저장된 스토리를 삭제했습니다.",
      });
    } catch (error) {
      toast({
        title: "삭제 실패",
        description: error instanceof Error ? error.message : "알 수 없는 오류가 발생했습니다.",
        variant: "destructive",
      });
    }
  };

  const handleRestore = (story: SavedStory) => {
    onRestore(story);
    onOpenChange(false);
  };

  const formatDate = (timestamp: number) => {
    const date = new Date(timestamp);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 1) return '방금 전';
    if (diffMins < 60) return `${diffMins}분 전`;
    if (diffHours < 24) return `${diffHours}시간 전`;
    if (diffDays < 7) return `${diffDays}일 전`;
    
    return date.toLocaleDateString('ko-KR', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-xl">
            <BookOpen className="w-5 h-5" />
            저장된 스토리
          </DialogTitle>
          <DialogDescription>
            진행 중인 스토리를 불러와서 이어서 작성할 수 있습니다.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3 mt-4">
          {stories.length === 0 ? (
            <Card className="p-8 text-center">
              <CardContent className="pt-6">
                <BookOpen className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
                <p className="text-muted-foreground">
                  저장된 스토리가 없습니다.
                </p>
              </CardContent>
            </Card>
          ) : (
            stories.map((story) => (
              <Card
                key={story.id}
                className="cursor-pointer hover:shadow-md transition-shadow"
                onClick={() => handleRestore(story)}
              >
                <CardContent className="p-4">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-2">
                        <span className="text-2xl">
                          {story.character.emoji || '✨'}
                        </span>
                        <div className="flex-1 min-w-0">
                          <h3 className="font-semibold text-base truncate">
                            {story.storyTitle || `${story.character.name}의 모험`}
                          </h3>
                          <p className="text-sm text-muted-foreground">
                            {story.character.name} • 질문 {story.currentQuestion}/30
                          </p>
                        </div>
                      </div>
                      
                      <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        <Clock className="w-3 h-3" />
                        <span>{formatDate(story.savedAt)}</span>
                      </div>

                      {story.answers.length > 0 && (
                        <p className="text-sm text-muted-foreground mt-2 line-clamp-2">
                          마지막 답변: {story.answers[story.answers.length - 1]?.answer}
                        </p>
                      )}
                    </div>

                    <Button
                      variant="ghost"
                      size="icon"
                      className="flex-shrink-0 text-destructive hover:text-destructive hover:bg-destructive/10"
                      onClick={(e) => handleDelete(story.id, e)}
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};
