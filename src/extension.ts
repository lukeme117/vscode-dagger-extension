import * as vscode from 'vscode';
import * as path from 'path';
import * as fs from 'fs';
import { DaggerComponentScanner } from './scanner';
import { FileWatcher } from './fileWatcher';
import { DaggerCompletionProvider } from './completionProvider';
import { DaggerDefinitionProvider } from './definitionProvider';
import { DaggerCodeLensProvider } from './codeLensProvider';
import { DaggerDiagnosticsProvider } from './diagnosticsProvider';
import { BindingAnalyzer } from './bindingAnalyzer';
import { DaggerHoverProvider } from './hoverProvider';
import { DaggerInjectDefinitionProvider } from './injectDefinitionProvider';
import { DaggerTreeViewProvider } from './daggerTreeViewProvider';
import { DaggerGraphBuilder } from './daggerGraphBuilder';
import { DaggerGraphPanel } from './daggerGraphPanel';
import { HiltSupport } from './hiltSupport';
import { BoilerplateGenerator } from './boilerplateGenerator';
import { I18n } from './i18n';
import { ModuleResolver } from './moduleResolver';
import { AdvancedDiagnosticsProvider } from './advancedDiagnosticsProvider';
import { DaggerCodeActionProvider } from './daggerCodeActionProvider';
import { BuildToolConfigurator } from './buildToolConfigurator';

/**
 * VSCode 擴充功能主入口
 */
