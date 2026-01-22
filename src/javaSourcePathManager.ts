import * as vscode from 'vscode';
import * as fs from 'fs';
import * as path from 'path';

/**
 * Java 源碼路徑管理器
 * 確保存根目錄被添加到 Java 專案的源碼路徑中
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
     * 通過創建或更新 .vscode/settings.json
     */
    async ensureStubDirectoryInSourcePath(): Promise<void> {
        const settingsPath = path.join(this.workspaceRoot, '.vscode', 'settings.json');
        const stubDirRelative = path.relative(this.workspaceRoot, this.stubDirectory);

        let settings: any = {};
        if (fs.existsSync(settingsPath)) {
            try {
                const content = fs.readFileSync(settingsPath, 'utf-8');
                settings = JSON.parse(content);
            } catch (error) {
                console.error('讀取 settings.json 失敗:', error);
                return;
            }
        }

        // 確保 Java 配置存在
        if (!settings['java.project.sourcePaths']) {
            settings['java.project.sourcePaths'] = [];
        }

        if (!settings['java.project.sourcePaths'].includes(stubDirRelative)) {
            settings['java.project.sourcePaths'].push(stubDirRelative);
        }

        // 確保目錄存在
        const vscodeDir = path.dirname(settingsPath);
        if (!fs.existsSync(vscodeDir)) {
            fs.mkdirSync(vscodeDir, { recursive: true });
        }

        // 寫入設定
        try {
            fs.writeFileSync(
                settingsPath,
                JSON.stringify(settings, null, 2) + '\n',
                'utf-8'
            );
            console.log(`已將存根目錄添加到 Java 源碼路徑: ${stubDirRelative}`);
        } catch (error) {
            console.error('寫入 settings.json 失敗:', error);
        }
    }

    /**
     * 創建或更新 .classpath 檔案（Eclipse 專案）
     */
    async updateClasspathIfNeeded(): Promise<void> {
        const classpathPath = path.join(this.workspaceRoot, '.classpath');
        const stubDirRelative = path.relative(this.workspaceRoot, this.stubDirectory);

        // 如果存在 .classpath，嘗試更新它
        if (fs.existsSync(classpathPath)) {
            try {
                const content = fs.readFileSync(classpathPath, 'utf-8');
                
                // 檢查是否已經包含存根目錄
                if (content.includes(stubDirRelative)) {
                    return;
                }

                // 簡單的 XML 處理（如果需要更複雜的，可以使用 XML 解析器）
                // 這裡只是提供一個基本實現
                console.log('檢測到 .classpath 檔案，建議手動添加存根目錄到源碼路徑');
            } catch (error) {
                console.error('讀取 .classpath 失敗:', error);
            }
        }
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
