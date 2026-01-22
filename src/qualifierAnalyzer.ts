import * as fs from 'fs';
import * as path from 'path';
import { QualifierInfo, MapKeyInfo } from './bindingAnalyzer';
import { JavaParserWrapper } from './javaParserWrapper';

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
        
        // 檢查是否包含 @Qualifier
        if (!content.includes('@Qualifier') && !content.includes('@dagger.Qualifier')) {
            return [];
        }

        // 優先使用 Java Parser，如果失敗則回退到 Regex
        try {
            const cst = JavaParserWrapper.parseContent(content);
            if (cst) {
                return this.analyzeQualifiersWithAST(cst, filePath, content);
            }
        } catch (error) {
            console.log(`Java Parser 解析失敗，使用 Regex 回退: ${filePath}`, error);
        }

        // 回退到原有的 Regex 解析
        return this.analyzeQualifiersWithRegex(content, filePath);
    }

    /**
     * 使用 AST 分析 Qualifier（Java Parser 方式）
     */
    private analyzeQualifiersWithAST(cst: any, filePath: string, content: string): QualifierInfo[] {
        const qualifiers: QualifierInfo[] = [];
        const packageName = JavaParserWrapper.extractPackageName(cst);
        const lines = content.split('\n');

        // 檢查是否有 @Qualifier 註解
        if (!JavaParserWrapper.hasAnnotation(cst, 'Qualifier')) {
            return qualifiers;
        }

        // 提取註解介面（@interface）
        const annotationInterfaces = this.extractAnnotationInterfaces(cst);
        
        for (const annotationInterface of annotationInterfaces) {
            // 檢查是否有 @Qualifier 註解
            if (this.hasQualifierAnnotation(annotationInterface)) {
                const name = this.getAnnotationInterfaceName(annotationInterface);
                const value = this.getQualifierValue(annotationInterface);
                const line = this.getLineNumber(annotationInterface, content);

                if (name) {
                    qualifiers.push({
                        name,
                        packageName,
                        filePath,
                        line,
                        value
                    });
                }
            }
        }

        return qualifiers;
    }

    /**
     * 使用 Regex 分析 Qualifier（回退方式）
     */
    private analyzeQualifiersWithRegex(content: string, filePath: string): QualifierInfo[] {
        const qualifiers: QualifierInfo[] = [];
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
     * 從 CST 中提取註解介面
     */
    private extractAnnotationInterfaces(cst: any): any[] {
        const interfaces: any[] = [];

        if (!cst || !cst.children) {
            return interfaces;
        }

        const typeDeclarations = cst.children.typeDeclaration;
        if (!typeDeclarations || typeDeclarations.length === 0) {
            return interfaces;
        }

        for (const typeDecl of typeDeclarations) {
            if (!typeDecl || !typeDecl.children) {
                continue;
            }

            const typeDeclTyped = typeDecl as any;
            const annotationInterfaceDecl = typeDeclTyped.children?.annotationInterfaceDeclaration;
            if (annotationInterfaceDecl && annotationInterfaceDecl.length > 0) {
                interfaces.push(...annotationInterfaceDecl);
            }
        }

        return interfaces;
    }

    /**
     * 檢查註解介面是否有 @Qualifier 註解
     */
    private hasQualifierAnnotation(annotationInterface: any): boolean {
        if (!annotationInterface || !annotationInterface.children) {
            return false;
        }

        const annotationInterfaceTyped = annotationInterface as any;
        const interfaceModifiers = annotationInterfaceTyped.children?.interfaceModifier;
        if (!interfaceModifiers) {
            return false;
        }

        for (const modifier of interfaceModifiers) {
            if (!modifier || !modifier.children) {
                continue;
            }

            const modifierTyped = modifier as any;
            const annotation = modifierTyped.children?.annotation;
            if (annotation && annotation.length > 0) {
                const annotationNode = annotation[0];
                if (annotationNode && annotationNode.children) {
                    const annotationName = JavaParserWrapper.getAnnotationName(annotationNode);
                    if (annotationName === 'Qualifier' || annotationName.endsWith('.Qualifier')) {
                        return true;
                    }
                }
            }
        }

        return false;
    }

    /**
     * 檢查註解介面是否有 @MapKey 註解
     */
    private hasMapKeyAnnotation(annotationInterface: any): boolean {
        if (!annotationInterface || !annotationInterface.children) {
            return false;
        }

        const annotationInterfaceTyped = annotationInterface as any;
        const interfaceModifiers = annotationInterfaceTyped.children?.interfaceModifier;
        if (!interfaceModifiers) {
            return false;
        }

        for (const modifier of interfaceModifiers) {
            if (!modifier || !modifier.children) {
                continue;
            }

            const modifierTyped = modifier as any;
            const annotation = modifierTyped.children?.annotation;
            if (annotation && annotation.length > 0) {
                const annotationNode = annotation[0];
                if (annotationNode && annotationNode.children) {
                    const annotationName = JavaParserWrapper.getAnnotationName(annotationNode);
                    if (annotationName === 'MapKey' || annotationName.endsWith('.MapKey')) {
                        return true;
                    }
                }
            }
        }

        return false;
    }

    /**
     * 獲取註解介面名稱
     */
    private getAnnotationInterfaceName(annotationInterface: any): string | null {
        if (!annotationInterface || !annotationInterface.children) {
            return null;
        }

        const annotationInterfaceTyped = annotationInterface as any;
        const identifier = annotationInterfaceTyped.children?.Identifier;
        if (!identifier || identifier.length === 0) {
            return null;
        }

        return identifier[0].image;
    }

    /**
     * 獲取 Qualifier 的值
     */
    private getQualifierValue(annotationInterface: any): string | undefined {
        if (!annotationInterface || !annotationInterface.children) {
            return undefined;
        }

        const annotationInterfaceTyped = annotationInterface as any;
        const interfaceModifiers = annotationInterfaceTyped.children?.interfaceModifier;
        if (!interfaceModifiers) {
            return undefined;
        }

        for (const modifier of interfaceModifiers) {
            if (!modifier || !modifier.children) {
                continue;
            }

            const modifierTyped = modifier as any;
            const annotation = modifierTyped.children?.annotation;
            if (annotation && annotation.length > 0) {
                const annotationNode = annotation[0];
                if (annotationNode && annotationNode.children) {
                    const annotationName = JavaParserWrapper.getAnnotationName(annotationNode);
                    if (annotationName === 'Qualifier' || annotationName.endsWith('.Qualifier')) {
                        const attributes = JavaParserWrapper.extractAnnotationAttributes(annotationNode);
                        const value = attributes['value'];
                        if (typeof value === 'string') {
                            return value;
                        }
                    }
                }
            }
        }

        return undefined;
    }

    /**
     * 獲取 MapKey 的值
     */
    private getMapKeyValue(annotationInterface: any): string | undefined {
        if (!annotationInterface || !annotationInterface.children) {
            return undefined;
        }

        const annotationInterfaceTyped = annotationInterface as any;
        const interfaceModifiers = annotationInterfaceTyped.children?.interfaceModifier;
        if (!interfaceModifiers) {
            return undefined;
        }

        for (const modifier of interfaceModifiers) {
            if (!modifier || !modifier.children) {
                continue;
            }

            const modifierTyped = modifier as any;
            const annotation = modifierTyped.children?.annotation;
            if (annotation && annotation.length > 0) {
                const annotationNode = annotation[0];
                if (annotationNode && annotationNode.children) {
                    const annotationName = JavaParserWrapper.getAnnotationName(annotationNode);
                    if (annotationName === 'MapKey' || annotationName.endsWith('.MapKey')) {
                        const attributes = JavaParserWrapper.extractAnnotationAttributes(annotationNode);
                        const value = attributes['value'];
                        if (typeof value === 'string') {
                            return value;
                        }
                    }
                }
            }
        }

        return undefined;
    }

    /**
     * 獲取行號
     */
    private getLineNumber(node: any, content: string): number {
        if (node && node.location && node.location.startLine !== undefined) {
            return node.location.startLine - 1; // CST 行號從 1 開始，轉換為 0-based
        }
        return 0;
    }

    /**
     * 分析檔案中的 MapKey
     */
    private async analyzeFileForMapKeys(filePath: string): Promise<MapKeyInfo[]> {
        if (!fs.existsSync(filePath)) {
            return [];
        }

        const content = fs.readFileSync(filePath, 'utf-8');
        
        // 檢查是否包含 @MapKey
        if (!content.includes('@MapKey') && !content.includes('@dagger.MapKey')) {
            return [];
        }

        // 優先使用 Java Parser，如果失敗則回退到 Regex
        try {
            const cst = JavaParserWrapper.parseContent(content);
            if (cst) {
                return this.analyzeMapKeysWithAST(cst, filePath, content);
            }
        } catch (error) {
            console.log(`Java Parser 解析失敗，使用 Regex 回退: ${filePath}`, error);
        }

        // 回退到原有的 Regex 解析
        return this.analyzeMapKeysWithRegex(content, filePath);
    }

    /**
     * 使用 AST 分析 MapKey（Java Parser 方式）
     */
    private analyzeMapKeysWithAST(cst: any, filePath: string, content: string): MapKeyInfo[] {
        const mapKeys: MapKeyInfo[] = [];
        const packageName = JavaParserWrapper.extractPackageName(cst);
        const lines = content.split('\n');

        // 檢查是否有 @MapKey 註解
        if (!JavaParserWrapper.hasAnnotation(cst, 'MapKey')) {
            return mapKeys;
        }

        // 提取註解介面（@interface）
        const annotationInterfaces = this.extractAnnotationInterfaces(cst);
        
        for (const annotationInterface of annotationInterfaces) {
            // 檢查是否有 @MapKey 註解
            if (this.hasMapKeyAnnotation(annotationInterface)) {
                const name = this.getAnnotationInterfaceName(annotationInterface);
                const value = this.getMapKeyValue(annotationInterface);
                const line = this.getLineNumber(annotationInterface, content);

                if (name) {
                    mapKeys.push({
                        name,
                        packageName,
                        filePath,
                        line,
                        value
                    });
                }
            }
        }

        return mapKeys;
    }

    /**
     * 使用 Regex 分析 MapKey（回退方式）
     */
    private analyzeMapKeysWithRegex(content: string, filePath: string): MapKeyInfo[] {
        const mapKeys: MapKeyInfo[] = [];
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
