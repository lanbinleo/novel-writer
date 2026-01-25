import './style.css';

// 导入Wails运行时
import { OpenFile, SaveFile, LoadFileContent, GetConfig, SetTheme, SetEditorWidth, SelectWorkspace, GetFileTree, CreateFile as WailsCreateFile, CreateFolder as WailsCreateFolder, DeleteFile as WailsDeleteFile, RenameFile as WailsRenameFile } from '../wailsjs/go/main/App';

// 导入编辑器
import { Editor, createEditor } from './editor/Editor';

// 导入文件树
import { FileTree, FileTreeNode } from './components/FileTree';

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
let currentFontSize: 'small' | 'medium' | 'large' = 'medium';
let currentWorkspace: string = '';
let editor: Editor;
let fileTree: FileTree;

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
const fontSizeBtn = document.getElementById('font-size-btn') as HTMLButtonElement;
const fontSizePopup = document.getElementById('font-size-popup') as HTMLDivElement;
const sidebar = document.getElementById('sidebar') as HTMLDivElement;
const fileTreeContainer = document.getElementById('file-tree') as HTMLDivElement;
const workspaceBtn = document.getElementById('workspace-btn') as HTMLButtonElement;
const workspacePathSpan = document.getElementById('workspace-path') as HTMLSpanElement;
const newFolderBtn = document.getElementById('new-folder-btn') as HTMLButtonElement;
const refreshTreeBtn = document.getElementById('refresh-tree-btn') as HTMLButtonElement;

// ============ 编辑器辅助功能 ============

function updateWordCount() {
    const count = editor.getWordCount();
    wordCount.textContent = `${count} 字`;
}

function updateSaveStatus(saved: boolean) {
    isDirty = !saved;
    if (saved) {
        saveStatus.textContent = '·';
        saveStatus.className = 'save-status saved';
        saveStatus.title = '已保存';
    } else {
        saveStatus.textContent = '●';
        saveStatus.className = 'save-status unsaved';
        saveStatus.title = '未保存';
    }
}

function updateFileTitle() {
    if (currentFile && currentFile.path) {
        const fileName = currentFile.path.split(/[/\\]/).pop() || '未命名文档';
        fileTitle.textContent = fileName;
    } else {
        const content = editor.getPlainText();
        const firstLine = content.split('\n')[0].trim();
        fileTitle.textContent = firstLine.substring(0, 20) || '未命名文档';
    }
}

// ============ 文件操作 ============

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

async function handleSave() {
    const content = editor.getContent();

    try {
        const path = currentFile?.path || '';
        const savedPath = await SaveFile(path, content);

        if (!savedPath) return;

        const firstLine = content.split('\n')[0].trim() || '未命名';
        currentFile = {
            path: savedPath,
            title: firstLine,
            content: content
        };

        updateFileTitle();
        updateSaveStatus(true);
    } catch (error) {
        console.error('保存失败:', error);
        alert('保存失败: ' + error);
    }
}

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
        }
    } catch (error) {
        console.error('打开文件失败:', error);
        alert('打开文件失败: ' + error);
    }
}

function startAutoSave() {
    if (autoSaveTimer) clearInterval(autoSaveTimer);

    autoSaveTimer = window.setInterval(() => {
        if (isDirty && editor.getPlainText().trim() !== '') {
            handleSave();
        }
    }, AUTO_SAVE_INTERVAL);
}

function toggleSidebar() {
    sidebar.classList.toggle('hidden');
}

async function toggleWidthMode() {
    const modes: Array<'narrow' | 'medium' | 'wide'> = ['narrow', 'medium', 'wide'];
    const currentIndex = modes.indexOf(editorWidthMode);
    const nextIndex = (currentIndex + 1) % modes.length;
    editorWidthMode = modes[nextIndex];

    editorContainer.classList.remove('width-narrow', 'width-medium', 'width-wide');
    editorContainer.classList.add(`width-${editorWidthMode}`);

    try {
        await SetEditorWidth(editorWidthMode);
    } catch (error) {
        console.error('保存宽度配置失败:', error);
    }
}

async function toggleTheme() {
    currentTheme = currentTheme === 'light' ? 'dark' : 'light';
    applyTheme(currentTheme);

    try {
        await SetTheme(currentTheme);
    } catch (error) {
        console.error('保存主题配置失败:', error);
    }
}

function applyTheme(theme: 'light' | 'dark') {
    document.documentElement.setAttribute('data-theme', theme);

    // 更新主题按钮图标
    if (themeToggleBtn) {
        const svg = themeToggleBtn.querySelector('svg');
        if (svg) {
            if (theme === 'dark') {
                svg.innerHTML = `
                    <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>
                `;
            } else {
                svg.innerHTML = `
                    <circle cx="12" cy="12" r="5"/>
                    <path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42"/>
                `;
            }
        }
    }
}

// 字体大小功能
function toggleFontSizePopup() {
    const rect = fontSizeBtn.getBoundingClientRect();
    fontSizePopup.style.top = `${rect.bottom + 4}px`;
    fontSizePopup.style.right = `${window.innerWidth - rect.right}px`;
    fontSizePopup.classList.toggle('hidden');

    // 更新选中状态
    fontSizePopup.querySelectorAll('.popup-item').forEach(item => {
        const size = item.getAttribute('data-size');
        item.classList.toggle('active', size === currentFontSize);
    });
}

function setFontSize(size: 'small' | 'medium' | 'large') {
    currentFontSize = size;
    editorContainer.classList.remove('font-small', 'font-medium', 'font-large');
    editorContainer.classList.add(`font-${size}`);
    fontSizePopup.classList.add('hidden');
}

// 点击外部关闭弹出菜单
document.addEventListener('click', (e) => {
    if (!fontSizeBtn.contains(e.target as Node) && !fontSizePopup.contains(e.target as Node)) {
        fontSizePopup.classList.add('hidden');
    }
});

