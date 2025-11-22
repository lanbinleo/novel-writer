# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## 项目概览

这是一个使用 Wails 框架构建的**小说写作器**桌面应用。应用名称为"小说写作器"，是一个简洁的护眼写作环境。

**技术栈：**
- **后端**: Go 1.23 + Wails v2.11.0
- **前端**: TypeScript + Vite 3 + 原生 DOM API（无框架）
- **平台**: Windows 桌面应用（WebView2）

## 核心架构

### 后端结构 (Go)

项目包含两个主要 Go 文件：

1. **main.go** - 应用入口
   - 配置窗口尺寸: 1400x900
   - 设置护眼深色背景 (#1e1e1e)
   - 嵌入前端资源 (`frontend/dist`)
   - 绑定 App 实例到前端

2. **app.go** - 业务逻辑核心
   - 定义所有导出到前端的方法（通过 Wails 绑定）
   - 关键数据结构：
     - `FileInfo`: 文件信息（路径、标题、内容）
     - `RecentFile`: 最近文件记录（包含更新时间）
     - `Config`: 应用配置（存储最近文件列表）
   - 配置文件位置: `~/.novel-writer/config.json`
   - 最近文件上限: 10个

**导出的 Go 方法（可从前端调用）：**
- `NewFile()`: 创建新文件
- `OpenFile()`: 打开文件对话框并读取文件
- `SaveFile(path, content)`: 保存文件（新文件会弹出保存对话框）
- `GetRecentFiles()`: 获取最近文件列表（仅返回路径和标题，不加载内容）
- `LoadFileContent(path)`: 加载指定文件的完整内容

**文件标题提取规则：**
- 优先使用文件内容首行作为标题
- 如果首行为空，使用文件名
- 标题超过 50 字符会截断并添加 "..."

### 前端结构 (TypeScript)

**主要文件：**
- `frontend/index.html`: 应用 HTML 结构
- `frontend/src/main.ts`: 核心业务逻辑（约 320 行）
- `frontend/src/style.css`: 护眼主题样式

**UI 布局：**
```
工具栏 (toolbar)
├── 左侧: 文件标题 + 保存状态
└── 右侧: 字数统计 + 保存/新建/打开/切换侧栏按钮

主内容区 (main-container)
├── 编辑器 (editor-container): 全屏 textarea
└── 侧边栏 (sidebar): 最近文件列表（可折叠）
```

**核心功能实现：**

1. **智能段落缩进** (`handleIndent` 函数)
   - 按 Enter 键自动插入两个全角空格（　　）
   - 只在新段落开头触发（当前行为空时）

2. **智能滚动** (`scrollToKeepCursorInView` 函数)
   - 输入时自动滚动，保持光标在视野上方 1/3 处
   - 提供沉浸式写作体验

3. **自动保存**
   - 间隔: 30 秒
   - 仅当有未保存内容且编辑器非空时触发

4. **最近文件管理**
   - 点击侧边栏文件可快速加载
   - 当前打开的文件会高亮显示（.active 类）
   - 文件加载前会检查是否有未保存更改

**全局状态管理：**
```typescript
currentFile: FileInfo | null    // 当前打开的文件
isDirty: boolean                 // 是否有未保存的更改
autoSaveTimer: number | null     // 自动保存定时器
```

**快捷键：**
- `Ctrl+S`: 保存文件

## 开发命令

### 开发模式
```bash
wails dev
```
启动热重载开发服务器（Vite 前端 + Go 后端）。前端开发服务器运行在 http://localhost:34115

### 构建生产版本
```bash
wails build
```
生成可分发的 Windows 可执行文件

### 前端单独开发
```bash
cd frontend
npm install    # 安装依赖
npm run dev    # 启动 Vite 开发服务器
npm run build  # 构建生产版本
```

### 检查工具版本
```bash
wails version
go version
node --version
```

## 项目配置文件

- **wails.json**: Wails 项目配置
  - 输出文件名: `novel-writer.exe`
  - 前端安装命令: `npm install`
  - 前端构建命令: `npm run build`

- **go.mod**: Go 模块依赖
  - 模块名: `novel-writer`
  - 核心依赖: `github.com/wailsapp/wails/v2 v2.11.0`

## 设计特色

**护眼主题：**
- 背景: #1e1e1e (深灰色)
- 文字: #90ee90 (淡绿色)
- 字号: 18px
- 行高: 1.8em
- 左右内边距: 40px

**用户体验优化：**
- 无框架轻量级前端（快速响应）
- 自动缩进符合中文排版习惯
- 智能滚动减少干扰
- 最近文件快速访问
- 未保存提示防止数据丢失

## 注意事项

1. **前端调用后端方法**
   - 使用生成的绑定: `import { ... } from '../wailsjs/go/main/App'`
   - 所有方法都是异步的，返回 Promise

2. **文件操作**
   - 文件对话框由 Wails runtime 提供（`runtime.OpenFileDialog` / `runtime.SaveFileDialog`）
   - 文件过滤器支持 .txt 和所有文件类型

3. **构建产物**
   - 前端构建输出: `frontend/dist/`
   - Go 嵌入资源通过 `//go:embed all:frontend/dist`
   - 最终可执行文件: `build/bin/novel-writer.exe`
