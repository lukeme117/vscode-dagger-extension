# 📦 發布到 VS Code Marketplace 指南

## 前置準備

### 1. 創建 Azure DevOps 帳號和 Personal Access Token (PAT)

1. 前往 [Azure DevOps](https://dev.azure.com/)
2. 使用您的 Microsoft 帳號登入（如果沒有，請先註冊）
3. 創建一個組織（Organization）
4. 生成 Personal Access Token：
   - 點擊右上角用戶頭像 → **Personal access tokens**
   - 點擊 **+ New Token**
   - 設定：
     - **Name**: `VS Code Extension Publishing`
     - **Organization**: 選擇您的組織
     - **Expiration**: 建議設定 1 年或更長
     - **Scopes**: 選擇 **Custom defined**
     - 勾選 **Marketplace** → **Manage**（完整權限）
   - 點擊 **Create**
   - **重要**：複製並保存 Token（只會顯示一次！）

### 2. 登入 VS Code Marketplace

1. 前往 [VS Code Marketplace Publisher](https://marketplace.visualstudio.com/manage)
2. 使用您的 Microsoft 帳號登入
3. 如果這是第一次發布，系統會要求您接受發布協議

## 發布步驟

### 方法一：使用 vsce publish（推薦）

1. **確保已安裝 vsce**：
   ```bash
   npm install -g @vscode/vsce
   ```

2. **登入 Marketplace**：
   ```bash
   vsce login lukeme117
   ```
   輸入您的 Personal Access Token

3. **發布擴展**：
   ```bash
   npm run package  # 先打包測試
   vsce publish
   ```

4. **發布特定版本**：
   ```bash
   vsce publish 2.3.0
   ```

5. **發布修補版本**（自動遞增版本號）：
   ```bash
   vsce publish patch  # 2.3.0 -> 2.3.1
   vsce publish minor  # 2.3.0 -> 2.4.0
   vsce publish major  # 2.3.0 -> 3.0.0
   ```

### 方法二：手動上傳 VSIX

1. **打包擴展**：
   ```bash
   npm run package
   ```

2. **上傳到 Marketplace**：
   - 前往 [VS Code Marketplace Publisher](https://marketplace.visualstudio.com/manage)
   - 點擊 **+ New extension**
   - 選擇 **Visual Studio Code**
   - 上傳生成的 `.vsix` 文件

## 發布後

1. **等待審核**：
   - 首次發布通常需要幾分鐘到幾小時的審核時間
   - 後續更新通常會更快

2. **檢查發布狀態**：
   - 在 [Publisher Dashboard](https://marketplace.visualstudio.com/manage) 查看狀態
   - 發布成功後，擴展會出現在 Marketplace

3. **分享擴展連結**：
   - 擴展發布後，可以在 VS Code 中搜索安裝
   - 分享連結格式：`https://marketplace.visualstudio.com/items?itemName=lukeme117.dagger-stub-generator`

## 更新擴展

1. **更新版本號**：
   ```bash
   # 在 package.json 中更新 version
   # 或使用 vsce publish patch/minor/major
   ```

2. **更新 CHANGELOG.md**：
   - 記錄新版本的變更內容

3. **發布更新**：
   ```bash
   vsce publish
   ```

## 注意事項

- ⚠️ **Publisher ID 不能更改**：一旦發布，`publisher` 字段就不能更改
- ⚠️ **版本號必須遞增**：每次發布的版本號必須大於之前的版本
- ⚠️ **保留 Personal Access Token**：如果 Token 過期，需要重新生成並登入
- ✅ **測試打包**：發布前務必先運行 `npm run package` 確保沒有錯誤
- ✅ **檢查文件大小**：確保 `.vsix` 文件大小合理（建議 < 50MB）

## 故障排除

### 錯誤：Publisher not found
- 確保已在 [Marketplace Publisher](https://marketplace.visualstudio.com/manage) 創建 Publisher
- 確保 `package.json` 中的 `publisher` 字段與 Marketplace 中的一致

### 錯誤：Invalid Personal Access Token
- 檢查 Token 是否過期
- 確保 Token 有 **Marketplace → Manage** 權限
- 重新生成 Token 並登入

### 錯誤：Version already exists
- 更新 `package.json` 中的版本號
- 或使用 `vsce publish patch/minor/major` 自動遞增

## 相關資源

- [VS Code Extension Publishing Guide](https://code.visualstudio.com/api/working-with-extensions/publishing-extension)
- [vsce Documentation](https://github.com/microsoft/vscode-vsce)
- [Marketplace Publisher Dashboard](https://marketplace.visualstudio.com/manage)
