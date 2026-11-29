#!/usr/bin/env bash
# 构建并把 dist/ 发布到 GitHub Pages 的 gh-pages 分支
set -euo pipefail

REPO="${1:-youmimier/xuqiutonji}"
BRANCH="gh-pages"
BASE_PATH="/${REPO#*/}/"

export PATH="$HOME/.local/node/bin:$PATH"

echo "==> 构建（base=${BASE_PATH}）"
VITE_BASE="$BASE_PATH" npm run build
touch dist/.nojekyll

echo "==> 提交到 $BRANCH"
rm -rf dist/.git
cd dist
git init -q
git checkout -q -B "$BRANCH"
git add -A
git -c user.name="deploy" -c user.email="deploy@local" commit -q -m "deploy: $(date '+%Y-%m-%d %H:%M:%S')"
git remote add origin "https://github.com/${REPO}.git" 2>/dev/null || git remote set-url origin "https://github.com/${REPO}.git"
git push -f origin "$BRANCH"

echo "==> 完成"
echo "访问地址：https://${REPO%%/*}.github.io/${REPO#*/}/"
