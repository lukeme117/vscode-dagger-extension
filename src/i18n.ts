import * as vscode from 'vscode';

/**
 * 支援的語言
 */
export type SupportedLanguage = 'en' | 'zh-TW';

/**
 * 語言資源
 */
interface LanguageResources {
    [key: string]: string | LanguageResources;
}

/**
 * 英文資源
 */
const enResources: LanguageResources = {
    // 通用
    common: {
        error: 'Error',
        warning: 'Warning',
        info: 'Information',
        success: 'Success'
    },
    // Extension 訊息
    extension: {
        activated: 'Dagger Stub Generator extension activated',
        disabled: 'Dagger Stub Generator is disabled',
        noWorkspace: 'No workspace found, cannot generate Dagger stubs',
        scanning: 'Scanning Dagger Components...',
        noComponents: 'No Dagger Components found',
        generating: 'Generating stubs for {count} Dagger Components',
        generated: 'Generated stub classes for {count} Dagger Components',
        failed: 'Failed to generate stubs for {count} Components: {names}',
        error: 'Error occurred while generating stubs: {error}',
        reloading: 'Reloading project and generating stubs...',
        reloaded: 'Project reloaded successfully',
        stubNotGenerated: 'Stub class not yet generated: {path}',
        createFileFailed: 'Failed to create file: {error}'
    },
    // 命令
    commands: {
        generateStubs: 'Dagger: Generate Stubs',
        reloadProject: 'Dagger: Reload Project',
        createComponent: 'Create Dagger Component',
        createSubcomponent: 'Create Dagger Subcomponent',
        createModule: 'Create Dagger Module',
        refreshTree: 'Refresh Dagger Explorer',
        goToGenerated: 'Go to Generated Class'
    },
    // 輸入提示
    input: {
        componentName: 'Enter Component interface name',
        componentNamePlaceholder: 'e.g., AppComponent',
        subcomponentName: 'Enter Subcomponent interface name',
        subcomponentNamePlaceholder: 'e.g., ActivitySubcomponent',
        moduleName: 'Enter Module class name',
        moduleNamePlaceholder: 'e.g., AppModule',
        packageName: 'Enter package name',
        packageNamePlaceholder: 'e.g., com.example.app'
    },
    // TreeView
    treeView: {
        name: 'Dagger Explorer',
        noComponents: 'No Dagger Components found',
        modules: 'Modules ({count})',
        dependencies: 'Dependencies ({count})',
        providedTypes: 'Provided Types ({count})',
        componentMethods: 'Component Methods'
    },
    // Hover
    hover: {
        providedBy: 'Provided by',
        scope: 'Scope',
        module: 'Module',
        bindingType: 'Binding Type',
        multibinding: 'Multibinding',
        constructorInjection: 'Constructor Injection',
        provides: '@Provides',
        binds: '@Binds',
        component: 'Component',
        qualifier: 'Qualifier',
        mapKey: 'MapKey'
    },
    // 配置
    config: {
        enabled: 'Enable Dagger Stub Generator',
        stubDirectory: 'Stub class directory (relative to workspace root)',
        autoGenerate: 'Automatically scan and generate stub classes',
        watchPattern: 'File pattern to watch'
    },
    // 驗證
    validation: {
        stubOutdated: 'Stub class is outdated: {path}',
        stubMissing: 'Stub class is missing: {path}'
    },
    // Boilerplate
    boilerplate: {
        todoAddMethods: 'Add provided methods',
        todoAddProvides: 'Add @Provides methods'
    }
};

/**
 * 繁體中文資源
 */
