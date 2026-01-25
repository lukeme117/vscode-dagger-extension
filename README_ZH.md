# Google Dagger Stub Generator - VS Code 擴充功能

[![Version](https://img.shields.io/badge/version-2.4.6-blue.svg)](https://github.com/lukeme117/vscode-dagger-extension)
[![License](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE)

## 📋 簡介

這個 VS Code 擴充功能解決了 Google Dagger 依賴注入框架的一個常見問題：**IDE 無法識別自動生成的 `DaggerXXX` 類別**。

當你使用 `DaggerConfigComponent.create()` 時，IDE 會顯示錯誤，因為這個類別在編譯前不存在。這個擴充功能會自動為所有 `@Component` 介面生成存根類別，讓 IDE 能夠正確識別和提供自動完成功能。

**但這只是開始！** 這個擴充功能提供了一套完整的開發者工具，以增強您的 Dagger 開發體驗，包括進階錯誤診斷、互動式依賴關係圖和智能程式碼導航。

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
- **📝 程式碼片段**：快速模板，包含雙語教學註解，涵蓋 Module、Component、Subcomponent、@Provides 和 @Binds
- **🔧 建置工具自動配置**：自動偵測 Gradle/Maven 並配置 VS Code 設定中的生成源碼路徑
- **✍️ 拼寫檢查**：CSpell 整合，包含自訂 Dagger 字典，避免誤報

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
    - **Modules**（每個 Component 使用的模組，包含綁定方法名稱）
    - **Dependencies**（Component 之間的依賴關係）
    - **Provided Types**（Component 提供的所有類型）
    - **Component Methods**（公開 API）
  - **搜尋與篩選**：
    - 依類型名稱、模組名稱或作用域搜尋
    - 依作用域篩選（Singleton、無作用域等）
    - 篩選僅顯示 Hilt 元件
    - 篩選僅顯示有問題的元件
  - **豐富的節點資訊**：
    - 在元件節點上顯示提供的類型數量和作用域
    - 以特殊圖示標示 Hilt 元件
    - 高亮顯示有缺失綁定或其他問題的元件
  - 點擊節點可導航到其定義
  - 檔案變更時即時更新
  - 可折疊群組，更好的組織結構

- **互動式依賴關係圖**（編輯器 Webview 面板）：
  - 使用 **Mermaid.js** 視覺化完整的依賴關係，呈現專業圖表
  - **多種佈局選項**：上至下、左至右等，提供最佳檢視體驗
  - **匯出功能**：將圖表儲存為 Markdown 或 PNG 圖片，用於文檔
  - **節點類型**：Components、Modules、Bindings 和 Types
  - **邊緣類型**：Component-Module、Component-Dependency、Module-Binding、Binding-Dependency
  - **互動功能**：
    - 平移和縮放進行導航
    - 依類型搜尋和篩選節點
    - 篩選基本型別，獲得更清晰的檢視
    - 點擊節點跳轉到原始碼
    - 重新整理以更新圖表資料
  - 從 Dagger Explorer 工具列或命令面板開啟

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

- **進階錯誤診斷與快速修復**：
  - **錯誤檢測**：
    - 缺失綁定（包含 @BindsInstance 和 @Inject 建構函數檢查）
    - 重複綁定（排除 Multibindings）
    - 作用域不相容（Component 作用域 vs. Binding 作用域）
    - Component 之間的循環依賴
  - **智能過濾**：
    - 忽略 Members Injection 方法（void 返回類型）
    - 忽略 Subcomponent Factory 方法
    - 忽略 Builder/Factory（Component 自身的部分）
    - 掃描 stub 目錄以避免誤報
  - **Quick Fix 操作**：
    - **建立 @Provides 方法**：一鍵生成 @Provides 方法
    - **建立 @Binds 方法**：一鍵生成 @Binds 方法
    - **建立新 Module**：生成包含綁定的新 Module 類別
    - **移除重複綁定**：刪除重複的綁定方法
    - **移除不相容的作用域**：移除導致衝突的作用域註解
    - **將 Subcomponent 加入 Module**：自動將 Subcomponent 加入 Module 的 subcomponents 參數
  - **視覺指示器**：錯誤和警告顯示在 VS Code Problems 面板中
  - **上下文感知**：根據錯誤類型提供適當的修復選項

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

### 方法一：從 VS Code 擴充功能市集安裝（推薦）

1. 開啟 VS Code
2. 前往擴充功能檢視（`Ctrl+Shift+X` 或 Mac 上的 `Cmd+Shift+X`）
3. 搜尋 "Google Dagger Stub Generator" 或 "Dagger Stub Generator"
4. 點擊「安裝」

### 方法二：從 VSIX 套件安裝

1. 從 [Releases](https://github.com/lukeme117/vscode-dagger-extension/releases) 下載最新的 `.vsix` 檔案
2. 開啟 VS Code 命令面板（`Ctrl+Shift+P` 或 Mac 上的 `Cmd+Shift+P`）
3. 執行「擴充功能：從 VSIX 安裝...」
4. 選擇下載的 `.vsix` 檔案

### 方法三：從原始碼安裝（開發模式）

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

### 方法四：打包並安裝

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
1. **偵測建置工具**（Gradle/Maven）並配置生成源碼路徑
2. 掃描專案中所有 `@Component` 和 `@Subcomponent` 介面
3. 生成對應的存根類別
4. 監聽檔案變更並自動更新
5. 提供懸停資訊、導航和樹狀檢視

### 建置工具自動配置

擴充功能會自動偵測專案的建置工具（Gradle 或 Maven）並配置 VS Code Java 專案設定中的生成源碼路徑：

- **Gradle**：偵測 `build.gradle` 或 `build.gradle.kts` 並配置：
  - `build/generated/sources/annotationProcessor/java/main`
  - 從建置配置中解析的自訂 sourceSets
- **Maven**：偵測 `pom.xml` 並配置：
  - `target/generated-sources/annotations`
  - 從建置配置中解析的自訂源碼路徑

當配置更新時，您會收到通知，並可選擇重新載入視窗。

### 手動命令

使用命令面板（`Ctrl+Shift+P` 或 `Cmd+Shift+P`）存取：

- **Dagger: 生成存根** - 手動觸發存根生成
- **Dagger: 重新載入專案** - 重新載入專案並重新生成所有存根
- **建立 Dagger Component** - 生成新的 Component 模板
- **建立 Dagger Subcomponent** - 生成新的 Subcomponent 模板
- **建立 Dagger Module** - 生成新的 Module 模板
- **Dagger: 開啟依賴關係圖** - 在編輯器中開啟互動式依賴關係圖
- **Dagger: 重新整理依賴關係圖** - 重新整理依賴關係圖
- **Dagger: 重新整理選項** - 下拉選單以重新整理樹狀圖或關係圖
- **Dagger: 篩選選項** - 篩選設定下拉選單（僅 Hilt、僅問題）
- **Dagger: 在樹狀圖中搜尋** - 搜尋元件、模組或類型
- **Dagger: 依作用域篩選** - 依作用域篩選元件
- **Dagger: 清除篩選** - 清除所有活動的篩選

### 使用程式碼片段

在 Java 檔案中輸入以下前綴，快速生成 Dagger 樣板程式碼：

- **`dagger-module`** - 生成完整的 Module，包含 @Provides 方法
- **`dagger-component`** - 生成完整的 Component 介面
- **`dagger-subcomponent`** - 生成包含 Builder 的 Subcomponent
- **`dagger-provides`** - 生成單一 @Provides 方法
- **`dagger-binds`** - 生成單一 @Binds 方法

所有片段都包含雙語（英文/中文）註解，解釋 Dagger 概念。

### 使用 Dagger Explorer

1. 在側邊欄開啟 **Dagger Explorer**（尋找 Dagger 圖示）
2. 瀏覽專案中的所有 Components
3. 展開節點以查看 Modules、Dependencies 和 Provided Types
4. 點擊任何節點以導航到其定義
5. 使用工具列按鈕：
   - **重新整理選項**（下拉選單）：重新整理樹狀圖或關係圖
   - **開啟關係圖**：開啟互動式依賴關係圖
   - **搜尋**：搜尋特定的元件或類型
   - **依作用域篩選**：依作用域篩選元件
   - **篩選選項**（下拉選單）：切換僅 Hilt 或僅問題篩選
   - **清除篩選**：移除所有活動的篩選

### 使用互動式依賴關係圖

1. 從 Dagger Explorer 工具列或命令面板開啟關係圖
2. 關係圖會在編輯器區域以 webview 面板開啟
3. **導航**：
   - 平移：點擊並拖曳
   - 縮放：滑鼠滾輪或手勢縮放
4. **搜尋**：使用搜尋框尋找特定節點
5. **篩選**：切換節點類型篩選（Components、Modules、Bindings、Types）
6. **跳轉到程式碼**：點擊任何節點以導航到其原始碼
7. **重新整理**：點擊重新整理按鈕以更新最新變更

### 使用 Quick Fix

當您在 Problems 面板中看到錯誤時：

1. 點擊燈泡圖示（💡）或按 `Ctrl+.`（Windows/Linux）/ `Cmd+.`（Mac）
2. 從可用的 Quick Fix 選項中選擇：
   - **建立 @Provides 方法**：在當前檔案中新增 @Provides 方法
   - **建立 @Binds 方法**：在當前檔案中新增 @Binds 方法
   - **建立新 Module**：建立包含綁定的新 Module 檔案
   - **移除重複**：刪除重複的綁定方法
   - **移除作用域**：移除不相容的作用域註解
   - **將 Subcomponent 加入 Module**：將 Subcomponent 加入 Module 的 subcomponents 參數
3. 程式碼會自動插入或修改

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

### 錯誤診斷與 Quick Fix

**缺失綁定檢測**：
- 檢測 Component 需要但無法提供的類型
- 檢查 @Inject 建構函數、@BindsInstance 和現有綁定
- 提供上下文感知的 Quick Fix 選項

**重複綁定檢測**：
- 識別同一類型被多次綁定的情況（排除 Multibindings）
- 提供移除重複綁定的選項

**作用域不相容檢測**：
- 當綁定的作用域與其 Component 的作用域不相容時發出警告
- 提供移除不相容作用域註解的選項

**循環依賴檢測**：
- 檢測 Components 之間的循環依賴
- 顯示依賴循環路徑

### 互動式依賴關係圖

視覺化您完整的 Dagger 依賴結構：
- 查看所有 Components、Modules、Bindings 及其關係
- 透過平移和縮放進行導航
- 搜尋和篩選以尋找特定項目
- 點擊節點直接跳轉到原始碼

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

以豐富的資訊視覺化您的依賴圖：

```
📦 Dagger Explorer
├── 📦 AppComponent (@Singleton) [5 types] [Hilt] ⚠️
│   ├── 📁 Modules (2)
│   │   ├── AppModule
│   │   │   ├── MyService provideMyService() (@Singleton)
│   │   │   └── ApiClient provideApiClient() (@Singleton)
│   │   └── NetworkModule
│   │       └── Retrofit provideRetrofit() (@Singleton)
│   ├── 🔗 Dependencies (1)
│   │   └── DatabaseComponent
│   └── 📋 Provided Types (5)
│       ├── MyService
│       ├── ApiClient
│       └── ...
└── 📦 ActivityComponent [3 types]
    └── ...
```

**圖例**：
- `[@Singleton]` - Component 作用域
- `[5 types]` - 提供的類型數量
- `[Hilt]` - Hilt 元件指示器
- `⚠️` - 元件有問題（例如：缺失綁定）

### 互動式依賴關係圖

依賴關係圖提供您 Dagger 依賴結構的視覺表示：

- **節點**：依類型顏色編碼（Components、Modules、Bindings、Types）
- **邊緣**：顯示關係（使用、提供、依賴於）
- **佈局**：自動力導向佈局，便於導航
- **互動性**：點擊節點跳轉到程式碼，搜尋和篩選特定項目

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
4. 檢查是否有活動的篩選（嘗試「清除篩選」命令）

### 問題：Quick Fix 沒有出現

**解決方案**：
1. 確保錯誤來自 Dagger 擴充功能（檢查 Problems 面板中的來源）
2. 確認檔案已儲存
3. 嘗試重新載入視窗
4. 檢查設定中擴充功能是否已啟用

### 問題：依賴關係圖是空的或沒有更新

**解決方案**：
1. 點擊關係圖面板中的重新整理按鈕
2. 執行「Dagger: 生成存根」以確保元件已掃描
3. 檢查 Components 是否已定義 Modules 或 Dependencies
4. 嘗試關閉並重新開啟關係圖面板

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

### 使用 Quick Fix

當您看到缺失綁定錯誤時：

```java
@Component(modules = AppModule.class)
public interface AppComponent {
    UserService userService();  // ← 錯誤：缺失綁定
}
```

**Quick Fix 選項**：
1. **建立 @Provides 方法** → 新增到 AppModule：
   ```java
   @Provides
   UserService provideUserService() {
       // TODO: 實作提供邏輯
       return new UserService();
   }
   ```

2. **建立新 Module** → 建立包含綁定的 UserServiceModule

3. **建立 @Binds 方法** → 新增抽象 @Binds 方法（如果使用介面）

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
