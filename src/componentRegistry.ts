import * as fs from 'fs';
import * as path from 'path';
import { ComponentInfo } from './scanner';

/**
 * Component 與存根類別的映射資訊
 */
export interface ComponentMapping {
    component: ComponentInfo;
    stubPath: string;
    stubClassName: string;
    lastGenerated: Date;
}

/**
 * Component 註冊表
 * 管理 Component 與存根類別的關聯映射
 */
export class ComponentRegistry {
    private mappings: Map<string, ComponentMapping> = new Map();
    private stubDirectory: string;

    constructor(stubDirectory: string) {
        this.stubDirectory = stubDirectory;
    }

    /**
     * 註冊 Component 與存根類別的映射
     */
    register(component: ComponentInfo, stubPath: string): void {
        const stubClassName = `Dagger${component.name}`;
        const key = this.getComponentKey(component);

        this.mappings.set(key, {
            component,
            stubPath,
            stubClassName,
            lastGenerated: new Date()
        });
    }

    /**
     * 獲取 Component 的映射資訊
     */
    getMapping(component: ComponentInfo): ComponentMapping | undefined {
        const key = this.getComponentKey(component);
        return this.mappings.get(key);
    }

    /**
     * 檢查存根類別是否存在
     */
    checkStubExists(component: ComponentInfo): boolean {
        const mapping = this.getMapping(component);
        if (!mapping) {
            return false;
        }

        return fs.existsSync(mapping.stubPath);
    }

    /**
     * 獲取所有映射
     */
    getAllMappings(): ComponentMapping[] {
        return Array.from(this.mappings.values());
    }

    /**
     * 清除所有映射
     */
    clear(): void {
        this.mappings.clear();
    }

    /**
     * 強制重新生成所有存根並更新映射
     */
    async regenerateAll(
        scanner: any,
        generator: any
    ): Promise<ComponentMapping[]> {
        this.clear();

        const components = await scanner.scan();
        const mappings: ComponentMapping[] = [];

        for (const component of components) {
            const stubPath = await generator.generateStub(component);
            if (stubPath) {
                this.register(component, stubPath);
                const mapping = this.getMapping(component);
                if (mapping) {
                    mappings.push(mapping);
                }
            }
        }

        return mappings;
    }

    /**
     * 驗證所有存根類別是否存在
     * 返回缺失的存根列表
     */
    validateAllStubs(): ComponentInfo[] {
        const missing: ComponentInfo[] = [];

        for (const mapping of this.mappings.values()) {
            if (!fs.existsSync(mapping.stubPath)) {
                missing.push(mapping.component);
            }
        }

        return missing;
    }

    /**
     * 獲取 Component 的唯一鍵值
     */
    private getComponentKey(component: ComponentInfo): string {
        return `${component.packageName}.${component.name}`;
    }
}
