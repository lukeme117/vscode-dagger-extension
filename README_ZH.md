# Google Dagger Stub Generator - VSCode 擴充功能

## 📋 簡介

這個 VSCode 擴充功能解決了 Google Dagger 依賴注入框架的一個常見問題：**IDE 無法識別自動生成的 `DaggerXXX` 類別**。

當你使用 `DaggerConfigComponent.create()` 時，IDE 會顯示錯誤，因為這個類別在編譯前不存在。這個擴充功能會自動為所有 `@Component` 介面生成存根類別，讓 IDE 能夠正確識別和提供自動完成功能。

## ✨ 功能特色

- 🔍 **自動掃描**：自動掃描專案中所有標註 `@Component` 的介面
- 🎯 **自動生成**：自動生成對應的 `DaggerXXX` 存根類別
- 🔄 **即時更新**：監聽檔案變更，自動更新存根類別
- 📝 **完整支援**：支援 Builder 模式、Module 注入等 Google Dagger 特性
- 🛠️ **易於配置**：提供豐富的設定選項

## 🚀 安裝方式

### 方法一：從原始碼安裝（開發模式）

1. 開啟終端機，進入擴充功能目錄：
```bash
cd .vscode-dagger-extension
```

2. 安裝依賴：
```bash
npm install
```

3. 編譯擴充功能：
```bash
npm run compile
```

4. 在 VSCode 中按 `F5` 啟動擴充功能開發主機，或使用命令面板執行「擴充功能：在開發主機中安裝擴充功能」

### 方法二：打包安裝

1. 安裝 `vsce`（VSCode 擴充功能打包工具）：
```bash
npm install -g @vscode/vsce
```

2. 打包擴充功能：
```bash
cd .vscode-dagger-extension
vsce package
```

3. 在 VSCode 中安裝打包好的 `.vsix` 檔案：
   - 開啟命令面板（`Ctrl+Shift+P`）
   - 執行「擴充功能：從 VSIX 安裝...」
   - 選擇生成的 `.vsix` 檔案

## ⚙️ 設定選項

在 VSCode 設定中（`settings.json`）可以配置以下選項：

```json
{
  "daggerStubGenerator.enabled": true,              // 啟用/停用擴充功能
  "daggerStubGenerator.stubDirectory": ".dagger-stubs",  // 存根類別存放目錄
  "daggerStubGenerator.autoGenerate": true,        // 自動生成存根
  "daggerStubGenerator.watchPattern": "**/*Component.java",  // 監聽的檔案模式
  "daggerStubGenerator.language": "auto"           // 擴展語言："auto"（使用 VS Code 語言）、"en" 或 "zh-TW"
}
```

**注意**：`language` 設定支援即時更新。當您變更語言設定時，擴展會自動更新，無需重新載入視窗。
```

## 📖 使用方式

### 自動模式（推薦）

擴充功能啟動後會自動：
1. 掃描專案中所有 `@Component` 介面
2. 生成對應的存根類別
3. 監聽檔案變更並自動更新

### 手動觸發

如果需要手動觸發生成，可以使用命令面板：
1. 按 `Ctrl+Shift+P`（或 `Cmd+Shift+P` on Mac）
2. 輸入「Dagger: Generate Stubs」
3. 執行命令

## 📁 生成的檔案結構

假設你有以下 Component：

```java
package arc.ignis.lin;

@Component(modules = ConfigModule.class)
public interface ConfigComponent {
    ConfigService configService();
}
```

擴充功能會在 `.dagger-stubs/arc/ignis/lin/` 目錄下生成：

```
.dagger-stubs/
└── arc/
    └── ignis/
        └── lin/
            └── DaggerConfigComponent.java
```

生成的存根類別包含：
- `create()` 靜態方法
- `builder()` 靜態方法
- `Builder` 內部類別

## 🔧 工作原理

1. **掃描階段**：解析 Java 檔案，找出所有標註 `@Component` 的介面
2. **安全檢查**：透過檢查 `import` 語句確認使用的是 Google Dagger 的 `dagger.Component`，避免與其他框架（如 Spring Boot）的 `@Component` 衝突
3. **分析階段**：提取 Component 的套件名稱、方法、Module 等資訊
4. **生成階段**：根據分析結果生成對應的存根類別
5. **監聽階段**：監聽檔案變更，自動更新存根

### 🔒 安全機制

掃描器會檢查以下內容來確認是否為 Google Dagger Component：

- ✅ 檢查 `import dagger.Component;` 語句
- ✅ 檢查 `import dagger.*;` 萬用字元 import
- ✅ 檢查完全限定名稱 `@dagger.Component`
- ❌ 排除 `org.springframework.stereotype.Component`（Spring Boot）
- ❌ 排除其他非 Google Dagger 的 `@Component` 註解

這確保了即使專案中同時使用 Google Dagger 和 Spring Boot，也能正確識別 Google Dagger Component。

## ⚠️ 注意事項

- 生成的存根類別僅供 IDE 識別使用，實際執行時仍需要 Google Dagger 編譯器生成的實作類別
- 存根類別中的方法會拋出 `UnsupportedOperationException`，這是正常的
- 建議將 `.dagger-stubs` 目錄加入 `.gitignore`，不要提交到版本控制系統

## 🐛 疑難排解

### 問題：存根類別沒有自動生成

**解決方案**：
1. 檢查設定中的 `daggerStubGenerator.enabled` 是否為 `true`
2. 檢查 `daggerStubGenerator.autoGenerate` 是否為 `true`
3. 手動執行「Dagger: Generate Stubs」命令

### 問題：IDE 仍然顯示錯誤

**解決方案**：
1. 確認存根類別已正確生成在 `.dagger-stubs` 目錄
2. 將 `.dagger-stubs` 目錄加入 Java 專案的源碼路徑
3. 重新載入 VSCode 視窗（`Ctrl+Shift+P` → 「開發人員：重新載入視窗」）

## 📝 範例

使用此擴充功能後，你可以直接使用：

```java
// IDE 現在可以識別 DaggerConfigComponent 了！
ConfigComponent component = DaggerConfigComponent.create();
ConfigService service = component.configService();
```

不再需要等待編譯完成才能使用自動完成功能！

## 🤝 貢獻

歡迎提交 Issue 和 Pull Request！

## 📄 授權

MIT License
