import * as vscode from 'vscode';
import * as fs from 'fs';
import * as path from 'path';
import { DaggerComponentScanner, ComponentInfo } from './scanner';
import { BindingAnalyzer, BindingInfo } from './bindingAnalyzer';
import { ModuleResolver } from './moduleResolver';
import { I18n } from './i18n';

/**
 * 诊断错误类型
 */
export enum DiagnosticErrorType {
    MissingBinding = 'MISSING_BINDING',
    DuplicateBinding = 'DUPLICATE_BINDING',
    ScopeIncompatibility = 'SCOPE_INCOMPATIBILITY',
    CircularDependency = 'CIRCULAR_DEPENDENCY'
}

/**
 * 诊断错误信息
 */
export interface DiagnosticError {
    type: DiagnosticErrorType;
    message: string;
    filePath: string;
    line: number;
    range: vscode.Range;
    severity: vscode.DiagnosticSeverity;
    code: string;
    relatedInfo?: vscode.DiagnosticRelatedInformation[];
    // Quick Fix 数据
    missingType?: string; // 缺失的类型
    missingSubcomponent?: string; // 缺失的 Subcomponent (如果是 Builder)
    duplicateBindings?: BindingInfo[]; // 重复的绑定
    componentName?: string; // 相关的 Component
    scope?: string; // 相关的 Scope
    circularPath?: string[]; // 循环依赖路径
}

/**
 * 高级诊断提供者
 * 检测重复绑定、作用域不相容、循环依赖、缺失绑定等错误
 */
export class AdvancedDiagnosticsProvider {
    private diagnosticCollection: vscode.DiagnosticCollection;
    private workspaceRoot: string;
    private stubDirectory: string;
    private scanner: DaggerComponentScanner;
    private bindingAnalyzer: BindingAnalyzer;
    private moduleResolver: ModuleResolver;

    // Cache for incremental scanning
    private scanCache: Map<string, { mtime: number, components: ComponentInfo[] }> = new Map();

    constructor(
        workspaceRoot: string,
        stubDirectory: string,
        scanner: DaggerComponentScanner,
        bindingAnalyzer: BindingAnalyzer,
        moduleResolver: ModuleResolver
    ) {
        this.workspaceRoot = workspaceRoot;
        this.stubDirectory = stubDirectory;
        this.scanner = scanner;
        this.bindingAnalyzer = bindingAnalyzer;
        this.moduleResolver = moduleResolver;
        this.diagnosticCollection = vscode.languages.createDiagnosticCollection('dagger-advanced');
    }

    /**
     * 执行诊断分析
     */
    async analyze(): Promise<void> {
        this.diagnosticCollection.clear();

        const diagnostics: Map<string, vscode.Diagnostic[]> = new Map();

        // 增量扫瞄
        const javaFiles = await this.findJavaFilesRecursive(this.workspaceRoot);
        const components: ComponentInfo[] = [];
        const processedFiles = new Set<string>();

        for (const filePath of javaFiles) {
            // Skip generated files
            if (filePath.includes(`${path.sep}bin${path.sep}`) ||
                filePath.includes(`${path.sep}build${path.sep}`) ||
                filePath.includes(`${path.sep}out${path.sep}`) ||
                filePath.includes(`${path.sep}target${path.sep}`) ||
                filePath.includes(`${path.sep}generated${path.sep}`)) {
                continue;
            }

            try {
                const stats = fs.statSync(filePath);
                const mtime = stats.mtimeMs;
                const cached = this.scanCache.get(filePath);

                if (cached && cached.mtime === mtime) {
                    components.push(...cached.components);
                } else {
                    const fileComponents = await this.scanner.scanFile(filePath);
                    this.scanCache.set(filePath, { mtime, components: fileComponents });
                    components.push(...fileComponents);
                }
                processedFiles.add(filePath);
            } catch (e) {
                console.error(`Error scanning file ${filePath}`, e);
            }
        }

        // Cleanup cache for deleted files
        for (const cachedPath of this.scanCache.keys()) {
            if (!processedFiles.has(cachedPath)) {
                this.scanCache.delete(cachedPath);
            }
        }

        if (components.length === 0) {
            return;
        }

        // 1. 检测缺失绑定
        const missingBindingErrors = await this.detectMissingBindings(components);
        this.addDiagnostics(diagnostics, missingBindingErrors);

        // 2. 检测重复绑定
        const duplicateBindingErrors = await this.detectDuplicateBindings(components);
        this.addDiagnostics(diagnostics, duplicateBindingErrors);

        // 3. 检测作用域不相容
        const scopeErrors = await this.detectScopeIncompatibilities(components);
        this.addDiagnostics(diagnostics, scopeErrors);

        // 4. 检测循环依赖
        const circularDependencyErrors = this.detectCircularDependencies(components);
        this.addDiagnostics(diagnostics, circularDependencyErrors);

        // 5. 检测最佳实践违规
        const bestPracticeErrors = await this.detectBestPracticeViolations(components);
        this.addDiagnostics(diagnostics, bestPracticeErrors);

        // 应用诊断到文件
        for (const [filePath, fileDiagnostics] of diagnostics) {
            const uri = vscode.Uri.file(filePath);
            this.diagnosticCollection.set(uri, fileDiagnostics);
        }
    }

