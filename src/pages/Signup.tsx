import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { useNavigate } from "react-router-dom";
import { Sparkles } from "lucide-react";
import { useState } from "react";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";

const Signup = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const { signUp } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    const { error } = await signUp(email, password);

    if (error) {
      toast({
        title: "회원가입 실패",
        description: error.message,
        variant: "destructive",
      });
      setLoading(false);
      return;
    }

    toast({
      title: "Welcome to Little Tale!",
      description: "마법 같은 이야기 여정이 지금 시작됩니다!",
    });
    navigate("/");
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-4 bg-gradient-to-br from-lilac/20 via-sky/20 to-mint/20">
      <Card className="w-full max-w-md p-6 sm:p-8 rounded-3xl sm:rounded-[32px] shadow-2xl animate-scale-in">
        <div className="text-center mb-6 sm:mb-8">
          <div className="inline-flex items-center gap-2 mb-3 sm:mb-4">
            <Sparkles className="w-6 h-6 sm:w-8 sm:h-8 text-peach animate-bounce-gentle" />
            <h1 className="text-2xl sm:text-3xl font-bold text-foreground">Little Tale</h1>
          </div>
          <h2 className="text-xl sm:text-2xl font-bold text-foreground mb-2">
            계정 만들기
          </h2>
          <p className="text-sm sm:text-base text-muted-foreground">
            가입 후 아이 프로필을 만들어주세요
          </p>
        </div>

        <form onSubmit={handleSignup} className="space-y-4 sm:space-y-6">
          <div className="space-y-2">
            <Label htmlFor="email" className="text-sm sm:text-base">이메일</Label>
            <Input
              id="email"
              type="email"
              placeholder="example@email.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="h-11 sm:h-12 rounded-2xl sm:rounded-[16px] text-sm sm:text-base"
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="password" className="text-sm sm:text-base">비밀번호</Label>
            <Input
              id="password"
              type="password"
              placeholder="비밀번호를 만드세요 (최소 6자)"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="h-11 sm:h-12 rounded-2xl sm:rounded-[16px] text-sm sm:text-base"
              required
              minLength={6}
            />
          </div>

          <Button
            type="submit"
            variant="hero"
            size="lg"
            className="w-full"
            disabled={loading}
          >
            {loading ? "계정 만드는 중..." : "계정 만들기"}
          </Button>
        </form>

        <div className="mt-6 text-center">
          <p className="text-muted-foreground text-sm">
            이미 계정이 있으신가요?{" "}
            <button
              onClick={() => navigate("/login")}
              className="text-primary font-semibold hover:underline"
            >
              로그인
            </button>
          </p>
        </div>
      </Card>
    </div>
  );
};

export default Signup;