const zhTWResources: LanguageResources = {
    // 通用
    common: {
        error: '錯誤',
        warning: '警告',
        info: '資訊',
        success: '成功'
    },
    // Extension 訊息
    extension: {
        activated: 'Dagger Stub Generator 擴充功能已啟動',
        disabled: 'Dagger Stub Generator 已停用',
        noWorkspace: '未找到工作區，無法生成 Dagger 存根',
        scanning: '正在掃描 Dagger Component...',
        noComponents: '未找到任何 Dagger Component',
        generating: '正在為 {count} 個 Dagger Component 生成存根',
        generated: '已為 {count} 個 Dagger Component 生成存根類別',
        failed: '{count} 個 Component 的存根生成失敗: {names}',
        error: '生成存根時發生錯誤: {error}',
        reloading: '正在重新載入專案並生成存根...',
        reloaded: '專案重新載入完成',
        stubNotGenerated: '存根類別尚未生成: {path}',
        createFileFailed: '創建檔案失敗: {error}'
    },
    // 命令
    commands: {
        generateStubs: 'Dagger: 生成存根',
        reloadProject: 'Dagger: 重新載入專案',
        createComponent: '建立 Dagger Component',
        createSubcomponent: '建立 Dagger Subcomponent',
        createModule: '建立 Dagger Module',
        refreshTree: '重新整理 Dagger Explorer',
        goToGenerated: '前往生成的類別'
    },
    // 輸入提示
    input: {
        componentName: '輸入 Component 介面名稱',
        componentNamePlaceholder: '例如: AppComponent',
        subcomponentName: '輸入 Subcomponent 介面名稱',
        subcomponentNamePlaceholder: '例如: ActivitySubcomponent',
        moduleName: '輸入 Module 類別名稱',
        moduleNamePlaceholder: '例如: AppModule',
        packageName: '輸入套件名稱',
        packageNamePlaceholder: '例如: com.example.app'
    },
    // TreeView
    treeView: {
        name: 'Dagger Explorer',
        noComponents: '未找到 Dagger Component',
        modules: 'Modules ({count})',
        dependencies: 'Dependencies ({count})',
        providedTypes: 'Provided Types ({count})',
        componentMethods: 'Component Methods'
    },
    // Hover
    hover: {
        providedBy: '提供者',
        scope: '作用域',
        module: '模組',
        bindingType: '綁定類型',
        multibinding: '多重綁定',
        constructorInjection: '建構函數注入',
        provides: '@Provides',
        binds: '@Binds',
        component: 'Component',
        qualifier: '限定符',
        mapKey: 'MapKey'
    },
    // 配置
    config: {
        enabled: '啟用 Dagger 存根生成器',
        stubDirectory: '存根類別存放目錄（相對於工作區根目錄）',
        autoGenerate: '自動掃描並生成存根類別',
        watchPattern: '監聽的檔案模式'
    },
    // 驗證
    validation: {
        stubOutdated: '存根類別已過時: {path}',
        stubMissing: '存根類別遺失: {path}'
    },
    // Boilerplate
    boilerplate: {
        todoAddMethods: '添加提供的方法',
        todoAddProvides: '添加 @Provides 方法'
    }
};

/**
 * 國際化工具類
 */
export class I18n {
    private static currentLanguage: SupportedLanguage = 'en';
    private static resources: LanguageResources = enResources;
    private static configChangeDisposable: vscode.Disposable | null = null;

    /**
     * 初始化國際化系統
     */
    static initialize(context?: vscode.ExtensionContext) {
        // 載入語言設定
        this.loadLanguage();
        
        // 監聽配置變更，即時更新語言
        if (context) {
            this.configChangeDisposable = vscode.workspace.onDidChangeConfiguration((event) => {
                if (event.affectsConfiguration('daggerStubGenerator.language')) {
                    this.loadLanguage();
                    console.log(`[I18n] Language changed to: ${this.currentLanguage}`);
                }
            });
            context.subscriptions.push(this.configChangeDisposable);
        }
    }

    /**
     * 載入語言設定
     */
    private static loadLanguage() {
        const config = vscode.workspace.getConfiguration('daggerStubGenerator');
        const configLanguage = config.get<string>('language', 'auto');
        
        let targetLanguage: SupportedLanguage;
        
        if (configLanguage === 'auto') {
            // 自動偵測 VS Code 的語言設定
            const vscodeLanguage = vscode.env.language;
            if (vscodeLanguage.startsWith('zh')) {
                targetLanguage = 'zh-TW';
            } else {
                targetLanguage = 'en';
            }
        } else if (configLanguage === 'zh-TW' || configLanguage === 'zh-CN') {
            targetLanguage = 'zh-TW';
        } else {
            targetLanguage = 'en';
        }
        
        this.currentLanguage = targetLanguage;
        this.resources = targetLanguage === 'zh-TW' ? zhTWResources : enResources;
    }

    /**
     * 獲取當前語言
     */
    static getLanguage(): SupportedLanguage {
        return this.currentLanguage;
    }

    /**
     * 設定語言
     */
    static setLanguage(language: SupportedLanguage) {
        this.currentLanguage = language;
        this.resources = language === 'zh-TW' ? zhTWResources : enResources;
    }

    /**
     * 獲取翻譯文字
     * @param key 鍵值，使用點號分隔，例如 'extension.activated'
     * @param params 參數物件，用於替換 {key} 格式的佔位符
     */
    static t(key: string, params?: Record<string, string | number>): string {
        const keys = key.split('.');
        let value: any = this.resources;

        // 遍歷鍵值路徑
        for (const k of keys) {
            if (value && typeof value === 'object' && k in value) {
                value = value[k];
            } else {
                // 如果找不到，返回鍵值本身
                console.warn(`Translation key not found: ${key}`);
                return key;
            }
        }

        // 如果找到的是字串，進行參數替換
        if (typeof value === 'string') {
            if (params) {
                return value.replace(/\{(\w+)\}/g, (match, paramKey) => {
                    return params[paramKey] !== undefined ? String(params[paramKey]) : match;
                });
            }
            return value;
        }

        // 如果找到的不是字串，返回鍵值本身
        console.warn(`Translation value is not a string: ${key}`);
        return key;
    }

    /**
     * 獲取翻譯文字（別名，簡化使用）
     */
    static translate(key: string, params?: Record<string, string | number>): string {
        return this.t(key, params);
    }
}

// 注意：initialize() 應該在 extension.ts 的 activate 函數中調用，並傳入 context
// 這樣才能正確監聽配置變更
