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
        componentMethods: 'Component Methods',
        searchPrompt: 'Search in Dagger Explorer',
        searchPlaceholder: 'Enter search text...',
        filter: {
            allScopes: 'All Scopes',
            singletonOnly: 'Singleton Only',
            noScopeOnly: 'No Scope Only',
            scopePlaceholder: 'Select scope filter',
            hiltOnly: 'Hilt Only',
            problemsOnly: 'Problems Only',
            activeSearch: 'Search: {text}',
            activeScope: 'Scope: {scope}',
            noScope: 'No Scope',
            cleared: 'Filters cleared',
            optionsPlaceholder: 'Select filter options (can select multiple)'
        },
        refresh: {
            tree: 'Refresh Tree',
            treeDescription: 'Refresh Dagger Explorer',
            graph: 'Refresh Graph',
            graphDescription: 'Refresh Dependency Graph',
            placeholder: 'Select refresh option'
        }
    },
    // Graph
    graph: {
        title: 'Dagger Dependency Graph',
        searchPlaceholder: 'Search nodes...',
        refresh: 'Refresh',
        empty: 'No graph data available',
        filter: {
            components: 'Components',
            modules: 'Modules',
            bindings: 'Bindings',
            types: 'Types',
            clusterByScope: 'Cluster by Scope',
            filterPrimitives: 'Show Primitives'
        },
        export: 'Export Graph',
        layoutVertical: 'Vertical Layout',
        layoutHorizontal: 'Horizontal Layout'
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
    },
    // Diagnostics
    diagnostics: {
        missingBinding: 'Missing binding: {type} cannot be provided',
        duplicateBinding: 'Duplicate binding: {type} is provided {count} times',
        scopeIncompatibility: 'Scope incompatibility: binding with @{bindingScope} cannot be used in @{componentScope} component for {type}',
        circularDependency: 'Circular dependency detected: {path}'
    },
    // Code Actions
    codeAction: {
        createProvides: 'Create @Provides method for {type}',
        createBinds: 'Create @Binds method for {type}',
        createModule: 'Create new Module with binding for {type}',
        removeDuplicate: 'Remove duplicate binding at {location}:{line}',
        removeScope: 'Remove @{scope} annotation',
        implementLogic: 'Implement provider logic',
        addSubcomponentToModule: 'Add \'{subcomponent}\' to module \'{module}\' subcomponents'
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
        componentMethods: 'Component Methods',
        searchPrompt: '在 Dagger Explorer 中搜尋',
        searchPlaceholder: '輸入搜尋文字...',
        filter: {
            allScopes: '所有作用域',
            singletonOnly: '僅 Singleton',
            noScopeOnly: '僅無作用域',
            scopePlaceholder: '選擇作用域篩選',
            hiltOnly: '僅 Hilt',
            problemsOnly: '僅問題',
            activeSearch: '搜尋: {text}',
            activeScope: '作用域: {scope}',
            noScope: '無作用域',
            cleared: '篩選已清除',
            optionsPlaceholder: '選擇篩選選項（可多選）'
        },
        refresh: {
            tree: '重新整理樹狀圖',
            treeDescription: '重新整理 Dagger Explorer',
            graph: '重新整理關係圖',
            graphDescription: '重新整理依賴關係圖',
            placeholder: '選擇重新整理選項'
        }
    },
    // Graph
    graph: {
        title: 'Dagger 依賴關係圖',
        searchPlaceholder: '搜尋節點...',
        refresh: '重新整理',
        empty: '沒有可用的圖形資料',
        filter: {
            components: 'Components',
            modules: 'Modules',
            bindings: 'Bindings',
            types: 'Types',
            clusterByScope: '依作用域分群',
            filterPrimitives: '顯示基本型別'
        },
        export: '匯出圖表',
        layoutVertical: '垂直佈局',
        layoutHorizontal: '水平佈局'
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
    },
    // Diagnostics
    diagnostics: {
        missingBinding: '缺失綁定: {type} 無法被提供',
        duplicateBinding: '重複綁定: {type} 被提供了 {count} 次',
        scopeIncompatibility: '作用域不相容: 帶有 @{bindingScope} 的綁定無法在 @{componentScope} component 中使用 ({type})',
        circularDependency: '檢測到循環依賴: {path}'
    },
    // Code Actions
    codeAction: {
        createProvides: '為 {type} 創建 @Provides 方法',
        createBinds: '為 {type} 創建 @Binds 方法',
        createModule: '為 {type} 創建新 Module 並添加綁定',
        removeDuplicate: '移除重複綁定 ({location}:{line})',
        removeScope: '移除 @{scope} 註解',
        implementLogic: '實作提供邏輯',
        addSubcomponentToModule: '將 \'{subcomponent}\' 加入模組 \'{module}\' 的 subcomponents'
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
