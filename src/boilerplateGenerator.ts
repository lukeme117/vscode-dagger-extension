import * as vscode from 'vscode';
import * as fs from 'fs';
import * as path from 'path';
import { I18n } from './i18n';

/**
 * Boilerplate 生成器
 * 快速建立 Dagger Component / Subcomponent 模板
 */
export class BoilerplateGenerator {
    constructor(private workspaceRoot: string) {}

    /**
     * 生成 Component boilerplate
     */
    generateComponent(interfaceName: string, packageName: string, modules: string[] = []): string {
        const modulesStr = modules.length > 0 
            ? `modules = {${modules.map(m => `${m}.class`).join(', ')}}`
            : '';
        
        return `package ${packageName};

import dagger.Component;

@Component(${modulesStr})
public interface ${interfaceName} {
    // TODO: ${I18n.t('boilerplate.todoAddMethods')}
    
}
`;
    }

    /**
     * 生成 Subcomponent boilerplate
     */
    generateSubcomponent(interfaceName: string, packageName: string, modules: string[] = []): string {
        const modulesStr = modules.length > 0 
            ? `modules = {${modules.map(m => `${m}.class`).join(', ')}}`
            : '';
        
        return `package ${packageName};

import dagger.Subcomponent;

@Subcomponent(${modulesStr})
public interface ${interfaceName} {
    // TODO: ${I18n.t('boilerplate.todoAddMethods')}
    
    @Subcomponent.Builder
    interface Builder {
        ${interfaceName} build();
    }
}
`;
    }

    /**
     * 生成 Module boilerplate
     */
    generateModule(className: string, packageName: string): string {
        return `package ${packageName};

import dagger.Module;
import dagger.Provides;

@Module
public class ${className} {
    
    @Provides
    // TODO: ${I18n.t('boilerplate.todoAddProvides')}
    
}
`;
    }

    /**
     * 在指定位置插入 boilerplate
     */
    async insertBoilerplate(
        document: vscode.TextDocument,
        position: vscode.Position,
        boilerplate: string
    ): Promise<boolean> {
        const edit = new vscode.WorkspaceEdit();
        edit.insert(document.uri, position, boilerplate);
        
        return await vscode.workspace.applyEdit(edit);
    }

    /**
     * 創建新檔案並寫入 boilerplate
     */
    async createFileWithBoilerplate(
        filePath: string,
        boilerplate: string
    ): Promise<boolean> {
        try {
            // 確保存檔目錄存在
            const dir = path.dirname(filePath);
            if (!fs.existsSync(dir)) {
                fs.mkdirSync(dir, { recursive: true });
            }
            
            // 寫入檔案
            fs.writeFileSync(filePath, boilerplate, 'utf-8');
            
            // 打開檔案
            const uri = vscode.Uri.file(filePath);
            await vscode.window.showTextDocument(uri);
            
            return true;
        } catch (error) {
            vscode.window.showErrorMessage(I18n.t('extension.createFileFailed', { error: String(error) }));
            return false;
        }
    }

    /**
     * 從 interface 定義提取套件名稱
     */
    extractPackageName(document: vscode.TextDocument): string {
        const content = document.getText();
        const packageMatch = content.match(/^package\s+([\w.]+)\s*;/m);
        return packageMatch ? packageMatch[1] : '';
    }

    /**
     * 從 interface 定義提取 interface 名稱
     */
    extractInterfaceName(document: vscode.TextDocument, position: vscode.Position): string | null {
        const content = document.getText();
        const lines = content.split('\n');
        
        // 在游標位置附近尋找 interface 定義
        for (let i = Math.max(0, position.line - 10); i <= Math.min(lines.length - 1, position.line + 10); i++) {
            const interfaceMatch = lines[i].match(/public\s+interface\s+(\w+)/);
            if (interfaceMatch) {
                return interfaceMatch[1];
            }
        }
        
        return null;
    }
}