    /**
     * 检测缺失绑定
     */
    private async detectMissingBindings(components: ComponentInfo[]): Promise<DiagnosticError[]> {
        const errors: DiagnosticError[] = [];

        for (const component of components) {
            // 获取 Component 需要的所有类型
            const requiredTypes = new Set<string>();

            // 从 Component 方法中提取返回类型
            for (const method of component.methods || []) {
                // 忽略 void 返回類型 (Members Injection 方法)
                if (method.returnType === 'void') {
                    continue;
                }

                // 忽略 Subcomponent Factory 方法 (返回类型是 Subcomponent)
                // 檢查返回類型是否為已知的 Subcomponent
                const returnTypeSimple = this.extractSimpleName(method.returnType);
                const isSubcomponent = components.some(c => c.name === returnTypeSimple && c.isSubcomponent);
                if (isSubcomponent) {
                    continue;
                }

                // 忽略 Builder/Factory (通常是 Component 自身的一部分)
                if (method.returnType.endsWith('.Builder') || method.returnType.endsWith('.Factory')) {
                    continue;
                }

                // [FIX] Support Qualifiers
                let qualifier: string | undefined;
                let qualifierValue: string | undefined;

                if (method.annotations) {
                    for (const ann of method.annotations) {
                        // ann is like "@Named("Secure")" or "@MyQualifier"
                        const match = ann.match(/@(\w+)(?:\s*\(([^)]*)\))?/);
                        if (match) {
                            const name = match[1];
                            const value = match[2] ? match[2].replace(/"/g, '').trim() : undefined;

                            // Check if it's a known qualifier (Named or anything else?)
                            // For now assume all annotations on provision methods are potential qualifiers
                            // In reality, should check against list or meta-annotations.
                            // But usually Provision methods have constraints.
                            if (name === 'Named' || name.endsWith('Named') || name.includes('Qualifier')) {
                                qualifier = name;
                                if (qualifier.endsWith('Named')) qualifier = 'Named'; // Normalize
                                qualifierValue = value;
                                break;
                            }
                        }
                    }
                }

                // Construct key
                const key = this.makeKey(method.returnType, qualifier, qualifierValue);
                requiredTypes.add(key);
            }

            // 注意: Component 方法的參數 (例如 inject(MainActivity activity) 或 subcomponent(Module m))
            // 是調用者提供的依賴或注入目標，不需要從 Dagger Graph 中提供，因此不加入 requiredTypes。

            // 获取 Component 能提供的所有绑定
            const availableBindings = await this.getComponentBindings(component);
            const availableTypes = new Set<string>();
            availableBindings.forEach(binding => {
                const key = this.getBindingKey(binding);
                availableTypes.add(key);
            });

            // 檢查 Component 自身的 Builder/@BindsInstance 提供的綁定
            // 這部分比較難完全從靜態分析獲取，但我們嘗試檢查簡單的情況
            // @BindsInstance 通常在 Builder/Factory 中

            // 检查缺失的绑定
            for (const requiredType of requiredTypes) {
                if (!availableTypes.has(requiredType)) {
                    // Check 1: Is this type the Component itself or its Builder/Factory?
                    // (Double check, logic moved above but safe to keep or clean up)
                    if (requiredType === component.name ||
                        requiredType.endsWith(`.${component.name}`) ||
                        requiredType === `${component.name}.Builder` ||
                        requiredType === `${component.name}.Factory` ||
                        requiredType === 'Builder' ||
                        requiredType === 'Factory' ||
                        requiredType.endsWith('.Builder') ||
                        requiredType.endsWith('.Factory')) {
                        continue;
                    }

                    // Check 2: extra check for subcomponent in case of full package name match failure above
                    const isSubcomponent = components.some(c => c.name === this.extractSimpleName(requiredType) && c.isSubcomponent);
                    if (isSubcomponent) {
                        continue;
                    }

                    // 检查是否有 @Inject constructor（包括 stub 目录）
                    const hasInjectConstructor = await this.bindingAnalyzer.findInjectConstructor(
                        requiredType,
                        [this.workspaceRoot, this.stubDirectory]
                    );

                    // 檢查是否為 Subcomponent Builder
                    let missingSubcomponent: string | undefined;
                    if (requiredType.endsWith('.Builder')) {
                        // 嘗試從類型名稱推斷 Component 名稱
                        // 例如: com.example.UserComponent.Builder -> UserComponent
                        // 或者簡寫: UserComponent.Builder -> UserComponent
                        const parentType = requiredType.substring(0, requiredType.lastIndexOf('.Builder'));
                        const simpleParentName = parentType.split('.').pop();

                        // 在已掃描的 Components 中尋找
                        const subcomponent = components.find(c =>
                            c.isSubcomponent &&
                            (c.name === simpleParentName || c.name === parentType)
                        );

                        if (subcomponent) {
                            missingSubcomponent = subcomponent.name;
                        }
                    }

                    if (!hasInjectConstructor) {
                        const filePath = component.filePath;
                        const line = this.findComponentLine(filePath, component.name);
                        const range = new vscode.Range(
                            new vscode.Position(line, 0),
                            new vscode.Position(line, 200)
                        );

                        // [ENHANCED] Build message with hints about available alternatives
                        let message = I18n.t('diagnostics.missingBinding', { type: requiredType });

                        // Find if there are similar bindings (same type, different qualifier)
                        const simpleReqType = this.extractSimpleName(requiredType.split('@')[0]);
                        const alternativeBindings = await this.findAlternativeBindings(availableBindings, simpleReqType);

                        if (alternativeBindings.length > 0) {
                            const altKeys = alternativeBindings.map(b => this.getBindingKey(b));
                            message += `\n\nHint: Found similar bindings with different qualifiers:\n  - ${altKeys.join('\n  - ')}`;
                        }

                        const error: DiagnosticError = {
                            type: DiagnosticErrorType.MissingBinding,
                            message,
                            filePath,
                            line,
                            range,
                            severity: vscode.DiagnosticSeverity.Error,
                            code: DiagnosticErrorType.MissingBinding,
                            missingType: requiredType,
                            componentName: component.name
                        };

                        if (missingSubcomponent) {
                            error.missingSubcomponent = missingSubcomponent;
                            error.message += ` (Subcomponent Builder missing form Module)`;
                        }

                        errors.push(error);
                    }
                }
            }
        }

        return errors;
    }

