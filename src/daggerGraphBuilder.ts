import * as fs from 'fs';
import * as path from 'path';
import { DaggerComponentScanner, ComponentInfo } from './scanner';
import { BindingAnalyzer, BindingInfo, InjectConstructorInfo, DependencyInfo } from './bindingAnalyzer';
import { ModuleResolver } from './moduleResolver';

// 內部使用的節點資料結構
interface NodeData {
    id: string;          // 內部唯一 ID
    mermaidId: string;   // Mermaid 用 ID (如 node1, node2)
    label: string;       // 顯示文字
    fullLabel?: string;  // 完整簽章 (用於 Tooltip)
    type: 'component' | 'module' | 'binding' | 'missing';
    parentId?: string;   // 父容器 ID (用於 Subgraph)
    location?: string;   // 檔案路徑
    line?: number;       // 行號
}

// 內部使用的連線資料結構
interface EdgeData {
    from: string; // Mermaid ID
    to: string;   // Mermaid ID
}

export interface GraphOptions {
    layout: 'TD' | 'LR';
    showComponents: boolean;
    showModules: boolean;
    showBindings: boolean;
    showMissing: boolean;
    filterPrimitives?: boolean; // Not implemented yet, logic was simple regex in JS
}

export class DaggerGraphBuilder {
    private cache: { data: string; timestamp: number } | null = null;
    private cacheTimeout = 2 * 60 * 1000;
    private nodeIdCounter = 0;

    constructor(
        private scanner: DaggerComponentScanner,
        private bindingAnalyzer: BindingAnalyzer,
        private moduleResolver: ModuleResolver,
        private workspaceRoot: string
    ) { }

