import * as fs from 'fs';
import * as path from 'path';
import { JavaParserWrapper } from './javaParserWrapper';

/**
 * Binding 資訊
 */
export interface BindingInfo {
    type: string;           // 類型名稱（例如：com.example.Foo）
    providedBy: string;     // 提供方式：'constructor' | 'provides' | 'binds'
    location: string;        // 檔案路徑
    line: number;           // 行號
    scope?: string;         // Scope（例如：@Singleton）
    moduleName?: string;    // 來自哪個 Module
    qualifier?: string;    // Qualifier 名稱（例如：Named）
    qualifierValue?: string; // Qualifier 值（例如："Database"）
    isMultibinding?: boolean; // 是否為 Multibinding
    methodName?: string;    // 方法名稱（用於 @Provides/@Binds）
    dependencies?: string[]; // 依賴的類型名稱（簡單版本）
    detailedDependencies?: DependencyInfo[]; // 依賴的詳細資訊
}

/**
 * 依賴資訊
 */
export interface DependencyInfo {
    type: string;           // 依賴的類型名稱
    qualifier?: string;     // Qualifier 名稱
    qualifierValue?: string; // Qualifier 值
}

/**
 * Module 資訊
 */
export interface ModuleInfo {
    name: string;
    packageName: string;
    filePath: string;
    bindings: BindingInfo[];
}

/**
 * Inject Constructor 資訊
 */
export interface InjectConstructorInfo {
    className: string;
    packageName: string;
    filePath: string;
    line: number;
    dependencies?: string[]; // 依賴的類型名稱（簡單版本）
    detailedDependencies?: DependencyInfo[]; // 依賴的詳細資訊
}

/**
 * @Inject 欄位資訊
 */
export interface InjectFieldInfo {
    fieldName: string;
    fieldType: string;
    className: string;
    packageName: string;
    filePath: string;
    line: number;
    qualifier?: string;
}

/**
 * Qualifier 資訊
 */
export interface QualifierInfo {
    name: string;
    packageName: string;
    filePath: string;
    line: number;
    value?: string; // @Qualifier 的值
}

/**
 * MapKey 資訊
 */
export interface MapKeyInfo {
    name: string;
    packageName: string;
    filePath: string;
    line: number;
    value?: string;
}

/**
 * Binding 分析器
 * 分析 @Provides、@Binds、@Inject constructor
 */
export class BindingAnalyzer {
    constructor(private workspaceRoot: string) { }

    /**
     * 分析 Module 中的 @Provides 和 @Binds 方法
     */
    async analyzeModule(modulePath: string): Promise<ModuleInfo | null> {
        if (!fs.existsSync(modulePath)) {
            return null;
        }

        const content = fs.readFileSync(modulePath, 'utf-8');

        // 檢查是否為 Dagger Module
        if (!this.isDaggerModule(content)) {
            return null;
        }

        // 優先使用 Java Parser，如果失敗則回退到 Regex
        try {
            const cst = JavaParserWrapper.parseContent(content);
            if (cst) {
                const result = this.analyzeModuleWithAST(cst, modulePath, content);
                if (result && result.bindings.length > 0) {
                    return result;
                }
                // AST analysis returned null or empty bindings, fall through to regex
            }
        } catch (error) {
            console.log(`Java Parser 解析失敗，使用 Regex 回退: ${modulePath}`, error);
        }

        // 回退到原有的 Regex 解析
        return this.analyzeModuleWithRegex(content, modulePath);
    }

