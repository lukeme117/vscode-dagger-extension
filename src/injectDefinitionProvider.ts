import * as vscode from 'vscode';
import { BindingAnalyzer, BindingInfo } from './bindingAnalyzer';
import * as fs from 'fs';
import * as path from 'path';

/**
 * @Inject 定義提供者
 * 點擊 @Inject 欄位時，跳轉到提供它的 @Provides / @Binds 方法
 */
export class DaggerInjectDefinitionProvider implements vscode.DefinitionProvider {
    private bindingAnalyzer: BindingAnalyzer;

    constructor(bindingAnalyzer: BindingAnalyzer) {
        this.bindingAnalyzer = bindingAnalyzer;
    }

    async provideDefinition(
        document: vscode.TextDocument,
        position: vscode.Position,
        token: vscode.CancellationToken
    ): Promise<vscode.Definition | vscode.LocationLink[] | null> {
        const wordRange = document.getWordRangeAtPosition(position);
        if (!wordRange) {
            return null;
        }

        const line = document.lineAt(position.line);
        const lineText = line.text;
        const word = document.getText(wordRange);

        // 檢查是否在 @Inject 欄位上
        if (lineText.includes('@Inject')) {
            // 尋找欄位類型
            const typeMatch = lineText.match(/(?:private|public|protected)?\s*(?:final\s+)?(\w+(?:<[^>]+>)?(?:\s*\[\])?)\s+\w+/);
            if (typeMatch) {
                const fieldType = typeMatch[1].trim();
                
                // 如果游標在類型名稱上
                if (word === fieldType || word === this.extractSimpleName(fieldType)) {
                    return await this.findBindingLocation(fieldType, document.uri.fsPath);
                }
            }
        }

        // 檢查是否在欄位名稱上（也要支援跳轉）
        const lines = document.getText().split('\n');
        for (let i = Math.max(0, position.line - 5); i <= Math.min(lines.length - 1, position.line + 5); i++) {
            if (lines[i].includes('@Inject')) {
                // 檢查下一行或幾行內是否有匹配的欄位
                for (let j = i; j < Math.min(i + 5, lines.length); j++) {
                    const fieldMatch = lines[j].match(/(?:private|public|protected)?\s*(?:final\s+)?(\w+(?:<[^>]+>)?(?:\s*\[\])?)\s+(\w+)\s*[;=]/);
                    if (fieldMatch) {
                        const fieldType = fieldMatch[1].trim();
                        const fieldName = fieldMatch[2];
                        
                        // 如果游標在欄位名稱上
                        if (word === fieldName) {
                            return await this.findBindingLocation(fieldType, document.uri.fsPath);
                        }
                    }
                }
            }
        }

        return null;
    }

    /**
     * 尋找 binding 的位置
     */
    private async findBindingLocation(typeName: string, currentFilePath: string): Promise<vscode.Location[] | null> {
        const workspaceRoot = currentFilePath.replace(/[^/\\]*$/, '');
        const binding = await this.bindingAnalyzer.findBindingForType(typeName, workspaceRoot);
        
        if (!binding || !binding.location) {
            return null;
        }

        // 讀取檔案以找到精確位置
        try {
            if (!fs.existsSync(binding.location)) {
                return null;
            }

            const content = fs.readFileSync(binding.location, 'utf-8');
            const lines = content.split('\n');
            
            // 如果是 @Provides 或 @Binds，尋找方法定義
            if (binding.providedBy === 'provides' || binding.providedBy === 'binds') {
                // 從指定行開始尋找方法
                let methodLine = binding.line;
                
                // 向上尋找 @Provides 或 @Binds 註解
                for (let i = Math.max(0, methodLine - 5); i <= methodLine; i++) {
                    if (lines[i].includes('@Provides') || lines[i].includes('@Binds')) {
                        // 向下尋找方法定義
                        for (let j = i; j < Math.min(i + 10, lines.length); j++) {
                            const methodMatch = lines[j].match(/(\w+(?:<[^>]+>)?(?:\s*\[\])?)\s+(\w+)\s*\(/);
                            if (methodMatch && binding.methodName && methodMatch[2] === binding.methodName) {
                                const uri = vscode.Uri.file(binding.location);
                                const startPos = new vscode.Position(j, lines[j].indexOf(methodMatch[2]));
                                const endPos = new vscode.Position(j, lines[j].length);
                                return [new vscode.Location(uri, new vscode.Range(startPos, endPos))];
                            }
                        }
                    }
                }
                
                // 如果找不到精確位置，至少返回行號
                const uri = vscode.Uri.file(binding.location);
                return [new vscode.Location(uri, new vscode.Position(binding.line, 0))];
            } else if (binding.providedBy === 'constructor') {
                // Constructor injection
                const uri = vscode.Uri.file(binding.location);
                return [new vscode.Location(uri, new vscode.Position(binding.line, 0))];
            }
        } catch (error) {
            console.error(`Error reading binding file: ${error}`);
        }

        return null;
    }

    /**
     * 提取簡單類別名稱
     */
    private extractSimpleName(fullName: string): string {
        const parts = fullName.split('.');
        return parts[parts.length - 1].replace(/<.*>/, '').replace(/\[\]/, '');
    }
}
