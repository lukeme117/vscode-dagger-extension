import * as vscode from 'vscode';
import { DaggerComponentScanner, ComponentInfo } from './scanner';
import { BindingAnalyzer, BindingInfo } from './bindingAnalyzer';
import { I18n } from './i18n';
import { ModuleResolver } from './moduleResolver';
import { HiltSupport } from './hiltSupport';

/**
 * TreeView 篩選選項
 */
export interface TreeViewFilter {
    searchText: string;
    filterByModule: boolean;
    filterByType: boolean;
    filterByScope: string | null; // null = 所有, 'Singleton' = 只顯示 Singleton, 'None' = 只顯示無作用域
    showHiltOnly: boolean;
    showProblemsOnly: boolean;
}

/**
 * Dagger 依賴樹節點
 */
export class DaggerTreeNode extends vscode.TreeItem {
    public isHiltComponent: boolean = false;
    public hasProblems: boolean = false;
    public providedTypesCount: number = 0;
    public scope: string | null = null;

    constructor(
        public readonly label: string,
        public readonly collapsibleState: vscode.TreeItemCollapsibleState,
        public readonly component?: ComponentInfo,
        public readonly binding?: BindingInfo
    ) {
        super(label, collapsibleState);
        
        if (component) {
            this.tooltip = `${component.packageName}.${component.name}`;
            this.description = component.packageName;
            this.contextValue = 'component';
            this.iconPath = new vscode.ThemeIcon('package');
            this.providedTypesCount = component.methods?.length || 0;
            
            // 如果有問題，使用警告圖標
            if (this.hasProblems) {
                this.iconPath = new vscode.ThemeIcon('warning', new vscode.ThemeColor('list.warningForeground'));
            }
        } else if (binding) {
            this.tooltip = `${binding.type} - ${binding.providedBy}`;
            this.description = binding.providedBy;
            this.contextValue = 'binding';
            this.scope = binding.scope || null;
            
            // 根據提供方式設定圖示
            if (binding.providedBy === 'provides') {
                this.iconPath = new vscode.ThemeIcon('symbol-method');
            } else if (binding.providedBy === 'binds') {
                this.iconPath = new vscode.ThemeIcon('symbol-interface');
            } else {
                this.iconPath = new vscode.ThemeIcon('symbol-class');
            }
        } else {
            this.contextValue = 'module';
            this.iconPath = new vscode.ThemeIcon('file-directory');
        }
    }

    /**
     * 更新描述以包含額外資訊
     */
    updateDescription() {
        const parts: string[] = [];
        
        if (this.component) {
            const originalDesc = this.component.packageName;
            if (this.isHiltComponent) {
                parts.push('Hilt');
            }
            if (this.providedTypesCount > 0) {
                parts.push(`${this.providedTypesCount} types`);
            }
            if (this.hasProblems) {
                parts.push('⚠');
            }
            
            // 保留原始 package 名稱，並添加額外資訊
            if (parts.length > 0) {
                this.description = `${originalDesc} • ${parts.join(' • ')}`;
            } else {
                this.description = originalDesc;
            }
        } else if (this.binding) {
            if (this.scope) {
                this.description = `${this.binding.providedBy} • @${this.scope}`;
            } else {
                this.description = this.binding.providedBy;
            }
        }
    }
}

/**
 * Dagger Explorer Tree View Provider
 * 在側邊欄顯示 Dagger Component 的依賴樹
 */
export class DaggerTreeViewProvider implements vscode.TreeDataProvider<DaggerTreeNode> {
    private _onDidChangeTreeData: vscode.EventEmitter<DaggerTreeNode | undefined | null | void> = new vscode.EventEmitter<DaggerTreeNode | undefined | null | void>();
    readonly onDidChangeTreeData: vscode.Event<DaggerTreeNode | undefined | null | void> = this._onDidChangeTreeData.event;
    
    private _onDidChangeFilter: vscode.EventEmitter<TreeViewFilter> = new vscode.EventEmitter<TreeViewFilter>();
    readonly onDidChangeFilter: vscode.Event<TreeViewFilter> = this._onDidChangeFilter.event;

