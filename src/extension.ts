import * as vscode from 'vscode';
import * as path from 'path';
import * as fs from 'fs';
import { DaggerComponentScanner } from './scanner';
import { StubGenerator } from './stubGenerator';
import { FileWatcher } from './fileWatcher';
import { DaggerCompletionProvider } from './completionProvider';
import { DaggerDefinitionProvider } from './definitionProvider';
import { DaggerCodeLensProvider } from './codeLensProvider';
import { DaggerDiagnosticsProvider } from './diagnosticsProvider';
import { BindingAnalyzer } from './bindingAnalyzer';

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
    const bindingAnalyzer = new BindingAnalyzer(workspaceRoot);

    // 註冊新的功能提供者
    const completionProvider = new DaggerCompletionProvider(scanner);
    const definitionProvider = new DaggerDefinitionProvider(scanner);
    const codeLensProvider = new DaggerCodeLensProvider(scanner);
    const diagnosticsProvider = new DaggerDiagnosticsProvider(workspaceRoot);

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

    // 註冊 Go to Generated 命令（用於 CodeLens）
    const goToGeneratedCommand = vscode.commands.registerCommand(
        'daggerStubGenerator.goToGenerated',
        async (component: any) => {
            const stubClassName = `Dagger${component.name}`;
            const stubPath = path.join(
                stubDirectory,
                ...component.packageName.split('.'),
                `${stubClassName}.java`
            );

            if (fs.existsSync(stubPath)) {
                const uri = vscode.Uri.file(stubPath);
                const document = await vscode.workspace.openTextDocument(uri);
                await vscode.window.showTextDocument(document);
            } else {
                vscode.window.showWarningMessage(`存根類別尚未生成: ${stubPath}`);
            }
        }
    );

    // 註冊語言功能提供者
    const completionDisposable = vscode.languages.registerCompletionItemProvider(
        { scheme: 'file', language: 'java' },
        completionProvider,
        'D', 'a', 'g', 'g', 'e', 'r'
    );

    const definitionDisposable = vscode.languages.registerDefinitionProvider(
        { scheme: 'file', language: 'java' },
        definitionProvider
    );

    const codeLensDisposable = vscode.languages.registerCodeLensProvider(
        { scheme: 'file', language: 'java' },
        codeLensProvider
    );

    // 監聽檔案變更時自動更新並刷新提供者
    watcher.onFileChanged(async (filePath) => {
        if (config.get<boolean>('autoGenerate', true)) {
            const components = await scanner.scanFile(filePath);
            for (const component of components) {
                await generator.generateStub(component);
            }
            // 刷新提供者
            await completionProvider.refreshComponents();
            await definitionProvider.refreshComponents();
            await codeLensProvider.refreshComponents();
        }
    });

    // 啟動時自動生成一次
    if (config.get<boolean>('autoGenerate', true)) {
        generateAllStubs().then(() => {
            // 生成完成後刷新提供者
            completionProvider.refreshComponents();
            definitionProvider.refreshComponents();
            codeLensProvider.refreshComponents();
        });
    }

    // 註冊所有訂閱
    context.subscriptions.push(
        generateCommand,
        goToGeneratedCommand,
        watcher,
        completionDisposable,
        definitionDisposable,
        codeLensDisposable,
        diagnosticsProvider.getDiagnosticCollection()
    );
}

export function deactivate() {
    console.log('Dagger Stub Generator 擴充功能已停用');
}
