## New Features

<!-- 在这里填写新功能 -->

-

## Changes

<!-- 在这里填写变更内容 -->

-

## Others

<!-- 在这里填写其他内容，如 bug 修复、性能优化等 -->

-

---

## Quick Download

| Platform | Architecture | Download |
|----------|--------------|----------|
| Windows | x64 | [iNovel-windows-amd64.exe](https://github.com/lanbinleo/novel-writer/releases/download/$TAG/iNovel-windows-amd64.exe) |
| macOS | Intel (x64) | [iNovel-darwin-amd64.zip](https://github.com/lanbinleo/novel-writer/releases/download/$TAG/iNovel-darwin-amd64.zip) |
| macOS | Apple Silicon (ARM64) | [iNovel-darwin-arm64.zip](https://github.com/lanbinleo/novel-writer/releases/download/$TAG/iNovel-darwin-arm64.zip) |
| Linux | x64 | [iNovel-linux-amd64](https://github.com/lanbinleo/novel-writer/releases/download/$TAG/iNovel-linux-amd64) |

> **Note**: 发布后请将 `$TAG` 替换为实际的版本号（如 `v1.0.0`）

---

## Installation Guide

### Windows

1. 下载 `iNovel-windows-amd64.exe`
2. 双击运行即可使用
3. （可选）使用安装脚本安装到用户目录：
   ```powershell
   irm https://raw.githubusercontent.com/lanbinleo/novel-writer/main/scripts/install.ps1 | iex
   ```

### macOS

1. 下载对应架构的 `.zip` 文件
2. 解压后将 `iNovel.app` 拖入 `Applications` 文件夹
3. 首次运行时，右键点击应用选择"打开"以绕过 Gatekeeper

### Linux

1. 下载 `iNovel-linux-amd64`
2. 添加执行权限：`chmod +x iNovel-linux-amd64`
3. 运行：`./iNovel-linux-amd64`
4. （可选）使用安装脚本：
   ```bash
   curl -fsSL https://raw.githubusercontent.com/lanbinleo/novel-writer/main/scripts/install.sh | bash
   ```