    async buildGraph(forceRefresh: boolean = false, options?: GraphOptions): Promise<{ data: string, nodeMap: Record<string, any> }> {
        const now = Date.now();
        // Cache needs to store both data and map? simplified: invalidating cache for now or ignoring cache structure change for speed
        // if (!forceRefresh && this.cache && (now - this.cache.timestamp) < this.cacheTimeout) {
        //    return this.cache.data; 
        // }
        // For simplicity, let's disable cache temporarily or rebuild it properly

        this.nodeIdCounter = 0;
        const nodes = new Map<string, NodeData>(); // Internal ID -> NodeData
        const edges: EdgeData[] = [];

        // 用來查找 Type 的提供者
        // Key: Type Name, Value: List of Node Mermaid IDs
        const typeToNodeMap = new Map<string, string[]>();

        // Helper: 生成短 ID
        const getMermaidId = () => `node${this.nodeIdCounter++}`;

        // Helper function to generate dependency key (Type:Qualifier)
        // 使用使用者建議的格式，並移除泛型以增加匹配率
        const getNodeKey = (type: string, qualifier?: string, value?: string): string => {
            const cleanType = type.split('<')[0];
            if (qualifier) {
                // 移除引號，確保 "prod" == 'prod'
                const cleanVal = value ? `(${value.replace(/['"]/g, '')})` : '';
                return `${cleanType}:${qualifier}${cleanVal}`;
            }
            return cleanType;
        };

        // Helper: 註冊提供者
        const registerProvider = (type: string, mermaidId: string, qualifier?: string, qualifierValue?: string) => {
            if (!type) return;
            const fullKey = getNodeKey(type, qualifier, qualifierValue);

            if (!typeToNodeMap.has(fullKey)) typeToNodeMap.set(fullKey, []);
            typeToNodeMap.get(fullKey)?.push(mermaidId);

            // Same for Simple Name (Backup)
            const simpleName = type.split('.').pop()!;
            // Ensure simpleName split doesn't break if no dot

            if (simpleName && simpleName !== type) {
                const simpleKey = getNodeKey(simpleName, qualifier, qualifierValue);
                if (simpleKey !== fullKey) {
                    if (!typeToNodeMap.has(simpleKey)) typeToNodeMap.set(simpleKey, []);
                    typeToNodeMap.get(simpleKey)?.push(mermaidId);
                }
            }
        };

        const components = await this.scanner.scan();

        // 暫存所有的 Bindings 以便第二階段解析依賴
        const allBindings: { mermaidId: string, dependencies: DependencyInfo[] }[] = [];

        // --- Phase 1: 建立節點結構 (Hierarchy) ---

        for (const component of components) {
            const compInternalId = `component:${component.name}`;
            const compMermaidId = getMermaidId();

            nodes.set(compInternalId, {
                id: compInternalId,
                mermaidId: compMermaidId,
                label: `${component.name}`, // Component 使用特殊標記
                fullLabel: `<<${component.name}>>`,
                type: 'component',
                location: component.filePath,
                line: 0
            });

            // 1. Modules
            for (const moduleName of component.modules || []) {
                const modulePath = await this.moduleResolver.resolve(moduleName, {
                    componentFilePath: component.filePath,
                    componentPackage: component.packageName
                });

                const modInternalId = `module:${component.name}:${moduleName}`;
                const modMermaidId = getMermaidId();

                nodes.set(modInternalId, {
                    id: modInternalId,
                    mermaidId: modMermaidId,
                    label: moduleName,
                    type: 'module',
                    parentId: compInternalId, // 放入 Component Subgraph
                    location: modulePath || undefined,
                    line: 0
                });

                // Module Bindings
                if (modulePath) {
                    const moduleInfo = await this.bindingAnalyzer.analyzeModule(modulePath);
                    if (moduleInfo?.bindings) {
                        for (const binding of moduleInfo.bindings) {
                            if (binding.type === 'void') continue; // 過濾 void
                            // [新增] 過濾掉 Module 本身被誤判為 Binding 的情況
                            if (binding.type.endsWith('Module')) continue;

                            const bindMermaidId = getMermaidId();
                            const label = binding.methodName || binding.type.split('.').pop() || binding.type;

                            // 儲存 Binding 節點
                            // 這裡不使用 internal Map key 存取，直接存入列表或 Map
                            // 為了方便，我們假設 binding ID 唯一性由 counter 保證，不需 map lookup
                            const nodeData: NodeData = {
                                id: `binding:${bindMermaidId}`,
                                mermaidId: bindMermaidId,
                                label: `${label}`,
                                fullLabel: `${binding.methodName ? binding.methodName + '()' : ''} : ${binding.type}`,
                                type: 'binding',
                                parentId: modInternalId, // 放入 Module Subgraph
                                location: binding.location,
                                line: binding.line
                            };
                            nodes.set(nodeData.id, nodeData);

                            // Filter build/create methods (usually in Component Builder, but Module binds them? No, Module binds provider methods)
                            // Module bindings usually ok.

                            registerProvider(binding.type, bindMermaidId, binding.qualifier, binding.qualifierValue);

                            // Map string[] dependencies to DependencyInfo[] if detailed missing (legacy safety)
                            const deps = binding.detailedDependencies || (binding.dependencies || []).map(d => ({ type: d }));
                            allBindings.push({ mermaidId: bindMermaidId, dependencies: deps });
                        }
                    }
                }
            }

            // 2. Component Methods (Provision / Entry Points)
            for (const method of component.methods || []) {
                // if (method.returnType === 'void') continue; // 過濾 inject()? User asked to filter inject().
                // But user might want provision methods?
                // 2. Component Methods logic
                // 過濾 void 方法
                if (method.returnType === 'void') continue;

                // 過濾 Builder/Creator/Factory 方法 (通常回傳 Component 自身)
                if (method.name === 'build' || method.name === 'create' || method.name === 'factory' || method.returnType.endsWith('Component')) continue;

                const bindMermaidId = getMermaidId();
                const nodeData: NodeData = {
                    id: `comp_method:${compInternalId}:${method.name}`,
                    mermaidId: bindMermaidId,
                    label: method.name,
                    fullLabel: `${method.name}() : ${method.returnType}`,
                    type: 'binding',
                    parentId: compInternalId, // 直接放入 Component Subgraph
                    location: component.filePath,
                    line: 0
                };
                nodes.set(nodeData.id, nodeData);

                // Component Provision methods don't have qualifiers usually on the method name itself, but return type.
                // Does Component method provide @Named("foo") T?
                // Java: T getFoo(); -> provides T.
                // @Named("foo") T getFoo(); -> provides @Named("foo") T.
                // Scanner needs to extract method annotations for Component methods?
                // Currently scanner.ts doesn't seem to extract annotations for component methods deeply.
                // Assuming Unqualified for now unless I upgrade scanner.
                registerProvider(method.returnType, bindMermaidId);
                // Component method 依賴暫時無法從 scanner 取得 (需要解析參數)，若 scanner 有更新支援參數解析，這裡可加入 dependencies
            }
        }

        // 3. Inject Constructors (Global or Shared)
        // 建立 Shared Subgraph
        const sharedSubgraphId = getMermaidId();
        const sharedNodeId = 'shared_scope';
        if (options?.showBindings) { // Only show shared scope if bindings are shown? Or Modules? 
            nodes.set(sharedNodeId, {
                id: sharedNodeId,
                mermaidId: sharedSubgraphId,
                label: 'Injectable Classes (Project Scope)',
                type: 'module'
            });
        }

        const injectConstructors = await this.scanInjectConstructors();
        for (const info of injectConstructors) {
            // [新增] 過濾測試方法 (通常 void) 和 Module
            if (info.className.endsWith('Module')) continue;
            const bindMermaidId = getMermaidId();
            const simpleName = info.className.split('.').pop() || info.className;

            const nodeData: NodeData = {
                id: `constructor:${info.className}`,
                mermaidId: bindMermaidId,
                label: simpleName,
                fullLabel: `${simpleName} @Inject Constructor`,
                type: 'binding', // Are they bindings? Yes.
                parentId: sharedNodeId, // 收納到 Shared Scope
                location: info.filePath,
                line: info.line
            };
            nodes.set(nodeData.id, nodeData);

            const type = info.packageName ? `${info.packageName}.${info.className}` : info.className;
            // Constructors don't usually have qualifiers on the CLASS itself provided.
            // @Inject MyClass() -> Provides MyClass.
            registerProvider(type, bindMermaidId);

            const deps = info.detailedDependencies || (info.dependencies || []).map(d => ({ type: d }));
            allBindings.push({ mermaidId: bindMermaidId, dependencies: deps });
        }

        // --- Phase 2: 解析依賴 (Dependency Resolution) ---

        // Helper to unwrap wrapper types (moved from previous logic as it was good)
        const unwrapType = (type: string): string => {
            const match = type.match(/(?:Provider|Lazy|Optional)<(.+)>/);
            return match ? match[1].trim() : type;
        };

        for (const item of allBindings) {
            for (const depInfo of item.dependencies) {
                if (!depInfo.type) continue;
                const depType = unwrapType(depInfo.type);
                const depKey = getNodeKey(depType, depInfo.qualifier, depInfo.qualifierValue);

                // 尋找提供者
                let providers = typeToNodeMap.get(depKey);

                // Fallback 1: Simple Name + Exact Qualifier
                if (!providers) {
                    const simpleName = depType.split('.').pop();
                    if (simpleName) {
                        const simpleKey = getNodeKey(simpleName, depInfo.qualifier, depInfo.qualifierValue);
                        providers = typeToNodeMap.get(simpleKey);
                    }
                }

                // Fallback 2: If finding Qualified, do NOT fallback to Unqualified (Strict Rule).
                // But if finding Unqualified, and no strict Unqualified found, maybe Fuzzy matching?
                // User logic: "The 'Qualifier' Issue".
                // We should NOT match `ApiUrl` to `@Named('prod') ApiUrl` automatically unless we know what we are doing.
                // But Dagger graph might want to show "Missing" if strict match fails.

                // Keep Fuzzy Match ONLY for Unqualified dependencies? 
                if (!providers && !depInfo.qualifier) {
                    const simpleName = depType.split('.').pop();
                    if (simpleName) {
                        for (const [key, nodes] of typeToNodeMap.entries()) {
                            // 修正：檢查是否包含 ':' (因為 getNodeKey 用的是冒號)
                            if (key.includes(':')) continue;

                            const keySimple = key.split('.').pop() || key;
                            if (key === simpleName || key.endsWith('.' + simpleName) || keySimple === simpleName) {
                                providers = nodes;
                                break;
                            }
                        }
                    }
                }

                if (providers && providers.length > 0) {
                    for (const providerId of providers) {
                        // 避免自我依賴
                        if (providerId !== item.mermaidId) {
                            // User Request: Consumer -> Provider
                            // item is Consumer (has dependency)
                            // providerId is Provider
                            edges.push({ from: item.mermaidId, to: providerId });
                        }
                    }
                } else {
                    // Missing logic
                }
            }
        }

        // --- Phase 3: 生成 Mermaid 字串 ---
        const mermaid = this.generateMermaidString(nodes, edges, options);

        // Create a plain object map for the client side
        const nodeMapObject: Record<string, any> = {};
        for (const [id, node] of nodes) {
            nodeMapObject[node.mermaidId] = {
                id: node.id,
                location: node.location,
                line: node.line,
                label: node.label,
                fullLabel: node.fullLabel
            };
        }

        this.cache = { data: mermaid, timestamp: now };
        return { data: mermaid, nodeMap: nodeMapObject };
    }

