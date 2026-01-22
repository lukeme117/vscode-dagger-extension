import * as vscode from 'vscode';
import * as path from 'path';
import * as fs from 'fs';
import { DaggerComponentScanner } from './scanner';
import { StubGenerator } from './stubGenerator';
import { FileWatcher } from './fileWatcher';

/**
 * VSCode 擴充功能主入口
 */
export function activate(context: vscode.ExtensionContext) {
    console.log('Dagger Stub Generator 擴充功能已啟動');

    const config = vscode.workspace.getConfiguration('daggerStubGenerator');
    const enabled = config.get<boolean>('enabled', true);
    
    if (!enabled) {
        console.log('Dagger Stub Generator 已停用');
        return;
    }

    const workspaceFolders = vscode.workspace.workspaceFolders;
    if (!workspaceFolders || workspaceFolders.length === 0) {
        vscode.window.showWarningMessage('未找到工作區，無法生成 Dagger 存根');
        return;
    }

    const workspaceRoot = workspaceFolders[0].uri.fsPath;
    const stubDirectory = path.join(workspaceRoot, config.get<string>('stubDirectory', '.dagger-stubs'));
    
    // 確保存根目錄存在
    if (!fs.existsSync(stubDirectory)) {
        fs.mkdirSync(stubDirectory, { recursive: true });
    }

    const scanner = new DaggerComponentScanner(workspaceRoot);
    const generator = new StubGenerator(stubDirectory);
    const watcher = new FileWatcher(workspaceRoot, config.get<string>('watchPattern', '**/*Component.java'));

    /**
     * 掃描並生成所有存根
     */
    async function generateAllStubs() {
        try {
            vscode.window.setStatusBarMessage('正在掃描 Dagger Component...', 2000);
            const components = await scanner.scan();
            
            if (components.length === 0) {
                vscode.window.showInformationMessage('未找到任何 Dagger Component');
                return;
            }

            let generatedCount = 0;
            for (const component of components) {
                const stubPath = await generator.generateStub(component);
                if (stubPath) {
                    generatedCount++;
                }
            }

            vscode.window.showInformationMessage(
                `已為 ${generatedCount} 個 Dagger Component 生成存根類別`
            );
        } catch (error) {
            vscode.window.showErrorMessage(`生成存根時發生錯誤: ${error}`);
        }
    }

    // 註冊命令
    const generateCommand = vscode.commands.registerCommand(
        'daggerStubGenerator.generate',
        generateAllStubs
    );

    // 檔案變更時自動更新
    watcher.onFileChanged(async (filePath) => {
        if (config.get<boolean>('autoGenerate', true)) {
            const components = await scanner.scanFile(filePath);
            for (const component of components) {
                await generator.generateStub(component);
            }
        }
    });

    // 啟動時自動生成一次
    if (config.get<boolean>('autoGenerate', true)) {
        generateAllStubs();
    }

    context.subscriptions.push(generateCommand, watcher);
}

export function deactivate() {
    console.log('Dagger Stub Generator 擴充功能已停用');
}
