# 更新日誌

## [2.0.0] - 2026-01-22

### ✨ 新功能

- **自動補完 DaggerXxxComponent**：當使用者輸入 "Dagger" 時，自動提供所有 Dagger Component 的補完建議
- **Go to Definition**：在 `DaggerXxxComponent` 上按 F12 可跳轉到對應的 `@Component` interface
- **CodeLens 支援**：在 `@Component` 註解上方顯示「Generated: DaggerXxxComponent」，點擊可跳轉到生成的存根類別
- **Diagnostics 支援**：將 Google Dagger 編譯錯誤轉換為更友好的 VS Code 診斷訊息
- **Binding 分析器**：支援分析 `@Provides`、`@Binds`、`@Inject constructor`，列出 Component 能提供的 binding

### 🔧 改進

- 改進檔案監聽機制，自動刷新補完和定義提供者
- 優化 Component 掃描性能

## [1.1.0] - 2026-01-22

### 🔒 安全性改進

- **重要**：改進 Component 掃描邏輯，現在會檢查 `import` 語句來確認是否為 Google Dagger Component
- 避免與其他框架（如 Spring Boot）的 `@Component` 註解衝突
- 支援多種 import 格式：
  - `import dagger.Component;`
  - `import dagger.*;`
  - `@dagger.Component` (完全限定名稱)
- 明確排除 Spring Boot 的 `@Component` 註解

### 🐛 修復

- 修復了可能誤判 Spring Boot Component 為 Google Dagger Component 的問題

### 📝 文件

- 更新 README.md，說明安全檢查機制

## [1.0.0] - 2026-01-22

### ✨ 初始版本

- 自動掃描 Google Dagger Component
- 自動生成存根類別
- 檔案監聽與自動更新
- VSCode 擴充功能支援
- 獨立腳本支援
