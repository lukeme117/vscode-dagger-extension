import * as vscode from 'vscode';
import { DaggerComponentScanner, ComponentInfo } from './scanner';
import { BindingAnalyzer, BindingInfo } from './bindingAnalyzer';
import * as path from 'path';
import * as fs from 'fs';

/**
 * Dagger 依賴樹節點
 */
export class DaggerTreeNode extends vscode.TreeItem {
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
        } else if (binding) {
            this.tooltip = `${binding.type} - ${binding.providedBy}`;
            this.description = binding.providedBy;
            this.contextValue = 'binding';
            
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
}

/**
 * Dagger Explorer Tree View Provider
 * 在側邊欄顯示 Dagger Component 的依賴樹
 */
export class DaggerTreeViewProvider implements vscode.TreeDataProvider<DaggerTreeNode> {
    private _onDidChangeTreeData: vscode.EventEmitter<DaggerTreeNode | undefined | null | void> = new vscode.EventEmitter<DaggerTreeNode | undefined | null | void>();
    readonly onDidChangeTreeData: vscode.Event<DaggerTreeNode | undefined | null | void> = this._onDidChangeTreeData.event;

    private components: ComponentInfo[] = [];
    private scanner: DaggerComponentScanner;
    private bindingAnalyzer: BindingAnalyzer;

    constructor(scanner: DaggerComponentScanner, bindingAnalyzer: BindingAnalyzer) {
        this.scanner = scanner;
        this.bindingAnalyzer = bindingAnalyzer;
        this.refresh();
    }

    /**
     * 刷新樹狀圖
     */
    async refresh() {
        this.components = await this.scanner.scan();
        this._onDidChangeTreeData.fire();
    }

    getTreeItem(element: DaggerTreeNode): vscode.TreeItem {
        return element;
    }

    async getChildren(element?: DaggerTreeNode): Promise<DaggerTreeNode[]> {
        if (!element) {
            // 根節點：顯示所有 Components
            return this.components.map(component => 
                new DaggerTreeNode(
                    component.name,
                    vscode.TreeItemCollapsibleState.Collapsed,
                    component
                )
            );
        }

        if (element.component) {
            // Component 節點：顯示其 Modules 和 Bindings
            const nodes: DaggerTreeNode[] = [];
            
            // 顯示 Modules
            if (element.component.modules && element.component.modules.length > 0) {
                const modulesNode = new DaggerTreeNode(
                    `Modules (${element.component.modules.length})`,
                    vscode.TreeItemCollapsibleState.Collapsed
                );
                modulesNode.description = 'Modules';
                nodes.push(modulesNode);
            }
            
            // 顯示 Dependencies
            if (element.component.dependencies && element.component.dependencies.length > 0) {
                const depsNode = new DaggerTreeNode(
                    `Dependencies (${element.component.dependencies.length})`,
                    vscode.TreeItemCollapsibleState.Collapsed
                );
                depsNode.description = 'Dependencies';
                nodes.push(depsNode);
            }
            
            // 顯示 Component 方法（提供的 bindings）
            if (element.component.methods && element.component.methods.length > 0) {
                const methodsNode = new DaggerTreeNode(
                    `Provided Types (${element.component.methods.length})`,
                    vscode.TreeItemCollapsibleState.Collapsed
                );
                methodsNode.description = 'Component Methods';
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

        // Modules 節點
        if (parent.label.startsWith('Modules')) {
            if (!component.modules || component.modules.length === 0) {
                return [];
            }
            return component.modules.map(moduleName => {
                const moduleNode = new DaggerTreeNode(moduleName, vscode.TreeItemCollapsibleState.Collapsed);
                // 儲存 component 資訊以便後續使用
                (moduleNode as any)._component = component;
                return moduleNode;
            });
        }

        // Dependencies 節點
        if (parent.label.startsWith('Dependencies')) {
            if (!component.dependencies || component.dependencies.length === 0) {
                return [];
            }
            return component.dependencies.map(depName => {
                const depComponent = this.components.find(c => c.name === depName);
                if (depComponent) {
                    return new DaggerTreeNode(
                        depName,
                        vscode.TreeItemCollapsibleState.Collapsed,
                        depComponent
                    );
                }
                return new DaggerTreeNode(depName, vscode.TreeItemCollapsibleState.None);
            });
        }

        // Provided Types 節點
        if (parent.label.startsWith('Provided Types')) {
            return component.methods.map(method => {
                // 嘗試找到提供此類型的 binding
                const binding: BindingInfo = {
                    type: method.returnType,
                    providedBy: 'component',
                    location: component.filePath,
                    line: 0
                };
                return new DaggerTreeNode(
                    `${method.returnType} ${method.name}()`,
                    vscode.TreeItemCollapsibleState.None,
                    undefined,
                    binding
                );
            });
        }

        // Module 節點：顯示其 bindings
        if (parent.label && !parent.component && !parent.binding) {
            // 這是一個 Module 名稱
            const moduleName = parent.label;
            const baseComponent = (parent as any)._component || component;
            const modulePath = await this.findModuleFile(moduleName, baseComponent.packageName);
            
            if (modulePath) {
                const moduleInfo = await this.bindingAnalyzer.analyzeModule(modulePath);
                if (moduleInfo && moduleInfo.bindings) {
                    return moduleInfo.bindings.map(binding => 
                        new DaggerTreeNode(
                            `${binding.type}${binding.scope ? ` (@${binding.scope})` : ''}`,
                            vscode.TreeItemCollapsibleState.None,
                            undefined,
                            binding
                        )
                    );
                }
            }
        }

        return [];
    }

    /**
     * 尋找 Module 檔案
     */
    private async findModuleFile(moduleName: string, basePackage: string): Promise<string | null> {
        const searchPaths = [
            path.join(this.scanner['workspaceRoot'], 'src', 'main', 'java'),
            path.join(this.scanner['workspaceRoot'], 'src'),
            this.scanner['workspaceRoot']
        ];

        for (const searchPath of searchPaths) {
            if (!fs.existsSync(searchPath)) {
                continue;
            }

            const modulePath = await this.findFileRecursive(searchPath, `${moduleName}.java`);
            if (modulePath) {
                return modulePath;
            }
        }

        return null;
    }

    /**
     * 遞迴搜尋檔案
     */
    private async findFileRecursive(dir: string, fileName: string): Promise<string | null> {
        try {
            const entries = fs.readdirSync(dir, { withFileTypes: true });

            for (const entry of entries) {
                const fullPath = path.join(dir, entry.name);

                if (entry.isDirectory() && !entry.name.startsWith('.') && entry.name !== 'node_modules') {
                    const found = await this.findFileRecursive(fullPath, fileName);
                    if (found) {
                        return found;
                    }
                } else if (entry.isFile() && entry.name === fileName) {
                    return fullPath;
                }
            }
        } catch (error) {
            // 忽略錯誤
        }

        return null;
    }
}
