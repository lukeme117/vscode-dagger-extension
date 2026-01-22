import * as vscode from 'vscode';
import * as path from 'path';
import * as fs from 'fs';

/**
 * 檔案監聽器
 * 監聽 Java 檔案變更，自動觸發存根生成
 */
export class FileWatcher {
    private watcher: vscode.FileSystemWatcher;
    private onChangeCallbacks: ((filePath: string) => void)[] = [];

    constructor(
        private workspaceRoot: string,
        private pattern: string
    ) {
        // 建立檔案系統監聽器
        this.watcher = vscode.workspace.createFileSystemWatcher(
            new vscode.RelativePattern(workspaceRoot, pattern)
        );

        // 監聽檔案變更
        this.watcher.onDidChange((uri) => {
            this.notifyChange(uri.fsPath);
        });

        // 監聽檔案建立
        this.watcher.onDidCreate((uri) => {
            this.notifyChange(uri.fsPath);
        });
    }

    /**
     * 註冊檔案變更回呼
     */
    onFileChanged(callback: (filePath: string) => void) {
        this.onChangeCallbacks.push(callback);
    }

    /**
     * 通知所有監聽器
     */
    private notifyChange(filePath: string) {
        // 只處理 Java 檔案
        if (!filePath.endsWith('.java')) {
            return;
        }

        // 跳過存根目錄
        if (filePath.includes('.dagger-stubs')) {
            return;
        }

        for (const callback of this.onChangeCallbacks) {
            callback(filePath);
        }
    }

    /**
     * 釋放資源
     */
    dispose() {
        this.watcher.dispose();
    }
}