// ============ 工作空间和文件树 ============

async function handleSelectWorkspace() {
    try {
        const path = await SelectWorkspace();
        if (path) {
            currentWorkspace = path;
            updateWorkspaceDisplay();
            await refreshFileTree();
        }
    } catch (error) {
        console.error('选择工作空间失败:', error);
    }
}

function updateWorkspaceDisplay() {
    if (currentWorkspace) {
        const folderName = currentWorkspace.split(/[/\\]/).pop() || currentWorkspace;
        workspacePathSpan.textContent = folderName;
        workspacePathSpan.title = currentWorkspace;
    } else {
        workspacePathSpan.textContent = '选择工作空间...';
        workspacePathSpan.title = '';
    }
}

async function refreshFileTree() {
    if (!currentWorkspace) return;

    try {
        const tree = await GetFileTree(currentWorkspace);
        if (tree) {
            fileTree.setData(tree as FileTreeNode);
        }
    } catch (error) {
        console.error('加载文件树失败:', error);
    }
}

async function handleFileSelect(path: string) {
    if (isDirty) {
        const confirmed = confirm('当前文件未保存，是否继续？');
        if (!confirmed) return;
    }

    try {
        const loadedFile = await LoadFileContent(path);
        if (loadedFile) {
            currentFile = loadedFile;
            editor.setContent(loadedFile.content);
            updateFileTitle();
            updateWordCount();
            updateSaveStatus(true);
            fileTree.setSelectedPath(path);
        }
    } catch (error) {
        console.error('加载文件失败:', error);
        alert('加载文件失败: ' + error);
    }
}

async function handleCreateFile(dirPath: string, fileName: string): Promise<string | null> {
    try {
        const path = await WailsCreateFile(dirPath, fileName);
        return path || null;
    } catch (error) {
        console.error('创建文件失败:', error);
        alert('创建文件失败: ' + error);
        return null;
    }
}

async function handleCreateFolder(parentPath: string, folderName: string): Promise<string | null> {
    try {
        const path = await WailsCreateFolder(parentPath, folderName);
        return path || null;
    } catch (error) {
        console.error('创建文件夹失败:', error);
        alert('创建文件夹失败: ' + error);
        return null;
    }
}

async function handleDeleteFile(path: string): Promise<boolean> {
    try {
        await WailsDeleteFile(path);
        return true;
    } catch (error) {
        console.error('删除失败:', error);
        alert('删除失败: ' + error);
        return false;
    }
}

async function handleRenameFile(oldPath: string, newName: string): Promise<string | null> {
    try {
        const newPath = await WailsRenameFile(oldPath, newName);
        return newPath || null;
    } catch (error) {
        console.error('重命名失败:', error);
        alert('重命名失败: ' + error);
        return null;
    }
}

async function handleNewFolderInWorkspace() {
    if (!currentWorkspace) {
        alert('请先选择工作空间');
        return;
    }
    const folderName = prompt('输入文件夹名：');
    if (!folderName) return;

    const result = await handleCreateFolder(currentWorkspace, folderName);
    if (result) {
        await refreshFileTree();
    }
}

// ============ 事件监听 ============

saveBtn.addEventListener('click', handleSave);
newFileBtn.addEventListener('click', handleNewFile);
openFileBtn.addEventListener('click', handleOpen);
toggleSidebarBtn.addEventListener('click', toggleSidebar);
widthModeBtn.addEventListener('click', toggleWidthMode);
if (themeToggleBtn) themeToggleBtn.addEventListener('click', toggleTheme);
if (fontSizeBtn) fontSizeBtn.addEventListener('click', toggleFontSizePopup);
if (workspaceBtn) workspaceBtn.addEventListener('click', handleSelectWorkspace);
if (newFolderBtn) newFolderBtn.addEventListener('click', handleNewFolderInWorkspace);
if (refreshTreeBtn) refreshTreeBtn.addEventListener('click', refreshFileTree);

// 字体大小选项
fontSizePopup?.querySelectorAll('.popup-item').forEach(item => {
    item.addEventListener('click', () => {
        const size = item.getAttribute('data-size') as 'small' | 'medium' | 'large';
        if (size) setFontSize(size);
    });
});

// ============ 初始化 ============
async function init() {
    editor = createEditor({
        container: editorContainer,
        onSave: handleSave,
        onChange: (_content) => {
            updateWordCount();
            updateSaveStatus(false);
            updateFileTitle();
        },
        onCursorMove: () => {}
    });

    // 初始化文件树
    fileTree = new FileTree({
        container: fileTreeContainer,
        onFileSelect: handleFileSelect,
        onCreateFile: handleCreateFile,
        onCreateFolder: handleCreateFolder,
        onDeleteFile: handleDeleteFile,
        onRenameFile: handleRenameFile,
        onRefresh: refreshFileTree
    });

    try {
        const config = await GetConfig();
        if (config) {
            currentTheme = (config.theme as 'light' | 'dark') || 'light';
            applyTheme(currentTheme);

            editorWidthMode = (config.editor_width as 'narrow' | 'medium' | 'wide') || 'medium';
            editorContainer.classList.add(`width-${editorWidthMode}`);

            // 恢复上次的工作空间
            if (config.last_workspace) {
                currentWorkspace = config.last_workspace;
                updateWorkspaceDisplay();
                await refreshFileTree();
            }
        }
    } catch (error) {
        console.error('加载配置失败:', error);
        applyTheme('light');
        editorContainer.classList.add('width-medium');
    }

    // 默认字体大小
    editorContainer.classList.add('font-medium');

    startAutoSave();
    editor.focus();

    console.log('小说写作器已启动');
}

init();
