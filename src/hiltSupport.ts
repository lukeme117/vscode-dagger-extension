import * as fs from 'fs';
import * as path from 'path';
import { ComponentInfo } from './scanner';

/**
 * Hilt 相關資訊
 */
export interface HiltInfo {
    isHiltApp: boolean;
    isAndroidEntryPoint: boolean;
    applicationClassName?: string;
    entryPointClassName?: string;
}

/**
 * Hilt 支援類別
 * 識別和處理 Hilt 相關的註解
 */
export class HiltSupport {
    constructor(private workspaceRoot: string) {}

    /**
     * 檢查檔案是否包含 Hilt 註解
     */
    isHiltFile(filePath: string): boolean {
        if (!fs.existsSync(filePath)) {
            return false;
        }

        const content = fs.readFileSync(filePath, 'utf-8');
        return this.isHiltContent(content);
    }

    /**
     * 檢查內容是否包含 Hilt 註解
     */
    isHiltContent(content: string): boolean {
        return content.includes('@HiltAndroidApp') ||
               content.includes('@AndroidEntryPoint') ||
               content.includes('@InstallIn') ||
               content.includes('@Module') && content.includes('hilt');
    }

    /**
     * 分析 Hilt 資訊
     */
    analyzeHiltInfo(filePath: string): HiltInfo | null {
        if (!fs.existsSync(filePath)) {
            return null;
        }

        const content = fs.readFileSync(filePath, 'utf-8');
        
        const isHiltApp = content.includes('@HiltAndroidApp');
        const isAndroidEntryPoint = content.includes('@AndroidEntryPoint');

        if (!isHiltApp && !isAndroidEntryPoint) {
            return null;
        }

        // 提取類別名稱
        const classMatch = content.match(/public\s+(?:abstract\s+)?class\s+(\w+)/);
        const className = classMatch ? classMatch[1] : undefined;

        return {
            isHiltApp,
            isAndroidEntryPoint,
            applicationClassName: isHiltApp ? className : undefined,
            entryPointClassName: isAndroidEntryPoint ? className : undefined
        };
    }

    /**
     * 生成 Hilt 存根類別
     */
    generateHiltStub(hiltInfo: HiltInfo, packageName: string, className: string): string {
        if (hiltInfo.isHiltApp && hiltInfo.applicationClassName) {
            return this.generateHiltAppStub(packageName, hiltInfo.applicationClassName);
        } else if (hiltInfo.isAndroidEntryPoint && hiltInfo.entryPointClassName) {
            return this.generateAndroidEntryPointStub(packageName, hiltInfo.entryPointClassName);
        }
        return '';
    }

    /**
     * 生成 @HiltAndroidApp 存根
     */
    private generateHiltAppStub(packageName: string, className: string): string {
        const stubClassName = `DaggerHilt_${className}`;
        
        return `package ${packageName};

import dagger.hilt.android.internal.managers.ApplicationComponentManager;
import dagger.hilt.internal.GeneratedComponent;

/**
 * 自動生成的 Hilt Application 存根類別
 * 用於 IDE 識別，實際執行時由 Hilt 編譯器生成
 */
public final class ${stubClassName} implements GeneratedComponent {
    private final ApplicationComponentManager componentManager;

    private ${stubClassName}(ApplicationComponentManager componentManager) {
        this.componentManager = componentManager;
    }

    public static ${stubClassName} create(ApplicationComponentManager componentManager) {
        return new ${stubClassName}(componentManager);
    }

    @Override
    public Object generatedComponent() {
        throw new UnsupportedOperationException("This is a stub class for IDE support only");
    }
}
`;
    }

    /**
     * 生成 @AndroidEntryPoint 存根
     */
    private generateAndroidEntryPointStub(packageName: string, className: string): string {
        const stubClassName = `DaggerHilt_${className}`;
        
        return `package ${packageName};

import dagger.hilt.internal.GeneratedComponent;

/**
 * 自動生成的 Hilt Entry Point 存根類別
 * 用於 IDE 識別，實際執行時由 Hilt 編譯器生成
 */
public final class ${stubClassName} implements GeneratedComponent {
    private ${stubClassName}() {
        throw new UnsupportedOperationException("This is a stub class for IDE support only");
    }

    public static ${stubClassName} create() {
        throw new UnsupportedOperationException("This is a stub class for IDE support only");
    }

    @Override
    public Object generatedComponent() {
        throw new UnsupportedOperationException("This is a stub class for IDE support only");
    }
}
`;
    }

    /**
     * 掃描所有 Hilt 檔案
     */
    async scanHiltFiles(): Promise<string[]> {
        const hiltFiles: string[] = [];
        const javaFiles = await this.findJavaFiles(this.workspaceRoot);
        
        for (const filePath of javaFiles) {
            if (this.isHiltFile(filePath)) {
                hiltFiles.push(filePath);
            }
        }
        
        return hiltFiles;
    }

    /**
     * 遞迴尋找所有 Java 檔案
     */
    private async findJavaFiles(dir: string): Promise<string[]> {
        const javaFiles: string[] = [];
        
        try {
            const entries = fs.readdirSync(dir, { withFileTypes: true });
            
            for (const entry of entries) {
                const fullPath = path.join(dir, entry.name);
                
                if (entry.isDirectory() && 
                    !entry.name.startsWith('.') && 
                    entry.name !== 'node_modules' &&
                    entry.name !== 'build' &&
                    entry.name !== 'bin' &&
                    entry.name !== 'out') {
                    const subFiles = await this.findJavaFiles(fullPath);
                    javaFiles.push(...subFiles);
                } else if (entry.isFile() && entry.name.endsWith('.java')) {
                    javaFiles.push(fullPath);
                }
            }
        } catch (error) {
            // 忽略錯誤
        }
        
        return javaFiles;
    }
}
