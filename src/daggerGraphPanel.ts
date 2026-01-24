import * as vscode from 'vscode';
import { DaggerGraphBuilder, GraphOptions } from './daggerGraphBuilder';
import { I18n } from './i18n';
import { DaggerTreeViewProvider } from './daggerTreeViewProvider';

export class DaggerGraphPanel {
    private panel: vscode.WebviewPanel | null = null;
    private currentOptions: GraphOptions = {
        layout: 'TD',
        showComponents: true,
        showModules: true,
        showBindings: true,
        showMissing: true,
        filterPrimitives: false
    };

    constructor(
        private context: vscode.ExtensionContext,
        private treeViewProvider: DaggerTreeViewProvider,
        private graphBuilder: DaggerGraphBuilder
    ) { }

    async open(): Promise<void> {
        if (this.panel) {
            this.panel.reveal(vscode.ViewColumn.Active);
            // Don't refresh here if webviewReady handles it, or do it anyway?
            // If already open, webview might not trigger ready event again on reveal if already loaded?
            // Safer to refresh.
            await this.refresh(false);
            return;
        }

        this.panel = vscode.window.createWebviewPanel(
            'daggerDependencyGraph',
            I18n.t('graph.title'),
            vscode.ViewColumn.Active,
            {
                enableScripts: true,
                retainContextWhenHidden: true,
                localResourceRoots: [
                    vscode.Uri.joinPath(this.context.extensionUri, 'media')
                ]
            }
        );

        this.panel.onDidDispose(() => {
            this.panel = null;
        });

        this.panel.webview.onDidReceiveMessage(async message => {
            if (message?.type === 'openLocation') {
                const filePath = message.filePath as string;
                const line = typeof message.line === 'number' ? message.line : 0;
                if (filePath) {
                    await vscode.commands.executeCommand('daggerStubGenerator.openLocation', filePath, line);
                }
            }
            if (message?.type === 'webviewReady') {
                await this.refresh(false); // Initial load
            }
            if (message?.type === 'requestRefresh') {
                if (message.options) {
                    this.currentOptions = { ...this.currentOptions, ...message.options };
                }
                await this.refresh(true);
            }
            if (message?.type === 'onClickExport') {
                const mermaidContent = message.content;
                const selection = await vscode.window.showQuickPick(['Markdown', 'PNG Image'], {
                    placeHolder: I18n.t('graph.export')
                });

                if (selection === 'Markdown') {
                    const markdown = `# Dagger Dependency Graph\n\n\`\`\`mermaid\n${mermaidContent}\n\`\`\`\n`;
                    const doc = await vscode.workspace.openTextDocument({
                        content: markdown,
                        language: 'markdown'
                    });
                    await vscode.window.showTextDocument(doc);
                } else if (selection === 'PNG Image') {
                    this.panel?.webview.postMessage({ type: 'requestPng' });
                }
            }
            if (message?.type === 'onPngData') {
                const base64Data = message.data.replace(/^data:image\/png;base64,/, "");
                const options: vscode.SaveDialogOptions = {
                    defaultUri: vscode.Uri.file('dagger-graph.png'),
                    filters: {
                        'Images': ['png']
                    }
                };
                const fileUri = await vscode.window.showSaveDialog(options);
                if (fileUri) {
                    await vscode.workspace.fs.writeFile(fileUri, Buffer.from(base64Data, 'base64'));
                    vscode.window.showInformationMessage(I18n.t('common.success'));
                }
            }
        });

        this.panel.webview.html = this.getHtml(this.panel.webview);
        await this.refresh(false);
    }

    async refresh(forceRefresh: boolean): Promise<void> {
        if (!this.panel) {
            return;
        }
        if (forceRefresh) {
            await this.treeViewProvider.refresh(true);
        }
        // Use the new builder to get Mermaid string directly with options
        const result = await this.graphBuilder.buildGraph(forceRefresh, this.currentOptions);
        this.panel.webview.postMessage({
            type: 'updateContent',
            content: result.data,
            nodeMap: result.nodeMap
        });
    }

    private getHtml(webview: vscode.Webview): string {
        const scriptUri = webview.asWebviewUri(
            vscode.Uri.joinPath(this.context.extensionUri, 'media', 'daggerGraph.js')
        );
        const styleUri = webview.asWebviewUri(
            vscode.Uri.joinPath(this.context.extensionUri, 'media', 'daggerGraph.css')
        );
        const mermaidUri = webview.asWebviewUri(
            vscode.Uri.joinPath(this.context.extensionUri, 'media', 'mermaid.min.js')
        );

        // Remove nonce derived from getNonce() since we need unsafe-inline for Mermaid clicks
        const strings = {
            title: I18n.t('graph.title'),
            searchPlaceholder: I18n.t('graph.searchPlaceholder'),
            refresh: I18n.t('graph.refresh'),
            empty: I18n.t('graph.empty'),
            filterComponents: I18n.t('graph.filter.components'),
            filterModules: I18n.t('graph.filter.modules'),
            filterBindings: I18n.t('graph.filter.bindings'),
            filterTypes: I18n.t('graph.filter.types'),
            clusterByScope: I18n.t('graph.clusterByScope'),
            filterPrimitives: I18n.t('graph.filter.filterPrimitives'),
            export: I18n.t('graph.export'),
            layoutVertical: I18n.t('graph.layoutVertical'),
            layoutHorizontal: I18n.t('graph.layoutHorizontal')
        };

        return `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src ${webview.cspSource} data:; style-src ${webview.cspSource} 'unsafe-inline'; script-src 'unsafe-inline' ${webview.cspSource}; font-src ${webview.cspSource};">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <link href="${styleUri}" rel="stylesheet">
    <script src="${mermaidUri}"></script>
    <title>${strings.title}</title>
</head>
<body>
    <div id="controls">
        <input id="searchInput" type="text" placeholder="${strings.searchPlaceholder}" />
        <label><input id="filterComponents" type="checkbox" checked /> <span>${strings.filterComponents}</span></label>
        <label><input id="filterModules" type="checkbox" checked /> <span>${strings.filterModules}</span></label>
        <label><input id="filterBindings" type="checkbox" checked /> <span>${strings.filterBindings}</span></label>
        <label><input id="filterTypes" type="checkbox" checked /> <span>${strings.filterTypes}</span></label>
        <label><input id="filterPrimitives" type="checkbox" /> <span>${strings.filterPrimitives}</span></label>
        <label><input id="clusterByScope" type="checkbox" checked /> <span>${strings.clusterByScope}</span></label>
        <button id="layoutButton">${strings.layoutVertical}</button>
        <button id="refreshButton">${strings.refresh}</button>
        <button id="exportButton">${strings.export}</button>
    </div>
    <div id="graphContainer">
        <svg id="graphSvg">
            <defs>
                <marker id="arrow" markerWidth="10" markerHeight="7" refX="9" refY="3.5" orient="auto">
                    <polygon points="0 0, 10 3.5, 0 7"></polygon>
                </marker>
            </defs>
            <g id="graphGroup"></g>
        </svg>
        <div id="emptyState">${strings.empty}</div>
    </div>
    <script>
        window.graphStrings = ${JSON.stringify(strings)};
    </script>
    <script src="${scriptUri}"></script>
</body>
</html>`;
    }

    private getNonce(): string {
        let text = '';
        const possible = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
        for (let i = 0; i < 32; i++) {
            text += possible.charAt(Math.floor(Math.random() * possible.length));
        }
        return text;
    }
}
