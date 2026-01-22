# 🚀 快速開始指南

## 立即使用（無需安裝 VSCode 擴充功能）

如果你只是想快速生成存根類別，可以使用提供的 Node.js 腳本：

```bash
# 在專案根目錄執行
node .vscode-dagger-extension/scripts/generate-stubs.js
```

這會自動：
1. 掃描專案中所有 `@Component` 介面
2. 在 `.dagger-stubs` 目錄生成對應的存根類別

## 驗證存根是否生效

1. 確認存根檔案已生成：
   ```
   .dagger-stubs/arc/ignis/lin/DaggerConfigComponent.java
   ```

2. 在 `App.java` 中，`DaggerConfigComponent.create()` 應該不再顯示錯誤

3. 如果仍有錯誤，請確認：
   - VSCode 的 Java 擴充功能已安裝
   - `.vscode/settings.json` 中已將 `.dagger-stubs` 加入源碼路徑
   - 重新載入 VSCode 視窗

## 安裝 VSCode 擴充功能（可選）

如果你想使用完整的 VSCode 擴充功能（自動監聽、自動更新等）：

### 開發模式安裝

1. 進入擴充功能目錄：
```bash
cd .vscode-dagger-extension
```

2. 安裝依賴：
```bash
npm install
```

3. 編譯：
```bash
npm run compile
```

4. 在 VSCode 中：
   - 按 `F5` 啟動擴充功能開發主機
   - 或使用命令面板執行「擴充功能：在開發主機中安裝擴充功能」

### 打包安裝

1. 安裝打包工具：
```bash
npm install -g @vscode/vsce
```

2. 打包：
```bash
cd .vscode-dagger-extension
vsce package
```

3. 安裝生成的 `.vsix` 檔案

## 自動化腳本

你也可以在 `package.json` 或 `build.gradle` 中加入自動生成存根的任務：

### Gradle 任務範例

在 `app/build.gradle` 中加入：

```gradle
task generateDaggerStubs(type: Exec) {
    description = '生成 Dagger 存根類別'
    commandLine 'node', '../.vscode-dagger-extension/scripts/generate-stubs.js', projectDir.parent
}

compileJava.dependsOn generateDaggerStubs
```

這樣每次編譯前都會自動生成存根。

## 疑難排解

### 問題：IDE 仍然顯示錯誤

**解決方案**：
1. 確認存根檔案存在於 `.dagger-stubs` 目錄
2. 檢查 `.vscode/settings.json` 設定
3. 重新載入 VSCode 視窗（`Ctrl+Shift+P` → 「開發人員：重新載入視窗」）
4. 如果使用 Java Language Server，可能需要重新啟動它

### 問題：存根類別格式不正確

**解決方案**：
- 存根類別中的方法會拋出 `UnsupportedOperationException`，這是正常的
- 存根僅供 IDE 識別使用，實際執行時會使用 Dagger 編譯器生成的類別

## 下一步

- 閱讀完整的 [README.md](README.md) 了解所有功能
- 自訂設定選項以符合你的專案需求
- 提交 Issue 或 Pull Request 來改進這個工具
