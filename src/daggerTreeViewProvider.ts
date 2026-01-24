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

export type DaggerNodeType = 'root' | 'component' | 'module' | 'binding' | 'group_modules' | 'group_dependencies' | 'group_methods' | 'dependency' | 'error';

export class DaggerTreeNode extends vscode.TreeItem {
    public isHiltComponent: boolean = false;
    public hasProblems: boolean = false;
    public providedTypesCount: number = 0;
    public scope: string | null = null;

    constructor(
        public readonly label: string,
        public readonly collapsibleState: vscode.TreeItemCollapsibleState,
        public readonly type: DaggerNodeType,
        public readonly data?: any
    ) {
        super(label, collapsibleState);

        if (type === 'component') {
            const component = data as ComponentInfo;
            this.tooltip = `${component.packageName}.${component.name}`;
            this.description = component.packageName;
            this.contextValue = 'component';
            this.iconPath = new vscode.ThemeIcon('package');
            this.providedTypesCount = component.methods?.length || 0;
            if (this.hasProblems) {
                this.iconPath = new vscode.ThemeIcon('warning', new vscode.ThemeColor('list.warningForeground'));
            }
        } else if (type === 'binding') {
            const binding = data as BindingInfo;
            this.tooltip = `${binding.type} - ${binding.providedBy}`;
            this.description = binding.providedBy;
            this.contextValue = 'binding';
            this.scope = binding.scope || null;

            if (binding.providedBy === 'provides') {
                this.iconPath = new vscode.ThemeIcon('symbol-method');
            } else if (binding.providedBy === 'binds') {
                this.iconPath = new vscode.ThemeIcon('symbol-interface');
            } else {
                this.iconPath = new vscode.ThemeIcon('symbol-class');
            }
        } else if (type === 'module') {
            this.contextValue = 'module';
            this.iconPath = new vscode.ThemeIcon('file-directory');
        } else if (type === 'error') {
            this.contextValue = 'error';
            this.iconPath = new vscode.ThemeIcon('error', new vscode.ThemeColor('list.errorForeground'));
        } else if (type.startsWith('group_')) {
            this.contextValue = 'group';
            // Folder icon for groups? Or default?
            // Default chevron is fine, but maybe folder icon
            // this.iconPath = new vscode.ThemeIcon('folder');
        }
    }

    updateDescription() {
        const parts: string[] = [];

        if (this.type === 'component') {
            const component = this.data as ComponentInfo;
            const originalDesc = component.packageName;
            if (this.isHiltComponent) parts.push('Hilt');
            if (this.providedTypesCount > 0) parts.push(`${this.providedTypesCount} types`);
            if (this.hasProblems) parts.push('⚠');

            if (parts.length > 0) {
                this.description = `${originalDesc} • ${parts.join(' • ')}`;
            } else {
                this.description = originalDesc;
            }
        } else if (this.type === 'binding') {
            const binding = this.data as BindingInfo;
            if (this.scope) {
                this.description = `${binding.providedBy} • @${this.scope}`;
            } else {
                this.description = binding.providedBy;
            }
        }
        // Module description update logic if needed
    }

    // Helper to get component info if available (for backward compatibility or ease of use)
    get component(): ComponentInfo | undefined {
        return (this.type === 'component') ? this.data as ComponentInfo : undefined;
    }

    get binding(): BindingInfo | undefined {
        return (this.type === 'binding') ? this.data as BindingInfo : undefined;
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
            // Root: Components
            const nodes = await Promise.all(
                this.components.map(async component => {
                    const node = new DaggerTreeNode(
                        component.name,
                        vscode.TreeItemCollapsibleState.Collapsed,
                        'component',
                        component
                    );
                    if (component.filePath) {
                        node.command = this.createOpenLocationCommand(component.filePath, 0);
                        node.isHiltComponent = this.hiltSupport.isHiltFile(component.filePath);
                        node.hasProblems = await this.checkComponentProblems(component);
                    }
                    node.updateDescription();
                    return node;
                })
            );
            return nodes.filter(node => this.shouldShowNode(node));
        }

        // Level 2: Component Children Groups
        if (element.type === 'component') {
            const component = element.data as ComponentInfo;
            const nodes: DaggerTreeNode[] = [];

            // Modules Group
            if (component.modules && component.modules.length > 0) {
                const modulesNode = new DaggerTreeNode(
                    I18n.t('treeView.modules', { count: component.modules.length }),
                    vscode.TreeItemCollapsibleState.Collapsed,
                    'group_modules',
                    { component }
                );
                modulesNode.description = 'Modules';

                // Check module problems
                const moduleProblems = await Promise.all(
                    component.modules.map(async moduleName => {
                        const modulePath = await this.moduleResolver.resolve(moduleName, {
                            componentFilePath: component.filePath,
                            componentPackage: component.packageName
                        });
                        return !modulePath;
                    })
                );
                if (moduleProblems.some(p => p)) modulesNode.hasProblems = true;
                modulesNode.updateDescription();
                nodes.push(modulesNode);
            }

            // Dependencies Group
            if (component.dependencies && component.dependencies.length > 0) {
                nodes.push(new DaggerTreeNode(
                    I18n.t('treeView.dependencies', { count: component.dependencies.length }),
                    vscode.TreeItemCollapsibleState.Collapsed,
                    'group_dependencies',
                    { component }
                ));
            }

            // Provided Types Group
            if (component.methods && component.methods.length > 0) {
                nodes.push(new DaggerTreeNode(
                    I18n.t('treeView.providedTypes', { count: component.methods.length }),
                    vscode.TreeItemCollapsibleState.Collapsed,
                    'group_methods',
                    { component }
                ));
            }

            return nodes;
        }

