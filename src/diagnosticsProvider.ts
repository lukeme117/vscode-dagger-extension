import * as vscode from 'vscode';
import * as fs from 'fs';
import * as path from 'path';

/**
 * Dagger 診斷提供者
 * 解析 Dagger 編譯錯誤並轉換為 VS Code 診斷訊息
 */
export class DaggerDiagnosticsProvider {
    private diagnosticCollection: vscode.DiagnosticCollection;
    private workspaceRoot: string;

    constructor(workspaceRoot: string) {
        this.workspaceRoot = workspaceRoot;
        this.diagnosticCollection = vscode.languages.createDiagnosticCollection('dagger');
    }

    /**
     * 解析 Dagger 編譯錯誤
     * 從編譯輸出中提取錯誤訊息並轉換為診斷
     */
    async parseDaggerErrors(compileOutput: string): Promise<void> {
        this.diagnosticCollection.clear();

        const diagnostics: Map<string, vscode.Diagnostic[]> = new Map();

        // Dagger 錯誤格式範例：
        // error: [Dagger/MissingBinding] com.example.Foo cannot be provided
        // error: [Dagger/IncompatibleBinding] ...
        const errorRegex = /error:\s*\[Dagger\/(\w+)\]\s*(.+?)(?:\n|$)/g;
        const fileErrorRegex = /(.+?):(\d+):\s*error:/g;

        let match;
        while ((match = errorRegex.exec(compileOutput)) !== null) {
            const errorType = match[1];
            const errorMessage = match[2];
            const friendlyMessage = this.translateDaggerError(errorType, errorMessage);

            // 嘗試找到相關的檔案
            const fileMatch = fileErrorRegex.exec(compileOutput.substring(match.index));
            if (fileMatch) {
                const filePath = fileMatch[1];
                const lineNumber = parseInt(fileMatch[2]) - 1; // VS Code 使用 0-based

                const fullPath = path.isAbsolute(filePath)
                    ? filePath
                    : path.join(this.workspaceRoot, filePath);

                if (!diagnostics.has(fullPath)) {
                    diagnostics.set(fullPath, []);
                }

                const range = new vscode.Range(
                    new vscode.Position(lineNumber, 0),
                    new vscode.Position(lineNumber, 100)
                );

                const diagnostic = new vscode.Diagnostic(
                    range,
                    friendlyMessage,
                    vscode.DiagnosticSeverity.Error
                );

                diagnostic.source = 'Dagger';
                diagnostic.code = errorType;
                diagnostics.get(fullPath)!.push(diagnostic);
            }
        }

        // 將診斷添加到對應的檔案
        for (const [filePath, fileDiagnostics] of diagnostics) {
            const uri = vscode.Uri.file(filePath);
            this.diagnosticCollection.set(uri, fileDiagnostics);
        }
    }

    /**
     * 翻譯 Dagger 錯誤訊息為更友好的說明
     */
    private translateDaggerError(errorType: string, originalMessage: string): string {
        const translations: { [key: string]: string } = {
            'MissingBinding': `Missing binding: ${originalMessage.replace(/cannot be provided.*/, 'has no @Inject constructor or @Provides method')}`,
            'IncompatibleBinding': `Incompatible binding: ${originalMessage}`,
            'DuplicateBindings': `Duplicate bindings: ${originalMessage}`,
            'UnusedBinding': `Unused binding: ${originalMessage}`,
            'ComponentDependencyCycle': `Component dependency cycle: ${originalMessage}`,
        };

        return translations[errorType] || `Dagger error [${errorType}]: ${originalMessage}`;
    }

    /**
     * 為 missing binding 錯誤提供建議的 @Provides 方法範例
     */
    generateProvidesSuggestion(typeName: string): string {
        const simpleName = typeName.split('.').pop() || typeName;
        return `@Provides
${typeName} provide${simpleName}() {
    // TODO: 實作提供邏輯
    return new ${simpleName}();
}`;
    }

    /**
     * 為 missing binding 錯誤提供建議的 Module 範例
     */
    generateModuleSuggestion(moduleName: string, packageName: string, providesMethod: string): string {
        return `package ${packageName};

import dagger.Module;
import dagger.Provides;

@Module
public class ${moduleName} {
    ${providesMethod}
}`;
    }

    /**
     * 清除所有診斷
     */
    clear() {
        this.diagnosticCollection.clear();
    }

    /**
     * 獲取診斷集合
     */
    getDiagnosticCollection(): vscode.DiagnosticCollection {
        return this.diagnosticCollection;
    }
}
