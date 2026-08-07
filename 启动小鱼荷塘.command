#!/bin/bash
# 小鱼荷塘 2.0 — 启动脚本
# 双击本文件即可启动应用并自动打开浏览器；停止时在终端窗口按 Ctrl+C。
# 本脚本不做任何 Git 操作，不删除任何数据。

# 定位仓库根目录（以脚本自身位置为准，路径里可以有空格）
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
APP_DIR="$SCRIPT_DIR/app"

echo "小鱼荷塘 2.0 — 启动中……"
echo ""

# 检查 Node.js
if ! command -v node >/dev/null 2>&1; then
  echo "错误：没有找到 Node.js。"
  echo "请先安装 Node.js（推荐 LTS 版本）：https://nodejs.org/"
  echo "安装完成后重新双击本脚本即可。"
  echo ""
  echo "按回车键关闭本窗口……"
  read -r _
  exit 1
fi

# 检查 Node 版本（Vite 需要 Node 20.19+ 或 22.12+）
if ! node -e 'const [maj,min]=process.versions.node.split(".").map(Number); process.exit((maj===20&&min>=19)||maj>=22?0:1)' 2>/dev/null; then
  echo "错误：Node.js 版本过低（当前 $(node -v)）。"
  echo "小鱼荷塘需要 Node.js 20.19 或更高版本。"
  echo "请到 https://nodejs.org/ 下载最新 LTS 版本重新安装。"
  echo ""
  echo "按回车键关闭本窗口……"
  read -r _
  exit 1
fi

# 检查 npm
if ! command -v npm >/dev/null 2>&1; then
  echo "错误：没有找到 npm。"
  echo "请重新安装 Node.js（安装包通常自带 npm）：https://nodejs.org/"
  echo ""
  echo "按回车键关闭本窗口……"
  read -r _
  exit 1
fi

# 进入 app 目录
if [ ! -d "$APP_DIR" ]; then
  echo "错误：找不到 app 目录：$APP_DIR"
  echo "请确认你打开的是完整的小鱼荷塘仓库（根目录下应有 app 文件夹）。"
  echo ""
  echo "按回车键关闭本窗口……"
  read -r _
  exit 1
fi
cd "$APP_DIR" || exit 1

# 首次运行需要安装依赖
if [ ! -d node_modules ]; then
  echo "首次运行，正在安装依赖，可能需要几分钟……"
  if ! npm install; then
    echo "错误：依赖安装失败。请检查网络后重新双击本脚本。"
    echo ""
    echo "按回车键关闭本窗口……"
    read -r _
    exit 1
  fi
fi

# 如果端口已在运行，直接打开浏览器，避免启动第二份
if nc -z 127.0.0.1 4173 2>/dev/null; then
  echo "小鱼荷塘似乎已经在运行了（127.0.0.1:4173）。"
  echo "直接为你打开浏览器……"
  open "http://127.0.0.1:4173/"
  echo "如果浏览器没有自动打开，请手动访问：http://127.0.0.1:4173/"
  echo "要停止应用，请回到原来启动它的终端窗口按 Ctrl+C。"
  echo ""
  echo "按回车键关闭本窗口……"
  read -r _
  exit 0
fi

# 启动服务并等待端口就绪后打开浏览器
echo "正在启动小鱼荷塘……"
echo "请保持本窗口打开；关闭应用时按 Ctrl+C。"
echo ""
npm run dev -- --host 127.0.0.1 --port 4173 --strictPort &
VITE_PID=$!

for _ in $(seq 1 60); do
  if nc -z 127.0.0.1 4173 2>/dev/null; then
    break
  fi
  if ! kill -0 "$VITE_PID" 2>/dev/null; then
    echo ""
    echo "错误：服务启动失败。请把上面的报错信息发给维护者。"
    echo "按回车键关闭本窗口……"
    read -r _
    exit 1
  fi
  sleep 1
done

open "http://127.0.0.1:4173/"

# 前台等待，用户按 Ctrl+C 停止
wait "$VITE_PID"