export function activate(context: vscode.ExtensionContext) {
    console.log('[Dagger Extension] 開始激活擴展...');

    // 初始化國際化系統（必須在最開始，並傳入 context 以監聽配置變更）
    I18n.initialize(context);

    // 先註冊所有命令，確保即使後續出錯，命令也能被找到
    let treeViewProvider: DaggerTreeViewProvider | null = null;
    let scanner: DaggerComponentScanner | null = null;
    let graphBuilder: DaggerGraphBuilder | null = null;
    let graphPanel: DaggerGraphPanel | null = null;
    let moduleResolver: ModuleResolver | null = null;
    let workspaceRoot: string = '';

    // 註冊 refreshTree 命令 - 必須在最開始就註冊
    console.log('[Dagger Extension] 註冊 refreshTree 命令...');
    const refreshTreeCommand = vscode.commands.registerCommand(
        'daggerStubGenerator.refreshTree',
        async () => {
            console.log('[Dagger Extension] refreshTree 命令被調用');
            if (!treeViewProvider) {
                vscode.window.showWarningMessage(I18n.t('extension.disabled'));
                return;
            }
            try {
                await treeViewProvider.refresh(true); // 強制刷新
            } catch (error) {
                console.error('刷新 TreeView 失敗:', error);
                vscode.window.showErrorMessage(
                    I18n.t('extension.error', { error: String(error) })
                );
            }
        }
    );
    context.subscriptions.push(refreshTreeCommand);
    console.log('[Dagger Extension] refreshTree 命令已註冊');

    const openGraphCommand = vscode.commands.registerCommand(
        'daggerStubGenerator.openGraph',
        async () => {
            if (!graphPanel) {
                vscode.window.showWarningMessage(I18n.t('extension.disabled'));
                return;
            }
            await graphPanel.open();
        }
    );
    context.subscriptions.push(openGraphCommand);

    const refreshGraphCommand = vscode.commands.registerCommand(
        'daggerStubGenerator.refreshGraph',
        async () => {
            if (!graphPanel) {
                vscode.window.showWarningMessage(I18n.t('extension.disabled'));
                return;
            }
            await graphPanel.refresh(true);
        }
    );
    context.subscriptions.push(refreshGraphCommand);

    const openLocationCommand = vscode.commands.registerCommand(
        'daggerStubGenerator.openLocation',
        async (filePath: string, line: number = 0) => {
            if (!filePath) {
                return;
            }
            try {
                const uri = vscode.Uri.file(filePath);
                const document = await vscode.workspace.openTextDocument(uri);
                const editor = await vscode.window.showTextDocument(document);
                const safeLine = Math.max(0, Math.min(line, document.lineCount - 1));
                const position = new vscode.Position(safeLine, 0);
                editor.selection = new vscode.Selection(position, position);
                editor.revealRange(new vscode.Range(position, position), vscode.TextEditorRevealType.InCenter);
            } catch (error) {
                console.error('Open location failed:', error);
            }
        }
    );
    context.subscriptions.push(openLocationCommand);

    // 註冊 TreeView 搜索和篩選命令
    const searchTreeCommand = vscode.commands.registerCommand(
        'daggerStubGenerator.searchTree',
        async () => {
            if (!treeViewProvider) {
                vscode.window.showWarningMessage(I18n.t('extension.disabled'));
                return;
            }
            const searchText = await vscode.window.showInputBox({
                prompt: I18n.t('treeView.searchPrompt'),
                placeHolder: I18n.t('treeView.searchPlaceholder'),
                value: treeViewProvider.getFilter().searchText
            });
            if (searchText !== undefined) {
                treeViewProvider.setFilter({ searchText });
            }
        }
    );
    context.subscriptions.push(searchTreeCommand);

    const filterByScopeCommand = vscode.commands.registerCommand(
        'daggerStubGenerator.filterByScope',
        async () => {
            if (!treeViewProvider) {
                return;
            }
            const currentFilter = treeViewProvider.getFilter();
            const scopeOptions = [
                { label: I18n.t('treeView.filter.allScopes'), value: null },
                { label: I18n.t('treeView.filter.singletonOnly'), value: 'Singleton' },
                { label: I18n.t('treeView.filter.noScopeOnly'), value: 'None' }
            ];
            const selected = await vscode.window.showQuickPick(scopeOptions, {
                placeHolder: I18n.t('treeView.filter.scopePlaceholder')
            });
            if (selected) {
                treeViewProvider.setFilter({ filterByScope: selected.value });
            }
        }
    );
    context.subscriptions.push(filterByScopeCommand);

    const toggleHiltFilterCommand = vscode.commands.registerCommand(
        'daggerStubGenerator.toggleHiltFilter',
        () => {
            if (!treeViewProvider) {
                return;
            }
            const currentFilter = treeViewProvider.getFilter();
            treeViewProvider.setFilter({ showHiltOnly: !currentFilter.showHiltOnly });
        }
    );
    context.subscriptions.push(toggleHiltFilterCommand);

    const toggleProblemsFilterCommand = vscode.commands.registerCommand(
        'daggerStubGenerator.toggleProblemsFilter',
        () => {
            if (!treeViewProvider) {
                return;
            }
            const currentFilter = treeViewProvider.getFilter();
            treeViewProvider.setFilter({ showProblemsOnly: !currentFilter.showProblemsOnly });
        }
    );
    context.subscriptions.push(toggleProblemsFilterCommand);

    // 篩選選項下拉選單
    const filterOptionsCommand = vscode.commands.registerCommand(
        'daggerStubGenerator.filterOptions',
        async () => {
            if (!treeViewProvider) {
                vscode.window.showWarningMessage(I18n.t('extension.disabled'));
                return;
            }
            const currentFilter = treeViewProvider.getFilter();
            const hiltLabel = currentFilter.showHiltOnly
                ? `$(check) ${I18n.t('treeView.filter.hiltOnly')}`
                : `$(circle-outline) ${I18n.t('treeView.filter.hiltOnly')}`;
            const problemsLabel = currentFilter.showProblemsOnly
                ? `$(check) ${I18n.t('treeView.filter.problemsOnly')}`
                : `$(circle-outline) ${I18n.t('treeView.filter.problemsOnly')}`;

            const options = [
                {
                    label: hiltLabel,
                    id: 'hilt',
                    picked: currentFilter.showHiltOnly
                },
                {
                    label: problemsLabel,
                    id: 'problems',
                    picked: currentFilter.showProblemsOnly
                }
            ];

            const selected = await vscode.window.showQuickPick(options, {
                placeHolder: I18n.t('treeView.filter.optionsPlaceholder'),
                canPickMany: true
            });

            if (selected !== undefined) {
                const hiltSelected = selected.some(s => s.id === 'hilt');
                const problemsSelected = selected.some(s => s.id === 'problems');
                treeViewProvider.setFilter({
                    showHiltOnly: hiltSelected,
                    showProblemsOnly: problemsSelected
                });
            }
        }
    );
    context.subscriptions.push(filterOptionsCommand);

    // 刷新選項下拉選單
    const refreshOptionsCommand = vscode.commands.registerCommand(
        'daggerStubGenerator.refreshOptions',
        async () => {
            const options = [
                {
                    label: I18n.t('treeView.refresh.tree'),
                    id: 'tree',
                    description: I18n.t('treeView.refresh.treeDescription')
                },
                {
                    label: I18n.t('treeView.refresh.graph'),
                    id: 'graph',
                    description: I18n.t('treeView.refresh.graphDescription')
                }
            ];

            const selected = await vscode.window.showQuickPick(options, {
                placeHolder: I18n.t('treeView.refresh.placeholder')
            });

            if (selected) {
                if (selected.id === 'tree') {
                    if (treeViewProvider) {
                        await treeViewProvider.refresh(true);
                    } else {
                        vscode.window.showWarningMessage(I18n.t('extension.disabled'));
                    }
                } else if (selected.id === 'graph') {
                    if (graphPanel) {
                        await graphPanel.refresh(true);
                    } else {
                        vscode.window.showWarningMessage(I18n.t('extension.disabled'));
                    }
                }
            }
        }
    );
    context.subscriptions.push(refreshOptionsCommand);

    const clearFiltersCommand = vscode.commands.registerCommand(
        'daggerStubGenerator.clearFilters',
        () => {
            if (!treeViewProvider) {
                return;
            }
            treeViewProvider.setFilter({
                searchText: '',
                filterByModule: false,
                filterByType: false,
                filterByScope: null,
                showHiltOnly: false,
                showProblemsOnly: false
            });
            vscode.window.showInformationMessage(I18n.t('treeView.filter.cleared'));
        }
    );
    context.subscriptions.push(clearFiltersCommand);

    try {

        console.log('[Dagger Extension]', I18n.t('extension.activated'));

        const config = vscode.workspace.getConfiguration('daggerStubGenerator');
        const enabled = config.get<boolean>('enabled', true);

        if (!enabled) {
            console.log('[Dagger Extension]', I18n.t('extension.disabled'));
            return;
        }

        const workspaceFolders = vscode.workspace.workspaceFolders;
        if (!workspaceFolders || workspaceFolders.length === 0) {
            vscode.window.showWarningMessage(I18n.t('extension.noWorkspace'));
            return;
        }

        workspaceRoot = workspaceFolders[0].uri.fsPath;

        scanner = new DaggerComponentScanner(workspaceRoot);
        const watcher = new FileWatcher(workspaceRoot, config.get<string>('watchPattern', '**/*Component.java'));
        const bindingAnalyzer = new BindingAnalyzer(workspaceRoot);
        moduleResolver = new ModuleResolver(workspaceRoot);
        graphBuilder = new DaggerGraphBuilder(scanner, bindingAnalyzer, moduleResolver, workspaceRoot);

        // [NEW] Auto-configure build tool (Gradle/Maven) for generated sources
        const buildToolConfigurator = new BuildToolConfigurator(workspaceRoot);
        buildToolConfigurator.ensureGeneratedSourcesConfigured().then(wasConfigured => {
            if (wasConfigured) {
                buildToolConfigurator.showConfigurationMessage(wasConfigured);
            }
        });

        // Get generated sources path from build tool configurator
        const generatedSourcesPath = buildToolConfigurator.getGeneratedSourcesPath();


        // 註冊新的功能提供者
        const completionProvider = new DaggerCompletionProvider(scanner);
        const definitionProvider = new DaggerDefinitionProvider(scanner);
        const codeLensProvider = new DaggerCodeLensProvider(scanner, bindingAnalyzer);
        const diagnosticsProvider = new DaggerDiagnosticsProvider(workspaceRoot);

        // 新增的提供者
        const hoverProvider = new DaggerHoverProvider(bindingAnalyzer, workspaceRoot);
        const injectDefinitionProvider = new DaggerInjectDefinitionProvider(bindingAnalyzer);
        const hiltSupport = new HiltSupport(workspaceRoot);
        treeViewProvider = new DaggerTreeViewProvider(scanner, bindingAnalyzer, moduleResolver, hiltSupport);
        graphPanel = new DaggerGraphPanel(context, treeViewProvider, graphBuilder);
        const boilerplateGenerator = new BoilerplateGenerator(workspaceRoot);

        // 高级诊断和 CodeAction 提供者
        const advancedDiagnosticsProvider = new AdvancedDiagnosticsProvider(
            workspaceRoot,
            generatedSourcesPath,
            scanner,
            bindingAnalyzer,
            moduleResolver
        );
        const codeActionProvider = new DaggerCodeActionProvider(workspaceRoot, moduleResolver!);

        /**
         * 掃描所有 Dagger Components（不再生成 stub）
         */
        async function scanComponents() {
            try {
                vscode.window.setStatusBarMessage(I18n.t('extension.scanning'), 2000);

                const components = await scanner!.scan();

                if (components.length === 0) {
                    vscode.window.showInformationMessage(I18n.t('extension.noComponents'));
                    return;
                }

                // Refresh graph panel if available
                if (graphPanel) {
                    await graphPanel.refresh(true);
                }

                vscode.window.showInformationMessage(
                    I18n.t('extension.generated', { count: components.length })
                );
            } catch (error) {
                vscode.window.showErrorMessage(
                    I18n.t('extension.error', { error: String(error) })
                );
            }
        }

        /**
         * 重新載入專案：重新掃描所有 Components
         */
        async function reloadProject() {
            vscode.window.setStatusBarMessage(I18n.t('extension.reloading'), 3000);

            // 重新掃描
            await scanComponents();

            // 刷新所有提供者
            await completionProvider.refreshComponents();
            await definitionProvider.refreshComponents();
            await codeLensProvider.refreshComponents();

            // 刷新 TreeView
            if (treeViewProvider) {
                await treeViewProvider.refresh(true);
            }

            if (graphPanel) {
                await graphPanel.refresh(true);
            }

            vscode.window.setStatusBarMessage(I18n.t('extension.reloaded'), 2000);
        }

        // 重新註冊 generate 命令（現在更名為 scan）
        const generateCommand = vscode.commands.registerCommand(
            'daggerStubGenerator.generate',
            () => scanComponents()
        );

        // 註冊重新載入專案命令
        const reloadCommand = vscode.commands.registerCommand(
            'daggerStubGenerator.reload',
            reloadProject
        );

        // 註冊 Go to Generated 命令（用於 CodeLens）- 現在指向 build tool 生成的檔案
        const goToGeneratedCommand = vscode.commands.registerCommand(
            'daggerStubGenerator.goToGenerated',
            async (component: any) => {
                const generatedClassName = `Dagger${component.name}`;
                const generatedPath = path.join(
                    generatedSourcesPath,
                    ...component.packageName.split('.'),
                    `${generatedClassName}.java`
                );

                if (fs.existsSync(generatedPath)) {
                    const uri = vscode.Uri.file(generatedPath);
                    const document = await vscode.workspace.openTextDocument(uri);
                    await vscode.window.showTextDocument(document);
                } else {
                    vscode.window.showWarningMessage(
                        I18n.t('extension.stubNotGenerated', { path: generatedPath })
                    );
                }
            }
        );

        // 註冊新的命令
        const createComponentCommand = vscode.commands.registerCommand(
            'daggerStubGenerator.createComponent',
            async (uri?: vscode.Uri) => {
                const interfaceName = await vscode.window.showInputBox({
                    prompt: I18n.t('input.componentName'),
                    placeHolder: I18n.t('input.componentNamePlaceholder')
                });

                if (!interfaceName) {
                    return;
                }

                // 獲取套件名稱
                let packageName = '';
                if (uri) {
                    const document = await vscode.workspace.openTextDocument(uri);
                    packageName = boilerplateGenerator.extractPackageName(document);
                } else {
                    const activeEditor = vscode.window.activeTextEditor;
                    if (activeEditor) {
                        packageName = boilerplateGenerator.extractPackageName(activeEditor.document);
                    }
                }

                if (!packageName) {
                    packageName = await vscode.window.showInputBox({
                        prompt: I18n.t('input.packageName'),
                        placeHolder: I18n.t('input.packageNamePlaceholder')
                    }) || '';
                }

                const boilerplate = boilerplateGenerator.generateComponent(interfaceName, packageName);

                // 確定檔案路徑
                let filePath: string;
                if (uri) {
                    filePath = path.join(path.dirname(uri.fsPath), `${interfaceName}.java`);
                } else {
                    const activeEditor = vscode.window.activeTextEditor;
                    if (activeEditor) {
                        filePath = path.join(path.dirname(activeEditor.document.uri.fsPath), `${interfaceName}.java`);
                    } else {
                        filePath = path.join(workspaceRoot, 'src', 'main', 'java', ...packageName.split('.'), `${interfaceName}.java`);
                    }
                }

                await boilerplateGenerator.createFileWithBoilerplate(filePath, boilerplate);
            }
        );

        const createSubcomponentCommand = vscode.commands.registerCommand(
            'daggerStubGenerator.createSubcomponent',
            async (uri?: vscode.Uri) => {
                const interfaceName = await vscode.window.showInputBox({
                    prompt: I18n.t('input.subcomponentName'),
                    placeHolder: I18n.t('input.subcomponentNamePlaceholder')
                });

                if (!interfaceName) {
                    return;
                }

                let packageName = '';
                if (uri) {
                    const document = await vscode.workspace.openTextDocument(uri);
                    packageName = boilerplateGenerator.extractPackageName(document);
                } else {
                    const activeEditor = vscode.window.activeTextEditor;
                    if (activeEditor) {
                        packageName = boilerplateGenerator.extractPackageName(activeEditor.document);
                    }
                }

                if (!packageName) {
                    packageName = await vscode.window.showInputBox({
                        prompt: I18n.t('input.packageName'),
                        placeHolder: I18n.t('input.packageNamePlaceholder')
                    }) || '';
                }

                const boilerplate = boilerplateGenerator.generateSubcomponent(interfaceName, packageName);

                let filePath: string;
                if (uri) {
                    filePath = path.join(path.dirname(uri.fsPath), `${interfaceName}.java`);
                } else {
                    const activeEditor = vscode.window.activeTextEditor;
                    if (activeEditor) {
                        filePath = path.join(path.dirname(activeEditor.document.uri.fsPath), `${interfaceName}.java`);
                    } else {
                        filePath = path.join(workspaceRoot, 'src', 'main', 'java', ...packageName.split('.'), `${interfaceName}.java`);
                    }
                }

                await boilerplateGenerator.createFileWithBoilerplate(filePath, boilerplate);
            }
        );

        // 註冊創建帶綁定的 Module 命令
        const createModuleWithBindingCommand = vscode.commands.registerCommand(
            'daggerStubGenerator.createModuleWithBinding',
            async (typeName: string, simpleName: string, packageName: string) => {
                const moduleName = `${simpleName}Module`;
                const activeEditor = vscode.window.activeTextEditor;
                let targetDir: string;

                if (activeEditor) {
                    targetDir = path.dirname(activeEditor.document.uri.fsPath);
                } else {
                    targetDir = path.join(workspaceRoot, 'src', 'main', 'java', ...packageName.split('.'));
                }

                const filePath = path.join(targetDir, `${moduleName}.java`);

                // 生成 Module 代码
                const providesMethod = `    @Provides
    ${typeName} provide${simpleName}() {
        // TODO: ${I18n.t('codeAction.implementLogic')}
        return new ${simpleName}();
    }`;

                const moduleCode = `package ${packageName};

import dagger.Module;
import dagger.Provides;

@Module
public class ${moduleName} {
${providesMethod}
}
`;

                await boilerplateGenerator.createFileWithBoilerplate(filePath, moduleCode);
                vscode.window.showInformationMessage(
                    I18n.t('extension.generated', { count: 1 })
                );
            }
        );
        context.subscriptions.push(createModuleWithBindingCommand);

        const showUsagesCommand = vscode.commands.registerCommand(
            'daggerStubGenerator.showUsages',
            async (type: string, usages: Array<{ filePath: string, line: number, consumerName: string }>) => {
                if (!usages || usages.length === 0) {
                    vscode.window.showInformationMessage(`No usages found for ${type}`);
                    return;
                }

                const items = usages.map(u => ({
                    label: u.consumerName,
                    description: `${path.basename(u.filePath)}:${u.line + 1}`,
                    detail: u.filePath,
                    usage: u
                }));

                const selected = await vscode.window.showQuickPick(items, {
                    placeHolder: `Usages of ${type}`
                });

                if (selected) {
                    const u = selected.usage;
                    const doc = await vscode.workspace.openTextDocument(u.filePath);
                    const editor = await vscode.window.showTextDocument(doc);
                    const pos = new vscode.Position(u.line, 0);
                    editor.selection = new vscode.Selection(pos, pos);
                    editor.revealRange(new vscode.Range(pos, pos), vscode.TextEditorRevealType.InCenter);
                }
            }
        );
        context.subscriptions.push(showUsagesCommand);

        const createModuleCommand = vscode.commands.registerCommand(
            'daggerStubGenerator.createModule',
            async (uri?: vscode.Uri) => {
                const className = await vscode.window.showInputBox({
                    prompt: I18n.t('input.moduleName'),
                    placeHolder: I18n.t('input.moduleNamePlaceholder')
                });

                if (!className) {
                    return;
                }

                let packageName = '';
                if (uri) {
                    const document = await vscode.workspace.openTextDocument(uri);
                    packageName = boilerplateGenerator.extractPackageName(document);
                } else {
                    const activeEditor = vscode.window.activeTextEditor;
                    if (activeEditor) {
                        packageName = boilerplateGenerator.extractPackageName(activeEditor.document);
                    }
                }

                if (!packageName) {
                    packageName = await vscode.window.showInputBox({
                        prompt: I18n.t('input.packageName'),
                        placeHolder: I18n.t('input.packageNamePlaceholder')
                    }) || '';
                }

                const boilerplate = boilerplateGenerator.generateModule(className, packageName);

                let filePath: string;
                if (uri) {
                    filePath = path.join(path.dirname(uri.fsPath), `${className}.java`);
                } else {
                    const activeEditor = vscode.window.activeTextEditor;
                    if (activeEditor) {
                        filePath = path.join(path.dirname(activeEditor.document.uri.fsPath), `${className}.java`);
                    } else {
                        filePath = path.join(workspaceRoot, 'src', 'main', 'java', ...packageName.split('.'), `${className}.java`);
                    }
                }

                await boilerplateGenerator.createFileWithBoilerplate(filePath, boilerplate);
            }
        );

        // refreshTreeCommand 已經在上面註冊了

        // 註冊語言功能提供者
        const completionDisposable = vscode.languages.registerCompletionItemProvider(
            { scheme: 'file', language: 'java' },
            completionProvider,
            'D', 'a', 'g', 'g', 'e', 'r'
        );

        const definitionDisposable = vscode.languages.registerDefinitionProvider(
            { scheme: 'file', language: 'java' },
            definitionProvider
        );

        const codeLensDisposable = vscode.languages.registerCodeLensProvider(
            { scheme: 'file', language: 'java' },
            codeLensProvider
        );

        // 註冊新的語言功能提供者
        const hoverDisposable = vscode.languages.registerHoverProvider(
            { scheme: 'file', language: 'java' },
            hoverProvider
        );

        const injectDefinitionDisposable = vscode.languages.registerDefinitionProvider(
            { scheme: 'file', language: 'java' },
            injectDefinitionProvider
        );

        // 註冊高級診斷和 CodeAction 提供者
        const codeActionDisposable = vscode.languages.registerCodeActionsProvider(
            { scheme: 'file', language: 'java' },
            codeActionProvider,
            {
                providedCodeActionKinds: [vscode.CodeActionKind.QuickFix]
            }
        );

        // 註冊 Tree View（只有在 treeViewProvider 已初始化時才創建）
        let treeViewDisposable: vscode.Disposable | null = null;
        if (treeViewProvider) {
            const treeView = vscode.window.createTreeView('daggerExplorer', {
                treeDataProvider: treeViewProvider,
                showCollapseAll: true
            });
            treeViewDisposable = treeView;

            // 設置 TreeView 引用，以便更新消息
            treeViewProvider.setTreeView(treeView);
        }

        // 監聽檔案變更時自動更新並刷新提供者
        watcher.onFileChanged(async (filePath) => {
            // 排除生成的檔案
            if (filePath.includes(`${path.sep}bin${path.sep}`) ||
                filePath.includes(`${path.sep}build${path.sep}`) ||
                filePath.includes(`${path.sep}out${path.sep}`) ||
                filePath.includes(`${path.sep}target${path.sep}`) ||
                filePath.includes(`${path.sep}generated${path.sep}`)) {
                return;
            }

            if (config.get<boolean>('autoGenerate', true)) {
                // 只掃描並刷新，不再生成 stub
                await scanner!.scanFile(filePath);
                // 刷新提供者
                await completionProvider.refreshComponents();
                await definitionProvider.refreshComponents();
                await codeLensProvider.refreshComponents();
                // 增量更新 TreeView
                if (treeViewProvider) {
                    await treeViewProvider.incrementalRefresh([filePath]);
                }
            }
        });

        // 監聽工作區重新載入事件
        const workspaceReloadDisposable = vscode.workspace.onDidChangeWorkspaceFolders(async (event) => {
            if (event.added.length > 0 || event.removed.length > 0) {
                console.log('工作區變更，強制重新載入專案...');
                await reloadProject();
            }
        });

        // 監聽配置變更事件（當 stubDirectory 變更時重新載入）
        const configChangeDisposable = vscode.workspace.onDidChangeConfiguration(async (event) => {
            if (event.affectsConfiguration('daggerStubGenerator.stubDirectory') ||
                event.affectsConfiguration('daggerStubGenerator.enabled')) {
                console.log('配置變更，重新載入專案...');
                await reloadProject();
            }
        });

        // 設置去抖動的診斷分析
        const debounce = (func: Function, wait: number) => {
            let timeout: NodeJS.Timeout;
            return function executedFunction(...args: any[]) {
                const later = () => {
                    clearTimeout(timeout);
                    func(...args);
                };
                clearTimeout(timeout);
                timeout = setTimeout(later, wait);
            };
        };

        const triggerDiagnostics = debounce(async () => {
            await advancedDiagnosticsProvider.analyze();
        }, 1000);

        // 監聽文件變更以觸發高級診斷
        const changeDocumentDisposable = vscode.workspace.onDidChangeTextDocument(event => {
            if (event.document.languageId === 'java') {
                triggerDiagnostics();
            }
        });

        // 監聽文件保存
        const saveDocumentDisposable = vscode.workspace.onDidSaveTextDocument(document => {
            if (document.languageId === 'java') {
                triggerDiagnostics();
            }
        });

        // 初始分析
        triggerDiagnostics();

        // 啟動時自動掃描一次
        if (config.get<boolean>('autoGenerate', true)) {
            scanComponents().then(async () => {
                // 掃描完成後刷新提供者
                completionProvider.refreshComponents();
                definitionProvider.refreshComponents();
                codeLensProvider.refreshComponents();
                // 執行高級診斷
                await advancedDiagnosticsProvider.analyze();
            });
        } else {
            // 即使不自動掃描，也執行診斷
            setTimeout(async () => {
                await advancedDiagnosticsProvider.analyze();
            }, 2000);
        }

        // 監聽檔案儲存事件
        const saveDisposable = vscode.workspace.onDidSaveTextDocument(async (document) => {
            if (document.languageId === 'java') {
                // 延遲一下再執行診斷，給編譯器一些時間
                setTimeout(async () => {
                    // 重新執行高級診斷
                    await advancedDiagnosticsProvider.analyze();
                }, 1000);
            }
        });

        // 註冊所有訂閱
        console.log('[Dagger Extension] 註冊所有訂閱...');
        context.subscriptions.push(
            generateCommand,
            reloadCommand,
            goToGeneratedCommand,
            createComponentCommand,
            createSubcomponentCommand,
            createModuleCommand,
            createModuleWithBindingCommand,
            refreshTreeCommand, // 已經在上面註冊了，這裡再次添加確保不會丟失
            watcher,
            completionDisposable,
            definitionDisposable,
            codeLensDisposable,
            hoverDisposable,
            injectDefinitionDisposable,
            codeActionDisposable,
            diagnosticsProvider.getDiagnosticCollection(),
            advancedDiagnosticsProvider.getDiagnosticCollection(),
            workspaceReloadDisposable,
            configChangeDisposable,
            saveDisposable
        );

        // 只有在 TreeView 已創建時才添加到訂閱
        if (treeViewDisposable) {
            context.subscriptions.push(treeViewDisposable);
        }

        console.log('[Dagger Extension] 擴展激活完成！所有命令已註冊。');
    } catch (error) {
        console.error('[Dagger Extension] 擴展激活失敗:', error);
        console.error('[Dagger Extension] 錯誤堆疊:', error instanceof Error ? error.stack : String(error));
        vscode.window.showErrorMessage(
            `Dagger Stub Generator 擴展激活失敗: ${error}`
        );
    }
}

export function deactivate() {
    console.log('Dagger Stub Generator 擴充功能已停用');
}
