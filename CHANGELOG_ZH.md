# 更新日誌

## [2.4.6] - 2026-01-24

### ✨ 新功能

- **建置工具自動配置**：
  - 自動偵測 Gradle（Groovy/Kotlin DSL）和 Maven 建置工具
  - 自動配置 VS Code Java 專案設定中的生成源碼路徑
  - 支援自訂 sourceSets 和建置配置
  - 智能解析註解處理器輸出路徑
  - 配置更新時顯示友善的通知訊息

- **CSpell 拼寫檢查整合**：
  - 新增 Dagger 專用術語的拼寫檢查支援
  - 自訂字典，包含 Dagger 註解和概念
  - 避免 Dagger 程式碼中的拼寫檢查誤報

- **專案環境偵測**：
  - 增強的專案環境分析
  - 更好地支援不同的建置工具配置
  - 改進生成源碼路徑偵測

### 🔧 改進

- **Java 解析器包裝器**：
  - AST 解析能力大幅增強
  - 更好地處理複雜的 Java 語法
  - 改進錯誤恢復和回退機制
  - 更穩健的註解提取

- **綁定分析器**：
  - 重大重構，提升可維護性
  - 改進綁定檢測準確性
  - 增強模組解析邏輯
  - 更好地處理邊緣情況

- **程式碼品質**：
  - 改進空值安全檢查
  - 整個程式碼庫中更好的錯誤處理
  - 增強類型守衛和驗證
  - 程式碼清理和優化

### 🐛 修復

- 修復註解解析中的空指標異常
- 改進缺失註解名稱的處理
- 增強錯誤訊息以便更好地除錯
- 修復模組解析中的邊緣情況

---

## [2.4.5] - 2026-01-24

### ✨ 新功能

- **程式碼片段（Code Snippets）**：
  - 新增完整的 Dagger 程式碼片段，包含雙語（英文/中文）註解
  - 片段包括：Module、Component、Subcomponent、@Provides 方法、@Binds 方法
  - 快速模板，帶有教學性的內嵌註解，解釋 Dagger 概念
  - 使用 `dagger-` 前綴自動完成

- **增強的依賴關係圖（Mermaid 整合）**：
  - 遷移至 Mermaid.js 以獲得更好的圖表視覺化
  - 支援多種佈局方向（上至下、左至右等）
  - 匯出圖表為 Markdown 或 PNG 圖片
  - 更好的效能和渲染品質
  - 改進的深色主題整合

- **進階篩選選項**：
  - 在依賴關係圖中篩選基本型別
  - 多種佈局選項，提供更好的視覺化
  - 增強的搜尋和篩選功能

### 🔧 改進

- **圖表視覺化**：
  - 改進節點樣式，更好的顏色編碼
  - 增強邊緣標籤和關係
  - 更好地處理複雜的依賴鏈
  - 更流暢的平移和縮放互動

- **UI/UX 增強**：
  - 新增工具列控制項，用於切換圖表佈局
  - 匯出功能，用於文檔目的
  - 改進的空白狀態訊息
  - Webview 面板的更好回應式設計

### 🐛 修復

- 修復循環依賴的圖表渲染問題
- 改進元件檢測準確性
- 修復程式碼片段啟動問題
- 增強圖表生成中的錯誤處理

---

## [2.4.0] - 2026-01-24

### ✨ 新功能

- **進階錯誤診斷與快速修復**：
  - 檢測重複綁定、作用域不相容、循環依賴、缺失綁定等錯誤
  - 提供 Quick Fix 功能：一鍵創建缺失的 @Provides/@Binds 方法或新 Module
  - 支援 Subcomponent Builder 檢測與快速修復（自動將 Subcomponent 添加到 Module）
  - 支援 @BindsInstance 檢測，避免誤報

- **互動式依賴關係圖**：
  - 在編輯器區域開啟可縮放的依賴關係圖（Webview Panel）
  - 支援搜尋、過濾節點（Components、Modules、Bindings、Types）
  - 點擊節點可直接跳轉到對應的類別定義
  - 顯示完整的依賴關係鏈

- **增強的 TreeView 功能**：
  - 搜尋與篩選功能（按模組、類型、作用域）
  - 顯示節點的提供型別數量和作用域
  - 標示 Hilt 元件和問題節點（例如缺失綁定）
  - Module 綁定顯示方法名稱
  - 下拉式選單整合篩選和刷新選項

### 🔧 改進

- **診斷準確性提升**：
  - 忽略 void 返回類型（Members Injection 方法）
  - 忽略 Subcomponent Factory 方法
  - 忽略 Builder/Factory（Component 自身的一部分）
  - 不從 Component 方法參數中提取依賴（參數由調用者提供）
  - Multibinding（IntoSet, IntoMap）允許多個綁定
  - 掃描 stub 目錄以避免誤報

- **UI/UX 改進**：
  - 將多個按鈕整合為下拉式選單，節省版面空間
  - 改進 TreeView 節點顯示，包含更多有用資訊

### 🐛 修復

- 修復 TreeView 中點擊 Modules 和 Provided Types 無法展開的問題
- 修復 Module 綁定不顯示方法名稱的問題
- 修復診斷對 stub 目錄的誤報問題

---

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

---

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

---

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

---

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

---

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

---

## [1.0.0] - 2026-01-22

### ✨ 初始版本

- 自動掃描 Google Dagger Component
- 自動生成存根類別
- 檔案監聽與自動更新
- VSCode 擴充功能支援
- 獨立腳本支援
