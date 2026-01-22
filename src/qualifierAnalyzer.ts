import * as fs from 'fs';
import * as path from 'path';
import { QualifierInfo, MapKeyInfo } from './bindingAnalyzer';

/**
 * Qualifier 分析器
 * 分析 @Qualifier 和 @MapKey 註解
 */
export class QualifierAnalyzer {
    constructor(private workspaceRoot: string) {}

    /**
     * 尋找所有 Qualifier 定義
     */
    async findQualifiers(): Promise<QualifierInfo[]> {
        const qualifiers: QualifierInfo[] = [];
        const javaFiles = await this.findJavaFiles(this.workspaceRoot);
        
        for (const filePath of javaFiles) {
            const fileQualifiers = await this.analyzeFileForQualifiers(filePath);
            qualifiers.push(...fileQualifiers);
        }
        
        return qualifiers;
    }

    /**
     * 尋找所有 MapKey 定義
     */
    async findMapKeys(): Promise<MapKeyInfo[]> {
        const mapKeys: MapKeyInfo[] = [];
        const javaFiles = await this.findJavaFiles(this.workspaceRoot);
        
        for (const filePath of javaFiles) {
            const fileMapKeys = await this.analyzeFileForMapKeys(filePath);
            mapKeys.push(...fileMapKeys);
        }
        
        return mapKeys;
    }

    /**
     * 分析檔案中的 Qualifier
     */
    private async analyzeFileForQualifiers(filePath: string): Promise<QualifierInfo[]> {
        if (!fs.existsSync(filePath)) {
            return [];
        }

        const content = fs.readFileSync(filePath, 'utf-8');
        const qualifiers: QualifierInfo[] = [];
        
        // 檢查是否包含 @Qualifier
        if (!content.includes('@Qualifier') && !content.includes('@dagger.Qualifier')) {
            return qualifiers;
        }

        const packageMatch = content.match(/^package\s+([\w.]+)\s*;/m);
        const packageName = packageMatch ? packageMatch[1] : '';
        const lines = content.split('\n');

        // 尋找 @Qualifier 註解
        for (let i = 0; i < lines.length; i++) {
            const line = lines[i];
            
            if (line.includes('@Qualifier')) {
                // 尋找對應的註解定義（通常是 @interface）
                for (let j = i; j < Math.min(i + 10, lines.length); j++) {
                    const interfaceMatch = lines[j].match(/@interface\s+(\w+)/);
                    if (interfaceMatch) {
                        const qualifierName = interfaceMatch[1];
                        
                        // 提取值（如果有）
                        let value: string | undefined;
                        const valueMatch = line.match(/value\s*=\s*"([^"]+)"/);
                        if (valueMatch) {
                            value = valueMatch[1];
                        }
                        
                        qualifiers.push({
                            name: qualifierName,
                            packageName,
                            filePath,
                            line: j,
                            value
                        });
                        break;
                    }
                }
            }
        }

        return qualifiers;
    }

    /**
     * 分析檔案中的 MapKey
     */
    private async analyzeFileForMapKeys(filePath: string): Promise<MapKeyInfo[]> {
        if (!fs.existsSync(filePath)) {
            return [];
        }

        const content = fs.readFileSync(filePath, 'utf-8');
        const mapKeys: MapKeyInfo[] = [];
        
        // 檢查是否包含 @MapKey
        if (!content.includes('@MapKey') && !content.includes('@dagger.MapKey')) {
            return mapKeys;
        }

        const packageMatch = content.match(/^package\s+([\w.]+)\s*;/m);
        const packageName = packageMatch ? packageMatch[1] : '';
        const lines = content.split('\n');

        // 尋找 @MapKey 註解
        for (let i = 0; i < lines.length; i++) {
            const line = lines[i];
            
            if (line.includes('@MapKey')) {
                // 尋找對應的註解定義（通常是 @interface）
                for (let j = i; j < Math.min(i + 10, lines.length); j++) {
                    const interfaceMatch = lines[j].match(/@interface\s+(\w+)/);
                    if (interfaceMatch) {
                        const mapKeyName = interfaceMatch[1];
                        
                        // 提取值（如果有）
                        let value: string | undefined;
                        const valueMatch = line.match(/value\s*=\s*"([^"]+)"/);
                        if (valueMatch) {
                            value = valueMatch[1];
                        }
                        
                        mapKeys.push({
                            name: mapKeyName,
                            packageName,
                            filePath,
                            line: j,
                            value
                        });
                        break;
                    }
                }
            }
        }

        return mapKeys;
    }

    /**
     * 根據名稱尋找 Qualifier
     */
    async findQualifierByName(name: string): Promise<QualifierInfo | null> {
        const qualifiers = await this.findQualifiers();
        return qualifiers.find(q => q.name === name || q.name === this.extractSimpleName(name)) || null;
    }

    /**
     * 根據名稱尋找 MapKey
     */
    async findMapKeyByName(name: string): Promise<MapKeyInfo | null> {
        const mapKeys = await this.findMapKeys();
        return mapKeys.find(m => m.name === name || m.name === this.extractSimpleName(name)) || null;
    }

    /**
     * 提取簡單名稱
     */
    private extractSimpleName(fullName: string): string {
        const parts = fullName.split('.');
        return parts[parts.length - 1];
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
