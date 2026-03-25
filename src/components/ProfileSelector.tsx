import { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ChevronDown, Plus, User } from 'lucide-react';
import { useChildProfile } from '@/contexts/ChildProfileContext';
import { useToast } from '@/hooks/use-toast';
import { Badge } from '@/components/ui/badge';

export const ProfileSelector = () => {
  const { profiles, activeProfile, setActiveProfile, addProfile } = useChildProfile();
  const { toast } = useToast();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [newName, setNewName] = useState('');

  const handleAddProfile = async () => {
    if (!newName.trim()) {
      toast({
        title: '작가명을 입력해주세요',
        variant: 'destructive'
      });
      return;
    }

    if (profiles.length >= 2) {
      toast({
        title: '프로필은 최대 2개까지 가능합니다',
        description: '이름은 언제든지 바꿀 수 있어요.',
        variant: 'destructive'
      });
      return;
    }

    try {
      await addProfile(newName.trim());
      toast({
        title: '프로필이 추가되었습니다',
        description: `${newName}님의 프로필이 생성되었습니다.`
      });
      setIsDialogOpen(false);
      setNewName('');
    } catch (error) {
      toast({
        title: '프로필 추가 실패',
        description: '다시 시도해주세요.',
        variant: 'destructive'
      });
    }
  };

  const handleSelectProfile = async (profile: any) => {
    try {
      await setActiveProfile(profile);
      toast({
        title: `${profile.name}님의 프로필로 전환했습니다`
      });
    } catch (error) {
      toast({
        title: '프로필 전환 실패',
        variant: 'destructive'
      });
    }
  };

  if (profiles.length === 0) {
    return (
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogTrigger asChild>
          <Button variant="outline" className="gap-2">
            <Plus className="w-4 h-4" />
            작가 추가하기
          </Button>
        </DialogTrigger>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>첫 작가 프로필 만들기</DialogTitle>
            <DialogDescription>
              작가의 이름을 입력해주세요. 이름은 언제든지 바꿀 수 있어요. (최대 2명)
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label htmlFor="name">작가명</Label>
              <Input
                id="name"
                placeholder="작가 이름"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
              />
            </div>
            <Button onClick={handleAddProfile} className="w-full">
              프로필 만들기
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <div className="flex items-center gap-2">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" size="sm" className="gap-1.5 rounded-full border-primary/20 hover:bg-primary/10 hover:border-primary/40 transition-all px-3 py-1 h-8">
            <User className="w-3.5 h-3.5 text-primary" />
            <span className="hidden sm:inline text-sm font-medium">
              {activeProfile ? activeProfile.name : '프로필 선택'}
            </span>
            <span className="sm:hidden text-sm font-medium">
              {activeProfile ? activeProfile.name : '선택'}
            </span>
            <ChevronDown className="w-3 h-3 opacity-50" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-56 bg-card z-50">
          <div className="px-2 py-1.5 text-sm font-semibold">작가 선택 ({profiles.length}/2)</div>
          <DropdownMenuSeparator />
          {profiles.map((profile) => (
            <DropdownMenuItem
              key={profile.id}
              onClick={() => handleSelectProfile(profile)}
              className="cursor-pointer"
            >
              <div className="flex items-center justify-between w-full">
                <span>{profile.name}</span>
                {profile.id === activeProfile?.id && (
                  <Badge variant="secondary" className="text-xs">
                    선택됨
                  </Badge>
                )}
              </div>
            </DropdownMenuItem>
          ))}
          {profiles.length < 2 && (
            <>
              <DropdownMenuSeparator />
              <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
                <DialogTrigger asChild>
                  <DropdownMenuItem
                    onSelect={(e) => {
                      e.preventDefault();
                      setIsDialogOpen(true);
                    }}
                    className="cursor-pointer"
                  >
                    <Plus className="w-4 h-4 mr-2" />
                    작가 추가하기
                  </DropdownMenuItem>
                </DialogTrigger>
                <DialogContent className="bg-card">
                  <DialogHeader>
                    <DialogTitle>작가 프로필 추가</DialogTitle>
                    <DialogDescription>
                      작가의 이름을 입력해주세요. 이름은 언제든지 바꿀 수 있어요. (최대 2명)
                    </DialogDescription>
                  </DialogHeader>
                  <div className="space-y-4">
                    <div>
                      <Label htmlFor="add-name">작가명</Label>
                      <Input
                        id="add-name"
                        placeholder="작가 이름"
                        value={newName}
                        onChange={(e) => setNewName(e.target.value)}
                      />
                    </div>
                  </div>
                  <DialogFooter>
                    <Button onClick={handleAddProfile}>추가하기</Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
};