        // Level 3: Group Children
        if (element.type === 'group_modules') {
            const component = element.data.component as ComponentInfo;
            if (!component.modules) return [];

            return Promise.all(component.modules.map(async moduleName => {
                const moduleNode = new DaggerTreeNode(
                    moduleName,
                    vscode.TreeItemCollapsibleState.Collapsed, // Expandable!
                    'module',
                    { name: moduleName, component }
                );

                const modulePath = await this.moduleResolver.resolve(moduleName, {
                    componentFilePath: component.filePath,
                    componentPackage: component.packageName
                });

                if (modulePath) {
                    moduleNode.tooltip = modulePath;
                    moduleNode.command = this.createOpenLocationCommand(modulePath, 0);
                    if (this.hiltSupport.isHiltFile(modulePath)) {
                        moduleNode.description = 'Hilt Module';
                    }
                } else {
                    moduleNode.hasProblems = true;
                    moduleNode.updateDescription();
                }
                return moduleNode;
            }));
        }

        if (element.type === 'group_dependencies') {
            const component = element.data.component as ComponentInfo;
            if (!component.dependencies) return [];

            return component.dependencies.map(depName => {
                const depComponent = this.components.find(c => c.name === depName);
                if (depComponent) {
                    const depNode = new DaggerTreeNode(
                        depName,
                        vscode.TreeItemCollapsibleState.Collapsed,
                        'component',
                        depComponent
                    );
                    if (depComponent.filePath) {
                        depNode.command = this.createOpenLocationCommand(depComponent.filePath, 0);
                    }
                    return depNode;
                }
                return new DaggerTreeNode(depName, vscode.TreeItemCollapsibleState.None, 'dependency', { name: depName });
            });
        }

        if (element.type === 'group_methods') {
            const component = element.data.component as ComponentInfo;
            if (!component.methods) return [];

            return component.methods.map(method => {
                const binding: BindingInfo = {
                    type: method.returnType,
                    providedBy: 'component',
                    location: component.filePath,
                    line: 0
                };
                const node = new DaggerTreeNode(
                    `${method.returnType} ${method.name}()`,
                    vscode.TreeItemCollapsibleState.None,
                    'binding',
                    binding
                );
                if (component.filePath) {
                    node.command = this.createOpenLocationCommand(component.filePath, 0);
                }
                return node;
            });
        }

        // Level 4: Module Expansion (Bindings)
        if (element.type === 'module') {
            const modData = element.data as { name: string, component?: ComponentInfo };
            const component = modData.component;

            if (!component) return [];

            const modulePath = await this.moduleResolver.resolve(modData.name, {
                componentFilePath: component.filePath,
                componentPackage: component.packageName
            });

            if (!modulePath) {
                return [new DaggerTreeNode(
                    I18n.getLanguage() === 'zh-TW' ? '（找不到 Module 檔案）' : '(Module file not found)',
                    vscode.TreeItemCollapsibleState.None,
                    'error'
                )];
            }

            const moduleInfo = await this.bindingAnalyzer.analyzeModule(modulePath);
            if (moduleInfo && moduleInfo.bindings && moduleInfo.bindings.length > 0) {
                const nodes = moduleInfo.bindings.map(binding => {
                    let label = binding.methodName
                        ? `${binding.methodName}() : ${binding.type}`
                        : binding.type;

                    if (binding.scope) label += ` (@${binding.scope})`;
                    if (binding.qualifier) label += ` [${binding.qualifier}]`;

                    const node = new DaggerTreeNode(
                        label,
                        vscode.TreeItemCollapsibleState.None,
                        'binding',
                        binding
                    );
                    if (binding.location) {
                        node.command = this.createOpenLocationCommand(binding.location, binding.line || 0);
                    }
                    node.updateDescription();
                    return node;
                });
                return nodes.filter(node => this.shouldShowNode(node));
            }

            return [new DaggerTreeNode(
                I18n.getLanguage() === 'zh-TW' ? '（無 bindings）' : '(No bindings)',
                vscode.TreeItemCollapsibleState.None,
                'error'
            )];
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
