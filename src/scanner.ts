import * as fs from 'fs';
import * as path from 'path';
import * as vscode from 'vscode';

/**
 * Dagger Component 資訊
 */
export interface ComponentInfo {
    name: string;           // Component 介面名稱（例如：ConfigComponent）
    packageName: string;    // 套件名稱（例如：arc.ignis.lin）
    filePath: string;       // 原始檔案路徑
    methods: MethodInfo[]; // Component 中的方法
    modules: string[];      // 使用的 Module 類別名稱
}

/**
 * 方法資訊
 */
export interface MethodInfo {
    name: string;
    returnType: string;
}

/**
 * Dagger Component 掃描器
 * 掃描專案中所有標註 @Component 的介面
 */
export class DaggerComponentScanner {
    constructor(private workspaceRoot: string) {}

    /**
     * 掃描整個工作區中的 Dagger Component
     */
    async scan(): Promise<ComponentInfo[]> {
        const components: ComponentInfo[] = [];
        const javaFiles = await this.findJavaFiles(this.workspaceRoot);
        
        for (const filePath of javaFiles) {
            const fileComponents = await this.scanFile(filePath);
            components.push(...fileComponents);
        }

        return components;
    }

    /**
     * 掃描單一檔案中的 Dagger Component
     */
    async scanFile(filePath: string): Promise<ComponentInfo[]> {
        const content = fs.readFileSync(filePath, 'utf-8');
        return this.parseComponent(content, filePath);
    }

    /**
     * 檢查是否使用 Dagger 的 @Component 註解
     * 透過檢查 import 語句來確認，避免與其他框架（如 Spring Boot）的 @Component 衝突
     */
    private isDaggerComponent(content: string): boolean {
        // 檢查是否有 @Component 註解（排除註解中的文字）
        // 只匹配實際的註解使用，例如：@Component 或 @Component(...)
        const componentAnnotationRegex = /@Component\s*(\([^)]*\))?/;
        if (!componentAnnotationRegex.test(content)) {
            return false;
        }

        // 方法 1: 檢查完全限定名稱 @dagger.Component
        if (content.includes('@dagger.Component')) {
            return true;
        }

        // 方法 2: 檢查 import 語句
        // 支援多種 import 格式：
        // - import dagger.Component;
        // - import dagger.*;
        // - import static dagger.Component; (靜態 import，雖然不常見)
        const importRegex = /^import\s+(?:static\s+)?([\w.]+(?:\.[*])?)\s*;/gm;
        let importMatch;
        const imports: string[] = [];

        while ((importMatch = importRegex.exec(content)) !== null) {
            imports.push(importMatch[1]);
        }

        // 檢查是否有 dagger.Component 的 import
        const hasDaggerComponentImport = imports.some(imp => {
            // 完全匹配 dagger.Component
            if (imp === 'dagger.Component') {
                return true;
            }
            // 匹配 dagger.* (wildcard import)
            if (imp === 'dagger' || imp === 'dagger.*') {
                return true;
            }
            // 匹配 dagger.xxx.* (部分套件的 wildcard import)
            if (imp.startsWith('dagger.') && imp.endsWith('.*')) {
                return true;
            }
            return false;
        });

        // 方法 3: 檢查是否有 Spring 的 @Component（明確排除）
        const hasSpringComponent = imports.some(imp => {
            return imp === 'org.springframework.stereotype.Component' ||
                   imp === 'org.springframework.stereotype.*' ||
                   imp.startsWith('org.springframework.');
        });

        // 如果有 Spring 的 import，且沒有 Dagger 的 import，則不是 Dagger Component
        if (hasSpringComponent && !hasDaggerComponentImport) {
            return false;
        }

        // 如果有 Dagger 的 import，則認為是 Dagger Component
        return hasDaggerComponentImport;
    }

    /**
     * 解析 Java 檔案內容，找出 Dagger Component
     */
    private parseComponent(content: string, filePath: string): ComponentInfo[] {
        const components: ComponentInfo[] = [];

        // 先檢查是否為 Dagger Component（透過 import 檢查）
        if (!this.isDaggerComponent(content)) {
            return components;
        }

        // 提取套件名稱
        const packageMatch = content.match(/^package\s+([\w.]+)\s*;/m);
        const packageName = packageMatch ? packageMatch[1] : '';

        // 提取介面名稱
        const interfaceMatch = content.match(/public\s+interface\s+(\w+)/);
        if (!interfaceMatch) {
            return components;
        }

        const interfaceName = interfaceMatch[1];

        // 提取 @Component 註解中的 modules
        const modules: string[] = [];
        const componentMatch = content.match(/@Component\s*\([^)]*modules\s*=\s*\{?([^}]+)\}?/);
        if (componentMatch) {
            const modulesStr = componentMatch[1];
            const moduleMatches = modulesStr.matchAll(/(\w+)\.class/g);
            for (const match of moduleMatches) {
                modules.push(match[1]);
            }
        }

        // 提取方法
        const methods: MethodInfo[] = [];
        const methodRegex = /(\w+)\s+(\w+)\s*\([^)]*\)\s*;/g;
        let methodMatch;
        while ((methodMatch = methodRegex.exec(content)) !== null) {
            methods.push({
                returnType: methodMatch[1],
                name: methodMatch[2]
            });
        }

        components.push({
            name: interfaceName,
            packageName,
            filePath,
            methods,
            modules
        });

        return components;
    }

    /**
     * 遞迴尋找所有 Java 檔案
     */
    private async findJavaFiles(dir: string): Promise<string[]> {
        const javaFiles: string[] = [];
        const entries = fs.readdirSync(dir, { withFileTypes: true });

        for (const entry of entries) {
            const fullPath = path.join(dir, entry.name);
            
            // 跳過隱藏目錄和建置目錄
            if (entry.name.startsWith('.') || 
                entry.name === 'build' || 
                entry.name === 'bin' ||
                entry.name === 'out' ||
                entry.name === 'node_modules') {
                continue;
            }

            if (entry.isDirectory()) {
                const subFiles = await this.findJavaFiles(fullPath);
                javaFiles.push(...subFiles);
            } else if (entry.isFile() && entry.name.endsWith('.java')) {
                javaFiles.push(fullPath);
            }
        }

        return javaFiles;
    }
}
