import * as vscode from 'vscode';
import * as path from 'path';

/**
 * Java 源碼路徑管理器
 * 確保存根目錄被添加到 Java 專案的源碼路徑中
 * 使用 VS Code Configuration API 來避免 JSONC 解析問題
 */
export class JavaSourcePathManager {
    private workspaceRoot: string;
    private stubDirectory: string;

    constructor(workspaceRoot: string, stubDirectory: string) {
        this.workspaceRoot = workspaceRoot;
        this.stubDirectory = stubDirectory;
    }

    /**
     * 確保存根目錄在 Java 源碼路徑中
     * 使用 VS Code Configuration API 來更新設定
     */
    async ensureStubDirectoryInSourcePath(): Promise<void> {
        const stubDirRelative = path.relative(this.workspaceRoot, this.stubDirectory);
        
        try {
            // 使用 VS Code Configuration API，自動處理 JSONC 格式
            const config = vscode.workspace.getConfiguration('java.project');
            const currentPaths = config.get<string[]>('sourcePaths') || [];

            if (!currentPaths.includes(stubDirRelative)) {
                // 更新 Workspace 級別的設定
                await config.update(
                    'sourcePaths',
                    [...currentPaths, stubDirRelative],
                    vscode.ConfigurationTarget.Workspace
                );
                console.log(`已將存根目錄添加到 Java 源碼路徑: ${stubDirRelative}`);
            }
        } catch (error) {
            console.error('更新 Java 源碼路徑失敗:', error);
            // 如果更新失敗，顯示提示訊息
            this.showConfigurationHint();
        }
    }

    /**
     * 創建或更新 .classpath 檔案（Eclipse 專案）
     * 注意：Eclipse 專案需要手動配置，這裡只提供提示
     */
    async updateClasspathIfNeeded(): Promise<void> {
        // Eclipse 專案的 .classpath 需要手動配置
        // 這裡只提供提示訊息
        console.log('Eclipse 專案需要手動將存根目錄添加到源碼路徑');
    }

    /**
     * 顯示配置提示
     */
    showConfigurationHint(): void {
        const stubDirRelative = path.relative(this.workspaceRoot, this.stubDirectory);
        
        vscode.window.showInformationMessage(
            `存根目錄已生成: ${stubDirRelative}`,
            '查看配置說明'
        ).then(selection => {
            if (selection === '查看配置說明') {
                const message = `請確保存根目錄已添加到 Java 專案的源碼路徑中：

1. 在 .vscode/settings.json 中添加：
   "java.project.sourcePaths": ["${stubDirRelative}"]

2. 或手動將 ${stubDirRelative} 添加到 Java 專案的源碼路徑

3. 重新載入 VS Code 視窗以應用變更`;
                
                vscode.window.showInformationMessage(message);
            }
        });
    }
}
