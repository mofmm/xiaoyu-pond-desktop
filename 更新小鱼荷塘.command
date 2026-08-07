#!/bin/bash
# 小鱼荷塘 2.0 — 更新脚本
# 双击本文件即可从 GitHub 拉取最新版本并重新安装依赖。
# 本脚本只更新代码，不会触碰你的业务数据，也不会自动启动应用。

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$SCRIPT_DIR" || exit 1

echo "小鱼荷塘 2.0 — 更新"
echo ""
echo "建议：更新前先在小鱼荷塘里做一次备份：设置 → 导出 JSON 备份。"
echo "你的业务数据保存在浏览器里，本次更新不会触碰它。"
echo ""

# 检查 git
if ! command -v git >/dev/null 2>&1; then
  echo "错误：没有找到 git。"
  echo "请先安装 Xcode 命令行工具：在终端执行  xcode-select --install"
  echo ""
  echo "按回车键关闭本窗口……"
  read -r _
  exit 1
fi

# 检查工作区是否干净，禁止自动覆盖未知改动
if [ -n "$(git status --porcelain)" ]; then
  echo "错误：仓库里有未提交的改动，无法自动更新。"
  echo "为避免覆盖你的改动，本次更新已停止。"
  echo "（如果你手动改过仓库里的文件，请先处理好，或重新 clone 一份。）"
  echo ""
  echo "按回车键关闭本窗口……"
  read -r _
  exit 1
fi

# 回到 main 分支并拉取
echo "正在切换到 main 分支并拉取最新版本……"
if ! git checkout main; then
  echo ""
  echo "错误：无法切换到 main 分支。"
  echo "按回车键关闭本窗口……"
  read -r _
  exit 1
fi

if ! git pull --ff-only; then
  echo ""
  echo "错误：更新失败（网络或冲突）。请稍后重试，或检查网络。"
  echo "按回车键关闭本窗口……"
  read -r _
  exit 1
fi

# 重新安装依赖
cd app
echo "正在更新依赖……"
npm install

echo ""
echo "更新完成。"
echo "现在可以双击「启动小鱼荷塘.command」打开最新版本。"
echo ""
echo "按回车键关闭本窗口……"
read -r _
