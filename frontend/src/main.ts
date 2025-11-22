import './style.css';

// 导入Wails运行时
import { OpenFile, SaveFile, GetRecentFiles, LoadFileContent } from '../wailsjs/go/main/App';

// ============ 类型定义 ============
interface FileInfo {
    path: string;
    title: string;
    content: string;
}

// ============ 全局状态 ============
let currentFile: FileInfo | null = null;
let isDirty = false; // 是否有未保存的更改
let autoSaveTimer: number | null = null;
const AUTO_SAVE_INTERVAL = 30000; // 30秒自动保存
let editorWidthMode: 'narrow' | 'medium' | 'wide' = 'medium'; // 编辑器宽度模式

// ============ DOM 元素 ============
const editor = document.getElementById('editor') as HTMLTextAreaElement;
const fileTitle = document.getElementById('file-title') as HTMLSpanElement;
const saveStatus = document.getElementById('save-status') as HTMLSpanElement;
const wordCount = document.getElementById('word-count') as HTMLSpanElement;
const saveBtn = document.getElementById('save-btn') as HTMLButtonElement;
const newFileBtn = document.getElementById('new-file-btn') as HTMLButtonElement;
const openFileBtn = document.getElementById('open-file-btn') as HTMLButtonElement;
const toggleSidebarBtn = document.getElementById('toggle-sidebar-btn') as HTMLButtonElement;
const widthModeBtn = document.getElementById('width-mode-btn') as HTMLButtonElement;
const sidebar = document.getElementById('sidebar') as HTMLDivElement;
const recentFilesContainer = document.getElementById('recent-files') as HTMLDivElement;

// ============ 编辑器核心功能 ============

// 自动缩进：按回车时创建空行 + 缩进行
function handleIndent(e: KeyboardEvent) {
    if (e.key === 'Enter') {
        e.preventDefault();

        const textarea = e.target as HTMLTextAreaElement;
        const cursorPos = textarea.selectionStart;
        const text = textarea.value;

        // 插入：空行 + 缩进行（两个全角空格）
        const insertion = '\n\n　　';
        const before = text.substring(0, cursorPos);
        const after = text.substring(cursorPos);
        textarea.value = before + insertion + after;
        textarea.selectionStart = textarea.selectionEnd = cursorPos + insertion.length;

        // 触发输入事件，更新字数统计
        textarea.dispatchEvent(new Event('input'));

        // 智能滚动
        scrollToKeepCursorInView();
    }
}

// 智能滚动：保持光标在视野上方 1/3 处
function scrollToKeepCursorInView() {
    const textarea = editor;
    const cursorPos = textarea.selectionStart;

    // 计算光标所在行号
    const text = textarea.value.substring(0, cursorPos);
    const lines = text.split('\n');
    const currentLineNumber = lines.length;

    // 获取样式参数
    const lineHeight = parseFloat(getComputedStyle(textarea).lineHeight);
    const paddingTop = 40;
    const viewportHeight = textarea.clientHeight;

    // 计算光标的绝对位置（从 textarea 内容顶部算起）
    const cursorContentPosition = (currentLineNumber - 1) * lineHeight;

    // 计算目标滚动位置：光标位置 + paddingTop - 视野的1/3
    const targetScrollTop = paddingTop + cursorContentPosition - (viewportHeight / 3);

    // 执行滚动（避免负值）
    textarea.scrollTop = Math.max(0, targetScrollTop);
}

// 更新字数统计
function updateWordCount() {
    const text = editor.value;
    const count = text.length;
    wordCount.textContent = `${count} 字`;
}

// 更新保存状态
function updateSaveStatus(saved: boolean) {
    isDirty = !saved;
    if (saved) {
        saveStatus.textContent = '已保存';
        saveStatus.className = 'save-status saved';
    } else {
        saveStatus.textContent = '未保存';
        saveStatus.className = 'save-status unsaved';
    }
}

// 更新文件标题
function updateFileTitle() {
    if (currentFile && currentFile.path) {
        const fileName = currentFile.path.split(/[/\\]/).pop() || '未命名文档';
        fileTitle.textContent = fileName;
    } else {
        // 使用首行作为标题
        const firstLine = editor.value.split('\n')[0].trim();
        fileTitle.textContent = firstLine || '未命名文档';
    }
}

// ============ 文件操作 ============

// 新建文件
async function handleNewFile() {
    // 如果当前有未保存的更改，提示用户
    if (isDirty) {
        const confirmed = confirm('当前文件未保存，是否继续？');
        if (!confirmed) return;
    }

    // 清空编辑器
    editor.value = '';
    currentFile = null;
    updateFileTitle();
    updateWordCount();
    updateSaveStatus(true);
    editor.focus();
}

// 保存文件
async function handleSave() {
    const content = editor.value;

    try {
        const path = currentFile?.path || '';
        const savedPath = await SaveFile(path, content);

        if (!savedPath) {
            // 用户取消了保存
            return;
        }

        // 更新当前文件信息
        const firstLine = content.split('\n')[0].trim() || '未命名';
        currentFile = {
            path: savedPath,
            title: firstLine,
            content: content
        };

        updateFileTitle();
        updateSaveStatus(true);

        // 重新加载最近文件列表
        await loadRecentFiles();
    } catch (error) {
        console.error('保存失败:', error);
        alert('保存失败: ' + error);
    }
}

