import * as fs from 'fs';
import * as path from 'path';
import { ProjectEnvironment } from './projectEnvironment';

export class ModuleResolver {
    private cache: Map<string, string | null> = new Map();
    private importCache: Map<string, string[]> = new Map();

    constructor(private workspaceRoot: string) { }

    async resolve(
        moduleName: string,
        options: { componentFilePath?: string; componentPackage?: string }
    ): Promise<string | null> {
        const cacheKey = `${moduleName}|${options.componentFilePath || ''}|${options.componentPackage || ''}`;
        if (this.cache.has(cacheKey)) {
            return this.cache.get(cacheKey) || null;
        }

        const projectEnv = new ProjectEnvironment(this.workspaceRoot);
        const generatedPaths = projectEnv.getGeneratedSourcePaths();

        const searchPaths = [
            path.join(this.workspaceRoot, 'src', 'main', 'java'),
            path.join(this.workspaceRoot, 'src', 'test', 'java'),
            ...generatedPaths,
            path.join(this.workspaceRoot, 'src'),
            this.workspaceRoot
        ];

        let resolved: string | null = null;

        // 1) Fully qualified module name
        if (moduleName.includes('.')) {
            resolved = this.resolveQualifiedName(moduleName, searchPaths);
        }

        // 2) Explicit imports from component file
        if (!resolved && options.componentFilePath) {
            const imports = this.extractImports(options.componentFilePath);
            const exactImport = imports.find(i => i.endsWith(`.${moduleName}`));
            if (exactImport) {
                resolved = this.resolveQualifiedName(exactImport, searchPaths);
            }
        }

        // 3) Same package as component
        if (!resolved && options.componentPackage) {
            for (const searchPath of searchPaths) {
                const candidate = path.join(
                    searchPath,
                    ...options.componentPackage.split('.'),
                    `${moduleName}.java`
                );
                if (fs.existsSync(candidate)) {
                    resolved = candidate;
                    break;
                }
            }
        }

        // 4) Wildcard imports
        if (!resolved && options.componentFilePath) {
            const imports = this.extractImports(options.componentFilePath);
            const wildcardImports = imports.filter(i => i.endsWith('.*'));
            for (const wildcard of wildcardImports) {
                const base = wildcard.replace(/\.\*$/, '');
                for (const searchPath of searchPaths) {
                    const candidate = path.join(searchPath, ...base.split('.'), `${moduleName}.java`);
                    if (fs.existsSync(candidate)) {
                        resolved = candidate;
                        break;
                    }
                }
                if (resolved) {
                    break;
                }
            }
        }

        // 5) Fallback recursive search
        if (!resolved) {
            for (const searchPath of searchPaths) {
                if (!fs.existsSync(searchPath)) {
                    continue;
                }
                const results = this.findFilesByName(searchPath, `${moduleName}.java`);
                if (results.length > 0) {
                    resolved = results[0];
                    break;
                }
            }
        }

        this.cache.set(cacheKey, resolved);
        return resolved;
    }

    private resolveQualifiedName(qualifiedName: string, searchPaths: string[]): string | null {
        for (const searchPath of searchPaths) {
            const candidate = path.join(searchPath, ...qualifiedName.split('.')) + '.java';
            if (fs.existsSync(candidate)) {
                return candidate;
            }
        }
        return null;
    }

    private extractImports(filePath: string): string[] {
        if (this.importCache.has(filePath)) {
            return this.importCache.get(filePath) || [];
        }

        if (!filePath || !fs.existsSync(filePath)) {
            return [];
        }
        try {
            const content = fs.readFileSync(filePath, 'utf-8');
            const matches = content.match(/^import\s+([\w.]+)\s*;$/gm) || [];
            const imports = matches.map(m => m.replace(/^import\s+/, '').replace(/;$/, '').trim());
            this.importCache.set(filePath, imports);
            return imports;
        } catch {
            return [];
        }
    }

    private findFilesByName(dir: string, fileName: string): string[] {
        const results: string[] = [];
        try {
            const entries = fs.readdirSync(dir, { withFileTypes: true });
            for (const entry of entries) {
                const fullPath = path.join(dir, entry.name);
                if (entry.isDirectory() && !entry.name.startsWith('.') && entry.name !== 'node_modules') {
                    results.push(...this.findFilesByName(fullPath, fileName));
                } else if (entry.isFile() && entry.name === fileName) {
                    results.push(fullPath);
                }
            }
        } catch {
            // ignore
        }
        return results;
    }
}
