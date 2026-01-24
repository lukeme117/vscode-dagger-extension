# 發布到 VS Code Marketplace

本文件說明如何將擴充功能發布到 VS Code Marketplace，以及如何設定自動發布流程。

## 📋 前置需求

### 1. Azure DevOps 帳號和 Personal Access Token (PAT)

1. 前往 [Azure DevOps](https://dev.azure.com/)
2. 登入您的 Microsoft 帳號（與 VS Code Marketplace 使用的帳號相同）
3. 點擊右上角的用戶圖示 → **Personal access tokens**
4. 點擊 **+ New Token**
5. 設定：
   - **Name**: `VS Code Marketplace Publishing`
   - **Organization**: 選擇您的組織（或 `All accessible organizations`）
   - **Expiration**: 設定過期時間（建議至少 1 年）
   - **Scopes**: 選擇 **Marketplace** → **Manage**
6. 點擊 **Create**
7. **重要**：複製產生的 token（只會顯示一次！）

### 2. 在 GitHub 儲存庫中設定 Secret

1. 前往您的 GitHub 儲存庫
2. 點擊 **Settings** → **Secrets and variables** → **Actions**
3. 點擊 **New repository secret**
4. 設定：
   - **Name**: `VSCE_PAT`
   - **Secret**: 貼上剛才複製的 Personal Access Token
5. 點擊 **Add secret**

### 3. 確認 package.json 設定

確保 `package.json` 中包含正確的發布者資訊：

```json
{
  "name": "dagger-stub-generator",
  "publisher": "lukeme1107",  // 必須與您的 Marketplace 帳號匹配
  "version": "2.4.0"
}
```

## 🚀 發布方式

### 方式一：自動發布（推薦）

當您在 GitHub 上創建 Release 時，工作流會自動：

1. **打包 VSIX**：自動編譯並打包擴充功能
2. **發布到 Marketplace**：使用 PAT 自動發布到 VS Code Marketplace

**步驟**：
1. 更新 `package.json` 中的版本號（例如：`2.4.0` → `2.5.0`）
2. 提交並推送更改
3. 在 GitHub 上創建 Release：
   - 前往 **Releases** → **Draft a new release**
   - 選擇或創建標籤（例如：`v2.5.0`）
   - 填寫 Release 說明
   - 點擊 **Publish release**
4. GitHub Actions 會自動：
   - 打包 VSIX
   - 上傳到 GitHub Release
   - 發布到 VS Code Marketplace（如果設定了 `VSCE_PAT`）

### 方式二：手動發布

如果不想使用自動發布，可以手動執行：

```bash
# 1. 安裝 vsce
npm install -g @vscode/vsce

# 2. 登入（首次使用）
vsce login lukeme1107

# 3. 打包
vsce package

# 4. 發布
vsce publish
```

## 🔧 工作流說明

### `build-and-package.yml`

- **觸發條件：推送到 main/master 或創建 tag**
- **功能**：
  - 編譯 TypeScript
  - 打包 VSIX
  - 上傳 artifact
  - 創建 GitHub Release（如果版本號改變）
  - **可選**：如果設定了 `VSCE_PAT` 且是 tag 推送，自動發布到 Marketplace

### `publish-to-marketplace.yml`

- **觸發條件：GitHub Release 發布時**
- **功能**：
  - 編譯 TypeScript
  - 打包 VSIX
  - 發布到 VS Code Marketplace
  - 上傳 artifact 作為備份

## ⚙️ 設定選項

### 僅打包，不自動發布

如果您只想打包 VSIX 而不自動發布到 Marketplace：

1. **不要設定 `VSCE_PAT` secret**，或
2. 移除 `publish-to-marketplace.yml` 工作流，或
3. 在 `build-and-package.yml` 中，發布步驟已經設定了 `continue-on-error: true`，如果沒有 PAT 會跳過

### 僅在特定版本發布

修改工作流條件，例如只在正式版本發布：

```yaml
- name: Publish to VS Code Marketplace
  if: |
    startsWith(github.ref, 'refs/tags/v') &&
    !contains(github.ref, '-alpha') &&
    !contains(github.ref, '-beta')
  run: vsce publish -p ${{ secrets.VSCE_PAT }}
```

## 📝 發布檢查清單

發布前請確認：

- [ ] `package.json` 中的版本號已更新
- [ ] `CHANGELOG.md` 已更新
- [ ] `README.md` 和 `README_ZH.md` 已更新
- [ ] 所有更改已提交並推送
- [ ] GitHub Secret `VSCE_PAT` 已設定（自動發布）
- [ ] `package.json` 中的 `publisher` 與 Marketplace 帳號匹配
- [ ] 已測試擴充功能的基本功能

## 🔍 驗證發布

發布後，您可以：

1. 前往 [VS Code Marketplace](https://marketplace.visualstudio.com/)
2. 搜尋您的擴充功能名稱
3. 確認新版本已上線
4. 在 VS Code 中測試安裝和更新

## 🐛 疑難排解

### 問題：發布失敗，提示認證錯誤

**解決方案**：
1. 檢查 `VSCE_PAT` secret 是否正確設定
2. 確認 PAT 的 scope 包含 "Marketplace > Manage"
3. 確認 PAT 尚未過期
4. 重新生成 PAT 並更新 secret

### 問題：發布失敗，提示版本已存在

**解決方案**：
1. 確認 `package.json` 中的版本號已更新
2. 如果版本號已存在，需要更新到新版本號
3. 檢查 Marketplace 上是否已有該版本

### 問題：發布成功但 Marketplace 上看不到

**解決方案**：
1. Marketplace 更新可能需要幾分鐘時間
2. 清除瀏覽器快取後重新整理
3. 檢查擴充功能的審核狀態（首次發布可能需要審核）

## 📚 相關資源

- [VS Code Extension Publishing Guide](https://code.visualstudio.com/api/working-with-extensions/publishing-extension)
- [vsce CLI Documentation](https://github.com/microsoft/vscode-vsce)
- [Azure DevOps Personal Access Tokens](https://docs.microsoft.com/en-us/azure/devops/organizations/accounts/use-personal-access-tokens-to-authenticate)
