#!/usr/bin/env bash
# 代码质量检查（lint + format + type check）
# 用法: bash scripts/check.sh
ROOT=$(dirname "$0")/../../..

echo "=== 前端 ESLint ==="
cd "$ROOT/font-end" && pnpm lint

echo "=== 前端格式检查 ==="
cd "$ROOT/font-end" && pnpm format:check

echo "=== 后端 TypeScript 检查 ==="
cd "$ROOT/service-side" && npx tsc --noEmit
