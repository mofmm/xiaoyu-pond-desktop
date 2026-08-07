@echo off
chcp 65001 >nul
rem 小鱼荷塘 2.0 — 更新脚本（Windows）
rem 双击本文件即可从 GitHub 拉取最新版本并重新安装依赖。
rem 本脚本只更新代码，不会触碰你的业务数据，也不会自动启动应用。

setlocal

echo 小鱼荷塘 2.0 — 更新
echo.
echo 建议：更新前先在小鱼荷塘里做一次备份：设置 → 导出 JSON 备份。
echo 你的业务数据保存在浏览器里，本次更新不会触碰它。
echo.

rem 定位仓库根目录（以脚本自身位置为准）
set "SCRIPT_DIR=%~dp0"
cd /d "%SCRIPT_DIR%"

rem 检查 git
where git >nul 2>nul
if errorlevel 1 goto :no_git

rem 检查 Node.js
where node >nul 2>nul
if errorlevel 1 goto :no_node

rem 确认当前目录是 git 仓库
git rev-parse --is-inside-work-tree >nul 2>nul
if errorlevel 1 goto :not_git_repo

rem 检查工作区是否干净，禁止自动覆盖未知改动
set "DIRTY="
for /f "delims=" %%i in ('git status --porcelain') do set "DIRTY=1"
if defined DIRTY goto :dirty

rem 回到 main 分支并拉取
echo 正在切换到 main 分支并拉取最新版本……
call git checkout main
if errorlevel 1 goto :checkout_fail

call git pull --ff-only
if errorlevel 1 goto :pull_fail

rem 重新安装依赖
if not exist "%SCRIPT_DIR%app" goto :no_app
cd /d "%SCRIPT_DIR%app"
echo 正在更新依赖……
call npm install
if errorlevel 1 goto :install_fail

echo.
echo 更新完成。
echo 现在可以双击「启动小鱼荷塘.bat」打开最新版本。
echo.
pause
exit /b 0

:no_git
echo 错误：没有找到 git。
echo 请先安装 Git for Windows：https://git-scm.com/download/win
echo 安装后重新双击本脚本即可。
echo.
pause
exit /b 1

:no_node
echo 错误：没有找到 Node.js。
echo 请先安装 Node.js（推荐 LTS 版本）：https://nodejs.org/
echo.
pause
exit /b 1

:not_git_repo
echo 错误：当前目录不是 git 仓库。
echo 请确认你是从 GitHub clone 下载的小鱼荷塘（根目录应有 .git 文件夹）。
echo 可先手动执行：git clone https://github.com/mofmm/xiaoyu-pond-desktop.git
echo.
pause
exit /b 1

:dirty
echo 错误：仓库里有未提交的改动，无法自动更新。
echo 为避免覆盖你的改动，本次更新已停止。
echo （如果你手动改过仓库里的文件，请先处理好，或重新 clone 一份。）
echo.
pause
exit /b 1

:checkout_fail
echo 错误：无法切换到 main 分支。
echo.
pause
exit /b 1

:pull_fail
echo 错误：更新失败（网络或冲突）。请稍后重试，或检查网络。
echo.
pause
exit /b 1

:no_app
echo 错误：找不到 app 目录：%SCRIPT_DIR%app
echo 请确认你打开的是完整的小鱼荷塘仓库（根目录下应有 app 文件夹）。
echo.
pause
exit /b 1

:install_fail
echo 错误：依赖安装失败。请检查网络后重新双击本脚本。
echo.
pause
exit /b 1
