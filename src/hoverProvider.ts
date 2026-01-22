import * as vscode from 'vscode';
import { BindingAnalyzer, BindingInfo, InjectFieldInfo } from './bindingAnalyzer';
import { QualifierAnalyzer } from './qualifierAnalyzer';
import * as fs from 'fs';

/**
 * Hover 提供者
 * 在 @Inject 欄位上顯示 binding 資訊
 */
export class DaggerHoverProvider implements vscode.HoverProvider {
    private bindingAnalyzer: BindingAnalyzer;
    private qualifierAnalyzer: QualifierAnalyzer;

    constructor(bindingAnalyzer: BindingAnalyzer, workspaceRoot: string) {
        this.bindingAnalyzer = bindingAnalyzer;
        this.qualifierAnalyzer = new QualifierAnalyzer(workspaceRoot);
    }

    async provideHover(
        document: vscode.TextDocument,
        position: vscode.Position,
        token: vscode.CancellationToken
    ): Promise<vscode.Hover | null> {
        const wordRange = document.getWordRangeAtPosition(position);
        if (!wordRange) {
            return null;
        }

        const line = document.lineAt(position.line);
        const lineText = line.text;

        // 檢查是否在 @Inject 欄位上
        if (lineText.includes('@Inject')) {
            // 尋找欄位名稱
            const fieldMatch = lineText.match(/(?:private|public|protected)?\s*(?:final\s+)?\w+\s+(\w+)\s*[;=]/);
            if (fieldMatch) {
                const fieldName = fieldMatch[1];
                const word = document.getText(wordRange);
                
                // 如果游標在欄位名稱上
                if (word === fieldName) {
                    // 分析欄位類型
                    const typeMatch = lineText.match(/(?:private|public|protected)?\s*(?:final\s+)?(\w+(?:<[^>]+>)?(?:\s*\[\])?)\s+\w+/);
                    if (typeMatch) {
                        const fieldType = typeMatch[1].trim();
                        
                        // 尋找提供此類型的 binding
                        const binding = await this.bindingAnalyzer.findBindingForType(fieldType, document.uri.fsPath.replace(/[^/\\]*$/, ''));
                        
                        if (binding) {
                            const markdown = await this.formatBindingInfo(binding, fieldType);
                            return new vscode.Hover(markdown, wordRange);
                        }
                    }
                }
            }
        }

        // 檢查是否在變數上（可能是 @Inject 的欄位）
        const word = document.getText(wordRange);
        const lines = document.getText().split('\n');
        
        // 在當前行附近尋找 @Inject 註解
        for (let i = Math.max(0, position.line - 5); i <= Math.min(lines.length - 1, position.line + 5); i++) {
            if (lines[i].includes('@Inject')) {
                // 檢查下一行或幾行內是否有匹配的欄位
                for (let j = i; j < Math.min(i + 5, lines.length); j++) {
                    if (lines[j].includes(word) && lines[j].match(/\w+\s+\w+\s*[;=]/)) {
                        const typeMatch = lines[j].match(/(\w+(?:<[^>]+>)?(?:\s*\[\])?)\s+\w+/);
                        if (typeMatch) {
                            const fieldType = typeMatch[1].trim();
                            const binding = await this.bindingAnalyzer.findBindingForType(fieldType, document.uri.fsPath.replace(/[^/\\]*$/, ''));
                            
                            if (binding) {
                                const markdown = await this.formatBindingInfo(binding, fieldType);
                                return new vscode.Hover(markdown, wordRange);
                            }
                        }
                    }
                }
            }
        }

        return null;
    }

    /**
     * 格式化 binding 資訊為 Markdown
     */
    private async formatBindingInfo(binding: BindingInfo, typeName: string): Promise<vscode.MarkdownString> {
        const parts: string[] = [];
        
        parts.push(`**Dagger Binding: ${typeName}**`);
        parts.push('');
        
        // 提供方式
        const providedByText = binding.providedBy === 'constructor' ? 'Constructor Injection' :
                              binding.providedBy === 'provides' ? '@Provides' :
                              binding.providedBy === 'binds' ? '@Binds' : 'Unknown';
        parts.push(`提供方式: ${providedByText}`);
        
        // Scope
        if (binding.scope) {
            parts.push(`Scope: \`@${binding.scope}\``);
        } else {
            parts.push(`Scope: \`無作用域\``);
        }
        
        // Module
        if (binding.moduleName) {
            parts.push(`來自 Module: \`${binding.moduleName}\``);
        }
        
        // Qualifier
        if (binding.qualifier) {
            parts.push(`Qualifier: \`@${binding.qualifier}\``);
            // 嘗試找到 Qualifier 定義
            const qualifier = await this.qualifierAnalyzer.findQualifierByName(binding.qualifier);
            if (qualifier) {
                parts.push(`Qualifier 定義: \`${qualifier.packageName}.${qualifier.name}\``);
                if (qualifier.value) {
                    parts.push(`Qualifier 值: \`${qualifier.value}\``);
                }
            }
        }
        
        // Multibinding
        if (binding.isMultibinding) {
            parts.push(`Multibinding: \`是\``);
        }
        
        // 位置
        if (binding.location) {
            const fileName = binding.location.split(/[/\\]/).pop() || binding.location;
            parts.push(`位置: \`${fileName}:${binding.line + 1}\``);
        }
        
        const markdown = new vscode.MarkdownString(parts.join('\n'));
        markdown.isTrusted = true;
        return markdown;
    }
}