    /**
     * 检测重复绑定
     */
    private async detectDuplicateBindings(components: ComponentInfo[]): Promise<DiagnosticError[]> {
        const errors: DiagnosticError[] = [];
        const bindingMap = new Map<string, BindingInfo[]>();

        // 收集所有绑定
        for (const component of components) {
            const bindings = await this.getComponentBindings(component);
            for (const binding of bindings) {
                const key = this.getBindingKey(binding);
                if (!bindingMap.has(key)) {
                    bindingMap.set(key, []);
                }
                bindingMap.get(key)!.push(binding);
            }
        }

        // 检查重复（只检查非 stub 目录中的绑定）
        for (const [key, bindings] of bindingMap) {
            // 过滤掉 stub 目录中的绑定
            const nonStubBindings = bindings.filter(b =>
                !b.location || !b.location.startsWith(this.stubDirectory)
            );

            // 如果是 Multibinding (IntoSet, IntoMap)，則允許多個綁定
            const isMultibinding = nonStubBindings.some(b => b.isMultibinding);
            if (isMultibinding) {
                continue;
            }

            if (nonStubBindings.length > 1) {
                // 检查是否真的是重复（考虑 qualifier）
                const withoutQualifier = nonStubBindings.filter(b => !b.qualifier);
                if (withoutQualifier.length > 1) {
                    // 找到第一个绑定的位置
                    const firstBinding = withoutQualifier[0];
                    const filePath = firstBinding.location;
                    const line = firstBinding.line;

                    errors.push({
                        type: DiagnosticErrorType.DuplicateBinding,
                        message: I18n.t('diagnostics.duplicateBinding', {
                            type: firstBinding.type,
                            count: withoutQualifier.length
                        }),
                        filePath,
                        line,
                        range: new vscode.Range(
                            new vscode.Position(line, 0),
                            new vscode.Position(line, 200)
                        ),
                        severity: vscode.DiagnosticSeverity.Error,
                        code: DiagnosticErrorType.DuplicateBinding,
                        duplicateBindings: withoutQualifier
                    });
                }
            }
        }

        return errors;
    }

