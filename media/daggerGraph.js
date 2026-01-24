(() => {
    const vscode = acquireVsCodeApi();
    const graphStrings = window.graphStrings || {};

    const searchInput = document.getElementById('searchInput');
    const refreshButton = document.getElementById('refreshButton');
    const filterComponents = document.getElementById('filterComponents');
    const filterModules = document.getElementById('filterModules');
    const filterBindings = document.getElementById('filterBindings');
    const filterTypes = document.getElementById('filterTypes');
    const graphSvg = document.getElementById('graphSvg');
    const graphGroup = document.getElementById('graphGroup');
    const emptyState = document.getElementById('emptyState');

    let graphData = { nodes: [], edges: [] };
    let scale = 1;
    let translateX = 0;
    let translateY = 0;
    let isPanning = false;
    let panStart = { x: 0, y: 0 };

    const typeOrder = ['component', 'module', 'binding', 'type'];
    const typeX = {
        component: 0,
        module: 1,
        binding: 2,
        type: 3
    };

    searchInput.addEventListener('input', () => render());
    refreshButton.addEventListener('click', () => {
        vscode.postMessage({ type: 'requestRefresh' });
    });

    [filterComponents, filterModules, filterBindings, filterTypes].forEach(cb => {
        cb.addEventListener('change', () => render());
    });

    window.addEventListener('message', event => {
        const message = event.data;
        if (message?.type === 'graphData') {
            graphData = message.data || { nodes: [], edges: [] };
            render();
        }
    });

    graphSvg.addEventListener('wheel', event => {
        event.preventDefault();
        const delta = event.deltaY < 0 ? 1.1 : 0.9;
        scale = Math.min(2.5, Math.max(0.3, scale * delta));
        applyTransform();
    });

    graphSvg.addEventListener('mousedown', event => {
        isPanning = true;
        panStart = { x: event.clientX - translateX, y: event.clientY - translateY };
    });

    graphSvg.addEventListener('mousemove', event => {
        if (!isPanning) {
            return;
        }
        translateX = event.clientX - panStart.x;
        translateY = event.clientY - panStart.y;
        applyTransform();
    });

    graphSvg.addEventListener('mouseup', () => {
        isPanning = false;
    });

    graphSvg.addEventListener('mouseleave', () => {
        isPanning = false;
    });

    function applyTransform() {
        graphGroup.setAttribute('transform', `translate(${translateX}, ${translateY}) scale(${scale})`);
    }

    function render() {
        const nodes = graphData.nodes || [];
        const edges = graphData.edges || [];

        const enabledTypes = new Set();
        if (filterComponents.checked) enabledTypes.add('component');
        if (filterModules.checked) enabledTypes.add('module');
        if (filterBindings.checked) enabledTypes.add('binding');
        if (filterTypes.checked) enabledTypes.add('type');

        const query = (searchInput.value || '').toLowerCase();

        const filteredNodes = nodes.filter(node => enabledTypes.has(node.type));
        const nodeMap = new Map();

        if (filteredNodes.length === 0) {
            graphGroup.innerHTML = '';
            emptyState.style.display = 'flex';
            return;
        }
        emptyState.style.display = 'none';

        const grouped = {};
        filteredNodes.forEach(node => {
            if (!grouped[node.type]) {
                grouped[node.type] = [];
            }
            grouped[node.type].push(node);
        });

        const positions = new Map();
        const columnWidth = 280;
        const rowHeight = 36;

        typeOrder.forEach(type => {
            const group = (grouped[type] || []).sort((a, b) => a.label.localeCompare(b.label));
            group.forEach((node, index) => {
                const x = typeX[type] * columnWidth;
                const y = index * rowHeight;
                positions.set(node.id, { x, y });
                nodeMap.set(node.id, node);
            });
        });

        graphGroup.innerHTML = '';

        edges.forEach(edge => {
            const fromPos = positions.get(edge.from);
            const toPos = positions.get(edge.to);
            if (!fromPos || !toPos) {
                return;
            }
            const line = createSvgElement('line');
            line.setAttribute('x1', fromPos.x + 200);
            line.setAttribute('y1', fromPos.y + 16);
            line.setAttribute('x2', toPos.x);
            line.setAttribute('y2', toPos.y + 16);
            line.setAttribute('class', 'edge');
            line.setAttribute('marker-end', 'url(#arrow)');
            graphGroup.appendChild(line);
        });

        filteredNodes.forEach(node => {
            const pos = positions.get(node.id);
            if (!pos) {
                return;
            }

            const group = createSvgElement('g');
            group.setAttribute('class', 'node');
            group.setAttribute('transform', `translate(${pos.x}, ${pos.y})`);

            const rect = createSvgElement('rect');
            rect.setAttribute('width', '200');
            rect.setAttribute('height', '28');
            rect.setAttribute('rx', '4');
            rect.setAttribute('ry', '4');

            const text = createSvgElement('text');
            text.setAttribute('x', '8');
            text.setAttribute('y', '18');
            text.textContent = node.label;

            if (query) {
                const match = node.label.toLowerCase().includes(query);
                if (match) {
                    group.classList.add('highlight');
                } else {
                    group.classList.add('dim');
                }
            }

            group.appendChild(rect);
            group.appendChild(text);

            group.addEventListener('click', event => {
                event.stopPropagation();
                if (node.location) {
                    vscode.postMessage({
                        type: 'openLocation',
                        filePath: node.location,
                        line: typeof node.line === 'number' ? node.line : 0
                    });
                }
            });

            graphGroup.appendChild(group);
        });

        applyTransform();
    }

    function createSvgElement(tag) {
        return document.createElementNS('http://www.w3.org/2000/svg', tag);
    }
})();
