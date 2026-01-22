import * as vscode from 'vscode';
import * as fs from 'fs';
import * as path from 'path';
import { ComponentInfo } from './scanner';
import { ComponentRegistry } from './componentRegistry';

/**
 * 存根驗證器
 * 在編譯時檢查存根類別是否存在
 */
export class StubValidator {
    private diagnosticCollection: vscode.DiagnosticCollection;
    private registry: ComponentRegistry;

    constructor(registry: ComponentRegistry) {
        this.registry = registry;
        this.diagnosticCollection = vscode.languages.createDiagnosticCollection('dagger-stubs');
    }

    /**
     * 驗證所有存根類別是否存在
     * 如果缺失，顯示診斷錯誤
     */
    async validateStubs(): Promise<void> {
        this.diagnosticCollection.clear();

        const missingComponents = this.registry.validateAllStubs();

        if (missingComponents.length === 0) {
            return;
        }

        const diagnostics: Map<string, vscode.Diagnostic[]> = new Map();

        for (const component of missingComponents) {
            if (!fs.existsSync(component.filePath)) {
                continue;
            }

            // 讀取檔案找到 Component 定義的位置
            const content = fs.readFileSync(component.filePath, 'utf-8');
            const lines = content.split('\n');

            for (let i = 0; i < lines.length; i++) {
                const line = lines[i];
                
                // 找到 @Component 註解或 interface 定義
                if (line.includes('@Component') || 
                    (line.includes('interface') && line.includes(component.name))) {
                    
                    const range = new vscode.Range(
                        new vscode.Position(i, 0),
                        new vscode.Position(i, line.length)
                    );

                    const diagnostic = new vscode.Diagnostic(
                        range,
                        `存根類別尚未生成: Dagger${component.name}`,
                        vscode.DiagnosticSeverity.Warning
                    );

                    diagnostic.source = 'Dagger Stub Generator';
                    diagnostic.code = 'MISSING_STUB';
                    
                    // 添加快速修復建議
                    diagnostic.relatedInformation = [
                        new vscode.DiagnosticRelatedInformation(
                            new vscode.Location(
                                vscode.Uri.file(component.filePath),
                                range
                            ),
                            `執行 "Dagger: Generate Stubs" 命令來生成存根類別`
                        )
                    ];

                    if (!diagnostics.has(component.filePath)) {
                        diagnostics.set(component.filePath, []);
                    }

                    diagnostics.get(component.filePath)!.push(diagnostic);
                    break;
                }
            }
        }

        // 將診斷添加到對應的檔案
        for (const [filePath, fileDiagnostics] of diagnostics) {
            const uri = vscode.Uri.file(filePath);
            this.diagnosticCollection.set(uri, fileDiagnostics);
        }

        if (missingComponents.length > 0) {
            vscode.window.showWarningMessage(
                `發現 ${missingComponents.length} 個 Component 的存根類別尚未生成。請執行 "Dagger: Generate Stubs" 命令。`,
                '生成存根'
            ).then(selection => {
                if (selection === '生成存根') {
                    vscode.commands.executeCommand('daggerStubGenerator.generate');
                }
            });
        }
    }

    /**
     * 清除所有診斷
     */
    clear(): void {
        this.diagnosticCollection.clear();
    }

    /**
     * 獲取診斷集合
     */
    getDiagnosticCollection(): vscode.DiagnosticCollection {
        return this.diagnosticCollection;
    }
}
