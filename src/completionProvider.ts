import * as vscode from 'vscode';
import { DaggerComponentScanner, ComponentInfo } from './scanner';

/**
 * 自動補完提供者
 * 當使用者輸入 "Dagger" 時，提供 DaggerXxxComponent 的補完建議
 */
export class DaggerCompletionProvider implements vscode.CompletionItemProvider {
    private components: ComponentInfo[] = [];
    private scanner: DaggerComponentScanner;

    constructor(scanner: DaggerComponentScanner) {
        this.scanner = scanner;
        this.refreshComponents();
    }

    /**
     * 刷新 Component 列表
     */
    async refreshComponents() {
        this.components = await this.scanner.scan();
    }

    provideCompletionItems(
        document: vscode.TextDocument,
        position: vscode.Position,
        token: vscode.CancellationToken,
        context: vscode.CompletionContext
    ): vscode.ProviderResult<vscode.CompletionItem[] | vscode.CompletionList> {
        const line = document.lineAt(position);
        const textBeforeCursor = line.text.substring(0, position.character);

        // 檢查是否在輸入 "Dagger" 開頭的類別名稱
        const daggerMatch = textBeforeCursor.match(/\bDagger(\w*)$/);
        if (!daggerMatch) {
            return [];
        }

        const prefix = daggerMatch[1].toLowerCase();
        const completionItems: vscode.CompletionItem[] = [];

        for (const component of this.components) {
            const daggerClassName = `Dagger${component.name}`;
            const daggerClassNameLower = daggerClassName.toLowerCase();

            // 如果沒有前綴或類別名稱包含前綴，則提供補完
            if (prefix === '' || daggerClassNameLower.includes(prefix)) {
                const completionItem = new vscode.CompletionItem(
                    daggerClassName,
                    vscode.CompletionItemKind.Class
                );

                // 設定詳細資訊
                completionItem.detail = `${component.packageName}.${daggerClassName}`;
                completionItem.documentation = new vscode.MarkdownString(
                    `Generated class for \`${component.name}\`\n\n` +
                    `Package: \`${component.packageName}\`\n` +
                    `Source: \`${component.filePath}\``
                );

                // 設定插入文字（包含完整類別名稱）
                completionItem.insertText = daggerClassName;
                completionItem.filterText = daggerClassName;

                // 設定排序優先級（完全匹配優先）
                if (prefix === '' || daggerClassNameLower.startsWith(`dagger${prefix}`)) {
                    completionItem.sortText = `0_${daggerClassName}`;
                } else {
                    completionItem.sortText = `1_${daggerClassName}`;
                }

                completionItems.push(completionItem);
            }
        }

        return completionItems;
    }
}
