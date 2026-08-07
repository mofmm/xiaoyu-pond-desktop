@echo off
chcp 65001 >nul
rem 小鱼荷塘 2.0 — 启动脚本（Windows）
rem 双击本文件即可启动应用并自动打开浏览器；停止时在该窗口按 Ctrl+C。
rem 本脚本不做任何 Git 操作，不删除任何数据。

setlocal

echo 小鱼荷塘 2.0 — 启动中……
echo.

rem 定位仓库根目录（以脚本自身位置为准，路径里可以有空格）
set "APP_DIR=%~dp0app"

rem 检查 Node.js
where node >nul 2>nul
if errorlevel 1 goto :no_node

rem 检查 Node 版本（与 Vite 8 的要求一致：20.19+ 或 22.12+）
set "NODE_VER="
for /f "delims=" %%v in ('node -p "process.versions.node"') do set "NODE_VER=%%v"
if not defined NODE_VER goto :no_node
for /f "tokens=1 delims=." %%m in ("%NODE_VER%") do set "NODE_MAJOR=%%m"
for /f "tokens=2 delims=." %%m in ("%NODE_VER%") do set "NODE_MINOR=%%m"
set "VERSION_OK="
if "%NODE_MAJOR%"=="20" if %NODE_MINOR% GEQ 19 set "VERSION_OK=1"
if "%NODE_MAJOR%"=="22" if %NODE_MINOR% GEQ 12 set "VERSION_OK=1"
if "%NODE_MAJOR%" GEQ 23 set "VERSION_OK=1"
if not defined VERSION_OK goto :node_old

rem 检查 npm
where npm >nul 2>nul
if errorlevel 1 goto :no_npm

rem 进入 app 目录
if not exist "%APP_DIR%" goto :no_app
cd /d "%APP_DIR%"

rem 首次运行需要安装依赖
if not exist "node_modules" (
  echo 首次运行，正在安装依赖，可能需要几分钟……
  call npm install
  if errorlevel 1 goto :install_fail
)

rem 如果端口已在运行，直接打开浏览器，避免启动第二份
powershell -NoProfile -Command "try{$c=New-Object Net.Sockets.TcpClient;$c.Connect('127.0.0.1',4173);$c.Close();exit 0}catch{exit 1}" >nul 2>nul
if not errorlevel 1 goto :already_running

rem 启动服务；后台延迟打开浏览器，前台保持窗口以便 Ctrl+C 停止
echo 正在启动小鱼荷塘……
echo 请保持本窗口打开；关闭应用时按 Ctrl+C。
echo.

start "" /b powershell -NoProfile -WindowStyle Hidden -Command "Start-Sleep 3; Start-Process 'http://127.0.0.1:4173/'"
call npm run dev -- --host 127.0.0.1 --port 4173 --strictPort

echo.
echo 小鱼荷塘已停止（如果上方有报错，可把信息发给维护者）。
pause
exit /b 0

:already_running
echo 小鱼荷塘似乎已经在运行了（127.0.0.1:4173）。
echo 直接为你打开浏览器……
start "" "http://127.0.0.1:4173/"
echo 要停止应用，请回到原来启动它的窗口按 Ctrl+C。
echo.
pause
exit /b 0

:no_node
echo 错误：没有找到 Node.js。
echo 请先安装 Node.js（推荐 LTS 版本）：https://nodejs.org/
echo 安装完成后重新双击本脚本即可。
echo.
pause
exit /b 1

:node_old
echo 错误：Node.js 版本过低（当前 %NODE_VER%）。
echo 小鱼荷塘需要 Node.js 20.19 或更高版本。
echo 请到 https://nodejs.org/ 下载最新 LTS 版本重新安装。
echo.
pause
exit /b 1

:no_npm
echo 错误：没有找到 npm。
echo 请重新安装 Node.js（安装包通常自带 npm）：https://nodejs.org/
echo.
pause
exit /b 1

:no_app
echo 错误：找不到 app 目录：%APP_DIR%
echo 请确认你打开的是完整的小鱼荷塘仓库（根目录下应有 app 文件夹）。
echo.
pause
exit /b 1

:install_fail
echo 错误：依赖安装失败。请检查网络后重新双击本脚本。
echo.
pause
exit /b 1