    /**
     * 使用 AST 分析 Module（Java Parser 方式）
     */
    private analyzeModuleWithAST(cst: any, modulePath: string, content: string): ModuleInfo | null {
        const packageName = JavaParserWrapper.extractPackageName(cst);
        const className = JavaParserWrapper.extractClassName(cst);

        if (!className) {
            return null;
        }

        const bindings: BindingInfo[] = [];
        const lines = content.split('\n');

        // 提取類別中的方法
        const methods = this.extractClassMethods(cst);

        // [FIX] If no methods extracted from AST, fallback to regex
        if (methods.length === 0) {
            return null; // Will trigger regex fallback in analyzeModule
        }

        for (const method of methods) {
            // 檢查方法是否有 @Provides 或 @Binds 註解
            const annotations = this.extractMethodAnnotations(cst, method.node);

            if (annotations.includes('Provides') || annotations.some(a => a.endsWith('.Provides'))) {
                const binding = this.createBindingFromMethod(
                    method.node,
                    'provides',
                    modulePath,
                    className,
                    annotations,
                    lines
                );
                if (binding) {
                    bindings.push(binding);
                }
            } else if (annotations.includes('Binds') || annotations.some(a => a.endsWith('.Binds'))) {
                const binding = this.createBindingFromMethod(
                    method.node,
                    'binds',
                    modulePath,
                    className,
                    annotations,
                    lines
                );
                if (binding) {
                    bindings.push(binding);
                }
            }
        }

        return {
            name: className,
            packageName,
            filePath: modulePath,
            bindings
        };
    }

