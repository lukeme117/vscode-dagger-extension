import * as fs from 'fs';
import * as path from 'path';

/**
 * Binding 資訊
 */
export interface BindingInfo {
    type: string;           // 類型名稱（例如：com.example.Foo）
    providedBy: string;     // 提供方式：'constructor' | 'provides' | 'binds'
    location: string;        // 檔案路徑
    line: number;           // 行號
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
}

/**
 * Binding 分析器
 * 分析 @Provides、@Binds、@Inject constructor
 */
export class BindingAnalyzer {
    constructor(private workspaceRoot: string) {}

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
                // 找到對應的方法定義（通常在下一行或幾行內）
                for (let j = i; j < Math.min(i + 10, lines.length); j++) {
                    const methodMatch = lines[j].match(/(\w+)\s+(\w+)\s*\([^)]*\)/);
                    if (methodMatch) {
                        const returnType = methodMatch[1];
                        const methodName = methodMatch[2];
                        
                        bindings.push({
                            type: returnType,
                            providedBy: 'provides',
                            location: modulePath,
                            line: j
                        });
                        break;
                    }
                }
            }

            // 尋找 @Binds 方法
            if (line.includes('@Binds')) {
                for (let j = i; j < Math.min(i + 10, lines.length); j++) {
                    const methodMatch = lines[j].match(/(\w+)\s+(\w+)\s*\([^)]*\)/);
                    if (methodMatch) {
                        const returnType = methodMatch[1];
                        
                        bindings.push({
                            type: returnType,
                            providedBy: 'binds',
                            location: modulePath,
                            line: j
                        });
                        break;
                    }
                }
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
     * 分析類別中的 @Inject constructor
     */
    async analyzeInjectConstructors(classPath: string): Promise<InjectConstructorInfo[]> {
        if (!fs.existsSync(classPath)) {
            return [];
        }

        const content = fs.readFileSync(classPath, 'utf-8');
        const constructors: InjectConstructorInfo[] = [];

        // 檢查是否有 @Inject constructor
        const injectConstructorRegex = /@Inject\s+public\s+(\w+)\s*\(/g;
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
}