    private components: ComponentInfo[] = [];
    private componentsCache: Map<string, { components: ComponentInfo[]; timestamp: number }> = new Map();
    private scanner: DaggerComponentScanner;
    private bindingAnalyzer: BindingAnalyzer;
    private moduleResolver: ModuleResolver;
    private hiltSupport: HiltSupport;
    private filter: TreeViewFilter = {
        searchText: '',
        filterByModule: false,
        filterByType: false,
        filterByScope: null,
        showHiltOnly: false,
        showProblemsOnly: false
    };
    private treeView: vscode.TreeView<DaggerTreeNode> | null = null;
    private cacheTimeout: number = 5 * 60 * 1000; // 5 分鐘快取

    /**
     * 設置 TreeView 引用（用於更新消息）
     */
    setTreeView(treeView: vscode.TreeView<DaggerTreeNode>) {
        this.treeView = treeView;
    }

    constructor(scanner: DaggerComponentScanner, bindingAnalyzer: BindingAnalyzer, moduleResolver: ModuleResolver, hiltSupport: HiltSupport) {
        this.scanner = scanner;
        this.bindingAnalyzer = bindingAnalyzer;
        this.moduleResolver = moduleResolver;
        this.hiltSupport = hiltSupport;
        // 延遲初始化，避免啟動時阻塞
        // 使用 setTimeout 延遲執行，避免阻塞啟動
        setTimeout(() => {
            this.refresh().catch(err => {
                console.error('初始化 TreeView 失敗:', err);
            });
        }, 1000);
    }

    /**
     * 刷新樹狀圖（帶快取）
     */
    async refresh(forceRefresh: boolean = false) {
        const cacheKey = 'all';
        const cached = this.componentsCache.get(cacheKey);
        const now = Date.now();

        // 如果有快取且未過期，且不是強制刷新，則使用快取
        if (!forceRefresh && cached && (now - cached.timestamp) < this.cacheTimeout) {
            this.components = cached.components;
            this._onDidChangeTreeData.fire();
            return;
        }

        // 重新掃描
        this.components = await this.scanner.scan();
        
        // 更新快取
        this.componentsCache.set(cacheKey, {
            components: this.components,
            timestamp: now
        });

        this._onDidChangeTreeData.fire();
        this.updateTreeViewMessage();
    }

    /**
     * 增量更新：只更新變更的檔案
     */
    async incrementalRefresh(changedFiles: string[]) {
        const now = Date.now();
        
        // 清除相關快取
        for (const filePath of changedFiles) {
            // 移除包含此檔案的快取
            for (const [key, value] of this.componentsCache.entries()) {
                if (value.components.some(c => c.filePath === filePath)) {
                    this.componentsCache.delete(key);
                }
            }
        }

        // 只重新掃描變更的檔案
        const updatedComponents: ComponentInfo[] = [];
        for (const filePath of changedFiles) {
            try {
                const fileComponents = await this.scanner.scanFile(filePath);
                updatedComponents.push(...fileComponents);
            } catch (error) {
                console.error(`增量更新失敗: ${filePath}`, error);
            }
        }

        // 更新 components 陣列
        for (const updatedComponent of updatedComponents) {
            const index = this.components.findIndex(c => c.filePath === updatedComponent.filePath);
            if (index >= 0) {
                this.components[index] = updatedComponent;
            } else {
                this.components.push(updatedComponent);
            }
        }

        // 更新快取
        this.componentsCache.set('all', {
            components: this.components,
            timestamp: now
        });

        this._onDidChangeTreeData.fire();
    }

    getTreeItem(element: DaggerTreeNode): vscode.TreeItem {
        return element;
    }

    /**
     * 設置篩選條件
     */
    setFilter(filter: Partial<TreeViewFilter>) {
        this.filter = { ...this.filter, ...filter };
        this._onDidChangeTreeData.fire();
        this.updateTreeViewMessage();
    }

