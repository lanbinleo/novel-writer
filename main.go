package main

import (
	"embed"

	"github.com/wailsapp/wails/v2"
	"github.com/wailsapp/wails/v2/pkg/options"
	"github.com/wailsapp/wails/v2/pkg/options/assetserver"
	"github.com/wailsapp/wails/v2/pkg/options/windows"
	"github.com/wailsapp/wails/v2/pkg/runtime"
)

//go:embed all:frontend/dist
var assets embed.FS

//go:embed build/appicon.png
var icon []byte

func main() {
	// Create an instance of the app structure
	app := NewApp()

	// Create application with options
	err := wails.Run(&options.App{
		Title:     "小说写作器",
		Width:     1400,
		Height:    900,
		MinWidth:  800,
		MinHeight: 600,
		AssetServer: &assetserver.Options{
			Assets: assets,
		},
		BackgroundColour:  &options.RGBA{R: 250, G: 248, B: 245, A: 1}, // 浅色主题背景
		Frameless:         true,                                        // 无边框窗口
		StartHidden:       false,
		HideWindowOnClose: true, // 关闭时隐藏而不是退出
		OnStartup:         app.startup,
		OnBeforeClose:     app.beforeClose,
		Bind: []interface{}{
			app,
		},
		Windows: &windows.Options{
			WebviewIsTransparent: false,
			WindowIsTranslucent:  false,
			DisableWindowIcon:    false,
		},
		// 单实例锁定 - 再次启动时显示已有窗口
		SingleInstanceLock: &options.SingleInstanceLock{
			UniqueId: "novel-writer-app-unique-id",
			OnSecondInstanceLaunch: func(secondInstanceData options.SecondInstanceData) {
				runtime.WindowShow(app.ctx)
			},
		},
	})

	if err != nil {
		println("Error:", err.Error())
	}
}
