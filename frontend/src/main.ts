import './style.css';

// 导入Wails运行时
import { OpenFile, SaveFile, GetRecentFiles, LoadFileContent, GetConfig, SetTheme, SetEditorWidth } from '../wailsjs/go/main/App';

// 导入编辑器
import { Editor, createEditor } from './editor/Editor';

// ============ 类型定义 ============
interface FileInfo {
    path: string;
    title: string;
    content: string;
}

// ============ 全局状态 ============
let currentFile: FileInfo | null = null;
let isDirty = false;
let autoSaveTimer: number | null = null;
const AUTO_SAVE_INTERVAL = 30000;
let editorWidthMode: 'narrow' | 'medium' | 'wide' = 'medium';
let currentTheme: 'light' | 'dark' = 'light';
let editor: Editor;

// ============ DOM 元素 ============
const editorContainer = document.getElementById('editor') as HTMLDivElement;
const fileTitle = document.getElementById('file-title') as HTMLSpanElement;
const saveStatus = document.getElementById('save-status') as HTMLSpanElement;
const wordCount = document.getElementById('word-count') as HTMLSpanElement;
const saveBtn = document.getElementById('save-btn') as HTMLButtonElement;
const newFileBtn = document.getElementById('new-file-btn') as HTMLButtonElement;
const openFileBtn = document.getElementById('open-file-btn') as HTMLButtonElement;
const toggleSidebarBtn = document.getElementById('toggle-sidebar-btn') as HTMLButtonElement;
const widthModeBtn = document.getElementById('width-mode-btn') as HTMLButtonElement;
const themeToggleBtn = document.getElementById('theme-toggle-btn') as HTMLButtonElement;
const sidebar = document.getElementById('sidebar') as HTMLDivElement;
const recentFilesContainer = document.getElementById('recent-files') as HTMLDivElement;

// ============ 编辑器辅助功能 ============

// 更新字数统计
function updateWordCount() {
    const count = editor.getWordCount();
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
        const content = editor.getPlainText();
        const firstLine = content.split('\n')[0].trim();
        fileTitle.textContent = firstLine || '未命名文档';
    }
}

// ============ 文件操作 ============

// 新建文件
async function handleNewFile() {
    if (isDirty) {
        const confirmed = confirm('当前文件未保存，是否继续？');
        if (!confirmed) return;
    }

    editor.clear();
    currentFile = null;
    updateFileTitle();
    updateWordCount();
    updateSaveStatus(true);
    editor.focus();
}

// 保存文件
async function handleSave() {
    const content = editor.getContent();

    try {
        const path = currentFile?.path || '';
        const savedPath = await SaveFile(path, content);

        if (!savedPath) {
            return;
        }

        const firstLine = content.split('\n')[0].trim() || '未命名';
        currentFile = {
            path: savedPath,
            title: firstLine,
            content: content
        };

        updateFileTitle();
        updateSaveStatus(true);
        await loadRecentFiles();
    } catch (error) {
        console.error('保存失败:', error);
        alert('保存失败: ' + error);
    }
}

// 打开文件
async function handleOpen() {
    if (isDirty) {
        const confirmed = confirm('当前文件未保存，是否继续？');
        if (!confirmed) return;
    }

    try {
        const fileInfo = await OpenFile();
        if (fileInfo) {
            currentFile = fileInfo;
            editor.setContent(fileInfo.content);
            updateFileTitle();
            updateWordCount();
            updateSaveStatus(true);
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
        if (isDirty && editor.getPlainText().trim() !== '') {
            handleSave();
        }
    }, AUTO_SAVE_INTERVAL);
}

// 切换侧边栏
function toggleSidebar() {
    sidebar.classList.toggle('hidden');
}

// 切换宽度模式
async function toggleWidthMode() {
    const modes: Array<'narrow' | 'medium' | 'wide'> = ['narrow', 'medium', 'wide'];
    const currentIndex = modes.indexOf(editorWidthMode);
    const nextIndex = (currentIndex + 1) % modes.length;
    editorWidthMode = modes[nextIndex];

    editorContainer.classList.remove('width-narrow', 'width-medium', 'width-wide');
    editorContainer.classList.add(`width-${editorWidthMode}`);

    const modeNames = { 'narrow': '窄', 'medium': '中', 'wide': '宽' };
    widthModeBtn.textContent = `宽度: ${modeNames[editorWidthMode]}`;

    try {
        await SetEditorWidth(editorWidthMode);
    } catch (error) {
        console.error('保存宽度配置失败:', error);
    }
}

// 切换主题
async function toggleTheme() {
    currentTheme = currentTheme === 'light' ? 'dark' : 'light';
    applyTheme(currentTheme);

    try {
        await SetTheme(currentTheme);
    } catch (error) {
        console.error('保存主题配置失败:', error);
    }
}

// 应用主题
function applyTheme(theme: 'light' | 'dark') {
    document.documentElement.setAttribute('data-theme', theme);
    if (themeToggleBtn) {
        themeToggleBtn.textContent = theme === 'light' ? '☀️ 亮色' : '🌙 暗色';
    }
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
        recentFilesContainer.innerHTML = '<div style="padding: 15px; color: var(--text-muted); text-align: center;">暂无最近文件</div>';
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
            if (isDirty) {
                const confirmed = confirm('当前文件未保存，是否继续？');
                if (!confirmed) return;
            }

            try {
                const loadedFile = await LoadFileContent(file.path);
                if (loadedFile) {
                    currentFile = loadedFile;
                    editor.setContent(loadedFile.content);
                    updateFileTitle();
                    updateWordCount();
                    updateSaveStatus(true);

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

// 工具栏按钮事件
saveBtn.addEventListener('click', handleSave);
newFileBtn.addEventListener('click', handleNewFile);
openFileBtn.addEventListener('click', handleOpen);
toggleSidebarBtn.addEventListener('click', toggleSidebar);
widthModeBtn.addEventListener('click', toggleWidthMode);
if (themeToggleBtn) {
    themeToggleBtn.addEventListener('click', toggleTheme);
}

// ============ 初始化 ============
async function init() {
    // 创建编辑器
    editor = createEditor({
        container: editorContainer,
        onSave: handleSave,
        onChange: (_content) => {
            updateWordCount();
            updateSaveStatus(false);
            updateFileTitle();
        },
        onCursorMove: () => {
            // 可以在这里更新光标位置信息
        }
    });

    // 加载配置
    try {
        const config = await GetConfig();
        if (config) {
            currentTheme = (config.theme as 'light' | 'dark') || 'light';
            applyTheme(currentTheme);

            editorWidthMode = (config.editor_width as 'narrow' | 'medium' | 'wide') || 'medium';
            editorContainer.classList.add(`width-${editorWidthMode}`);
            const modeNames = { 'narrow': '窄', 'medium': '中', 'wide': '宽' };
            widthModeBtn.textContent = `宽度: ${modeNames[editorWidthMode]}`;
        }
    } catch (error) {
        console.error('加载配置失败:', error);
        applyTheme('light');
        editorContainer.classList.add('width-medium');
        widthModeBtn.textContent = '宽度: 中';
    }

    // 启动自动保存
    startAutoSave();

    // 加载最近文件
    loadRecentFiles();

    // 聚焦编辑器
    editor.focus();

    console.log('小说写作器已启动（Typora 风格编辑器）');
}

// 页面加载完成后初始化
init();
