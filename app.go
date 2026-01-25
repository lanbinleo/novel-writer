package main

import (
	"context"
	"encoding/json"
	"os"
	"path/filepath"
	"time"

	"github.com/wailsapp/wails/v2/pkg/runtime"
)

// App struct
type App struct {
	ctx context.Context
}

// FileInfo 文件信息
type FileInfo struct {
	Path    string `json:"path"`
	Title   string `json:"title"`
	Content string `json:"content"`
}

// RecentFile 最近文件记录
type RecentFile struct {
	Path      string    `json:"path"`
	Title     string    `json:"title"`
	UpdatedAt time.Time `json:"updated_at"`
}

// Config 配置文件
type Config struct {
	RecentFiles   []RecentFile `json:"recent_files"`
	Theme         string       `json:"theme"`          // "light" 或 "dark"
	LastWorkspace string       `json:"last_workspace"` // 最近打开的工作空间路径
	EditorWidth   string       `json:"editor_width"`   // "narrow", "medium", "wide"
}

// NewApp creates a new App application struct
func NewApp() *App {
	return &App{}
}

// startup is called when the app starts. The context is saved
// so we can call the runtime methods
func (a *App) startup(ctx context.Context) {
	a.ctx = ctx
}

// getConfigPath 获取配置文件路径
func (a *App) getConfigPath() (string, error) {
	homeDir, err := os.UserHomeDir()
	if err != nil {
		return "", err
	}

	configDir := filepath.Join(homeDir, ".novel-writer")
	if err := os.MkdirAll(configDir, 0755); err != nil {
		return "", err
	}

	return filepath.Join(configDir, "config.json"), nil
}

// loadConfig 加载配置
func (a *App) loadConfig() (*Config, error) {
	configPath, err := a.getConfigPath()
	if err != nil {
		return &Config{RecentFiles: []RecentFile{}}, nil
	}

	data, err := os.ReadFile(configPath)
	if err != nil {
		if os.IsNotExist(err) {
			return &Config{RecentFiles: []RecentFile{}}, nil
		}
		return nil, err
	}

	var config Config
	if err := json.Unmarshal(data, &config); err != nil {
		return &Config{RecentFiles: []RecentFile{}}, nil
	}

	return &config, nil
}

// saveConfig 保存配置
func (a *App) saveConfig(config *Config) error {
	configPath, err := a.getConfigPath()
	if err != nil {
		return err
	}

	data, err := json.Marshal(config)
	if err != nil {
		return err
	}

	return os.WriteFile(configPath, data, 0644)
}

// addToRecentFiles 添加到最近文件列表
func (a *App) addToRecentFiles(path string, title string) error {
	config, err := a.loadConfig()
	if err != nil {
		return err
	}

	// 移除重复项
	var newRecentFiles []RecentFile
	for _, rf := range config.RecentFiles {
		if rf.Path != path {
			newRecentFiles = append(newRecentFiles, rf)
		}
	}

	// 添加到开头
	newRecentFiles = append([]RecentFile{
		{
			Path:      path,
			Title:     title,
			UpdatedAt: time.Now(),
		},
	}, newRecentFiles...)

	// 只保留最近10个
	if len(newRecentFiles) > 10 {
		newRecentFiles = newRecentFiles[:10]
	}

	config.RecentFiles = newRecentFiles
	return a.saveConfig(config)
}

// NewFile 创建新文件
func (a *App) NewFile() FileInfo {
	return FileInfo{
		Path:    "",
		Title:   "未命名",
		Content: "",
	}
}

// OpenFile 打开文件
func (a *App) OpenFile() (*FileInfo, error) {
	// 弹出文件选择对话框
	filePath, err := runtime.OpenFileDialog(a.ctx, runtime.OpenDialogOptions{
		Title: "打开文件",
		Filters: []runtime.FileFilter{
			{
				DisplayName: "文本文件 (*.txt)",
				Pattern:     "*.txt",
			},
			{
				DisplayName: "所有文件 (*.*)",
				Pattern:     "*.*",
			},
		},
	})

	if err != nil {
		return nil, err
	}

	if filePath == "" {
		// 用户取消了选择
		return nil, nil
	}

	// 读取文件内容
	content, err := os.ReadFile(filePath)
	if err != nil {
		return nil, err
	}

	// 提取首行作为标题
	contentStr := string(content)
	title := filepath.Base(filePath)
	lines := splitLines(contentStr)
	if len(lines) > 0 && lines[0] != "" {
		title = lines[0]
		if len(title) > 50 {
			title = title[:50] + "..."
		}
	}

	// 添加到最近文件
	a.addToRecentFiles(filePath, title)

	return &FileInfo{
		Path:    filePath,
		Title:   title,
		Content: contentStr,
	}, nil
}

