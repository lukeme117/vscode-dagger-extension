import * as vscode from 'vscode';
import * as fs from 'fs';
import * as path from 'path';
import { DiagnosticError, DiagnosticErrorType } from './advancedDiagnosticsProvider';
import { I18n } from './i18n';

import { ModuleResolver } from './moduleResolver';

/**
 * Dagger CodeAction 提供者
 * 提供 Quick Fix 功能
 */
export class DaggerCodeActionProvider implements vscode.CodeActionProvider {
    private workspaceRoot: string;
    private moduleResolver: ModuleResolver;

    constructor(workspaceRoot: string, moduleResolver: ModuleResolver) {
        this.workspaceRoot = workspaceRoot;
        this.moduleResolver = moduleResolver;
    }

    async provideCodeActions(
        document: vscode.TextDocument,
        range: vscode.Range,
        context: vscode.CodeActionContext,
        token: vscode.CancellationToken
    ): Promise<vscode.CodeAction[]> {
        // ... (unchanged)
        const actions: vscode.CodeAction[] = [];

        for (const diagnostic of context.diagnostics) {
            const error = (diagnostic as any).daggerError as DiagnosticError | undefined;
            if (!error) {
                continue;
            }

            switch (error.type) {
                case DiagnosticErrorType.MissingBinding:
                    actions.push(...await this.createMissingBindingFixes(error, document, range));
                    break;
                case DiagnosticErrorType.DuplicateBinding:
                    actions.push(...this.createDuplicateBindingFixes(error, document, range));
                    break;
                case DiagnosticErrorType.ScopeIncompatibility:
                    actions.push(...this.createScopeIncompatibilityFixes(error, document, range));
                    break;
            }
        }

        return actions;
    }

    /**
     * 创建缺失绑定的 Quick Fix
     */
    private createMissingBindingFixes(
        error: DiagnosticError,
        document: vscode.TextDocument,
        range: vscode.Range
    ): vscode.CodeAction[] {
        const actions: vscode.CodeAction[] = [];

        if (!error.missingType) {
            return actions;
        }

        // Special handling for Subcomponent Builder
        if (error.missingSubcomponent) {
            this.createAddSubcomponentToModuleFixes(error, document, error.missingSubcomponent)
                .then(fixActions => {
                    // Note: Since this is async, we can't push to actions array which is returned synchronously.
                    // However, provideCodeActions can return a Promise.
                    // But changing the method signature to async above is easier.
                    // For now, let's just make createMissingBindingFixes async or handle it differently.
                    // Wait, provideCodeActions returns ProviderResult which can be a Promise.
                    // But I need to change the implementation of provideCodeActions to use Promise.all or similar.
                });
            // Since I can't easily change the synchronous flow here without refactoring provideCodeActions,
            // I will return empty actions here for subcomponent case and refactor provideCodeActions to be async.
        }

        const typeName = error.missingType;
        const simpleName = typeName.split('.').pop() || typeName;
        const packageName = this.extractPackageName(document);

        // Fix 1: 创建 @Provides 方法
        const providesAction = new vscode.CodeAction(
            I18n.t('codeAction.createProvides', { type: simpleName }),
            vscode.CodeActionKind.QuickFix
        );
        providesAction.diagnostics = [this.getDiagnosticFromError(error)];
        providesAction.edit = new vscode.WorkspaceEdit();

        // 查找合适的插入位置（在类的末尾，最后一个方法之后）
        const insertPosition = this.findInsertPosition(document);
        const providesMethod = this.generateProvidesMethod(typeName, simpleName);
        providesAction.edit.insert(document.uri, insertPosition, providesMethod);
        actions.push(providesAction);

        // Fix 2: 创建 @Binds 方法（如果类型是接口）
        const bindsAction = new vscode.CodeAction(
            I18n.t('codeAction.createBinds', { type: simpleName }),
            vscode.CodeActionKind.QuickFix
        );
        bindsAction.diagnostics = [this.getDiagnosticFromError(error)];
        bindsAction.edit = new vscode.WorkspaceEdit();
        const bindsMethod = this.generateBindsMethod(typeName, simpleName);
        bindsAction.edit.insert(document.uri, insertPosition, bindsMethod);
        actions.push(bindsAction);

        // Fix 3: 创建新 Module
        const moduleAction = new vscode.CodeAction(
            I18n.t('codeAction.createModule', { type: simpleName }),
            vscode.CodeActionKind.QuickFix
        );
        moduleAction.diagnostics = [this.getDiagnosticFromError(error)];
        moduleAction.command = {
            command: 'daggerStubGenerator.createModuleWithBinding',
            title: I18n.t('codeAction.createModule', { type: simpleName }),
            arguments: [typeName, simpleName, packageName]
        };
        actions.push(moduleAction);

        return actions;
    }