    /**
     * 更新 TreeView 消息（顯示當前篩選條件）
     */
    private updateTreeViewMessage() {
        if (!this.treeView) {
            return;
        }
        
        const activeFilters: string[] = [];
        if (this.filter.searchText) {
            activeFilters.push(I18n.t('treeView.filter.activeSearch', { text: this.filter.searchText }));
        }
        if (this.filter.filterByScope) {
            const scopeLabel = this.filter.filterByScope === 'None' 
                ? I18n.t('treeView.filter.noScope')
                : this.filter.filterByScope;
            activeFilters.push(I18n.t('treeView.filter.activeScope', { scope: scopeLabel }));
        }
        if (this.filter.showHiltOnly) {
            activeFilters.push(I18n.t('treeView.filter.hiltOnly'));
        }
        if (this.filter.showProblemsOnly) {
            activeFilters.push(I18n.t('treeView.filter.problemsOnly'));
        }
        
        if (activeFilters.length > 0) {
            this.treeView.message = activeFilters.join(' • ');
        } else {
            this.treeView.message = undefined;
        }
    }

    /**
     * 獲取當前篩選條件
     */
    getFilter(): TreeViewFilter {
        return { ...this.filter };
    }

    /**
     * 檢查節點是否應該顯示（根據篩選條件）
     */
    private shouldShowNode(node: DaggerTreeNode): boolean {
        // 搜索文本篩選
        if (this.filter.searchText) {
            const searchLower = String(this.filter.searchText).toLowerCase();
            const labelLower = node.label.toLowerCase();
            const descLower = String(node.description || '').toLowerCase();
            if (!labelLower.includes(searchLower) && !descLower.includes(searchLower)) {
                return false;
            }
        }

        // Hilt 篩選
        if (this.filter.showHiltOnly && node.component && !node.isHiltComponent) {
            return false;
        }

        // 問題篩選
        if (this.filter.showProblemsOnly && !node.hasProblems) {
            return false;
        }

        // Scope 篩選
        if (this.filter.filterByScope !== null && node.binding) {
            if (this.filter.filterByScope === 'None') {
                if (node.scope !== null) {
                    return false;
                }
            } else {
                if (node.scope !== this.filter.filterByScope) {
                    return false;
                }
            }
        }

        return true;
    }

    /**
     * 檢查 Component 是否有問題（缺失綁定等）
     */
    private async checkComponentProblems(component: ComponentInfo): Promise<boolean> {
        // 檢查是否有模組但找不到檔案
        if (component.modules && component.modules.length > 0) {
            for (const moduleName of component.modules) {
                const modulePath = await this.moduleResolver.resolve(moduleName, {
                    componentFilePath: component.filePath,
                    componentPackage: component.packageName
                });
                if (!modulePath) {
                    return true; // 找不到模組檔案
                }
            }
        }

        // 檢查 Component 方法是否有對應的 binding
        // 這是一個簡化檢查，實際可能需要更深入的分析
        return false;
    }

