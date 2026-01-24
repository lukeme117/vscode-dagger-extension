import * as vscode from 'vscode';
import { DaggerComponentScanner, ComponentInfo } from './scanner';
import { BindingAnalyzer } from './bindingAnalyzer';
import * as path from 'path';

/**
 * CodeLens 提供者
 * 1. 在 @Component 註解上方顯示「Generated: DaggerXxxComponent」
 * 2. 在 @Provides / @Binds 方法上方顯示使用次數
 */
export class DaggerCodeLensProvider implements vscode.CodeLensProvider {
    private components: ComponentInfo[] = [];
    private scanner: DaggerComponentScanner;
    private bindingAnalyzer: BindingAnalyzer;
    private componentMap: Map<string, ComponentInfo> = new Map();

    constructor(scanner: DaggerComponentScanner, bindingAnalyzer: BindingAnalyzer) {
        this.scanner = scanner;
        this.bindingAnalyzer = bindingAnalyzer;
        this.refreshComponents();
    }

    /**
     * 刷新 Component 列表並建立映射
     */
    async refreshComponents() {
        this.components = await this.scanner.scan();
        this.componentMap.clear();

        for (const component of this.components) {
            this.componentMap.set(component.filePath, component);
        }
    }

    async provideCodeLenses(
        document: vscode.TextDocument,
        token: vscode.CancellationToken
    ): Promise<vscode.CodeLens[]> {
        const codeLenses: vscode.CodeLens[] = [];
        const filePath = document.uri.fsPath;
        const text = document.getText();
        const lines = text.split('\n');

        // 1. Component CodeLens
        const component = this.componentMap.get(filePath);
        if (component) {
            for (let i = 0; i < lines.length; i++) {
                const line = lines[i];
                if (line.includes('@Component')) {
                    const daggerClassName = `Dagger${component.name}`;
                    const range = new vscode.Range(
                        new vscode.Position(i, 0),
                        new vscode.Position(i, line.length)
                    );

                    codeLenses.push(new vscode.CodeLens(range, {
                        title: `Generated class: ${daggerClassName}`,
                        command: 'daggerStubGenerator.goToGenerated',
                        arguments: [component]
                    }));
                    break;
                }
            }
        }

        // 2. Provides/Binds CodeLens
        for (let i = 0; i < lines.length; i++) {
            const line = lines[i];
            if (line.includes('@Provides') || line.includes('@Binds')) {
                // Find return type
                // Pattern: @Provides [modifiers] ReturnType methodName(...)
                // We need to look ahead for method signature
                for (let j = i; j < Math.min(i + 5, lines.length); j++) {
                    const methodLine = lines[j];
                    const methodMatch = methodLine.match(/(\w+(?:<[^>]+>)?(?:\s*\[\])?)\s+(\w+)\s*\(/);
                    if (methodMatch) {
                        const returnType = methodMatch[1];
                        const range = new vscode.Range(
                            new vscode.Position(i, 0),
                            new vscode.Position(i, line.length)
                        );

                        // Async calculation of usages
                        // Note: To avoid blocking UI, we could return a "Resolving..." lens and resolve it later,
                        // but VS Code resolveCodeLens is for *commands*, not *titles* usually.
                        // However, we can calculate asynchronously here.
                        try {
                            const usages = await this.bindingAnalyzer.findUsages(returnType);
                            const count = usages.length;
                            const title = count === 1 ? '1 usage' : `${count} usages`;

                            codeLenses.push(new vscode.CodeLens(range, {
                                title: title,
                                command: 'daggerStubGenerator.showUsages',
                                arguments: [returnType, usages]
                            }));
                        } catch (e) {
                            console.error(e);
                        }
                        break;
                    }
                }
            }
        }

        return codeLenses;
    }

    resolveCodeLens?(
        codeLens: vscode.CodeLens,
        token: vscode.CancellationToken
    ): vscode.ProviderResult<vscode.CodeLens> {
        return codeLens;
    }
}
