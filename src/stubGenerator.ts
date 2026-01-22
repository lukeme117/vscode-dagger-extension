import * as fs from 'fs';
import * as path from 'path';
import { ComponentInfo } from './scanner';

/**
 * Dagger 存根類別生成器
 * 為 Dagger Component 生成對應的存根類別
 */
export class StubGenerator {
    constructor(private stubDirectory: string) {
        // 確保目錄存在
        if (!fs.existsSync(stubDirectory)) {
            fs.mkdirSync(stubDirectory, { recursive: true });
        }
    }

    /**
     * 為 Component 生成存根類別
     */
    async generateStub(component: ComponentInfo): Promise<string | null> {
        const stubClassName = `Dagger${component.name}`;
        const packageDir = path.join(this.stubDirectory, ...component.packageName.split('.'));
        
        // 確保套件目錄存在
        if (!fs.existsSync(packageDir)) {
            fs.mkdirSync(packageDir, { recursive: true });
        }

        const stubFilePath = path.join(packageDir, `${stubClassName}.java`);
        const stubContent = this.generateStubContent(component, stubClassName);

        // 寫入存根檔案
        fs.writeFileSync(stubFilePath, stubContent, 'utf-8');

        return stubFilePath;
    }

    /**
     * 生成存根類別內容
     */
    private generateStubContent(component: ComponentInfo, stubClassName: string): string {
        const builderClass = this.generateBuilderClass(component);
        const componentMethods = this.generateComponentMethods(component);
        const filePath = component.filePath.replace(/\\/g, '/');

        return `package ${component.packageName};

import javax.annotation.processing.Generated;
import dagger.Component;

/**
 * 此檔案由 Dagger Stub Generator 自動生成
 * 這是一個存根類別，用於讓 IDE 能夠識別 Dagger 自動生成的類別
 * 
 * 實際的實作類別會在編譯時由 Dagger 自動生成
 * 
 * 原始 Component: ${component.name}
 * 原始檔案: ${filePath}
 * 生成時間: ${new Date().toISOString()}
 * 
 * @see ${component.packageName}.${component.name}
 */
@Generated(value = "dagger-stub-generator", date = "${new Date().toISOString()}")
@SuppressWarnings({"all", "unchecked", "rawtypes"})
public final class ${stubClassName} implements ${component.name} {
    
    private ${stubClassName}() {
        throw new UnsupportedOperationException("此類別不應被直接實例化");
    }

    /**
     * 建立 Builder 實例
     */
    public static Builder builder() {
        return new Builder();
    }

    /**
     * 建立 Component 實例（使用預設 Module）
     * 注意：只有當所有 Modules 都是抽象的或都有無參數建構子時，Dagger 才會生成此方法
     */
    ${component.hasFactory ? '@Deprecated' : ''}
    public static ${component.name} create() {
        ${component.hasFactory ? 
            '// 如果 Component 有 Factory，應該使用 factory().create()\n        return factory().create();' :
            'return builder().build();'
        }
    }

${componentMethods}

${builderClass}
}
`;
    }

    /**
     * 生成 Component 介面的方法實作
     */
    private generateComponentMethods(component: ComponentInfo): string {
        if (component.methods.length === 0) {
            return '';
        }

        const methods = component.methods.map(method => {
            // 使用原始參數字串，保留所有 Annotation 和類型資訊
            const parameters = method.parameters || '';
            
            return `    /**
     * 實作 ${component.name}.${method.name}()
     * 實際實作由 Dagger 在編譯時生成
     */
    @Override
    public ${method.returnType} ${method.name}(${parameters}) {
        throw new UnsupportedOperationException("此方法應由 Dagger 生成的實作類別提供");
    }`;
        }).join('\n\n');

        return methods;
    }

    /**
     * 生成 Builder 方法
     */
    private generateBuilderMethods(component: ComponentInfo): string {
        let methods = '';
        for (const module of component.modules) {
            const methodName = this.toCamelCase(module);
            methods += `    public Builder ${methodName}(${module} ${methodName}) {
        this.${methodName} = ${methodName};
        return this;
    }

`;
        }
        return methods;
    }

    /**
     * 生成 Builder 類別或 Factory
     */
    private generateBuilderClass(component: ComponentInfo): string {
        // 檢查是否有 Factory
        if (component.hasFactory) {
            return this.generateFactory(component);
        }

        // 生成 Builder
        const moduleFields = component.modules.map(m => {
            const fieldName = this.toCamelCase(m);
            return `    private ${m} ${fieldName};`;
        }).join('\n');

        const dependencyFields = component.dependencies?.map(d => {
            const fieldName = this.toCamelCase(d);
            return `    private ${d} ${fieldName};`;
        }).join('\n') || '';

        const moduleMethods = component.modules.map(m => {
            const methodName = this.toCamelCase(m);
            return `    public Builder ${methodName}(${m} ${methodName}) {
        this.${methodName} = ${methodName};
        return this;
    }`;
        }).join('\n\n');

        const dependencyMethods = component.dependencies?.map(d => {
            const methodName = this.toCamelCase(d);
            return `    public Builder ${methodName}(${d} ${methodName}) {
        this.${methodName} = ${methodName};
        return this;
    }`;
        }).join('\n\n') || '';

        const allFields = moduleFields + (dependencyFields ? '\n' + dependencyFields : '');
        const allMethods = moduleMethods + (dependencyMethods ? '\n\n' + dependencyMethods : '');

        // 檢查是否應該生成 create() 方法
        // 如果沒有 modules 和 dependencies，或者所有 modules 都是抽象的，可以生成 create()
        const canCreate = component.modules.length === 0 && (!component.dependencies || component.dependencies.length === 0);

        return `    /**
     * Builder 類別
     */
    public static final class Builder {
${allFields}

        private Builder() {
        }

${allMethods}

        /**
         * 建立 Component 實例
         */
        public ${component.name} build() {
            // 實際實作由 Dagger 在編譯時生成
            throw new UnsupportedOperationException("此方法應由 Dagger 生成的實作類別提供");
        }
    }`;
    }

    /**
     * 生成 Factory（如果 Component 有 @Component.Factory）
     */
    private generateFactory(component: ComponentInfo): string {
        // 如果有 Factory 方法資訊，使用實際的參數
        let createMethodSignature = `${component.name} create()`;
        if (component.factoryMethod) {
            const parameters = component.factoryMethod.parameters || '';
            createMethodSignature = `${component.name} create(${parameters})`;
        }

        return `    /**
     * Factory 介面（用於 @Component.Factory）
     * 實際的 Factory 介面定義在 ${component.name} 中
     */
    public interface Factory {
        /**
         * 建立 Component 實例
         * ${component.factoryMethod ? '參數由實際的 Factory 介面定義決定' : '如果實際 Factory 有參數，請手動更新此方法簽名'}
         */
        ${createMethodSignature};
    }

    /**
     * Factory 實例
     */
    public static Factory factory() {
        // 實際實作由 Dagger 在編譯時生成
        throw new UnsupportedOperationException("此方法應由 Dagger 生成的實作類別提供");
    }`;
    }

    /**
     * 將類別名稱轉換為駝峰命名（例如：ConfigModule -> configModule）
     */
    private toCamelCase(className: string): string {
        if (className.length === 0) {
            return className;
        }
        return className.charAt(0).toLowerCase() + className.slice(1);
    }
}