    /**
     * 检测作用域不相容
     */
    private async detectScopeIncompatibilities(components: ComponentInfo[]): Promise<DiagnosticError[]> {
        const errors: DiagnosticError[] = [];

        for (const component of components) {
            // 获取 Component 的 scope（如果有）
            const componentScope = this.getComponentScope(component.filePath);

            if (!componentScope) {
                continue;
            }

            // 检查 Module 中的 binding scope（跳过 stub 目录中的绑定）
            const bindings = await this.getComponentBindings(component);
            for (const binding of bindings) {
                // 跳过 stub 目录中的绑定，避免误报
                if (binding.location && binding.location.startsWith(this.stubDirectory)) {
                    continue;
                }

                if (binding.scope && binding.scope !== componentScope && binding.scope !== 'Singleton') {
                    // Singleton 可以在任何 scope 中使用
                    if (componentScope === 'Singleton' && binding.scope !== 'Singleton') {
                        // Component 是 Singleton，但 binding 不是，这是不兼容的
                        errors.push({
                            type: DiagnosticErrorType.ScopeIncompatibility,
                            message: I18n.t('diagnostics.scopeIncompatibility', {
                                bindingScope: binding.scope,
                                componentScope: componentScope,
                                type: binding.type
                            }),
                            filePath: binding.location,
                            line: binding.line,
                            range: new vscode.Range(
                                new vscode.Position(binding.line, 0),
                                new vscode.Position(binding.line, 200)
                            ),
                            severity: vscode.DiagnosticSeverity.Warning,
                            code: DiagnosticErrorType.ScopeIncompatibility,
                            componentName: component.name,
                            scope: binding.scope
                        });
                    }
                }
            }
        }

        return errors;
    }

    /**
     * 检测循环依赖
     */
    private detectCircularDependencies(components: ComponentInfo[]): DiagnosticError[] {
        const errors: DiagnosticError[] = [];
        const visited = new Set<string>();
        const recursionStack = new Set<string>();
        const componentMap = new Map<string, ComponentInfo>();

        components.forEach(comp => {
            componentMap.set(comp.name, comp);
        });

        const findCycle = (componentName: string, path: string[]): string[] | null => {
            if (recursionStack.has(componentName)) {
                // 找到循环
                const cycleStart = path.indexOf(componentName);
                return path.slice(cycleStart).concat(componentName);
            }

            if (visited.has(componentName)) {
                return null;
            }

            visited.add(componentName);
            recursionStack.add(componentName);
            path.push(componentName);

            const component = componentMap.get(componentName);
            if (component) {
                for (const dep of component.dependencies || []) {
                    const cycle = findCycle(dep, [...path]);
                    if (cycle) {
                        return cycle;
                    }
                }
            }

            recursionStack.delete(componentName);
            return null;
        };

        for (const component of components) {
            if (!visited.has(component.name)) {
                const cycle = findCycle(component.name, []);
                if (cycle && cycle.length > 1) {
                    const filePath = component.filePath;
                    const line = this.findComponentLine(filePath, component.name);
                    errors.push({
                        type: DiagnosticErrorType.CircularDependency,
                        message: I18n.t('diagnostics.circularDependency', {
                            path: cycle.join(' → ')
                        }),
                        filePath,
                        line,
                        range: new vscode.Range(
                            new vscode.Position(line, 0),
                            new vscode.Position(line, 200)
                        ),
                        severity: vscode.DiagnosticSeverity.Error,
                        code: DiagnosticErrorType.CircularDependency,
                        componentName: component.name,
                        circularPath: cycle
                    });
                }
            }
        }

        return errors;
    }