// 打开文件
async function handleOpen() {
    // 如果当前有未保存的更改，提示用户
    if (isDirty) {
        const confirmed = confirm('当前文件未保存，是否继续？');
        if (!confirmed) return;
    }

    try {
        const fileInfo = await OpenFile();
        if (fileInfo) {
            currentFile = fileInfo;
            editor.value = fileInfo.content;
            updateFileTitle();
            updateWordCount();
            updateSaveStatus(true);

            // 重新加载最近文件列表
            await loadRecentFiles();
        }
    } catch (error) {
        console.error('打开文件失败:', error);
        alert('打开文件失败: ' + error);
    }
}

// 自动保存
function startAutoSave() {
    if (autoSaveTimer) {
        clearInterval(autoSaveTimer);
    }

    autoSaveTimer = window.setInterval(() => {
        if (isDirty && editor.value.trim() !== '') {
            handleSave();
        }
    }, AUTO_SAVE_INTERVAL);
}

// 切换侧边栏
function toggleSidebar() {
    sidebar.classList.toggle('hidden');
}

// 切换宽度模式
function toggleWidthMode() {
    const modes: Array<'narrow' | 'medium' | 'wide'> = ['narrow', 'medium', 'wide'];
    const currentIndex = modes.indexOf(editorWidthMode);
    const nextIndex = (currentIndex + 1) % modes.length;
    editorWidthMode = modes[nextIndex];

    // 移除所有宽度模式类
    editor.classList.remove('width-narrow', 'width-medium', 'width-wide');
    // 添加新的宽度模式类
    editor.classList.add(`width-${editorWidthMode}`);

    // 更新按钮文字
    const modeNames = {
        'narrow': '窄',
        'medium': '中',
        'wide': '宽'
    };
    widthModeBtn.textContent = `宽度: ${modeNames[editorWidthMode]}`;
}

// 加载最近文件列表
async function loadRecentFiles() {
    try {
        const files = await GetRecentFiles();
        renderRecentFiles(files);
    } catch (error) {
        console.error('加载最近文件失败:', error);
        renderRecentFiles([]);
    }
}

// 渲染最近文件列表
function renderRecentFiles(files: FileInfo[]) {
    recentFilesContainer.innerHTML = '';

    if (files.length === 0) {
        recentFilesContainer.innerHTML = '<div style="padding: 15px; color: #666; text-align: center;">暂无最近文件</div>';
        return;
    }

    files.forEach(file => {
        const fileItem = document.createElement('div');
        fileItem.className = 'file-item';
        if (currentFile && currentFile.path === file.path) {
            fileItem.classList.add('active');
        }

        fileItem.innerHTML = `
            <div class="file-item-title">${file.title}</div>
            <div class="file-item-path">${file.path}</div>
        `;

        fileItem.addEventListener('click', async () => {
            // 如果当前有未保存的更改，提示用户
            if (isDirty) {
                const confirmed = confirm('当前文件未保存，是否继续？');
                if (!confirmed) return;
            }

            try {
                // 加载选中的文件内容
                const loadedFile = await LoadFileContent(file.path);
                if (loadedFile) {
                    currentFile = loadedFile;
                    editor.value = loadedFile.content;
                    updateFileTitle();
                    updateWordCount();
                    updateSaveStatus(true);

                    // 更新激活状态
                    document.querySelectorAll('.file-item').forEach(item => {
                        item.classList.remove('active');
                    });
                    fileItem.classList.add('active');
                }
            } catch (error) {
                console.error('加载文件失败:', error);
                alert('加载文件失败: ' + error);
            }
        });

        recentFilesContainer.appendChild(fileItem);
    });
}

// ============ 事件监听 ============

// 编辑器输入事件
editor.addEventListener('input', () => {
    updateWordCount();
    updateSaveStatus(false);
    updateFileTitle();
});

// 编辑器按键事件（处理缩进和滚动）
editor.addEventListener('keydown', handleIndent);
editor.addEventListener('keyup', () => {
    // 延迟一点执行滚动，确保DOM已更新
    setTimeout(scrollToKeepCursorInView, 10);
});

// 工具栏按钮事件
saveBtn.addEventListener('click', handleSave);
newFileBtn.addEventListener('click', handleNewFile);
openFileBtn.addEventListener('click', handleOpen);
toggleSidebarBtn.addEventListener('click', toggleSidebar);
widthModeBtn.addEventListener('click', toggleWidthMode);

// Ctrl+S 快捷键
document.addEventListener('keydown', (e) => {
    if (e.ctrlKey && e.key === 's') {
        e.preventDefault();
        handleSave();
    }
});

// 初始化编辑器滚动空间
function initEditorPadding() {
    // 设置足够大的 padding-bottom，确保始终有足够空间滚动
    const viewportHeight = editor.clientHeight;
    const paddingBottom = Math.floor(viewportHeight * 0.80); // 3/4 视口高度
    editor.style.paddingBottom = `${paddingBottom}px`;
}

// ============ 初始化 ============
function init() {
    // 启动自动保存
    startAutoSave();

    // 加载最近文件
    loadRecentFiles();

    // 初始化宽度模式
    editor.classList.add('width-medium');
    widthModeBtn.textContent = '宽度: 中';

    // 初始化编辑器滚动空间
    initEditorPadding();

    // 聚焦编辑器
    editor.focus();

    console.log('小说写作器已启动');
}

// 页面加载完成后初始化
init();