// SaveFile 保存文件
func (a *App) SaveFile(path string, content string) (string, error) {
	var filePath string

	if path == "" {
		// 新文件，弹出保存对话框
		// 使用首行作为默认文件名
		defaultName := "未命名.txt"
		lines := splitLines(content)
		if len(lines) > 0 && lines[0] != "" {
			defaultName = sanitizeFilename(lines[0]) + ".txt"
		}

		selectedPath, err := runtime.SaveFileDialog(a.ctx, runtime.SaveDialogOptions{
			Title:           "保存文件",
			DefaultFilename: defaultName,
			Filters: []runtime.FileFilter{
				{
					DisplayName: "文本文件 (*.txt)",
					Pattern:     "*.txt",
				},
				{
					DisplayName: "所有文件 (*.*)",
					Pattern:     "*.*",
				},
			},
		})

		if err != nil {
			return "", err
		}

		if selectedPath == "" {
			// 用户取消了保存
			return "", nil
		}

		filePath = selectedPath
	} else {
		filePath = path
	}

	// 写入文件
	if err := os.WriteFile(filePath, []byte(content), 0644); err != nil {
		return "", err
	}

	// 提取标题
	title := filepath.Base(filePath)
	lines := splitLines(content)
	if len(lines) > 0 && lines[0] != "" {
		title = lines[0]
		if len(title) > 50 {
			title = title[:50] + "..."
		}
	}

	// 添加到最近文件
	a.addToRecentFiles(filePath, title)

	return filePath, nil
}

// GetRecentFiles 获取最近文件列表
func (a *App) GetRecentFiles() ([]FileInfo, error) {
	config, err := a.loadConfig()
	if err != nil {
		return []FileInfo{}, nil
	}

	var files []FileInfo
	for _, rf := range config.RecentFiles {
		// 检查文件是否存在
		if _, err := os.Stat(rf.Path); os.IsNotExist(err) {
			continue
		}

		files = append(files, FileInfo{
			Path:    rf.Path,
			Title:   rf.Title,
			Content: "", // 不加载内容，只在用户点击时加载
		})
	}

	return files, nil
}

// LoadFileContent 加载文件内容
func (a *App) LoadFileContent(path string) (*FileInfo, error) {
	content, err := os.ReadFile(path)
	if err != nil {
		return nil, err
	}

	// 提取标题
	contentStr := string(content)
	title := filepath.Base(path)
	lines := splitLines(contentStr)
	if len(lines) > 0 && lines[0] != "" {
		title = lines[0]
		if len(title) > 50 {
			title = title[:50] + "..."
		}
	}

	return &FileInfo{
		Path:    path,
		Title:   title,
		Content: contentStr,
	}, nil
}

// 辅助函数

// splitLines 分割行
func splitLines(s string) []string {
	var lines []string
	start := 0
	for i, r := range s {
		if r == '\n' {
			lines = append(lines, s[start:i])
			start = i + 1
		}
	}
	if start < len(s) {
		lines = append(lines, s[start:])
	}
	return lines
}

// sanitizeFilename 清理文件名（移除非法字符）
func sanitizeFilename(name string) string {
	// 移除路径分隔符和其他非法字符
	invalidChars := []rune{'/', '\\', ':', '*', '?', '"', '<', '>', '|'}
	result := []rune(name)

	for i, r := range result {
		for _, invalid := range invalidChars {
			if r == invalid {
				result[i] = '_'
				break
			}
		}
	}

	// 限制长度
	if len(result) > 50 {
		result = result[:50]
	}

	return string(result)
}

// GetConfig 获取配置（暴露给前端）
func (a *App) GetConfig() (*Config, error) {
	config, err := a.loadConfig()
	if err != nil {
		return &Config{
			RecentFiles: []RecentFile{},
			Theme:       "light",
			EditorWidth: "medium",
		}, nil
	}
	// 设置默认值
	if config.Theme == "" {
		config.Theme = "light"
	}
	if config.EditorWidth == "" {
		config.EditorWidth = "medium"
	}
	return config, nil
}

// SetTheme 设置主题
func (a *App) SetTheme(theme string) error {
	config, err := a.loadConfig()
	if err != nil {
		config = &Config{RecentFiles: []RecentFile{}}
	}
	config.Theme = theme
	return a.saveConfig(config)
}

// SetEditorWidth 设置编辑器宽度
func (a *App) SetEditorWidth(width string) error {
	config, err := a.loadConfig()
	if err != nil {
		config = &Config{RecentFiles: []RecentFile{}}
	}
	config.EditorWidth = width
	return a.saveConfig(config)
}