    /**
     * 檢測最佳實踐違規 (例如: 未限定的 Primitive 注入)
     */
    private async detectBestPracticeViolations(components: ComponentInfo[]): Promise<DiagnosticError[]> {
        const errors: DiagnosticError[] = [];
        const primitiveTypes = new Set(['String', 'Integer', 'int', 'Boolean', 'boolean', 'Long', 'long', 'Double', 'double', 'Float', 'float']);

        for (const component of components) {
            const bindings = await this.getComponentBindings(component);
            for (const binding of bindings) {
                // 跳過 stub 目錄
                if (binding.location && binding.location.startsWith(this.stubDirectory)) {
                    continue;
                }

                const simpleType = this.extractSimpleName(binding.type);
                if (primitiveTypes.has(simpleType) && !binding.qualifier) {
                    errors.push({
                        type: DiagnosticErrorType.ScopeIncompatibility, // Reuse or add new type if strictly needed, using ScopeIncompatibility as placeholder or generic Warning
                        message: `Injecting primitive type '${simpleType}' without a Qualifier is discouraged. Consider using @Named or a custom @Qualifier.`,
                        filePath: binding.location,
                        line: binding.line,
                        range: new vscode.Range(
                            new vscode.Position(binding.line, 0),
                            new vscode.Position(binding.line, 200)
                        ),
                        severity: vscode.DiagnosticSeverity.Warning,
                        code: 'PRIMITIVE_INJECTION',
                        componentName: component.name
                    });
                }
            }
        }
        return errors;
    }

    /**
     * 获取 Component 的所有绑定
     */
    private async getComponentBindings(component: ComponentInfo): Promise<BindingInfo[]> {
        const bindings: BindingInfo[] = [];

        // 从 Modules 中获取绑定（包括 stub 目录）
        for (const moduleName of component.modules || []) {
            // 先在原始目录中查找
            let modulePath = await this.moduleResolver.resolve(moduleName, {
                componentFilePath: component.filePath,
                componentPackage: component.packageName
            });

            // 如果原始目录找不到，尝试在 stub 目录中查找
            if (!modulePath && this.stubDirectory) {
                modulePath = await this.findModuleInStubDirectory(moduleName);
            }

            if (modulePath) {
                const moduleInfo = await this.bindingAnalyzer.analyzeModule(modulePath);
                if (moduleInfo) {
                    bindings.push(...moduleInfo.bindings);
                }
            }
        }

        // 从依赖的 Component 中获取绑定
        for (const depName of component.dependencies || []) {
            const depComponents = await this.scanner.scan();
            const depComponent = depComponents.find(c => c.name === depName);
            if (depComponent) {
                const depBindings = await this.getComponentBindings(depComponent);
                bindings.push(...depBindings);
            }
        }

        return bindings;
    }

    /**
     * 在 stub 目录中查找 Module
     */
    private async findModuleInStubDirectory(moduleName: string): Promise<string | null> {
        if (!fs.existsSync(this.stubDirectory)) {
            return null;
        }

        const moduleFileName = `${moduleName}.java`;
        const files = await this.findJavaFilesRecursive(this.stubDirectory);

        for (const filePath of files) {
            const fileName = path.basename(filePath);
            if (fileName === moduleFileName) {
                return filePath;
            }
        }

        return null;
    }

    /**
     * 递归查找 Java 文件
     */
    private async findJavaFilesRecursive(dir: string): Promise<string[]> {
        const files: string[] = [];

        if (!fs.existsSync(dir)) {
            return files;
        }

        try {
            const entries = fs.readdirSync(dir, { withFileTypes: true });
            for (const entry of entries) {
                const fullPath = path.join(dir, entry.name);
                if (entry.isDirectory() && !entry.name.startsWith('.')) {
                    const subFiles = await this.findJavaFilesRecursive(fullPath);
                    files.push(...subFiles);
                } else if (entry.isFile() && entry.name.endsWith('.java')) {
                    files.push(fullPath);
                }
            }
        } catch (error) {
            // 忽略错误
        }

        return files;
    }

    /**
     * 获取绑定的唯一键（类型 + qualifier + value）
     */
    private getBindingKey(binding: BindingInfo): string {
        return this.makeKey(binding.type, binding.qualifier, binding.qualifierValue);
    }

