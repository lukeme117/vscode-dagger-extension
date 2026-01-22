import * as vscode from 'vscode';
import { DaggerComponentScanner, ComponentInfo } from './scanner';
import * as path from 'path';

/**
 * CodeLens 提供者
 * 在 @Component 註解上方顯示「Generated: DaggerXxxComponent」
 */
export class DaggerCodeLensProvider implements vscode.CodeLensProvider {
    private components: ComponentInfo[] = [];
    private scanner: DaggerComponentScanner;
    private componentMap: Map<string, ComponentInfo> = new Map();

    constructor(scanner: DaggerComponentScanner) {
        this.scanner = scanner;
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

    provideCodeLenses(
        document: vscode.TextDocument,
        token: vscode.CancellationToken
    ): vscode.ProviderResult<vscode.CodeLens[]> {
        const codeLenses: vscode.CodeLens[] = [];
        const filePath = document.uri.fsPath;
        const component = this.componentMap.get(filePath);

        if (!component) {
            return codeLenses;
        }

        const text = document.getText();
        const lines = text.split('\n');

        // 尋找 @Component 註解的位置
        for (let i = 0; i < lines.length; i++) {
            const line = lines[i];
            
            // 檢查是否為 @Component 註解（可能是單行或多行）
            if (line.includes('@Component')) {
                // 找到對應的 interface 定義
                let interfaceLine = i;
                for (let j = i; j < Math.min(i + 5, lines.length); j++) {
                    if (lines[j].match(/public\s+interface\s+(\w+)/)) {
                        interfaceLine = j;
                        break;
                    }
                }

                const daggerClassName = `Dagger${component.name}`;
                const range = new vscode.Range(
                    new vscode.Position(i, 0),
                    new vscode.Position(i, line.length)
                );

                const codeLens = new vscode.CodeLens(range, {
                    title: `Generated class: ${daggerClassName}`,
                    command: 'daggerStubGenerator.goToGenerated',
                    arguments: [component]
                });

                codeLenses.push(codeLens);
                break; // 每個檔案只顯示一個 CodeLens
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
