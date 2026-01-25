import * as fs from 'fs';
import * as path from 'path';
import * as vscode from 'vscode';
import { JavaParserWrapper } from './javaParserWrapper';

/**
 * Dagger Component 資訊
 */
export interface ComponentInfo {
    name: string;           // Component 介面名稱（例如：ConfigComponent）
    packageName: string;    // 套件名稱（例如：arc.ignis.lin）
    filePath: string;       // 原始檔案路徑
    methods: MethodInfo[]; // Component 中的方法
    modules: string[];      // 使用的 Module 類別名稱
    dependencies: string[]; // 依賴的其他 Component 類別名稱
    hasFactory: boolean;    // 是否包含 @Component.Factory
    factoryMethod?: MethodInfo; // Factory 的 create 方法資訊（如果有）
    isSubcomponent?: boolean; // 是否為 Subcomponent
    parentComponent?: string; // 父 Component 名稱（如果是 Subcomponent）
    scope?: string;         // Component 的 Scope (例如: Singleton)
}

/**
 * 方法資訊
 */
export interface MethodInfo {
    name: string;
    returnType: string;
    parameters: string;  // 參數字串，例如："MainActivity activity" 或 "@Nullable MyObject obj"
    annotations: string[]; // [NEW] 方法註解，例如 ["@Named(\"Secure\")"]
}

/**
 * Dagger Component 掃描器
 * 掃描專案中所有標註 @Component 的介面
 */
export class DaggerComponentScanner {
    constructor(private workspaceRoot: string) { }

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
        // 排除生成的檔案
        if (filePath.includes(`${path.sep}bin${path.sep}`) ||
            filePath.includes(`${path.sep}build${path.sep}`) ||
            filePath.includes(`${path.sep}out${path.sep}`) ||
            filePath.includes(`${path.sep}target${path.sep}`) ||
            filePath.includes(`${path.sep}generated${path.sep}`)) {
            return [];
        }

        const content = fs.readFileSync(filePath, 'utf-8');

        // 優先使用 Java Parser，如果失敗則回退到 Regex
        try {
            const ast = JavaParserWrapper.parseContent(content);
            if (ast) {
                return this.parseComponentWithAST(ast, filePath, content);
            }
        } catch (error) {
            console.log(`Java Parser 解析失敗，使用 Regex 回退: ${filePath}`, error);
        }

        // 回退到原有的 Regex 解析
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

        // 檢查是否為 Dagger Component 或 Subcomponent
        const isComponent = this.isDaggerComponent(content);
        const isSubcomponent = this.isDaggerSubcomponent(content);

