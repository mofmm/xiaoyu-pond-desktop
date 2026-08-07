# 小鱼荷塘 Desktop v1

一个安静的个人生活与健康记录工作台：服药打卡、待办、复诊提醒、微光日记、健康档案。

它运行在**你自己电脑的浏览器里**（本地网页应用，不是原生安装包）：数据保存在你自己的浏览器 localStorage，不上传、不同步到任何服务器。它不是医疗诊断工具。

定位：**温暖、克制、安静、私人、长期使用。**

## 当前已实现

- 首页今日概览（服药进度 / 待办 / 复诊 / 健康 / 月历）
- 服药：药物目录、服药计划、每日打卡与历史
- 待办 / 今日看板：优先级、逾期、完成与隐藏
- 复诊提醒与月历：倒计时、逾期、查看当天事项并跳转
- 微光日记：日期时间、8 类心情、标签、关键词 / 心情 / 标签 / 月份搜索筛选
- 六类健康指标与历史趋势：血压 / 血糖 / 睡眠 / 心率 / 血氧 / 体重
- JSON 导入 / 导出备份（导入前自动备份当前数据）

支持 **Windows** 与 **macOS** 桌面浏览器。手机端只是基本可用，尚未专项设计；无云同步、无账号。

## 快速开始

前置条件（Windows 与 macOS 相同）：安装 **Node.js**（推荐 LTS 版本，下载地址 https://nodejs.org/ ）。安装后在终端能运行 `node -v` 即可。

### 方式一 · Windows：双击启动（最省事）

1. 打开「命令提示符」或「PowerShell」，下载仓库并进入：

   ```text
   git clone https://github.com/mofmm/xiaoyu-pond-desktop.git
   cd xiaoyu-pond-desktop
   ```

2. 双击仓库根目录里的 **`启动小鱼荷塘.bat`**。第一次会自动安装依赖（需要几分钟），随后启动并自动打开浏览器。

3. 浏览器固定访问：**http://127.0.0.1:4173/**

停止：在运行服务的黑色终端窗口里按 **`Ctrl + C`**。

### 方式二 · macOS：双击启动

1. 打开「终端」（按 `Command + 空格`，输入 Terminal 回车），下载仓库并进入：

   ```text
   git clone https://github.com/mofmm/xiaoyu-pond-desktop.git
   cd xiaoyu-pond-desktop
   ```

2. 双击仓库根目录里的 **`启动小鱼荷塘.command`**。

3. 浏览器固定访问：**http://127.0.0.1:4173/**

停止：在运行服务的终端窗口里按 **`Ctrl + C`**。

### 方式三 · 本地 AI / 命令行（Windows 与 macOS 通用）

用本地 AI（如 Claude Code、Codex 等）启动，或直接在命令行手动启动，执行：

```text
git clone https://github.com/mofmm/xiaoyu-pond-desktop.git
cd xiaoyu-pond-desktop/app
npm install
npm run dev -- --host 127.0.0.1 --port 4173
```

然后打开 **http://127.0.0.1:4173/**。停止按 `Ctrl + C`。

> 让本地 AI 代劳：直接说「请 clone 这个仓库，按 README 在我的电脑本地启动，不要部署，不要修改业务逻辑。」

## 更新

更新前建议先在小鱼荷塘里做一次备份：**设置 → 导出 JSON 备份**。

- **Windows**：双击仓库根目录里的 **`更新小鱼荷塘.bat`**
- **macOS**：双击仓库根目录里的 **`更新小鱼荷塘.command`**

更新脚本会先提醒备份、拒绝覆盖未提交的改动，然后拉取最新代码并安装依赖，**不会自动启动**。完成后用上面的方式启动最新版本。

## 数据在哪里 / 如何备份

- 你的业务数据保存在**浏览器的 localStorage**，不在 GitHub 仓库里，也不在服务器上。
- `git pull` 更新代码**不会**带走或覆盖你的数据。
- 同一网址、同一浏览器刷新后通常会保留。
- **换浏览器 / 换电脑不会自动同步**——它们各自是独立的一份数据。
- 清除浏览器「网站数据」（或「清除浏览数据」）可能会丢失记录，请谨慎。
- 请定期备份：**设置 → 导出 JSON 备份**，把导出的文件放到安全的地方。
- 更新到新版本前，建议先导出一份 JSON 备份。
- **不要把导出的真实 JSON 备份上传到 GitHub**——那是你的私人数据。

## 给本地 AI / 开发者

- 本地启动：`cd app && npm install && npm run dev -- --host 127.0.0.1 --port 4173`
- 类型检查：`cd app && npm run check`
- 单元测试：`cd app && npm run test`
- 生产构建：`cd app && npm run build`

> 请 clone 这个仓库，按 README 在我的电脑本地启动，不要部署，不要修改业务逻辑。