    /**
     * 使用 Regex 分析 Module（回退方式）
     */
    private analyzeModuleWithRegex(content: string, modulePath: string): ModuleInfo | null {
        const packageMatch = content.match(/^package\s+([\w.]+)\s*;/m);
        const packageName = packageMatch ? packageMatch[1] : '';

        const classMatch = content.match(/public\s+(?:abstract\s+)?class\s+(\w+)/);
        if (!classMatch) {
            return null;
        }

        const moduleName = classMatch[1];
        const bindings: BindingInfo[] = [];
        const lines = content.split('\n');

        // 分析 @Provides 方法
        for (let i = 0; i < lines.length; i++) {
            const line = lines[i];

            // 尋找 @Provides 註解
            if (line.includes('@Provides')) {
                // First, find the method declaration (within next 10 lines)
                let methodLine = -1;
                let returnType = '';
                let methodName = '';

                for (let j = i; j < Math.min(i + 10, lines.length); j++) {
                    const methodMatch = lines[j].match(/(\w+(?:<[^>]+>)?(?:\s*\[\])?)\s+(\w+)\s*\([^)]*\)/);
                    if (methodMatch) {
                        methodLine = j;
                        returnType = methodMatch[1].trim();
                        methodName = methodMatch[2];
                        break;
                    }
                }

                if (methodLine === -1) {
                    continue; // No method found, skip
                }

                // Only look at lines from @Provides to method declaration
                // This avoids capturing annotations from previous methods
                const contextLines = lines.slice(i, methodLine + 1).join('\n');

                const isMultibinding = contextLines.includes('@IntoSet') ||
                    contextLines.includes('@IntoMap') ||
                    contextLines.includes('@ElementsIntoSet') ||
                    contextLines.includes('@Multibinds');

                let scope: string | undefined;
                const scopeMatch = contextLines.match(/@(\w+Scope|Singleton)/);
                if (scopeMatch) {
                    scope = scopeMatch[1];
                }

                // [FIX] Extract qualifier with value: @Named("value") or @CustomQualifier
                let qualifier: string | undefined;
                let qualifierValue: string | undefined;
                // Match @Qualifier("value") or @Qualifier pattern
                const qualifierWithValueMatch = contextLines.match(/@(Named|Qualifier|\w+)\s*\(\s*["']?([^"')]+)["']?\s*\)/);

                if (qualifierWithValueMatch) {
                    const name = qualifierWithValueMatch[1];
                    // Skip non-qualifier annotations
                    if (name !== 'Provides' && name !== 'Binds' && name !== 'Singleton' &&
                        !name.includes('Scope') && name !== 'Module' &&
                        !name.includes('IntoSet') && !name.includes('IntoMap') && !name.includes('Multibinds')) {
                        qualifier = name;
                        qualifierValue = qualifierWithValueMatch[2];
                    }
                }

                const binding: BindingInfo = {
                    type: returnType,
                    providedBy: 'provides',
                    location: modulePath,
                    line: methodLine,
                    scope,
                    moduleName,
                    qualifier,
                    qualifierValue,
                    isMultibinding,
                    methodName
                };
                bindings.push(binding);
            }

            // 尋找 @Binds 方法
            if (line.includes('@Binds')) {
                // First, find the method declaration (within next 10 lines)
                let methodLine = -1;
                let returnType = '';
                let methodName = '';

                for (let j = i; j < Math.min(i + 10, lines.length); j++) {
                    const methodMatch = lines[j].match(/(\w+(?:<[^>]+>)?(?:\s*\[\])?)\s+(\w+)\s*\([^)]*\)/);
                    if (methodMatch) {
                        methodLine = j;
                        returnType = methodMatch[1].trim();
                        methodName = methodMatch[2];
                        break;
                    }
                }

                if (methodLine === -1) {
                    continue; // No method found, skip
                }

                // Only look at lines from @Binds to method declaration
                const contextLines = lines.slice(i, methodLine + 1).join('\n');

                const isMultibinding = contextLines.includes('@IntoSet') ||
                    contextLines.includes('@IntoMap') ||
                    contextLines.includes('@ElementsIntoSet');

                let scope: string | undefined;
                const scopeMatch = contextLines.match(/@(\w+Scope|Singleton)/);
                if (scopeMatch) {
                    scope = scopeMatch[1];
                }

                // [FIX] Extract qualifier with value
                let qualifier: string | undefined;
                let qualifierValue: string | undefined;
                const qualifierWithValueMatch = contextLines.match(/@(Named|Qualifier|\w+)\s*\(\s*["']?([^"')]+)["']?\s*\)/);

                if (qualifierWithValueMatch) {
                    const name = qualifierWithValueMatch[1];
                    if (name !== 'Provides' && name !== 'Binds' && name !== 'Singleton' &&
                        !name.includes('Scope') && name !== 'Module' &&
                        !name.includes('IntoSet') && !name.includes('IntoMap') && !name.includes('Multibinds')) {
                        qualifier = name;
                        qualifierValue = qualifierWithValueMatch[2];
                    }
                }

                const binding: BindingInfo = {
                    type: returnType,
                    providedBy: 'binds',
                    location: modulePath,
                    line: methodLine,
                    scope,
                    moduleName,
                    qualifier,
                    qualifierValue,
                    isMultibinding,
                    methodName
                };
                bindings.push(binding);
            }
        }

        return {
            name: moduleName,
            packageName,
            filePath: modulePath,
            bindings
        };
    }

    /**
     * 從 CST 中提取類別方法
     */
    private extractClassMethods(cst: any): Array<{ name: string; returnType: string; node: any; line?: number }> {
        const methods: Array<{ name: string; returnType: string; node: any; line?: number }> = [];

        if (!cst || !cst.children) {
            return methods;
        }

        const typeDeclarations = cst.children.typeDeclaration;
        if (!typeDeclarations || typeDeclarations.length === 0) {
            return methods;
        }

        for (const typeDecl of typeDeclarations) {
            if (!typeDecl || !typeDecl.children) {
                continue;
            }

            const typeDeclTyped = typeDecl as any;
            const classDecl = typeDeclTyped.children?.classDeclaration;
            if (!classDecl || classDecl.length === 0) {
                continue;
            }

            const classNode = classDecl[0];
            if (!classNode || !classNode.children) {
                continue;
            }

            const classNodeTyped = classNode as any;
            const classBody = classNodeTyped.children?.classBody;
            if (!classBody || classBody.length === 0) {
                continue;
            }

            const classBodyNode = classBody[0];
            if (!classBodyNode || !classBodyNode.children) {
                continue;
            }

            const classBodyNodeTyped = classBodyNode as any;
            const classBodyDeclarations = classBodyNodeTyped.children?.classBodyDeclaration;
            if (!classBodyDeclarations) {
                continue;
            }

            for (const bodyDecl of classBodyDeclarations) {
                if (!bodyDecl || !bodyDecl.children) {
                    continue;
                }

                const bodyDeclTyped = bodyDecl as any;
                const memberDecl = bodyDeclTyped.children?.classMemberDeclaration;
                if (!memberDecl || memberDecl.length === 0) {
                    continue;
                }

                const memberDeclNode = memberDecl[0];
                if (!memberDeclNode || !memberDeclNode.children) {
                    continue;
                }

                const memberDeclNodeTyped = memberDeclNode as any;
                const methodDecl = memberDeclNodeTyped.children?.methodDeclaration;
                if (methodDecl && methodDecl.length > 0) {
                    const methodNode = methodDecl[0];
                    if (!methodNode || !methodNode.children) {
                        continue;
                    }

                    const methodNodeTyped = methodNode as any;
                    const methodHeader = methodNodeTyped.children?.methodHeader;
                    if (!methodHeader || methodHeader.length === 0) {
                        continue;
                    }

                    const methodHeaderNode = methodHeader[0];
                    if (!methodHeaderNode || !methodHeaderNode.children) {
                        continue;
                    }

                    const methodHeaderNodeTyped = methodHeaderNode as any;
                    const methodDeclarator = methodHeaderNodeTyped.children?.methodDeclarator;
                    const result = methodHeaderNodeTyped.children?.result;

                    if (methodDeclarator && methodDeclarator.length > 0) {
                        const methodDeclaratorNode = methodDeclarator[0];
                        if (!methodDeclaratorNode || !methodDeclaratorNode.children) {
                            continue;
                        }

                        const methodDeclaratorNodeTyped = methodDeclaratorNode as any;
                        const identifier = methodDeclaratorNodeTyped.children?.Identifier;
                        if (!identifier || identifier.length === 0) {
                            continue;
                        }

                        const methodName = identifier[0].image;
                        const returnType = result && result.length > 0
                            ? JavaParserWrapper.typeToString(result[0])
                            : 'void';

                        methods.push({
                            name: methodName,
                            returnType,
                            node: methodNode,
                            line: methodNode.location?.startLine
                        });
                    }
                }
            }
        }

        return methods;
    }

    /**
     * 提取方法的註解
     */
    private extractMethodAnnotations(cst: any, methodNode: any): string[] {
        const annotations: string[] = [];

        if (!methodNode || !methodNode.children) {
            return annotations;
        }

        const methodTyped = methodNode as any;
        const methodModifiers = methodTyped.children?.methodModifier;
        if (!methodModifiers) {
            return annotations;
        }

        for (const modifier of methodModifiers) {
            if (!modifier || !modifier.children) {
                continue;
            }

            const modifierTyped = modifier as any;
            const annotation = modifierTyped.children?.annotation;
            if (annotation && annotation.length > 0) {
                const annotationNode = annotation[0];
                if (annotationNode && annotationNode.children) {
                    const annotationName = JavaParserWrapper.getAnnotationName(annotationNode);
                    if (annotationName) {
                        annotations.push(annotationName);
                    }
                }
            }
        }

        return annotations;
    }

    /**
     * 從方法資訊創建 Binding
     */
    private createBindingFromMethod(
        methodNode: any,
        providedBy: 'provides' | 'binds',
        modulePath: string,
        moduleName: string,
        annotations: string[],
        lines: string[]
    ): BindingInfo | null {
        if (!methodNode || !methodNode.children) {
            return null;
        }

        const methodTyped = methodNode as any;
        const methodHeader = methodTyped.children?.methodHeader;
        if (!methodHeader || methodHeader.length === 0) {
            return null;
        }

        const methodHeaderNode = methodHeader[0];
        if (!methodHeaderNode || !methodHeaderNode.children) {
            return null;
        }

        const methodHeaderNodeTyped = methodHeaderNode as any;
        const methodDeclarator = methodHeaderNodeTyped.children?.methodDeclarator;
        const result = methodHeaderNodeTyped.children?.result;

        if (!methodDeclarator || methodDeclarator.length === 0) {
            return null;
        }

        const methodDeclaratorNode = methodDeclarator[0];
        if (!methodDeclaratorNode || !methodDeclaratorNode.children) {
            return null;
        }

        const methodDeclaratorNodeTyped = methodDeclaratorNode as any;
        const identifier = methodDeclaratorNodeTyped.children?.Identifier;
        if (!identifier || identifier.length === 0) {
            return null;
        }

        const methodName = identifier[0].image;
        const returnType = result && result.length > 0
            ? JavaParserWrapper.typeToString(result[0])
            : 'void';

        // 提取 Scope
        let scope: string | undefined;
        for (const annotation of annotations) {
            if (annotation === 'Singleton' || annotation.endsWith('.Singleton')) {
                scope = 'Singleton';
                break;
            }
            if (annotation.includes('Scope') && !annotation.includes('Qualifier')) {
                const parts = annotation.split('.');
                scope = parts[parts.length - 1];
                break;
            }
        }

        // 提取 Qualifier
        let qualifier: string | undefined;
        let qualifierValue: string | undefined;
        for (const annotation of annotations) {
            // 排除不是 Qualifier 的註解
            if (annotation !== 'Provides' &&
                annotation !== 'Binds' &&
                !annotation.endsWith('.Provides') &&
                !annotation.endsWith('.Binds') &&
                annotation !== 'Singleton' &&
                !annotation.endsWith('.Singleton') &&
                !annotation.includes('Scope') &&
                !annotation.includes('IntoSet') &&
                !annotation.includes('IntoMap') &&
                !annotation.includes('ElementsIntoSet') &&
                !annotation.includes('Multibinds') &&
                // [FIX] Exclude Module annotation from being treated as a qualifier
                annotation !== 'Module' &&
                !annotation.endsWith('.Module') &&
                !annotation.startsWith('Module(')) {

                // Parse annotation in format: Name or Name(value) or Name("value")
                // Example: Named, Named("Database"), Named(Database)
                const annotationMatch = annotation.match(/^([A-Za-z_][\w.]*)(?:\((.+)\))?$/);
                if (annotationMatch) {
                    const parts = annotationMatch[1].split('.');
                    qualifier = parts.at(-1); // Get the simple name

                    if (annotationMatch[2]) {
                        // Extract value, removing quotes if present
                        qualifierValue = annotationMatch[2].replace(/^["']|["']$/g, '');
                    }
                }
                break;
            }
        }

        // 檢查是否為 Multibinding
        const isMultibinding = annotations.some(a =>
            a.includes('IntoSet') ||
            a.includes('IntoMap') ||
            a.includes('ElementsIntoSet') ||
            a.includes('Multibinds')
        );

        // 獲取行號（CST 行號從 1 開始，轉換為 0-based）
        const line = methodNode.location?.startLine
            ? methodNode.location.startLine - 1
            : 0;

        return {
            type: returnType,
            providedBy,
            location: modulePath,
            line,
            scope,
            moduleName,
            qualifier,
            qualifierValue,
            isMultibinding,
            methodName
        };
    }

    /**
     * 分析類別中的 @Inject constructor
     */
    async analyzeInjectConstructors(classPath: string): Promise<InjectConstructorInfo[]> {
        if (!fs.existsSync(classPath)) {
            return [];
        }

        const content = fs.readFileSync(classPath, 'utf-8');
        const constructors: InjectConstructorInfo[] = [];

        // 檢查是否有 @Inject constructor（支援多種格式）
        const injectConstructorRegex = /@Inject\s+(?:public\s+)?(\w+)\s*\(/g;
        let match;

        while ((match = injectConstructorRegex.exec(content)) !== null) {
            const className = match[1];
            const packageMatch = content.match(/^package\s+([\w.]+)\s*;/m);
            const packageName = packageMatch ? packageMatch[1] : '';

            // 計算行號
            const lines = content.substring(0, match.index).split('\n');
            const line = lines.length - 1;

            constructors.push({
                className,
                packageName,
                filePath: classPath,
                line
            });
        }

        return constructors;
    }

    /**
     * 分析類別中的 @Inject 欄位
     */
    async analyzeInjectFields(classPath: string): Promise<InjectFieldInfo[]> {
        if (!fs.existsSync(classPath)) {
            return [];
        }

        const content = fs.readFileSync(classPath, 'utf-8');
        const fields: InjectFieldInfo[] = [];
        const lines = content.split('\n');

        // 提取類別名稱和套件名稱
        const classMatch = content.match(/public\s+(?:abstract\s+)?(?:class|interface)\s+(\w+)/);
        const className = classMatch ? classMatch[1] : '';
        const packageMatch = content.match(/^package\s+([\w.]+)\s*;/m);
        const packageName = packageMatch ? packageMatch[1] : '';

        // 尋找 @Inject 欄位
        for (let i = 0; i < lines.length; i++) {
            const line = lines[i];

            if (line.includes('@Inject')) {
                // 尋找欄位定義（可能在下一行或幾行內）
                for (let j = i; j < Math.min(i + 5, lines.length); j++) {
                    // 匹配欄位定義：修飾符 類型 欄位名
                    const fieldMatch = lines[j].match(/(?:private|public|protected)?\s*(?:final\s+)?(\w+(?:<[^>]+>)?(?:\s*\[\])?)\s+(\w+)\s*[;=]/);
                    if (fieldMatch) {
                        const fieldType = fieldMatch[1].trim();
                        const fieldName = fieldMatch[2];

                        // 提取 Qualifier（在 @Inject 註解行）
                        let qualifier: string | undefined;
                        const qualifierMatch = line.match(/@(\w+)\s*(?:\([^)]*\))?/);
                        if (qualifierMatch && qualifierMatch[1] !== 'Inject') {
                            qualifier = qualifierMatch[1];
                        }

                        fields.push({
                            fieldName,
                            fieldType,
                            className,
                            packageName,
                            filePath: classPath,
                            line: j,
                            qualifier
                        });
                        break;
                    }
                }
            }
        }

        return fields;
    }

    /**
     * 尋找提供指定類型的 binding
     */
    async findBindingForType(typeName: string, workspaceRoot?: string): Promise<BindingInfo | null> {
        const root = workspaceRoot || this.workspaceRoot;

        // 先嘗試在 constructor injection 中尋找
        const javaFiles = await this.findJavaFilesRecursive(root);

        for (const filePath of javaFiles) {
            const content = fs.readFileSync(filePath, 'utf-8');

            // 檢查類別名稱是否匹配
            const classMatch = content.match(/public\s+(?:abstract\s+)?class\s+(\w+)/);
            if (classMatch && classMatch[1] === this.extractSimpleName(typeName)) {
                // 檢查是否有 @Inject constructor
                const constructors = await this.analyzeInjectConstructors(filePath);
                if (constructors.length > 0) {
                    const packageMatch = content.match(/^package\s+([\w.]+)\s*;/m);
                    const packageName = packageMatch ? packageMatch[1] : '';

                    return {
                        type: typeName,
                        providedBy: 'constructor',
                        location: filePath,
                        line: constructors[0].line
                    };
                }
            }
        }

        // 在 Modules 中尋找 @Provides 和 @Binds
        for (const filePath of javaFiles) {
            const moduleInfo = await this.analyzeModule(filePath);
            if (moduleInfo) {
                for (const binding of moduleInfo.bindings) {
                    if (binding.type === typeName ||
                        this.extractSimpleName(binding.type) === this.extractSimpleName(typeName)) {
                        return binding;
                    }
                }
            }
        }

        return null;
    }

    /**
     * 提取簡單類別名稱（不含套件）
     */
    private extractSimpleName(fullName: string): string {
        const parts = fullName.split('.');
        return parts[parts.length - 1].replace(/<.*>/, '').replace(/\[\]/, '');
    }

    /**
     * 遞迴尋找所有 Java 檔案
     */
    private async findJavaFilesRecursive(dir: string): Promise<string[]> {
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
                    const subFiles = await this.findJavaFilesRecursive(fullPath);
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

    /**
     * 檢查是否為 Dagger Module
     */
    private isDaggerModule(content: string): boolean {
        // 檢查是否有 @Module 註解
        if (!content.includes('@Module')) {
            return false;
        }

        // 檢查是否有 dagger.Module 的 import
        return content.includes('import dagger.Module') ||
            content.includes('import dagger.*') ||
            content.includes('@dagger.Module');
    }

    /**
     * 分析 Component 能提供哪些 binding
     */
    async analyzeComponentBindings(component: any): Promise<BindingInfo[]> {
        const bindings: BindingInfo[] = [];

        // 分析 Component 中直接提供的方法
        for (const method of component.methods || []) {
            bindings.push({
                type: method.returnType,
                providedBy: 'component',
                location: component.filePath,
                line: 0 // Component 方法沒有具體行號
            });
        }

        // 分析 Component 使用的 Modules
        for (const moduleName of component.modules || []) {
            // 嘗試找到 Module 檔案
            const modulePath = await this.findModuleFile(moduleName, component.packageName);
            if (modulePath) {
                const moduleInfo = await this.analyzeModule(modulePath);
                if (moduleInfo) {
                    bindings.push(...moduleInfo.bindings);
                }
            }
        }

        return bindings;
    }

    /**
     * 尋找 Module 檔案
     */
    private async findModuleFile(moduleName: string, basePackage: string): Promise<string | null> {
        // 簡化實現：在 workspace 中搜尋
        const searchPaths = [
            path.join(this.workspaceRoot, 'src', 'main', 'java'),
            path.join(this.workspaceRoot, 'src'),
            this.workspaceRoot
        ];

        for (const searchPath of searchPaths) {
            if (!fs.existsSync(searchPath)) {
                continue;
            }

            const modulePath = await this.findFileRecursive(searchPath, `${moduleName}.java`);
            if (modulePath) {
                return modulePath;
            }
        }

        return null;
    }

    /**
     * 遞迴搜尋檔案
     */
    private async findFileRecursive(dir: string, fileName: string): Promise<string | null> {
        try {
            const entries = fs.readdirSync(dir, { withFileTypes: true });

            for (const entry of entries) {
                const fullPath = path.join(dir, entry.name);

                if (entry.isDirectory() && !entry.name.startsWith('.') && entry.name !== 'node_modules') {
                    const found = await this.findFileRecursive(fullPath, fileName);
                    if (found) {
                        return found;
                    }
                } else if (entry.isFile() && entry.name === fileName) {
                    return fullPath;
                }
            }
        } catch (error) {
            // 忽略錯誤
        }

        return null;
    }

    /**
     * 尋找某個類型的 @Inject constructor
     * @param typeName 類型名稱（可能包含 qualifier）
     * @param searchPaths 搜尋路徑列表
     */
    async findInjectConstructor(typeName: string, searchPaths: string[]): Promise<boolean> {
        // 從 typeName 提取簡單類型名稱（移除 qualifier）
        const simpleType = typeName.split('@')[0].trim();
        const simpleClassName = this.extractSimpleName(simpleType);

        for (const searchPath of searchPaths) {
            if (!searchPath || !fs.existsSync(searchPath)) {
                continue;
            }

            try {
                const javaFiles = await this.findJavaFilesRecursive(searchPath);
                for (const filePath of javaFiles) {
                    // 快速檢查：文件名是否匹配
                    if (!path.basename(filePath, '.java').includes(simpleClassName)) {
                        continue;
                    }

                    const content = fs.readFileSync(filePath, 'utf-8');
                    // 檢查是否有 @Inject constructor
                    if (content.includes('@Inject') &&
                        (content.includes(`class ${simpleClassName}`) ||
                            content.includes(`public ${simpleClassName}(`))) {
                        const constructors = await this.analyzeInjectConstructors(filePath);
                        if (constructors.length > 0) {
                            return true;
                        }
                    }
                }
            } catch (e) {
                // 忽略錯誤
            }
        }

        return false;
    }

    /**
     * 尋找類型的使用位置
     * @param typeName 類型名稱
     */
    async findUsages(typeName: string): Promise<{ filePath: string; line: number; context: string }[]> {
        const usages: { filePath: string; line: number; context: string }[] = [];
        const simpleTypeName = this.extractSimpleName(typeName);

        try {
            const javaFiles = await this.findJavaFilesRecursive(this.workspaceRoot);

            for (const filePath of javaFiles) {
                const content = fs.readFileSync(filePath, 'utf-8');

                // 檢查文件是否包含這個類型
                if (!content.includes(simpleTypeName)) {
                    continue;
                }

                const lines = content.split('\n');
                for (let i = 0; i < lines.length; i++) {
                    const line = lines[i];
                    // 檢查是否為 @Inject 欄位、constructor 參數或 @Provides/@Binds 方法返回類型
                    if ((line.includes('@Inject') || line.includes('@Provides') || line.includes('@Binds')) &&
                        line.includes(simpleTypeName)) {
                        usages.push({
                            filePath,
                            line: i,
                            context: line.trim()
                        });
                    }
                    // 或者作為參數
                    else if (line.includes(simpleTypeName) &&
                        (line.includes('(') || line.includes(','))) {
                        // 可能是參數
                        usages.push({
                            filePath,
                            line: i,
                            context: line.trim()
                        });
                    }
                }
            }
        } catch (e) {
            console.error('Error finding usages:', e);
        }

        return usages;
    }
}
