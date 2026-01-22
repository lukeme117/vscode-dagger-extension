# Google Dagger Stub Generator - VS Code 擴充功能

[![Version](https://img.shields.io/badge/version-2.3.0-blue.svg)](https://github.com/your-repo/vscode-dagger-extension)
[![License](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE)

## 📋 簡介

這個 VS Code 擴充功能解決了 Google Dagger 依賴注入框架的一個常見問題：**IDE 無法識別自動生成的 `DaggerXXX` 類別**。

當你使用 `DaggerConfigComponent.create()` 時，IDE 會顯示錯誤，因為這個類別在編譯前不存在。這個擴充功能會自動為所有 `@Component` 介面生成存根類別，讓 IDE 能夠正確識別和提供自動完成功能。

**但這只是開始！** 這個擴充功能提供了一套完整的開發者工具，以增強您的 Dagger 開發體驗。

---

## ✨ 功能特色

### 🎯 核心功能

- **🔍 自動掃描**：自動掃描專案中所有標註 `@Component` 和 `@Subcomponent` 的介面
- **🎯 自動生成**：自動生成對應的 `DaggerXXX` 存根類別，完整支援：
  - `create()` 靜態方法
  - `builder()` 靜態方法
  - `Builder` 內部類別
  - 支援參數的 `@Component.Factory` 介面
- **🔄 即時更新**：監聽檔案變更，自動更新存根類別
- **🛡️ 安全機制**：智能區分 Google Dagger 和 Spring Boot 的 `@Component` 註解
- **🌐 國際化**：完整支援英文和繁體中文，支援即時語言切換

### 🧭 導航與程式碼智能

- **📍 跳轉導航**：
  - 點擊 `@Inject` 欄位直接跳轉到提供它的 `@Provides` 或 `@Binds` 方法
  - 導航到 `@Qualifier` 定義和 `@MapKey` 多重綁定集合
  - 透過 CodeLens 連結前往生成的存根類別

- **💡 豐富的懸停資訊**：
  - 滑鼠移到 `@Inject` 變數上可查看：
    - **作用域**（`@Singleton` 或自訂作用域）
    - **來源模組**（哪個模組提供此依賴）
    - **綁定類型**（`@Provides`、`@Binds` 或建構函數注入）
    - **多重綁定**狀態
    - **限定符**值
  - 滑鼠移到 `@Qualifier` 註解上可查看其定義
  - 滑鼠移到 `@MapKey` 註解上可查看多重綁定集合

- **🔍 CodeLens 整合**：
  - 內嵌連結到生成的存根類別
  - 快速導航到 Component 實作

### 🌳 依賴樹視覺化

- **Dagger Explorer**（側邊欄樹狀檢視）：
  - 視覺化專案中所有 Components 和 Subcomponents
  - 展開查看：
    - **Modules**（每個 Component 使用的模組）
    - **Dependencies**（Component 之間的依賴關係）
    - **Provided Types**（Component 提供的所有類型）
    - **Component Methods**（公開 API）
  - 點擊節點可導航到其定義
  - 檔案變更時即時更新

### 🚀 快速建立模板

- **右鍵選單**：
  - 右鍵點擊任何介面 → "建立 Dagger Component"
  - 右鍵點擊任何介面 → "建立 Dagger Subcomponent"
  - 右鍵點擊任何類別 → "建立 Dagger Module"
- **智能模板**：自動生成：
  - 套件宣告
  - Import 語句
  - 註解配置
  - 帶有 TODO 註解的基本結構（支援國際化）

### 🎨 Hilt 支援

- **自動 Hilt 識別**：
  - 識別 `@HiltAndroidApp` 和 `@AndroidEntryPoint` 註解
  - 自動為 Hilt 生成的類別生成存根（例如 `DaggerHiltXXX`）
- **Hilt 感知分析**：理解 Hilt 特定的模式和依賴關係

### 🔧 進階分析

- **Qualifier 與 MapKey 分析**：
  - 提取並顯示限定符值
  - 識別多重綁定集合
  - 提供導航到定義

- **綁定分析**：
  - 分析 `@Provides` 方法
  - 分析 `@Binds` 方法
  - 分析建構函數注入
  - 追蹤綁定來源和作用域

- **錯誤診斷**：
  - 偵測缺失的綁定
  - 建議 `@Provides` / `@Module` 範例
  - 提供有用的錯誤訊息

### 🛠️ 技術卓越

- **穩健的解析**：
  - 使用 `java-parser` 進行準確的 AST 程式碼分析
  - 如果 `java-parser` 不可用，優雅地回退到正則表達式解析
  - 處理複雜的 Java 語法（泛型、註解、多行簽名）

- **效能優化**：
  - 增量更新（僅重新生成變更的 Components）
  - 高效的檔案監聽
  - 智能快取分析結果

---

## 🚀 安裝方式

### 方法一：從 VSIX 套件安裝

1. 從 [Releases](https://github.com/your-repo/vscode-dagger-extension/releases) 下載最新的 `.vsix` 檔案
2. 開啟 VS Code 命令面板（`Ctrl+Shift+P` 或 Mac 上的 `Cmd+Shift+P`）
3. 執行「擴充功能：從 VSIX 安裝...」
4. 選擇下載的 `.vsix` 檔案

### 方法二：從原始碼安裝（開發模式）

1. 複製或下載此儲存庫
2. 開啟終端機，進入擴充功能目錄：
```bash
cd vscode-dagger-extension
```

3. 安裝依賴：
```bash
npm install
```

4. 編譯擴充功能：
```bash
npm run compile
```

5. 在 VS Code 中按 `F5` 啟動擴充功能開發主機

### 方法三：打包並安裝

1. 安裝 `vsce`（VS Code 擴充功能打包工具）：
```bash
npm install -g @vscode/vsce
```

2. 打包擴充功能：
```bash
cd vscode-dagger-extension
npm run package
```

3. 在 VS Code 中安裝生成的 `.vsix` 檔案

---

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

---

## 📖 使用方式

### 自動模式（推薦）

擴充功能啟動後會自動：
1. 掃描專案中所有 `@Component` 和 `@Subcomponent` 介面
2. 生成對應的存根類別
3. 監聽檔案變更並自動更新
4. 提供懸停資訊、導航和樹狀檢視

### 手動命令

使用命令面板（`Ctrl+Shift+P` 或 `Cmd+Shift+P`）存取：

- **Dagger: 生成存根** - 手動觸發存根生成
- **Dagger: 重新載入專案** - 重新載入專案並重新生成所有存根
- **建立 Dagger Component** - 生成新的 Component 模板
- **建立 Dagger Subcomponent** - 生成新的 Subcomponent 模板
- **建立 Dagger Module** - 生成新的 Module 模板
- **重新整理 Dagger Explorer** - 重新整理依賴樹檢視

### 使用 Dagger Explorer

1. 在側邊欄開啟 **Dagger Explorer**（尋找 Dagger 圖示）
2. 瀏覽專案中的所有 Components
3. 展開節點以查看 Modules、Dependencies 和 Provided Types
4. 點擊任何節點以導航到其定義

### 導航功能

- **跳轉到提供者**：
  - 將游標放在 `@Inject` 欄位上
  - 按 `F12`（前往定義）或 `Ctrl+點擊`
  - 直接導航到 `@Provides` 或 `@Binds` 方法

- **懸停資訊**：
  - 滑鼠移到 `@Inject` 欄位上以查看綁定詳細資訊
  - 滑鼠移到 `@Qualifier` 註解上以查看其定義

---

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
- `Factory` 介面（如果存在 `@Component.Factory`）

### 生成存根範例

```java
package arc.ignis.lin;

import dagger.Component;
import javax.inject.Provider;

public final class DaggerConfigComponent implements ConfigComponent {
    private DaggerConfigComponent() {
        throw new UnsupportedOperationException("This is a stub class for IDE support only.");
    }

    public static ConfigComponent create() {
        throw new UnsupportedOperationException("This is a stub class for IDE support only.");
    }

    public static Builder builder() {
        return new Builder();
    }

    public static final class Builder {
        private Builder() {}

        public Builder configModule(ConfigModule configModule) {
            throw new UnsupportedOperationException("This is a stub class for IDE support only.");
        }

        public ConfigComponent build() {
            throw new UnsupportedOperationException("This is a stub class for IDE support only.");
        }
    }

    @Override
    public ConfigService configService() {
        throw new UnsupportedOperationException("This is a stub class for IDE support only.");
    }
}
```

---

## 🔧 工作原理

### 1. 掃描階段
- 解析 Java 檔案，找出所有標註 `@Component` 和 `@Subcomponent` 的介面
- 使用 `java-parser` 進行準確的 AST 解析（帶正則表達式回退）
- 提取套件名稱、類別名稱、方法、模組和依賴關係

### 2. 安全檢查
透過檢查以下內容來確認是否為 Google Dagger Component：
- ✅ 檢查 `import dagger.Component;` 語句
- ✅ 檢查 `import dagger.*;` 萬用字元 import
- ✅ 檢查完全限定名稱 `@dagger.Component`
- ❌ 排除 `org.springframework.stereotype.Component`（Spring Boot）
- ❌ 排除其他非 Google Dagger 的 `@Component` 註解

這確保了即使專案中同時使用 Google Dagger 和 Spring Boot，也能正確識別 Google Dagger Component。

### 3. 分析階段
- 提取 Component 元資料（套件、方法、模組、依賴關係）
- 分析 `@Component.Factory` 介面及其方法簽名
- 識別 Subcomponents 及其父級關係
- 分析綁定（`@Provides`、`@Binds`、建構函數注入）
- 提取限定符和 MapKey

### 4. 生成階段
- 根據分析結果生成對應的存根類別
- 包含所有公開方法和工廠方法
- 保留套件結構
- 添加適當的 imports 和註解

### 5. 監聽階段
- 使用 VS Code 的檔案監聽器監聽檔案變更
- 當 Components 被修改時自動更新存根
- 重新整理懸停資訊和樹狀檢視

---

## 🎨 功能展示

### 懸停資訊

滑鼠移到 `@Inject` 欄位上：

```java
@Inject
MyService service;  // ← 滑鼠移到這裡
```

**顯示**：
- **提供者**：`AppModule` 中的 `@Provides` 方法
- **作用域**：`@Singleton`
- **綁定類型**：`@Provides`
- **模組**：`AppModule`
- **限定符**：`@Named("production")`

### 導航

點擊 `@Inject` 欄位 → 導航到提供者：

```java
@Inject
MyService service;  // ← Ctrl+點擊 或 F12
```

**跳轉到**：
```java
@Module
public class AppModule {
    @Provides
    @Singleton
    MyService provideMyService() {  // ← 到達這裡
        return new MyServiceImpl();
    }
}
```

### Dagger Explorer

視覺化您的依賴圖：

```
📦 Dagger Explorer
├── 📦 AppComponent
│   ├── 📁 Modules (2)
│   │   ├── AppModule
│   │   └── NetworkModule
│   ├── 🔗 Dependencies (1)
│   │   └── DatabaseComponent
│   └── 📋 Provided Types (5)
│       ├── MyService
│       ├── ApiClient
│       └── ...
└── 📦 ActivityComponent
    └── ...
```

---

## ⚠️ 注意事項

- **存根類別僅供 IDE 使用**：生成的存根類別僅供 IDE 識別使用；實際執行時仍需要 Google Dagger 編譯器生成的實作類別
- **UnsupportedOperationException**：存根類別中的方法會拋出 `UnsupportedOperationException`，這是正常且預期的
- **Git Ignore**：建議將 `.dagger-stubs` 目錄加入 `.gitignore`，不要提交到版本控制系統
- **源碼路徑**：確保在 `.vscode/settings.json` 中將 `.dagger-stubs` 加入 Java 專案的源碼路徑：

```json
{
  "java.project.sourcePaths": [
    "src",
    ".dagger-stubs"
  ]
}
```

---

## 🐛 疑難排解

### 問題：存根類別沒有自動生成

**解決方案**：
1. 檢查設定中的 `daggerStubGenerator.enabled` 是否為 `true`
2. 檢查 `daggerStubGenerator.autoGenerate` 是否為 `true`
3. 手動執行「Dagger: 生成存根」命令
4. 檢查輸出面板中的錯誤訊息

### 問題：IDE 仍然顯示錯誤

**解決方案**：
1. 確認存根類別已正確生成在 `.dagger-stubs` 目錄
2. 將 `.dagger-stubs` 目錄加入 Java 專案的源碼路徑（見上方）
3. 重新載入 VS Code 視窗（`Ctrl+Shift+P` → 「開發人員：重新載入視窗」）
4. 如果使用 Java Language Server，可能需要重新啟動它

### 問題：導航無法運作

**解決方案**：
1. 確保 Java 擴充功能已安裝並啟用
2. 檢查源碼檔案是否已正確索引
3. 嘗試重新載入視窗

### 問題：Dagger Explorer 是空的

**解決方案**：
1. 點擊 Dagger Explorer 工具列中的重新整理按鈕
2. 執行「Dagger: 生成存根」命令
3. 確保您的 Components 已正確標註 `dagger.Component` 的 `@Component`

---

## 📝 使用範例

### 使用此擴充功能前

```java
// ❌ IDE 顯示錯誤：「無法解析符號 'DaggerConfigComponent'」
ConfigComponent component = DaggerConfigComponent.create();
ConfigService service = component.configService();
```

### 使用此擴充功能後

```java
// ✅ IDE 識別 DaggerConfigComponent 並提供完整的自動完成！
ConfigComponent component = DaggerConfigComponent.create();
ConfigService service = component.configService();
```

### 使用懸停資訊

```java
@Inject
ConfigService service;  // ← 滑鼠移到這裡查看：由 AppModule 提供，@Singleton
```

### 使用導航

```java
@Inject
ConfigService service;  // ← Ctrl+點擊跳轉到 @Provides 方法
```

---

## 🌐 國際化

此擴充功能支援多種語言：

- **英文**（預設）
- **繁體中文**

語言可以在 VS Code 設定中設定：

```json
{
  "daggerStubGenerator.language": "auto"  // 或 "en" 或 "zh-TW"
}
```

當設定為 `"auto"` 時，擴充功能將使用 VS Code 的當前語言設定。語言變更會立即生效，無需重新載入視窗。

---

## 🤝 貢獻

歡迎貢獻！請隨時提交 Issue 和 Pull Request。

### 開發設定

1. Fork 儲存庫
2. 複製您的 Fork
3. 安裝依賴：`npm install`
4. 進行變更
5. 測試變更：`npm run compile`
6. 提交 Pull Request

---

## 📄 授權

MIT License - 詳見 [LICENSE](LICENSE) 檔案

---

## 🙏 致謝

- 使用 [VS Code Extension API](https://code.visualstudio.com/api) 構建
- 使用 [java-parser](https://github.com/java-parser/java-parser) 進行穩健的 Java 程式碼分析
- 受到 Dagger 社群對更好 IDE 支援需求的啟發

---

## 📚 相關資源

- [Google Dagger 文件](https://dagger.dev/)
- [Dagger GitHub 儲存庫](https://github.com/google/dagger)
- [VS Code Extension API](https://code.visualstudio.com/api)

---

**為 Dagger 社群用心製作 ❤️**
