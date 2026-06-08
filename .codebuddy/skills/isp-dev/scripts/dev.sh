#!/usr/bin/env bash
# 快速启动开发环境
# 用法: bash scripts/dev.sh [frontend|backend|all]

MODE=${1:-all}
ROOT=$(dirname "$0")/../../..

if [ "$MODE" = "frontend" ] || [ "$MODE" = "all" ]; then
  echo "=== 启动前端 ==="
  cd "$ROOT/font-end" && pnpm dev &
fi

if [ "$MODE" = "backend" ] || [ "$MODE" = "all" ]; then
  echo "=== 启动后端 ==="
  cd "$ROOT/service-side" && pnpm dev &
fi

trap 'kill $(jobs -p)' EXIT
wait