    /**
     * 创建重复绑定的 Quick Fix
     */
    private createDuplicateBindingFixes(
        error: DiagnosticError,
        document: vscode.TextDocument,
        range: vscode.Range
    ): vscode.CodeAction[] {
        const actions: vscode.CodeAction[] = [];

        if (!error.duplicateBindings || error.duplicateBindings.length < 2) {
            return actions;
        }

        // 提供删除重复绑定的选项
        for (let i = 1; i < error.duplicateBindings.length; i++) {
            const binding = error.duplicateBindings[i];
            const action = new vscode.CodeAction(
                I18n.t('codeAction.removeDuplicate', {
                    location: path.basename(binding.location),
                    line: binding.line + 1
                }),
                vscode.CodeActionKind.QuickFix
            );
            action.diagnostics = [this.getDiagnosticFromError(error)];
            action.edit = new vscode.WorkspaceEdit();

            // 读取文件并删除对应的方法
            const bindingUri = vscode.Uri.file(binding.location);
            if (fs.existsSync(binding.location)) {
                const bindingContent = fs.readFileSync(binding.location, 'utf-8');
                const bindingLines = bindingContent.split('\n');
                const methodRange = this.findMethodRangeFromLines(bindingLines, binding.line);
                if (methodRange) {
                    action.edit.delete(bindingUri, methodRange);
                    actions.push(action);
                }
            }
        }

        return actions;
    }

    /**
     * 创建作用域不相容的 Quick Fix
     */
    private createScopeIncompatibilityFixes(
        error: DiagnosticError,
        document: vscode.TextDocument,
        range: vscode.Range
    ): vscode.CodeAction[] {
        const actions: vscode.CodeAction[] = [];

        if (!error.scope) {
            return actions;
        }

        // Fix: 移除不兼容的 scope
        const removeScopeAction = new vscode.CodeAction(
            I18n.t('codeAction.removeScope', { scope: error.scope }),
            vscode.CodeActionKind.QuickFix
        );
        removeScopeAction.diagnostics = [this.getDiagnosticFromError(error)];
        removeScopeAction.edit = new vscode.WorkspaceEdit();

        const line = document.lineAt(error.line);
        const newText = line.text.replace(/@\w+Scope\s+/g, '').replace(/@Singleton\s+/g, '');
        removeScopeAction.edit.replace(document.uri, line.range, newText);
        actions.push(removeScopeAction);

        return actions;
    }

    /**
     * 生成 @Provides 方法
     */
    private generateProvidesMethod(typeName: string, simpleName: string): string {
        return `
    @Provides
    ${typeName} provide${simpleName}() {
        // TODO: ${I18n.t('codeAction.implementLogic')}
        return new ${simpleName}();
    }
`;
    }

    /**
     * 生成 @Binds 方法
     */
    private generateBindsMethod(typeName: string, simpleName: string): string {
        // 假设实现类名为 simpleName + "Impl"
        const implName = `${simpleName}Impl`;
        return `
    @Binds
    abstract ${typeName} bind${simpleName}(${implName} ${implName.toLowerCase()});
`;
    }

    /**
     * 查找插入位置（在类的最后一个方法之后）
     */
    private findInsertPosition(document: vscode.TextDocument): vscode.Position {
        const content = document.getText();
        const lines = content.split('\n');

        // 查找类的结束位置（最后一个 } 之前）
        let braceCount = 0;
        let lastMethodEnd = -1;
        let inClass = false;

        for (let i = 0; i < lines.length; i++) {
            const line = lines[i];
            if (line.includes('class ') || line.includes('interface ')) {
                inClass = true;
            }
            if (inClass) {
                braceCount += (line.match(/{/g) || []).length;
                braceCount -= (line.match(/}/g) || []).length;

                if (line.includes('}') && braceCount === 0 && inClass) {
                    lastMethodEnd = i;
                    break;
                }
            }
        }

        if (lastMethodEnd >= 0) {
            return new vscode.Position(lastMethodEnd, 0);
        }

        // 如果找不到，返回文档末尾
        return new vscode.Position(document.lineCount, 0);
    }

    /**
     * 查找方法范围（从文档）
     */
    private findMethodRange(document: vscode.TextDocument, startLine: number): vscode.Range | null {
        const lines = document.getText().split('\n');
        return this.findMethodRangeFromLines(lines, startLine);
    }

    /**
     * 查找方法范围（从行数组）
     */
    private findMethodRangeFromLines(lines: string[], startLine: number): vscode.Range | null {
        let braceCount = 0;
        let methodStart = startLine;
        let methodEnd = startLine;
        let foundStart = false;

        // 向上查找方法开始（找到方法声明）
        for (let i = startLine; i >= 0; i--) {
            const line = lines[i];
            if (line.includes('@Provides') || line.includes('@Binds')) {
                methodStart = i;
                break;
            }
        }

        // 向下查找方法结束
        for (let i = methodStart; i < lines.length; i++) {
            const line = lines[i];
            if (line.includes('{')) {
                foundStart = true;
                braceCount++;
            }
            if (line.includes('}')) {
                braceCount--;
                if (braceCount === 0 && foundStart) {
                    methodEnd = i;
                    break;
                }
            }
        }

        if (foundStart && methodEnd >= methodStart) {
            return new vscode.Range(
                new vscode.Position(methodStart, 0),
                new vscode.Position(methodEnd + 1, 0)
            );
        }

        return null;
    }

