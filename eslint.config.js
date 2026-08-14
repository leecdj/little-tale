import js from "@eslint/js";
import globals from "globals";
import reactHooks from "eslint-plugin-react-hooks";
import reactRefresh from "eslint-plugin-react-refresh";
import tseslint from "typescript-eslint";

export default tseslint.config(
  // `_versions/` = 편집 직전 자동 스냅샷(로컬 전용·gitignore 대상, `snapshot-before-write` 훅).
  // 소스와 같은 확장자로 소스 옆에 쌓이므로, 걸러 주지 않는 도구는 전부 이 백업을 "코드"로 본다.
  // 같은 뿌리로 이미 두 번 물렸다: docs-lint(2026-08-13 `LOCAL_ONLY_DIRS`) · typecheck(2026-08-14
  // `tsconfig.app.json` exclude). 스냅샷은 **편집 도중의 깨진 상태도 그대로 박제**하므로
  // 게이트가 영구히 빨간불이 되고, 그 노이즈가 진짜 에러를 가린다.
  { ignores: ["dist", "**/_versions/**"] },
  {
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    files: ["**/*.{ts,tsx}"],
    languageOptions: {
      ecmaVersion: 2020,
      globals: globals.browser,
    },
    plugins: {
      "react-hooks": reactHooks,
      "react-refresh": reactRefresh,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      "react-refresh/only-export-components": ["warn", { allowConstantExport: true }],
      "@typescript-eslint/no-unused-vars": "off",
    },
  },
  {
    // 프런트 한정: raw console.log = 디버그 잔재로 간주해 차단.
    // 의도적 계측·진단은 console.info/warn/error로 명시한다.
    // (supabase/functions는 console 로깅이 정당한 운영 수단이라 제외)
    files: ["src/**/*.{ts,tsx}"],
    rules: {
      "no-console": ["error", { allow: ["info", "warn", "error"] }],
    },
  },
);
