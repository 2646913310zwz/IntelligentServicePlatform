#!/usr/bin/env bash
# 数据库初始化脚本
# 用法: bash scripts/db-init.sh
ROOT=$(dirname "$0")/../../..

if [ ! -f "$ROOT/service-side/.env" ]; then
  echo "⚠️  缺少 service-side/.env 文件，请先复制 .env.example"
  exit 1
fi

source "$ROOT/service-side/.env"

mysql -h "$DB_HOST" -P "$DB_PORT" -u "$DB_USER" -p"$DB_PASSWORD" "$DB_NAME" < "$ROOT/service-side/src/database/migrations/init.sql"

echo "✅ 数据库初始化完成"
