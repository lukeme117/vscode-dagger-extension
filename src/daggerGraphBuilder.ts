import * as fs from 'fs';
import * as path from 'path';
import { DaggerComponentScanner, ComponentInfo } from './scanner';
import { BindingAnalyzer, BindingInfo, InjectConstructorInfo } from './bindingAnalyzer';
import { ModuleResolver } from './moduleResolver';

export type GraphNodeType = 'component' | 'module' | 'binding' | 'type';

export interface GraphNode {
    id: string;
    label: string;
    type: GraphNodeType;
    location?: string;
    line?: number;
    meta?: Record<string, any>;
}

export interface GraphEdge {
    id: string;
    from: string;
    to: string;
    label?: string;
    type?: string;
}

export interface GraphData {
    nodes: GraphNode[];
    edges: GraphEdge[];
}

interface ModuleResolution {
    moduleName: string;
    modulePath: string | null;
}

export class DaggerGraphBuilder {
    private cache: { data: GraphData; timestamp: number } | null = null;
    private cacheTimeout = 2 * 60 * 1000;

    constructor(
        private scanner: DaggerComponentScanner,
        private bindingAnalyzer: BindingAnalyzer,
        private moduleResolver: ModuleResolver,
        private workspaceRoot: string
    ) {}

    async buildGraph(forceRefresh: boolean = false): Promise<GraphData> {
        const now = Date.now();
        if (!forceRefresh && this.cache && (now - this.cache.timestamp) < this.cacheTimeout) {
            return this.cache.data;
        }

        const nodeMap = new Map<string, GraphNode>();
        const edges: GraphEdge[] = [];

        const components = await this.scanner.scan();

        for (const component of components) {
            const componentNodeId = this.addComponentNode(nodeMap, component);

            // Modules
            for (const moduleName of component.modules || []) {
                const modulePath = await this.moduleResolver.resolve(moduleName, {
                    componentFilePath: component.filePath,
                    componentPackage: component.packageName
                });
                const resolution = { moduleName, modulePath };
                const moduleNodeId = this.addModuleNode(nodeMap, resolution);
                this.addEdge(edges, componentNodeId, moduleNodeId, 'uses', 'component-module');

                if (resolution.modulePath) {
                    const moduleInfo = await this.bindingAnalyzer.analyzeModule(resolution.modulePath);
                    if (moduleInfo?.bindings) {
                        for (const binding of moduleInfo.bindings) {
                            const bindingNodeId = this.addBindingNode(nodeMap, binding);
                            this.addEdge(edges, moduleNodeId, bindingNodeId, 'provides', 'module-binding');
                            this.addDependencyEdges(nodeMap, edges, bindingNodeId, binding.dependencies || []);
                        }
                    }
                }
            }

            // Component dependencies
            for (const dependency of component.dependencies || []) {
                const depNodeId = this.addComponentNode(nodeMap, {
                    ...component,
                    name: dependency,
                    filePath: '',
                    packageName: '',
                    methods: [],
                    modules: [],
                    dependencies: []
                });
                this.addEdge(edges, componentNodeId, depNodeId, 'depends', 'component-dependency');
            }

            // Component methods (provided types)
            for (const method of component.methods || []) {
                const binding: BindingInfo = {
                    type: method.returnType,
                    providedBy: 'component',
                    location: component.filePath,
                    line: 0,
                    methodName: method.name
                };
                const bindingNodeId = this.addBindingNode(nodeMap, binding);
                this.addEdge(edges, componentNodeId, bindingNodeId, 'exposes', 'component-binding');
            }
        }

        // Constructor injection (best-effort)
        const injectConstructors = await this.scanInjectConstructors();
        for (const injectInfo of injectConstructors) {
            const binding = this.injectConstructorToBinding(injectInfo);
            const bindingNodeId = this.addBindingNode(nodeMap, binding);
            this.addDependencyEdges(nodeMap, edges, bindingNodeId, binding.dependencies || []);
        }

        const data: GraphData = {
            nodes: Array.from(nodeMap.values()),
            edges
        };

        this.cache = { data, timestamp: now };
        return data;
    }

    private addComponentNode(nodeMap: Map<string, GraphNode>, component: ComponentInfo): string {
        const componentId = `component:${component.packageName ? `${component.packageName}.` : ''}${component.name}`;
        if (!nodeMap.has(componentId)) {
            nodeMap.set(componentId, {
                id: componentId,
                label: component.name,
                type: 'component',
                location: component.filePath || undefined,
                line: 0
            });
        }
        return componentId;
    }

    private addModuleNode(nodeMap: Map<string, GraphNode>, resolution: ModuleResolution): string {
        const moduleId = resolution.modulePath
            ? `module:${resolution.modulePath}`
            : `module:${resolution.moduleName}`;
        if (!nodeMap.has(moduleId)) {
            nodeMap.set(moduleId, {
                id: moduleId,
                label: resolution.moduleName,
                type: 'module',
                location: resolution.modulePath || undefined,
                line: 0
            });
        }
        return moduleId;
    }

    private addBindingNode(nodeMap: Map<string, GraphNode>, binding: BindingInfo): string {
        const qualifierLabel = binding.qualifier ? `@${binding.qualifier}` : '';
        const origin = binding.moduleName || binding.providedBy;
        const bindingId = `binding:${binding.type}:${origin}:${binding.location}:${binding.line}:${binding.methodName || ''}:${binding.qualifier || ''}`;
        if (!nodeMap.has(bindingId)) {
            const labelSuffix = qualifierLabel ? ` ${qualifierLabel}` : '';
            nodeMap.set(bindingId, {
                id: bindingId,
                label: `${binding.type}${labelSuffix}`,
                type: 'binding',
                location: binding.location || undefined,
                line: binding.line ?? 0,
                meta: {
                    providedBy: binding.providedBy,
                    moduleName: binding.moduleName || undefined,
                    qualifier: binding.qualifier || undefined,
                    isMultibinding: binding.isMultibinding || false
                }
            });
        }
        return bindingId;
    }

    private addTypeNode(nodeMap: Map<string, GraphNode>, typeName: string): string {
        const typeId = `type:${typeName}`;
        if (!nodeMap.has(typeId)) {
            nodeMap.set(typeId, {
                id: typeId,
                label: typeName,
                type: 'type'
            });
        }
        return typeId;
    }

    private addDependencyEdges(
        nodeMap: Map<string, GraphNode>,
        edges: GraphEdge[],
        bindingNodeId: string,
        dependencies: string[]
    ) {
        for (const dep of dependencies) {
            if (!dep) {
                continue;
            }
            const depNodeId = this.addTypeNode(nodeMap, dep);
            this.addEdge(edges, depNodeId, bindingNodeId, 'param', 'dependency');
        }
    }

    private addEdge(edges: GraphEdge[], from: string, to: string, label: string, type: string) {
        const edgeId = `${from}->${to}:${label}`;
        edges.push({
            id: edgeId,
            from,
            to,
            label,
            type
        });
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

    private injectConstructorToBinding(info: InjectConstructorInfo): BindingInfo {
        const type = info.packageName ? `${info.packageName}.${info.className}` : info.className;
        return {
            type,
            providedBy: 'constructor',
            location: info.filePath,
            line: info.line,
            dependencies: info.dependencies || []
        };
    }
}