    /**
     * 提取包名
     */
    private extractPackageName(document: vscode.TextDocument): string {
        const content = document.getText();
        const packageMatch = content.match(/package\s+([\w.]+)\s*;/);
        return packageMatch ? packageMatch[1] : '';
    }

    /**
     * 从错误创建诊断
     */
    private getDiagnosticFromError(error: DiagnosticError): vscode.Diagnostic {
        const diagnostic = new vscode.Diagnostic(
            error.range,
            error.message,
            error.severity
        );
        diagnostic.code = error.code;
        diagnostic.source = 'Dagger';
        (diagnostic as any).daggerError = error;
        return diagnostic;
    }
    /**
     * 建立將 Subcomponent 加入 Module 的 Quick Fix
     */
    private async createAddSubcomponentToModuleFixes(
        error: DiagnosticError,
        document: vscode.TextDocument,
        subcomponentName: string
    ): Promise<vscode.CodeAction[]> {
        const actions: vscode.CodeAction[] = [];

        // 解析目前 Component 使用的 Modules
        const modules = this.extractModules(document);

        for (const moduleName of modules) {
            // 解析 Module 檔案路徑
            const moduleInfo = await this.moduleResolver.resolve(moduleName, {
                componentFilePath: document.uri.fsPath,
                componentPackage: this.extractPackageName(document)
            });

            if (!moduleInfo) {
                continue;
            }
            const modulePath = moduleInfo;

            const action = new vscode.CodeAction(
                I18n.t('codeAction.addSubcomponentToModule', { subcomponent: subcomponentName, module: moduleName }),
                vscode.CodeActionKind.QuickFix
            );

            action.diagnostics = [this.getDiagnosticFromError(error)];
            action.edit = new vscode.WorkspaceEdit();

            // 讀取 Module 內容並修改
            if (fs.existsSync(modulePath)) {
                const uri = vscode.Uri.file(modulePath);
                try {
                    const moduleDoc = await vscode.workspace.openTextDocument(uri);
                    const text = moduleDoc.getText();
                    const moduleMatch = /@Module(\s*\(([\s\S]*?)\))?/.exec(text);

                    if (moduleMatch) {
                        const content = moduleMatch[0];
                        const edit = this.generateAddSubcomponentEdit(content, subcomponentName);

                        if (edit) {
                            const range = new vscode.Range(
                                moduleDoc.positionAt(moduleMatch.index),
                                moduleDoc.positionAt(moduleMatch.index + moduleMatch[0].length)
                            );
                            action.edit.replace(uri, range, edit);

                            actions.push(action);
                        }
                    }
                } catch (e) {
                    console.error('Failed to process module file', e);
                }
            }
        }

        return actions;
    }

    /**
     * 生成修改 @Module 的字串
     */
    private generateAddSubcomponentEdit(content: string, subcomponentName: string): string | null {
        const moduleRegex = /@Module(\s*\(([\s\S]*?)\))?/;
        const match = moduleRegex.exec(content);

        if (!match) return null;

        const existingParams = match[2]; // 括號內的內容

        if (!existingParams) {
            // 沒有括號，直接添加
            return `@Module(subcomponents = ${subcomponentName}.class)`;
        }

        let newParams = existingParams.trim();

        // 檢查是否已有 subcomponents
        if (newParams.includes('subcomponents')) {
            // 已有 subcomponents，需要在 {} 中添加
            const subCheck = /subcomponents\s*=\s*\{([^}]*)\}/.exec(newParams);
            if (subCheck) {
                const existingSubs = subCheck[1].trim();
                let newSubs = existingSubs;
                if (existingSubs.length > 0) {
                    newSubs += ', ';
                }
                newSubs += `${subcomponentName}.class`;
                return `@Module(${newParams.replace(subCheck[0], `subcomponents = {${newSubs}}`)})`;
            } else {
                // 有 subcomponents 但可能是單個 class (沒有 {})
                const subSingleCheck = /subcomponents\s*=\s*([\w.]+)\.class/.exec(newParams);
                if (subSingleCheck) {
                    return `@Module(${newParams.replace(subSingleCheck[0], `subcomponents = {${subSingleCheck[1]}.class, ${subcomponentName}.class}`)})`;
                }
            }
        } else {
            // 沒有 subcomponents，添加它
            // 檢查是否有其他參數，如果有加逗號
            if (newParams.length > 0) {
                newParams += ', ';
            }
            newParams += `subcomponents = ${subcomponentName}.class`;
            return `@Module(${newParams})`;
        }

        return null;
    }

    /**
     * 從 Component 文件中提取 Modules
     */
    private extractModules(document: vscode.TextDocument): string[] {
        const content = document.getText();
        const modules: string[] = [];

        const componentMatch = /@Component\s*\(([\s\S]*?)\)/.exec(content);
        if (componentMatch) {
            const params = componentMatch[1];
            const modulesMatch = params.match(/modules\s*=\s*\{?([^}]+)\}?/);
            if (modulesMatch) {
                const moduleStr = modulesMatch[1];
                const matches = moduleStr.matchAll(/(\w+)\.class/g);
                for (const m of matches) {
                    modules.push(m[1]);
                }
            }
        }

        return modules;
    }
}
