/**
 * SaveWithProfileModal Component
 * Modal for selecting a child profile when saving stories or journals
 */

import { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { useChildProfile } from '@/contexts/ChildProfileContext';
import { Card } from '@/components/ui/card';
import { User, Check } from 'lucide-react';
import { cn } from '@/lib/utils';

interface SaveWithProfileModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSave: (profileId: string) => Promise<void>;
  title?: string;
  description?: string;
  isSaving?: boolean;
}

export const SaveWithProfileModal = ({
  open,
  onOpenChange,
  onSave,
  title = '작품을 저장할 작가를 선택하세요',
  description = '어떤 작가의 작품으로 저장할까요?',
  isSaving = false,
}: SaveWithProfileModalProps) => {
  const { profiles } = useChildProfile();
  const [selectedProfileId, setSelectedProfileId] = useState<string | null>(null);

  const handleSave = async () => {
    if (!selectedProfileId) return;
    await onSave(selectedProfileId);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          {profiles.map((profile) => (
            <Card
              key={profile.id}
              className={cn(
                'p-4 cursor-pointer transition-all hover:shadow-md',
                selectedProfileId === profile.id
                  ? 'border-primary bg-primary/5'
                  : 'border-border hover:border-primary/50'
              )}
              onClick={() => setSelectedProfileId(profile.id)}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-gradient-to-br from-primary to-secondary flex items-center justify-center">
                    <User className="w-5 h-5 text-white" />
                  </div>
                  <div>
                    <p className="font-semibold text-foreground">{profile.name}</p>
                    <p className="text-xs text-muted-foreground">작가</p>
                  </div>
                </div>
                {selectedProfileId === profile.id && (
                  <div className="w-6 h-6 rounded-full bg-primary flex items-center justify-center">
                    <Check className="w-4 h-4 text-white" />
                  </div>
                )}
              </div>
            </Card>
          ))}

          {profiles.length === 0 && (
            <div className="text-center py-8 text-muted-foreground">
              <p>등록된 작가 프로필이 없습니다.</p>
              <p className="text-sm mt-2">대시보드에서 작가 프로필을 먼저 생성해주세요.</p>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={isSaving}>
            취소
          </Button>
          <Button
            onClick={handleSave}
            disabled={!selectedProfileId || isSaving}
            className="gap-2"
          >
            {isSaving ? '저장 중...' : '저장하기'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
