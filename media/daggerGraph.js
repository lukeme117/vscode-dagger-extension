(() => {
    const vscode = acquireVsCodeApi();
    const strings = window.graphStrings || {};

    // Initialize Mermaid
    if (typeof mermaid !== 'undefined') {
        mermaid.initialize({
            startOnLoad: false,
            theme: 'base',
            themeVariables: {
                darkMode: true,
                background: '#1e1e1e',
                mainBkg: '#1e1e1e',
                lineColor: '#999',
                textColor: '#fff'
            },
            securityLevel: 'loose',
            flowchart: {
                useMaxWidth: false,
                htmlLabels: true
            }
        });
    }

    const searchInput = document.getElementById('searchInput');
    const refreshButton = document.getElementById('refreshButton');
    const exportButton = document.getElementById('exportButton');
    const filterComponents = document.getElementById('filterComponents');
    const filterModules = document.getElementById('filterModules');
    const filterBindings = document.getElementById('filterBindings');
    const filterPrimitives = document.getElementById('filterPrimitives');
    const layoutButton = document.getElementById('layoutButton');
    const graphContainer = document.getElementById('graphContainer');
    const emptyState = document.getElementById('emptyState');

    let currentMermaidDef = '';
    let zoomLevel = 1.0;
    let nodeMap = {};
    let currentLayout = 'TD';

    function sendRefreshRequest() {
        const options = {
            layout: currentLayout,
            showComponents: filterComponents ? filterComponents.checked : true,
            showModules: filterModules ? filterModules.checked : true,
            showBindings: filterBindings ? filterBindings.checked : true,
            filterPrimitives: filterPrimitives ? filterPrimitives.checked : false,
            // showMissing: true // Default
        };
        vscode.postMessage({ type: 'requestRefresh', options });
        if (graphContainer) graphContainer.innerHTML = '<div style="padding: 20px; color: #ccc;">Loading...</div>';
    }

    [filterComponents, filterModules, filterBindings, filterPrimitives].forEach(el => {
        if (el) el.addEventListener('change', sendRefreshRequest);
    });

    if (layoutButton) {
        layoutButton.addEventListener('click', () => {
            currentLayout = currentLayout === 'TD' ? 'LR' : 'TD';
            if (strings) {
                layoutButton.textContent = currentLayout === 'TD'
                    ? strings.layoutVertical
                    : strings.layoutHorizontal;
            }
            sendRefreshRequest();
        });
    }

    // Zoom Logic : Ctrl + Scroll
    if (graphContainer) {
        graphContainer.addEventListener('wheel', (e) => {
            if (e.ctrlKey) {
                e.preventDefault();
                const delta = e.deltaY < 0 ? 0.1 : -0.1;
                zoomLevel = Math.max(0.1, Math.min(5.0, zoomLevel + delta));
                applyZoom();
            }
        });
    }

    function applyZoom() {
        const svg = graphContainer.querySelector('svg');
        if (svg) {
            svg.style.transform = `scale(${zoomLevel})`;
            svg.style.transformOrigin = '0 0';
        }
    }

    window.onNodeClick = (nodeId) => {
        const nodeData = nodeMap[nodeId];
        if (nodeData && nodeData.location) {
            vscode.postMessage({
                type: 'openLocation',
                filePath: nodeData.location,
                line: nodeData.line || 0
            });
        }
    };

    window.addEventListener('message', event => {
        const message = event.data;
        if (message?.type === 'updateContent') {
            currentMermaidDef = message.content;
            nodeMap = message.nodeMap || {};
            render(currentMermaidDef);
        }
        if (message?.type === 'requestPng') {
            generateAndSendPng();
        }
    });

    if (refreshButton) {
        refreshButton.addEventListener('click', () => {
            sendRefreshRequest();
            if (graphContainer) graphContainer.innerHTML = '<div style="padding: 20px; color: #ccc;">Loading...</div>';
        });
    }

    if (exportButton) {
        exportButton.addEventListener('click', () => {
            if (currentMermaidDef) {
                vscode.postMessage({ type: 'onClickExport', content: currentMermaidDef });
            }
        });
    }

    async function render(def) {
        if (!def) {
            if (graphContainer) graphContainer.innerHTML = '';
            if (emptyState) emptyState.style.display = 'flex';
            return;
        }
        if (emptyState) emptyState.style.display = 'none';

        try {
            if (graphContainer) {
                graphContainer.innerHTML = '';
                const id = 'mermaid-graph-' + Date.now();
                const { svg } = await mermaid.render(id, def);
                graphContainer.innerHTML = svg;

                const svgElem = graphContainer.querySelector('svg');
                if (svgElem) {
                    svgElem.style.maxWidth = 'none';
                    svgElem.style.height = 'auto';
                    applyZoom();
                }
            }
        } catch (e) {
            console.error('Mermaid render error:', e);
            if (graphContainer) graphContainer.innerHTML = `<div style="color:red">Failed to render graph.<br>${e.message}</div><pre>${def}</pre>`;
        }
    }

    function generateAndSendPng() {
        const svgElement = graphContainer.querySelector('svg');
        if (!svgElement) return;

        const clone = svgElement.cloneNode(true);
        clone.style.transform = 'none';

        const box = svgElement.getBoundingClientRect();
        let width = box.width;
        let height = box.height;
        const viewBox = svgElement.getAttribute('viewBox');
        if (viewBox) {
            const parts = viewBox.split(/\s+|,/);
            if (parts.length === 4) {
                width = parseFloat(parts[2]);
                height = parseFloat(parts[3]);
            }
        }

        clone.setAttribute('width', width);
        clone.setAttribute('height', height);
        const svgData = new XMLSerializer().serializeToString(clone);

        const canvas = document.createElement('canvas');
        canvas.width = width * 2;
        canvas.height = height * 2;
        const ctx = canvas.getContext('2d');
        ctx.scale(2, 2);

        const img = new Image();
        img.onload = () => {
            ctx.fillStyle = '#1e1e1e';
            ctx.fillRect(0, 0, width, height);
            ctx.drawImage(img, 0, 0, width, height);
            const pngData = canvas.toDataURL('image/png');
            vscode.postMessage({ type: 'onPngData', data: pngData });
        };
        img.src = 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(svgData)));
    }

    vscode.postMessage({ type: 'webviewReady' });
})();
