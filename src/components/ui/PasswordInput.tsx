/**
 * PasswordInput — 보기/숨기기 토글이 달린 비밀번호 입력.
 *
 * 왜 필요한가 (2026-07-31 편집장 지적): 로그인·가입 폼에 **다른 사이트에는 다 있는** 어포던스가
 * 없었다. 비밀번호는 화면에 점으로만 보이므로, 오타를 낸 사용자가 **무엇이 틀렸는지 알 방법이
 * 없다**. 모바일 자판에서 특히 잦고, 우리 사용자는 아이를 옆에 둔 부모라 한 손 입력이 많다.
 * "가입 실패 → 재시도 → 또 실패"는 게이트 바로 앞에서 일어나는 이탈이다.
 *
 * 접근성:
 * - 토글은 `aria-pressed`로 현재 상태를 알린다(스크린리더가 "보임/숨김"을 읽는다).
 * - 토글은 `tabIndex={-1}`이 **아니다** — 키보드 사용자도 확인할 수 있어야 한다.
 * - 아이콘만 있는 버튼이라 `aria-label` 필수.
 *
 * 보안: 토글은 화면 표시만 바꾼다(`type` 전환). 값은 어디에도 복사하지 않는다.
 */
import { forwardRef, useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

type PasswordInputProps = Omit<React.ComponentProps<typeof Input>, "type">;

export const PasswordInput = forwardRef<HTMLInputElement, PasswordInputProps>(
  ({ className, ...props }, ref) => {
    const [visible, setVisible] = useState(false);
    return (
      <div className="relative">
        <Input
          {...props}
          ref={ref}
          type={visible ? "text" : "password"}
          // 오른쪽 패딩 — 토글 버튼과 글자가 겹치지 않게.
          className={cn("pr-11", className)}
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? "비밀번호 숨기기" : "비밀번호 보기"}
          aria-pressed={visible}
          className="absolute inset-y-0 right-0 grid w-11 place-items-center rounded-r-xl text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {visible ? <EyeOff className="h-4 w-4" aria-hidden /> : <Eye className="h-4 w-4" aria-hidden />}
        </button>
      </div>
    );
  },
);
PasswordInput.displayName = "PasswordInput";
