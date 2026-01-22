import * as vscode from 'vscode';
import { DaggerComponentScanner, ComponentInfo } from './scanner';

/**
 * 定義跳轉提供者
 * 當使用者在 DaggerXxxComponent 上按 F12 時，跳轉到對應的 @Component interface
 */
export class DaggerDefinitionProvider implements vscode.DefinitionProvider {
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
            const daggerClassName = `Dagger${component.name}`;
            this.componentMap.set(daggerClassName, component);
        }
    }

    provideDefinition(
        document: vscode.TextDocument,
        position: vscode.Position,
        token: vscode.CancellationToken
    ): vscode.ProviderResult<vscode.Definition | vscode.LocationLink[]> {
        const wordRange = document.getWordRangeAtPosition(position, /\bDagger\w+/);
        if (!wordRange) {
            return null;
        }

        const word = document.getText(wordRange);
        const component = this.componentMap.get(word);

        if (!component) {
            return null;
        }

        // 讀取 Component 檔案，找到 interface 定義的位置
        try {
            const fs = require('fs');
            const content = fs.readFileSync(component.filePath, 'utf-8');
            const lines = content.split('\n');

            // 尋找 interface 定義行
            for (let i = 0; i < lines.length; i++) {
                const line = lines[i];
                const interfaceMatch = line.match(/public\s+interface\s+(\w+)/);
                if (interfaceMatch && interfaceMatch[1] === component.name) {
                    const uri = vscode.Uri.file(component.filePath);
                    const startPos = new vscode.Position(i, line.indexOf(component.name));
                    const endPos = new vscode.Position(i, line.length);
                    const range = new vscode.Range(startPos, endPos);

                    return new vscode.Location(uri, range);
                }
            }

            // 如果找不到精確位置，至少返回檔案開頭
            const uri = vscode.Uri.file(component.filePath);
            return new vscode.Location(uri, new vscode.Position(0, 0));
        } catch (error) {
            console.error(`Error reading component file: ${error}`);
            return null;
        }
    }
}