        if (!isComponent && !isSubcomponent) {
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

        // 提取 @Component 或 @Subcomponent 註解中的 modules 和 dependencies（支援跨行）
        const modules: string[] = [];
        const dependencies: string[] = [];
        let parentComponent: string | undefined;

        if (isSubcomponent) {
            const subcomponentMatch = content.match(/@Subcomponent\s*\(([\s\S]*?)\)/);
            if (subcomponentMatch) {
                const annotationContent = subcomponentMatch[1];

                // 提取 modules
                const modulesMatch = annotationContent.match(/modules\s*=\s*\{?([^}]+)\}?/);
                if (modulesMatch) {
                    const modulesStr = modulesMatch[1];
                    const moduleMatches = modulesStr.matchAll(/(\w+)\.class/g);
                    for (const match of moduleMatches) {
                        modules.push(match[1]);
                    }
                }
            }
        } else {
            const componentMatch = content.match(/@Component\s*\(([\s\S]*?)\)/);
            if (componentMatch) {
                const annotationContent = componentMatch[1];

                // 提取 modules
                const modulesMatch = annotationContent.match(/modules\s*=\s*\{?([^}]+)\}?/);
                if (modulesMatch) {
                    const modulesStr = modulesMatch[1];
                    const moduleMatches = modulesStr.matchAll(/(\w+)\.class/g);
                    for (const match of moduleMatches) {
                        modules.push(match[1]);
                    }
                }

                // 提取 dependencies
                const dependenciesMatch = annotationContent.match(/dependencies\s*=\s*\{?([^}]+)\}?/);
                if (dependenciesMatch) {
                    const dependenciesStr = dependenciesMatch[1];
                    const dependencyMatches = dependenciesStr.matchAll(/(\w+)\.class/g);
                    for (const match of dependencyMatches) {
                        dependencies.push(match[1]);
                    }
                }
            }
        }

        // 檢查是否有 @Component.Factory
        const hasFactory = /@Component\.Factory/.test(content) ||
            /interface\s+\w*\s*Factory/.test(content);

        // 提取 Component Scope
        let scope: string | undefined;
        // 匹配 @Singleton 或 @...Scope
        // 注意：要小心避免匹配到方法上的註解，這裡應該主要檢查類別層級的註解
        // 但因為 content 是整個檔案內容，我們需要限制範圍
        // 簡單做法：在介面定義之前的內容中尋找 Scope
        const interfaceIndex = content.indexOf(`interface ${interfaceName}`);
        if (interfaceIndex > 0) {
            const beforeInterface = content.substring(0, interfaceIndex);
            const scopeMatch = beforeInterface.match(/@(\w+Scope|Singleton)/);
            if (scopeMatch) {
                scope = scopeMatch[1];
            }
        }

        // 提取 Factory 的 create 方法（如果有）
        let factoryMethod: MethodInfo | undefined;
        if (hasFactory) {
            factoryMethod = this.extractFactoryMethod(content);
        }

        // 提取方法（支援跨行和參數）
        const methods: MethodInfo[] = [];
        // 改進的正則表達式：支援跨行、參數、Annotation、以及嵌套泛型 (最多兩層)
        // Group 1: Annotations (preceding return type)
        // Group 2: Return Type
        // Group 3: Method Name
        // Group 4: Parameters
        const methodRegex = /((?:@[\w.]+(?:\s*\([^)]*\))?\s+)*)(\w+(?:\s*<(?:[^<>]+|<[^<>]*>)*>)?(?:\s*\[\])?)\s+(\w+)\s*\(([\s\S]*?)\)\s*;/g;
        let methodMatch;
        while ((methodMatch = methodRegex.exec(content)) !== null) {
            const annotationStr = methodMatch[1].trim();
            const returnType = methodMatch[2].trim();
            const methodName = methodMatch[3].trim();
            const parameters = methodMatch[4].trim();

            const annotations: string[] = [];
            if (annotationStr) {
                const annotationRegex = /@[\w.]+(?:\s*\([^)]*\))?/g;
                const matches = annotationStr.match(annotationRegex);
                if (matches) {
                    annotations.push(...matches);
                }
            }

            // 跳過 Factory 介面內的方法（已經單獨提取）
            if (hasFactory && this.isInsideFactoryInterface(content, methodMatch.index)) {
                continue;
            }

            methods.push({
                returnType,
                name: methodName,
                parameters,
                annotations // [NEW] Add annotations
            });
        }

        components.push({
            name: interfaceName,
            packageName,
            filePath,
            methods,
            modules,
            dependencies,
            hasFactory,
            factoryMethod,
            isSubcomponent: isSubcomponent,
            parentComponent: parentComponent,
            scope: scope
        });

        return components;
    }

    /**
     * 提取 Factory 介面中的 create 方法
     */
    private extractFactoryMethod(content: string): MethodInfo | undefined {
        // 尋找 @Component.Factory 註解
        const factoryAnnotationRegex = /@Component\.Factory\s*/;
        const factoryMatch = factoryAnnotationRegex.exec(content);

        if (!factoryMatch) {
            return undefined;
        }

        // 從 @Component.Factory 開始，尋找 Factory 介面定義
        const startIndex = factoryMatch.index;
        const afterAnnotation = content.substring(startIndex);

        // 尋找 Factory 介面定義（可能是 interface Factory 或 interface XxxFactory）
        const factoryInterfaceRegex = /interface\s+(\w*Factory)\s*\{/;
        const interfaceMatch = factoryInterfaceRegex.exec(afterAnnotation);

        if (!interfaceMatch) {
            return undefined;
        }

        // 找到 Factory 介面的結束位置
        const interfaceStart = startIndex + interfaceMatch.index;
        const interfaceName = interfaceMatch[1];

        // 尋找 Factory 介面的結束大括號
        let braceCount = 0;
        let inInterface = false;
        let interfaceEnd = interfaceStart;

        for (let i = interfaceStart; i < content.length; i++) {
            const char = content[i];
            if (char === '{') {
                braceCount++;
                inInterface = true;
            } else if (char === '}') {
                braceCount--;
                if (inInterface && braceCount === 0) {
                    interfaceEnd = i + 1;
                    break;
                }
            }
        }

        // 在 Factory 介面內尋找 create 方法
        const factoryContent = content.substring(interfaceStart, interfaceEnd);

        // 尋找 create 方法（支援跨行、參數、註解、嵌套泛型）
        // 匹配模式：可選的註解 + 返回類型 + create + (參數)
        const createMethodRegex = /(?:@[\w.]+(?:\s*\([^)]*\))?\s+)*(\w+(?:\s*<(?:[^<>]+|<[^<>]*>)*>)?(?:\s*\[\])?)\s+create\s*\(([\s\S]*?)\)\s*;/;
        const createMatch = createMethodRegex.exec(factoryContent);

        if (createMatch) {
            const returnType = createMatch[1].trim();
            let parameters = createMatch[2].trim();

            // 清理參數：移除多餘的空白和換行，但保留註解
            parameters = parameters.replace(/\s+/g, ' ').trim();

            return {
                returnType,
                name: 'create',
                parameters,
                annotations: [] // Factory methods usually don't have qualifiers on return type relevant for this check
            };
        }

        return undefined;
    }

    /**
     * 檢查方法是否在 Factory 介面內
     */
    private isInsideFactoryInterface(content: string, methodIndex: number): boolean {
        // 找到所有 Factory 介面的範圍
        const factoryAnnotationRegex = /@Component\.Factory\s*/g;
        let factoryMatch;
        const factoryRanges: { start: number; end: number }[] = [];

        while ((factoryMatch = factoryAnnotationRegex.exec(content)) !== null) {
            const startIndex = factoryMatch.index;
            const afterAnnotation = content.substring(startIndex);

            const factoryInterfaceRegex = /interface\s+(\w*Factory)\s*\{/;
            const interfaceMatch = factoryInterfaceRegex.exec(afterAnnotation);

            if (interfaceMatch) {
                const interfaceStart = startIndex + interfaceMatch.index;

                // 尋找介面的結束位置
                let braceCount = 0;
                let inInterface = false;
                let interfaceEnd = interfaceStart;

                for (let i = interfaceStart; i < content.length; i++) {
                    const char = content[i];
                    if (char === '{') {
                        braceCount++;
                        inInterface = true;
                    } else if (char === '}') {
                        braceCount--;
                        if (inInterface && braceCount === 0) {
                            interfaceEnd = i + 1;
                            break;
                        }
                    }
                }

                factoryRanges.push({ start: interfaceStart, end: interfaceEnd });
            }
        }

        // 檢查方法是否在任何 Factory 介面範圍內
        return factoryRanges.some(range => methodIndex >= range.start && methodIndex < range.end);
    }

    /**
     * 使用 AST 解析 Component（Java Parser 方式）
     */
    private parseComponentWithAST(ast: any, filePath: string, content: string): ComponentInfo[] {
        const components: ComponentInfo[] = [];

        // 檢查是否有 Dagger 的 import
        const hasDaggerImport = JavaParserWrapper.hasImport(ast, 'dagger.Component') ||
            JavaParserWrapper.hasImport(ast, 'dagger.Subcomponent') ||
            JavaParserWrapper.hasImport(ast, 'dagger');

        if (!hasDaggerImport) {
            return components;
        }

        // 提取套件名稱
        const packageName = JavaParserWrapper.extractPackageName(ast);

        // 檢查是否有 Component 或 Subcomponent 註解
        const hasComponent = JavaParserWrapper.hasAnnotation(ast, 'Component');
        const hasSubcomponent = JavaParserWrapper.hasAnnotation(ast, 'Subcomponent');

        if (!hasComponent && !hasSubcomponent) {
            return components;
        }

        // 提取介面名稱
        const interfaceName = JavaParserWrapper.extractClassName(ast);
        if (!interfaceName) {
            return components;
        }

        // 提取 modules 和 dependencies
        const modules = JavaParserWrapper.extractComponentModules(ast);
        const dependencies = hasComponent ? JavaParserWrapper.extractComponentDependencies(ast) : [];

        // 提取方法
        const methods = JavaParserWrapper.extractInterfaceMethods(ast);

        // 檢查是否有 Factory
        const factoryMethod = this.extractFactoryMethodFromAST(ast);

        components.push({
            name: interfaceName,
            packageName,
            filePath,
            methods,
            modules,
            dependencies,
            hasFactory: !!factoryMethod,
            factoryMethod,
            isSubcomponent: hasSubcomponent
        });

        return components;
    }

    /**
     * 從 CST 中提取 Factory 方法
     */
    private extractFactoryMethodFromAST(cst: any): MethodInfo | undefined {
        // 暫時回退到 Regex 方式，因為 CST 結構較複雜
        // 未來可以完善此方法
        return undefined;
    }

    /**
     * 檢查是否為 Dagger Subcomponent
     */
    private isDaggerSubcomponent(content: string): boolean {
        // 檢查是否有 @Subcomponent 註解
        const subcomponentAnnotationRegex = /@Subcomponent\s*(\([^)]*\))?/;
        if (!subcomponentAnnotationRegex.test(content)) {
            return false;
        }

        // 檢查是否有 dagger.Subcomponent 的 import
        if (content.includes('@dagger.Subcomponent')) {
            return true;
        }

        const importRegex = /^import\s+(?:static\s+)?([\w.]+(?:\.[*])?)\s*;/gm;
        let importMatch;
        const imports: string[] = [];

        while ((importMatch = importRegex.exec(content)) !== null) {
            imports.push(importMatch[1]);
        }

        return imports.some(imp => {
            return imp === 'dagger.Subcomponent' ||
                imp === 'dagger' ||
                imp === 'dagger.*' ||
                (imp.startsWith('dagger.') && imp.endsWith('.*'));
        });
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
                entry.name === 'target' ||
                entry.name === 'generated' ||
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