    private generateMermaidString(nodes: Map<string, NodeData>, edges: EdgeData[], options?: GraphOptions): string {
        const lines: string[] = [];
        const layout = options?.layout || 'TD';
        lines.push(`graph ${layout}`);

        // 樣式定義 (教科書配色)
        lines.push('classDef default fill:#1e1e1e,stroke:#ccc,stroke-width:1px,color:#fff;');
        lines.push('classDef component fill:#e1f5fe,stroke:#01579b,stroke-width:2px,rx:5,ry:5,color:#000;');
        lines.push('classDef module fill:#e8f5e9,stroke:#2e7d32,stroke-width:2px,rx:5,ry:5,color:#000;');
        lines.push('classDef binding fill:#fff3e0,stroke:#ef6c00,stroke-width:1px,rx:5,ry:5,color:#000;');
        lines.push('classDef missing fill:#ffebee,stroke:#c62828,stroke-width:1px,stroke-dasharray: 5 5,color:#000;');

        // 建立階層樹以便遞迴列印
        // 建立階層樹以便遞迴列印
        const hierarchy = new Map<string | undefined, NodeData[]>();

        // Filter Nodes based on options
        const visibleNodes = new Set<string>();
        // First pass: identify visible types
        // Helper: check visibility
        const isVisible = (node: NodeData): boolean => {
            if (!options) return true; // Default show all
            if (node.type === 'component' && !options.showComponents) return false;
            if (node.type === 'module' && !options.showModules) return false;
            if (node.type === 'binding' && !options.showBindings) return false;
            // Primitives filtering? skipped for now
            return true;
        };

        // Determine parent-child relationships with visibility handling
        // If a node is visible, its ID is in visibleNodes.
        // Hierarchy building:
        // If parent is visible, add to parent.
        // If parent is NOT visible, check grandparent? (Flattening)

        // This is complex to do perfectly in one pass.
        // Simplify: Just check direct visibility. If parent hidden, move to Root.

        for (const node of nodes.values()) {
            if (!isVisible(node)) continue;
            visibleNodes.add(node.id);

            let pid = node.parentId;
            while (pid && nodes.has(pid) && !isVisible(nodes.get(pid)!)) {
                // If parent exists but is hidden, try IT'S parent
                pid = nodes.get(pid)!.parentId;
            }

            if (pid && !nodes.has(pid)) pid = undefined; // Should not happen if map is complete

            if (!hierarchy.has(pid)) hierarchy.set(pid, []);
            hierarchy.get(pid)?.push(node);
        }

        // 遞迴生成 Subgraph
        const renderNodes = (parentId: string | undefined, indent: string) => {
            const children = hierarchy.get(parentId);
            if (!children) return;

            // 排序：Component -> Module -> Binding
            children.sort((a, b) => {
                const order = { component: 0, module: 1, binding: 2, missing: 3 };
                // @ts-ignore
                return order[a.type] - order[b.type] || a.label.localeCompare(b.label);
            });

            for (const node of children) {
                // Determine if container (Subgraph)
                const isContainer = (node.type === 'component' || node.type === 'module');

                // If it has children, render as subgraph
                const hasChildren = hierarchy.has(node.id) && hierarchy.get(node.id)!.length > 0;

                if (isContainer || hasChildren) {
                    lines.push(`${indent}subgraph ${node.mermaidId} ["${node.label}"]`);
                    lines.push(`${indent}direction TB`);
                    renderNodes(node.id, indent + '  '); // 遞迴渲染子節點
                    lines.push(`${indent}end`);
                    lines.push(`${indent}class ${node.mermaidId} ${node.type}`);

                    if (node.location) {
                        lines.push(`${indent}click ${node.mermaidId} call onNodeClick()`);
                    }
                } else {
                    // Binding / Leaf Node
                    let shapeOpen = '(';
                    let shapeClose = ')';
                    if (node.type === 'component') { shapeOpen = '{{'; shapeClose = '}}'; }
                    if (node.type === 'module') { shapeOpen = '['; shapeClose = ']'; }

                    lines.push(`${indent}${node.mermaidId}${shapeOpen}"${node.label}"${shapeClose}:::${node.type}`);
                    if (node.location) {
                        lines.push(`${indent}click ${node.mermaidId} call onNodeClick()`);
                    }
                }
            }
        };

        // 從頂層開始渲染
        renderNodes(undefined, '');

        // 渲染連線
        for (const edge of edges) {
            // Only render if both endpoints are visible
            // The mapping from Internal ID to MermaidID is needed to check visibility?
            // Edges use MermaidIDs.
            // But visibleNodes stores InternalIDs.
            // Need lookup MermaidID -> InternalID or check existence in keys of nodeMap(mermaidId -> data)
            // Wait, generateMermaidString received `nodes` map (InternalID -> Data).
            // `edges` uses MermaidID.
            // I need to check if the node corresponding to that MermaidID is visible.

            // Build a set of visible Mermaid IDs
            const visibleMermaidIds = new Set<string>();
            for (const node of nodes.values()) {
                if (visibleNodes.has(node.id)) {
                    visibleMermaidIds.add(node.mermaidId);
                }
            }

            if (visibleMermaidIds.has(edge.from) && visibleMermaidIds.has(edge.to)) {
                lines.push(`${edge.from} -.-> ${edge.to}`);
            }
        }

        return lines.join('\n');
    }

    private async scanInjectConstructors(): Promise<InjectConstructorInfo[]> {
        const results: InjectConstructorInfo[] = [];
        const javaFiles = this.findJavaFilesRecursive(this.workspaceRoot);
        for (const filePath of javaFiles) {
            const constructors = await this.bindingAnalyzer.analyzeInjectConstructors(filePath);
            if (constructors.length > 0) {
                results.push(...constructors);
            }
        }
        return results;
    }

    private findJavaFilesRecursive(dir: string): string[] {
        const javaFiles: string[] = [];
        try {
            const entries = fs.readdirSync(dir, { withFileTypes: true });
            for (const entry of entries) {
                const fullPath = path.join(dir, entry.name);
                if (
                    entry.isDirectory() &&
                    !entry.name.startsWith('.') &&
                    entry.name !== 'node_modules' &&
                    entry.name !== 'build' &&
                    entry.name !== 'bin' &&
                    entry.name !== 'out'
                ) {
                    javaFiles.push(...this.findJavaFilesRecursive(fullPath));
                } else if (entry.isFile() && entry.name.endsWith('.java')) {
                    javaFiles.push(fullPath);
                }
            }
        } catch {
            // ignore
        }
        return javaFiles;
    }
}
