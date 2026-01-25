# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## 项目概述

这是一个基于 Wails v2 的小说写作器桌面应用（Windows），使用 Go 作为后端，TypeScript + Vanilla JS 作为前端。

## 常用命令

```bash
# 开发模式（热重载）
wails dev

# 构建生产版本
wails build

# 前端依赖安装（在 frontend 目录）
cd frontend && npm install
```

## 架构

### 后端 (Go)

- `main.go` - 应用入口，配置 Wails 窗口（1400x900，深色背景）
- `app.go` - 核心业务逻辑：
  - `App` 结构体 - 暴露给前端的方法
  - 文件操作：`NewFile`, `OpenFile`, `SaveFile`, `LoadFileContent`
  - 最近文件管理：`GetRecentFiles`, `addToRecentFiles`
  - 配置存储在 `~/.novel-writer/config.json`

### 前端 (TypeScript)

- `frontend/src/main.ts` - 单文件应用，包含：
  - 编辑器状态管理（currentFile, isDirty）
  - 文件操作（通过 Wails 绑定调用 Go 方法）
  - 编辑器功能：自动缩进（中文段落格式）、智能滚动、字数统计
  - 30秒自动保存
  - 宽度模式切换（窄/中/宽）
- `frontend/index.html` - UI 布局
- `frontend/src/style.css` - 样式

### Wails 绑定

前端通过 `frontend/wailsjs/go/main/App` 导入调用 Go 方法，这些绑定由 Wails 自动生成。

## 关键数据结构

```go
type FileInfo struct {
    Path    string `json:"path"`
    Title   string `json:"title"`   // 首行内容作为标题
    Content string `json:"content"`
}
```

## 编辑器特性

- 回车自动插入空行 + 两个全角空格缩进（中文小说排版）
- 光标始终保持在视野上方 1/3 处
- Ctrl+S 快捷键保存
