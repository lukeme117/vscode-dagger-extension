import * as vscode from 'vscode';
import { DaggerGraphBuilder, GraphData } from './daggerGraphBuilder';
import { I18n } from './i18n';

export class DaggerGraphPanel {
    private panel: vscode.WebviewPanel | null = null;

    constructor(
        private context: vscode.ExtensionContext,
        private graphBuilder: DaggerGraphBuilder
    ) {}

    async open(): Promise<void> {
        if (this.panel) {
            this.panel.reveal(vscode.ViewColumn.Active);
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
            if (message?.type === 'requestRefresh') {
                await this.refresh(true);
            }
        });

        this.panel.webview.html = this.getHtml(this.panel.webview);
        await this.refresh(false);
    }

    async refresh(forceRefresh: boolean): Promise<void> {
        if (!this.panel) {
            return;
        }
        const data: GraphData = await this.graphBuilder.buildGraph(forceRefresh);
        this.panel.webview.postMessage({ type: 'graphData', data });
    }

    private getHtml(webview: vscode.Webview): string {
        const scriptUri = webview.asWebviewUri(
            vscode.Uri.joinPath(this.context.extensionUri, 'media', 'daggerGraph.js')
        );
        const styleUri = webview.asWebviewUri(
            vscode.Uri.joinPath(this.context.extensionUri, 'media', 'daggerGraph.css')
        );

        const nonce = this.getNonce();
        const strings = {
            title: I18n.t('graph.title'),
            searchPlaceholder: I18n.t('graph.searchPlaceholder'),
            refresh: I18n.t('graph.refresh'),
            empty: I18n.t('graph.empty'),
            filterComponents: I18n.t('graph.filter.components'),
            filterModules: I18n.t('graph.filter.modules'),
            filterBindings: I18n.t('graph.filter.bindings'),
            filterTypes: I18n.t('graph.filter.types')
        };

        return `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src ${webview.cspSource} https:; style-src ${webview.cspSource}; script-src 'nonce-${nonce}';">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <link href="${styleUri}" rel="stylesheet">
    <title>${strings.title}</title>
</head>
<body>
    <div id="controls">
        <input id="searchInput" type="text" placeholder="${strings.searchPlaceholder}" />
        <label><input id="filterComponents" type="checkbox" checked /> <span>${strings.filterComponents}</span></label>
        <label><input id="filterModules" type="checkbox" checked /> <span>${strings.filterModules}</span></label>
        <label><input id="filterBindings" type="checkbox" checked /> <span>${strings.filterBindings}</span></label>
        <label><input id="filterTypes" type="checkbox" checked /> <span>${strings.filterTypes}</span></label>
        <button id="refreshButton">${strings.refresh}</button>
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
    <script nonce="${nonce}">
        window.graphStrings = ${JSON.stringify(strings)};
    </script>
    <script nonce="${nonce}" src="${scriptUri}"></script>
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
