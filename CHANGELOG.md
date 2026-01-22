# 更新日誌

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