    private makeKey(type: string, qualifier?: string, value?: string): string {
        if (qualifier) {
            if (value) {
                return `${type}@${qualifier}(${value})`;
            }
            return `${type}@${qualifier}`;
        }
        return type;
    }

    /**
     * 提取参数类型
     */
    private extractParameterTypes(parameters: string): string[] {
        const types: string[] = [];
        // 简单的参数解析（可以改进）
        const paramRegex = /(@\w+\s+)?(\w+(?:<[^>]+>)?(?:\s*\[\])?)\s+\w+/g;
        let match;
        while ((match = paramRegex.exec(parameters)) !== null) {
            types.push(match[2]);
        }
        return types;
    }

    /**
     * 檢查 Component 是否透過 @BindsInstance 提供了該類型
     */
    private async checkBindsInstance(filePath: string, typeName: string): Promise<boolean> {
        if (!fs.existsSync(filePath)) {
            return false;
        }

        try {
            const content = fs.readFileSync(filePath, 'utf-8');
            // 簡單檢查：搜尋 @BindsInstance 並且參數類型匹配
            // @BindsInstance Builder userId(String userId);
            // 匹配: @BindsInstance ... String ...
            const simpleType = this.extractSimpleName(typeName);
            const regex = new RegExp(`@BindsInstance[\\s\\S]*?${simpleType}`, 'g');

            // 這是一個非常粗略的檢查，但為了快速修復 False Positive
            if (regex.test(content)) {
                return true;
            }

            // 檢查是否有包含該類型的 Builder/Factory 方法
            // interface Builder { @BindsInstance Builder foo(Foo foo); }
            if (content.includes(`@BindsInstance`) && content.includes(simpleType)) {
                return true;
            }
        } catch (e) {
            console.error('Error checking BindsInstance', e);
        }

        return false;
    }

    /**
     * 提取簡單類別名稱
     */
    private extractSimpleName(fullName: string): string {
        return fullName.split('.').pop() || fullName;
    }

    /**
     * Find bindings of the same type but with different qualifiers
     */
    private async findAlternativeBindings(allBindings: BindingInfo[], simpleTypeName: string): Promise<BindingInfo[]> {
        return allBindings.filter(b => {
            const bindingSimpleName = this.extractSimpleName(b.type);
            return bindingSimpleName === simpleTypeName;
        });
    }

    /**
     * 获取 Component 的 scope
     */
    private getComponentScope(filePath: string): string | null {
        if (!fs.existsSync(filePath)) {
            return null;
        }

        const content = fs.readFileSync(filePath, 'utf-8');
        const scopeMatch = content.match(/@(\w+Scope|Singleton)/);
        return scopeMatch ? scopeMatch[1] : null;
    }

    /**
     * 查找 Component 定义的行号
     */
    private findComponentLine(filePath: string, componentName: string): number {
        if (!fs.existsSync(filePath)) {
            return 0;
        }

        const content = fs.readFileSync(filePath, 'utf-8');
        const lines = content.split('\n');
        for (let i = 0; i < lines.length; i++) {
            if (lines[i].includes(`interface ${componentName}`) ||
                lines[i].includes(`class ${componentName}`)) {
                return i;
            }
        }
        return 0;
    }

    /**
     * 添加诊断到集合
     */
    private addDiagnostics(
        diagnostics: Map<string, vscode.Diagnostic[]>,
        errors: DiagnosticError[]
    ): void {
        for (const error of errors) {
            if (!diagnostics.has(error.filePath)) {
                diagnostics.set(error.filePath, []);
            }

            const diagnostic = new vscode.Diagnostic(
                error.range,
                error.message,
                error.severity
            );

            diagnostic.source = 'Dagger';
            diagnostic.code = {
                value: error.code,
                target: vscode.Uri.parse(`https://dagger.dev/errors#${error.code}`)
            };

            // 添加相关信息和 Quick Fix 数据
            if (error.relatedInfo) {
                diagnostic.relatedInformation = error.relatedInfo;
            }

            // 将错误数据存储在 diagnostic 中（用于 Quick Fix）
            (diagnostic as any).daggerError = error;

            diagnostics.get(error.filePath)!.push(diagnostic);
        }
    }

    /**
     * 清除所有诊断
     */
    clear(): void {
        this.diagnosticCollection.clear();
    }

    /**
     * 获取诊断集合
     */
    getDiagnosticCollection(): vscode.DiagnosticCollection {
        return this.diagnosticCollection;
    }
}
