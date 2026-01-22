#!/usr/bin/env node

/**
 * 獨立腳本：用於在沒有 VSCode 的情況下生成 Dagger 存根
 * 使用方式：node scripts/generate-stubs.js [工作區路徑]
 */

const fs = require('fs');
const path = require('path');

// 簡單的 Component 掃描器（簡化版）
function scanComponents(workspaceRoot) {
    const components = [];
    
    function findJavaFiles(dir) {
        const files = [];
        const entries = fs.readdirSync(dir, { withFileTypes: true });
        
        for (const entry of entries) {
            const fullPath = path.join(dir, entry.name);
            
            if (entry.name.startsWith('.') || 
                entry.name === 'build' || 
                entry.name === 'bin' ||
                entry.name === 'out' ||
                entry.name === 'node_modules' ||
                entry.name === '.dagger-stubs') {
                continue;
            }
            
            if (entry.isDirectory()) {
                files.push(...findJavaFiles(fullPath));
            } else if (entry.isFile() && entry.name.endsWith('.java')) {
                files.push(fullPath);
            }
        }
        
        return files;
    }
    
    /**
     * 檢查是否使用 Dagger 的 @Component 註解
     * 透過檢查 import 語句來確認，避免與其他框架（如 Spring Boot）的 @Component 衝突
     */
    function isDaggerComponent(content) {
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
        const imports = [];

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
    
    function parseComponent(filePath) {
        const content = fs.readFileSync(filePath, 'utf-8');
        
        // 先檢查是否為 Dagger Component（透過 import 檢查）
        if (!isDaggerComponent(content)) {
            return null;
        }
        
        const packageMatch = content.match(/^package\s+([\w.]+)\s*;/m);
        const packageName = packageMatch ? packageMatch[1] : '';
        
        const interfaceMatch = content.match(/public\s+interface\s+(\w+)/);
        if (!interfaceMatch) {
            return null;
        }
        
        const interfaceName = interfaceMatch[1];
        
        const modules = [];
        const componentMatch = content.match(/@Component\s*\([^)]*modules\s*=\s*\{?([^}]+)\}?/);
        if (componentMatch) {
            const modulesStr = componentMatch[1];
            const moduleMatches = [...modulesStr.matchAll(/(\w+)\.class/g)];
            for (const match of moduleMatches) {
                modules.push(match[1]);
            }
        }
        
        return {
            name: interfaceName,
            packageName,
            filePath,
            modules
        };
    }
    
    const javaFiles = findJavaFiles(workspaceRoot);
    for (const file of javaFiles) {
        const component = parseComponent(file);
        if (component) {
            components.push(component);
        }
    }
    
    return components;
}

// 生成存根類別
function generateStub(component, stubDirectory) {
    const stubClassName = `Dagger${component.name}`;
    const packageDir = path.join(stubDirectory, ...component.packageName.split('.'));
    
    if (!fs.existsSync(packageDir)) {
        fs.mkdirSync(packageDir, { recursive: true });
    }
    
    const stubFilePath = path.join(packageDir, `${stubClassName}.java`);
    
    function toCamelCase(str) {
        if (str.length === 0) return str;
        return str.charAt(0).toLowerCase() + str.slice(1);
    }
    
    const fields = component.modules.map(m => {
        const fieldName = toCamelCase(m);
        return `    private ${m} ${fieldName};`;
    }).join('\n');
    
    const builderMethods = component.modules.map(m => {
        const methodName = toCamelCase(m);
        return `    public Builder ${methodName}(${m} ${methodName}) {
        this.${methodName} = ${methodName};
        return this;
    }`;
    }).join('\n\n');
    
    const builderClass = component.modules.length > 0 ? `
    public static final class Builder {
${fields}

        private Builder() {
        }

${builderMethods}

        public ${component.name} build() {
            throw new UnsupportedOperationException("此方法應由 Dagger 生成的實作類別提供");
        }
    }` : `
    public static final class Builder {
        private Builder() {
        }

        public ${component.name} build() {
            throw new UnsupportedOperationException("此方法應由 Dagger 生成的實作類別提供");
        }
    }`;
    
    const stubContent = `package ${component.packageName};

import javax.annotation.processing.Generated;

/**
 * 此檔案由 Dagger Stub Generator 自動生成
 * 這是一個存根類別，用於讓 IDE 能夠識別 Dagger 自動生成的類別
 * 
 * 實際的實作類別會在編譯時由 Dagger 自動生成
 * 
 * 原始 Component: ${component.name}
 * 生成時間: ${new Date().toISOString()}
 */
@Generated(value = "dagger-stub-generator")
@SuppressWarnings("all")
public final class ${stubClassName} {
    
    private ${stubClassName}() {
        throw new UnsupportedOperationException("此類別不應被直接實例化");
    }

    public static Builder builder() {
        return new Builder();
    }

    public static ${component.name} create() {
        return builder().build();
    }
${builderClass}
}
`;
    
    fs.writeFileSync(stubFilePath, stubContent, 'utf-8');
    return stubFilePath;
}

// 主程式
function main() {
    const workspaceRoot = process.argv[2] || process.cwd();
    const stubDirectory = path.join(workspaceRoot, '.dagger-stubs');
    
    console.log(`正在掃描工作區: ${workspaceRoot}`);
    
    const components = scanComponents(workspaceRoot);
    
    if (components.length === 0) {
        console.log('未找到任何 Dagger Component');
        return;
    }
    
    console.log(`找到 ${components.length} 個 Component:`);
    components.forEach(c => console.log(`  - ${c.packageName}.${c.name}`));
    
    if (!fs.existsSync(stubDirectory)) {
        fs.mkdirSync(stubDirectory, { recursive: true });
    }
    
    let count = 0;
    for (const component of components) {
        const stubPath = generateStub(component, stubDirectory);
        console.log(`已生成: ${stubPath}`);
        count++;
    }
    
    console.log(`\n完成！已為 ${count} 個 Component 生成存根類別`);
}

main();
