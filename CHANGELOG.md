# 更新日誌

## [2.3.0] - 2026-01-22

### 🐛 重要修復

- **修復 Component 方法參數遺失問題**：現在正確捕捉和生成方法參數，支援 Member Injection
- **修復 settings.json 解析風險**：使用 VS Code Configuration API 取代直接 JSON 解析，支援 JSONC 格式
- **改進 Regex 解析**：支援跨行方法宣告和參數中的 Annotation

### ✨ 新功能

- **支援 @Component.Factory**：自動檢測並生成 Factory 方法
- **支援 dependencies 屬性**：解析並生成 Component 依賴的 setter 方法
- **存根檔案清理機制**：自動清理不再對應任何 Component 的舊存根檔案
- **改進 create() 方法邏輯**：根據是否有 Factory 標記為 @Deprecated

### 🔧 改進

- 改進方法參數解析，支援 Annotation 和複雜類型
- 改進 Builder 生成，包含 dependencies 支援
- 自動清理孤兒存根檔案，保持專案整潔

## [2.2.0] - 2026-01-22

### 🔧 重要改進

- **存根類別實現 Component interface**：存根類別現在實現對應的 Component interface，讓 IDE 能夠正確識別關聯
- **自動配置 Java 源碼路徑**：自動將存根目錄添加到 VS Code 的 Java 源碼路徑配置中
- **改進存根類別結構**：存根類別包含 Component 介面的所有方法實作，提供更好的 IDE 支援
- **錯誤處理改進**：添加更完善的錯誤處理，追蹤生成失敗的 Component

### 🐛 修復

- 修復存根類別與原始 Component 無法建立關聯的問題
- 修復部分 Component 存根類別缺失的問題
- 改進存根生成流程，確保所有 Component 都有對應的存根

## [2.1.0] - 2026-01-22

### ✨ 新功能

- **專案重新載入功能**：當工作區重新載入時，自動強制重新掃描並生成所有存根類別
- **存根驗證功能**：在編譯時自動檢查存根類別是否存在，缺失時顯示警告
- **Component 註冊表**：建立 Component 與存根類別的關聯映射，追蹤所有生成的存根
- **自動驗證機制**：檔案儲存時自動驗證存根類別是否存在

### 🔧 改進

- 改進檔案變更監聽，自動更新 Component 映射
- 添加配置變更監聽，配置變更時自動重新載入
- 優化存根生成流程，支援強制重新生成模式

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