    async getChildren(element?: DaggerTreeNode): Promise<DaggerTreeNode[]> {
        if (!element) {
            // 根節點：顯示所有 Components（應用篩選）
            const nodes = await Promise.all(
                this.components.map(async component => {
                    const node = new DaggerTreeNode(
                        component.name,
                        vscode.TreeItemCollapsibleState.Collapsed,
                        component
                    );
                    if (component.filePath) {
                        node.command = this.createOpenLocationCommand(component.filePath, 0);
                        
                        // 檢查是否為 Hilt 元件
                        node.isHiltComponent = this.hiltSupport.isHiltFile(component.filePath);
                        
                        // 檢查是否有問題
                        node.hasProblems = await this.checkComponentProblems(component);
                    }
                    node.updateDescription();
                    return node;
                })
            );
            
            // 應用篩選
            return nodes.filter(node => this.shouldShowNode(node));
        }

        if (element.component) {
            // Component 節點：顯示其 Modules 和 Bindings
            const nodes: DaggerTreeNode[] = [];
            
            // 顯示 Modules
            if (element.component.modules && element.component.modules.length > 0) {
                const modulesNode = new DaggerTreeNode(
                    I18n.t('treeView.modules', { count: element.component.modules.length }),
                    vscode.TreeItemCollapsibleState.Collapsed
                );
                modulesNode.description = 'Modules';
                (modulesNode as any)._component = element.component;
                (modulesNode as any)._nodeType = 'modulesGroup';
                
                // 檢查模組是否有問題
                const moduleProblems = await Promise.all(
                    element.component.modules.map(async moduleName => {
                        const modulePath = await this.moduleResolver.resolve(moduleName, {
                            componentFilePath: element.component!.filePath,
                            componentPackage: element.component!.packageName
                        });
                        return !modulePath;
                    })
                );
                if (moduleProblems.some(p => p)) {
                    modulesNode.hasProblems = true;
                }
                modulesNode.updateDescription();
                nodes.push(modulesNode);
            }
            
            // 顯示 Dependencies
            if (element.component.dependencies && element.component.dependencies.length > 0) {
                const depsNode = new DaggerTreeNode(
                    I18n.t('treeView.dependencies', { count: element.component.dependencies.length }),
                    vscode.TreeItemCollapsibleState.Collapsed
                );
                depsNode.description = 'Dependencies';
                (depsNode as any)._component = element.component;
                (depsNode as any)._nodeType = 'dependenciesGroup';
                nodes.push(depsNode);
            }
            
            // 顯示 Component 方法（提供的 bindings）
            if (element.component.methods && element.component.methods.length > 0) {
                const methodsNode = new DaggerTreeNode(
                    I18n.t('treeView.providedTypes', { count: element.component.methods.length }),
                    vscode.TreeItemCollapsibleState.Collapsed
                );
                methodsNode.description = I18n.t('treeView.componentMethods');
                (methodsNode as any)._component = element.component;
                (methodsNode as any)._nodeType = 'providedTypesGroup';
                nodes.push(methodsNode);
            }
            
            return nodes;
        }

        // 處理子節點
        const parent = element;
        
        // 從父節點向上尋找 Component
        let component: ComponentInfo | undefined = undefined;
        if (parent.component) {
            component = parent.component;
        } else if ((parent as any)._component) {
            // 如果父節點保存了 component 引用，使用它
            component = (parent as any)._component;
        } else {
            // 嘗試從 label 找到對應的 component
            component = this.components.find(c => 
                c.name === parent.label || 
                (c.modules && c.modules.includes(parent.label)) ||
                (c.dependencies && c.dependencies.includes(parent.label))
            );
        }
        
        if (!component) {
            return [];
        }

        // 檢查節點類型
        const nodeType = (parent as any)._nodeType;
        
        // Modules 分組節點
        if (nodeType === 'modulesGroup' || parent.label.trim().startsWith(I18n.t('treeView.modules', { count: 0 }).replace(/\s*\(\d+\)/, '').trim())) {
            if (!component.modules || component.modules.length === 0) {
                return [];
            }
            const moduleNodes = await Promise.all(
                component.modules.map(async moduleName => {
                    const moduleNode = new DaggerTreeNode(moduleName, vscode.TreeItemCollapsibleState.Collapsed);
                    (moduleNode as any)._component = component;
                    (moduleNode as any)._isModuleNode = true;

                    const modulePath = await this.moduleResolver.resolve(moduleName, {
                        componentFilePath: component.filePath,
                        componentPackage: component.packageName
                    });
                    if (modulePath) {
                        (moduleNode as any)._modulePath = modulePath;
                        moduleNode.tooltip = modulePath;
                        moduleNode.command = this.createOpenLocationCommand(modulePath, 0);
                        
                        // 檢查 Module 是否為 Hilt Module
                        if (this.hiltSupport.isHiltFile(modulePath)) {
                            moduleNode.description = 'Hilt Module';
                        }
                    } else {
                        // 找不到模組檔案，標記為有問題
                        moduleNode.hasProblems = true;
                        moduleNode.updateDescription();
                    }
                    return moduleNode;
                })
            );
            return moduleNodes;
        }

        // Dependencies 分組節點
        if (nodeType === 'dependenciesGroup' || parent.label.trim().startsWith(I18n.t('treeView.dependencies', { count: 0 }).replace(/\s*\(\d+\)/, '').trim())) {
            if (!component.dependencies || component.dependencies.length === 0) {
                return [];
            }
            return component.dependencies.map(depName => {
                const depComponent = this.components.find(c => c.name === depName);
                if (depComponent) {
                    const depNode = new DaggerTreeNode(
                        depName,
                        vscode.TreeItemCollapsibleState.Collapsed,
                        depComponent
                    );
                    if (depComponent.filePath) {
                        depNode.command = this.createOpenLocationCommand(depComponent.filePath, 0);
                    }
                    return depNode;
                }
                return new DaggerTreeNode(depName, vscode.TreeItemCollapsibleState.None);
            });
        }

        // Provided Types 分組節點
        if (nodeType === 'providedTypesGroup' || parent.label.trim().startsWith(I18n.t('treeView.providedTypes', { count: 0 }).replace(/\s*\(\d+\)/, '').trim())) {
            if (!component.methods || component.methods.length === 0) {
                return [];
            }
            return component.methods.map(method => {
                // 嘗試找到提供此類型的 binding
                const binding: BindingInfo = {
                    type: method.returnType,
                    providedBy: 'component',
                    location: component.filePath,
                    line: 0
                };
                const node = new DaggerTreeNode(
                    `${method.returnType} ${method.name}()`,
                    vscode.TreeItemCollapsibleState.None,
                    undefined,
                    binding
                );
                if (component.filePath) {
                    node.command = this.createOpenLocationCommand(component.filePath, 0);
                }
                return node;
            });
        }

        // Module 節點：顯示其 bindings
        // 檢查是否是 module 節點（通過 _isModuleNode 標記或通過排除法判斷）
        if ((parent as any)._isModuleNode || (parent.label && !parent.component && !parent.binding && !parent.label.includes('('))) {
            // 這是一個 Module 名稱
            const moduleName = parent.label;
            const baseComponent = (parent as any)._component || component;
            if (!baseComponent) {
                return [];
            }
            
            const modulePath = (parent as any)._modulePath || await this.moduleResolver.resolve(moduleName, {
                componentFilePath: baseComponent.filePath,
                componentPackage: baseComponent.packageName
            });
            
            if (modulePath) {
                const moduleInfo = await this.bindingAnalyzer.analyzeModule(modulePath);
                if (moduleInfo && moduleInfo.bindings && moduleInfo.bindings.length > 0) {
                    const nodes = moduleInfo.bindings.map(binding => {
                        // 構建標籤：類型 + 方法名（如果有）+ scope + qualifier
                        let label = binding.type;
                        if (binding.methodName) {
                            label += ` ${binding.methodName}()`;
                        }
                        if (binding.scope) {
                            label += ` (@${binding.scope})`;
                        }
                        if (binding.qualifier) {
                            label += ` [${binding.qualifier}]`;
                        }
                        const node = new DaggerTreeNode(
                            label,
                            vscode.TreeItemCollapsibleState.None,
                            undefined,
                            binding
                        );
                        node.scope = binding.scope || null;
                        if (binding.location) {
                            node.command = this.createOpenLocationCommand(binding.location, binding.line || 0);
                        }
                        node.updateDescription();
                        return node;
                    });
                    
                    // 應用篩選
                    return nodes.filter(node => this.shouldShowNode(node));
                } else {
                    // 如果沒有 bindings，顯示提示
                    return [new DaggerTreeNode(
                        I18n.getLanguage() === 'zh-TW' ? '（無 bindings）' : '(No bindings)',
                        vscode.TreeItemCollapsibleState.None
                    )];
                }
            } else {
                // 如果找不到 module 檔案，顯示提示
                return [new DaggerTreeNode(
                    I18n.getLanguage() === 'zh-TW' ? '（找不到 Module 檔案）' : '(Module file not found)',
                    vscode.TreeItemCollapsibleState.None
                )];
            }
        }

        return [];
    }

    /**
     * 建立開啟檔案的命令
     */
    private createOpenLocationCommand(filePath: string, line: number): vscode.Command {
        return {
            command: 'daggerStubGenerator.openLocation',
            title: 'Open',
            arguments: [filePath, line]
        };
    }
}
