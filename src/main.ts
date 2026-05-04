import './style.css';

// --- 1. Initial Data & Configuration ---
const DEFAULT_TEXT = `The AI hardware wars are intensifying. Nvidia, spearheaded by Jensen Huang, continues to dominate the GPU market with its H100 chips. OpenAI relies heavily on Nvidia infrastructure to train its massive models like GPT-4. In response, AMD has launched the MI300X, aiming to capture market share from Nvidia. Microsoft is playing both sides, purchasing hundreds of thousands of Nvidia GPUs while simultaneously partnering with AMD to optimize its Azure cloud for MI300X chips. Meanwhile, Google has taken a different approach, developing its custom Tensor Processing Units (TPUs) internally to train Gemini, reducing its reliance on external chipmakers. Anthropic, founded by former OpenAI researchers, recently secured billions in funding from Amazon to power Claude on AWS infrastructure.`;

(document.getElementById('corpus-input') as HTMLTextAreaElement).value = DEFAULT_TEXT;

const MODEL_NAME = "gemini-2.5-flash-preview-09-2025";

// --- 2. In-Memory Graph Database ---
class GraphDB {
    nodes: Map<string, { id: string; label: string; group: string }>;
    edges: Array<{ from: string; to: string; label: string; title?: string }>;

    constructor() {
        this.nodes = new Map();
        this.edges = [];
    }

    addNode(name: string, type: string): string | null {
        if (!name) return null;
        const normalizedId = name.trim().toLowerCase();

        let finalId = normalizedId;
        const strippedId = normalizedId.replace(/[\s-]/g, '');

        for (const [existingId] of this.nodes.entries()) {
            if (existingId === normalizedId || existingId.replace(/[\s-]/g, '') === strippedId) {
                finalId = existingId;
                break;
            }
        }

        if (!this.nodes.has(finalId)) {
            const label = name.trim().replace(/\b\w/g, l => l.toUpperCase());
            this.nodes.set(finalId, { id: finalId, label, group: type });
        } else {
            const existingNode = this.nodes.get(finalId)!;
            if (existingNode.group === "Unknown" && type !== "Unknown") {
                existingNode.group = type;
            }
        }
        return finalId;
    }

    addEdge(source: string, target: string, relation: string, context?: string): void {
        const sourceId = this.addNode(source, "Unknown");
        const targetId = this.addNode(target, "Unknown");
        if (!sourceId || !targetId || sourceId === targetId) return;

        const exists = this.edges.some(e => e.from === sourceId && e.to === targetId && e.label === relation);
        if (!exists) {
            this.edges.push({
                from: sourceId,
                to: targetId,
                label: relation.toUpperCase(),
                title: context
            });
        }
    }

    clear(): void {
        this.nodes.clear();
        this.edges = [];
    }

    getSubgraphContext(queryEntities: string[]): string {
        const matchedNodeIds = new Set<string>();

        queryEntities.forEach(q => {
            const lowerQ = q.toLowerCase();
            for (const [key, node] of this.nodes.entries()) {
                if (key.includes(lowerQ) || lowerQ.includes(key) || node.label.toLowerCase().includes(lowerQ)) {
                    matchedNodeIds.add(key);
                }
            }
        });

        const contextLines: string[] = [];
        this.edges.forEach(e => {
            if (matchedNodeIds.has(e.from) || matchedNodeIds.has(e.to)) {
                const sLabel = this.nodes.get(e.from)!.label;
                const tLabel = this.nodes.get(e.to)!.label;
                contextLines.push(`- ${sLabel} [${e.label}] ${tLabel}. (Context: ${e.title || 'None'})`);
            }
        });

        if (contextLines.length === 0 && this.edges.length > 0) {
            contextLines.push("No specific entities matched. Here is the general known context:");
            this.edges.slice(0, 30).forEach(e => {
                const sLabel = this.nodes.get(e.from)!.label;
                const tLabel = this.nodes.get(e.to)!.label;
                contextLines.push(`- ${sLabel} [${e.label}] ${tLabel}.`);
            });
        }

        return contextLines.join('\n');
    }
}

const db = new GraphDB();

// --- 3. Vis.js Setup ---
declare const vis: {
    DataSet: new <T>() => { update: (data: T[]) => void; clear: () => void };
    Network: new (container: HTMLElement, data: { nodes: unknown; edges: unknown }, options: object) => { fit: (opts?: { animation?: boolean }) => void };
};

const nodesDataSet = new vis.DataSet<{ id: string; label: string; group: string }>();
const edgesDataSet = new vis.DataSet<{ from: string; to: string; label: string; title?: string }>();
let network: { fit: (opts?: { animation?: boolean }) => void } | null = null;

function initGraph(): void {
    const container = document.getElementById('graph-container')!;
    const data = { nodes: nodesDataSet, edges: edgesDataSet };

    const options = {
        nodes: {
            shape: 'dot', size: 18, borderWidth: 2,
            font: { size: 14, color: '#f8fafc', face: 'system-ui' },
            shadow: { enabled: true, color: 'rgba(0,0,0,0.5)', size: 10 }
        },
        edges: {
            width: 1.5,
            font: { size: 11, align: 'middle', color: '#94a3b8', strokeWidth: 0, face: 'system-ui' },
            arrows: { to: { enabled: true, scaleFactor: 0.6 } },
            color: { color: '#475569', highlight: '#818cf8', hover: '#6366f1' },
            smooth: { type: 'continuous' }
        },
        groups: {
            Organization: { color: { background: '#3b82f6', border: '#1d4ed8' } },
            Person: { color: { background: '#ef4444', border: '#b91c1c' } },
            Concept: { color: { background: '#10b981', border: '#047857' } },
            Product: { color: { background: '#f59e0b', border: '#b45309' } },
            Location: { color: { background: '#8b5cf6', border: '#6d28d9' } },
            Event: { color: { background: '#ec4899', border: '#be185d' } },
            Unknown: { color: { background: '#64748b', border: '#334155' } }
        },
        physics: {
            forceAtlas2Based: { gravitationalConstant: -60, centralGravity: 0.005, springLength: 150, springConstant: 0.05 },
            minVelocity: 0.75,
            solver: 'forceAtlas2Based',
            timestep: 0.3
        },
        interaction: { hover: true, tooltipDelay: 200 }
    };

    network = new vis.Network(container, data, options);
}

function updateGraphVisualization(): void {
    const nodesArr = Array.from(db.nodes.values());
    const edgesArr = db.edges;

    nodesDataSet.update(nodesArr);
    edgesDataSet.update(edgesArr);

    document.getElementById('stat-nodes')!.innerText = String(db.nodes.size);
    document.getElementById('stat-edges')!.innerText = String(db.edges.length);
}

// --- 4. Utilities ---
function logMsg(msg: string, type: 'info' | 'error' | 'warn' | 'action' = 'info'): void {
    const consoleEl = document.getElementById('log-console')!;
    const div = document.createElement('div');

    let colorCls = 'text-green-400';
    if (type === 'error') colorCls = 'text-red-400';
    if (type === 'warn') colorCls = 'text-amber-400';
    if (type === 'action') colorCls = 'text-blue-400';

    const time = new Date().toLocaleTimeString([], { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' });
    div.innerHTML = `<span class="text-slate-600">[${time}]</span> <span class="${colorCls}">${msg}</span>`;
    consoleEl.appendChild(div);
    consoleEl.scrollTop = consoleEl.scrollHeight;
}

// Gemini API Caller with Exponential Backoff
async function callGemini(payload: object): Promise<string> {
    const apiKey = "";
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL_NAME}:generateContent?key=${apiKey}`;
    let delay = 1000;

    for (let attempt = 0; attempt < 5; attempt++) {
        try {
            const response = await fetch(url, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });

            if (!response.ok) {
                const errText = await response.text();
                throw new Error(`HTTP ${response.status}: ${errText}`);
            }

            const data = await response.json();
            if (!data.candidates || data.candidates.length === 0) throw new Error("No response candidates");
            return data.candidates[0].content.parts[0].text;
        } catch (error) {
            if (attempt === 4) throw error;
            await new Promise(r => setTimeout(r, delay));
            delay *= 2;
        }
    }
    throw new Error("Max retries exceeded");
}

// --- 5. Phase 1: Pipeline Ingestion ---
async function processCorpus(): Promise<void> {
    const text = (document.getElementById('corpus-input') as HTMLTextAreaElement).value.trim();
    if (!text) {
        logMsg("Input text is empty.", "warn");
        return;
    }

    const btn = document.getElementById('btn-process') as HTMLButtonElement;
    btn.disabled = true;
    btn.innerHTML = `<i class="fa-solid fa-circle-notch fa-spin"></i> Processing...`;

    try {
        let chunks = text.split(/\n\s*\n/);
        if (chunks.length === 1 && text.length > 1500) {
            const sentences = text.split(/(?<=\.)\s+/);
            chunks = [];
            let curr = "";
            for (const s of sentences) {
                if ((curr.length + s.length) > 1000) { chunks.push(curr); curr = s; }
                else { curr += " " + s; }
            }
            if (curr) chunks.push(curr);
        }

        logMsg(`Starting pipeline. Split corpus into ${chunks.length} chunk(s).`, "action");

        db.clear();
        nodesDataSet.clear();
        edgesDataSet.clear();
        updateGraphVisualization();

        logMsg(`Dispatching ${chunks.length} chunks concurrently for extraction...`, "info");

        const chunkPromises = chunks.map(async (chunk, i) => {
            logMsg(`Started extracting from Chunk ${i + 1}/${chunks.length}...`);

            const extractionSchema = {
                type: "OBJECT" as const,
                properties: {
                    entities: {
                        type: "ARRAY" as const,
                        items: {
                            type: "OBJECT" as const,
                            properties: {
                                id: { type: "STRING" as const, description: "Name of the entity (e.g., 'Microsoft', 'Sam Altman')" },
                                type: { type: "STRING" as const, enum: ["Organization", "Person", "Product", "Concept", "Location", "Event", "Unknown"] }
                            },
                            required: ["id", "type"]
                        }
                    },
                    relationships: {
                        type: "ARRAY" as const,
                        items: {
                            type: "OBJECT" as const,
                            properties: {
                                source: { type: "STRING" as const },
                                target: { type: "STRING" as const },
                                relation: { type: "STRING" as const, description: "Concise ALL_CAPS relation (e.g., FOUNDED_BY, PARTNERED_WITH, INVESTED_IN)" },
                                context: { type: "STRING" as const, description: "A very brief 1-sentence reason for this relation based on text" }
                            },
                            required: ["source", "target", "relation"]
                        }
                    }
                },
                required: ["entities", "relationships"]
            };

            const payload = {
                contents: [{ parts: [{ text: chunk }] }],
                systemInstruction: { parts: [{ text: "You are a specialized Data Engineer agent. Your task is to extract an Ontology/Knowledge Graph from the text. Follow instructions carefully. Resolve pronouns to their actual entities. Be extremely strict with outputting valid JSON." }] },
                generationConfig: {
                    responseMimeType: "application/json",
                    responseSchema: extractionSchema
                }
            };

            try {
                const jsonStr = await callGemini(payload);
                const parsedData = JSON.parse(jsonStr);

                let nodeCount = 0;
                let edgeCount = 0;

                if (parsedData.entities) {
                    parsedData.entities.forEach((e: { id: string; type: string }) => {
                        db.addNode(e.id, e.type);
                        nodeCount++;
                    });
                }
                if (parsedData.relationships) {
                    parsedData.relationships.forEach((r: { source: string; target: string; relation: string; context?: string }) => {
                        db.addEdge(r.source, r.target, r.relation, r.context);
                        edgeCount++;
                    });
                }

                logMsg(`Chunk ${i + 1}/${chunks.length} complete: Extracted ${nodeCount} entities, ${edgeCount} relationships.`, 'info');
                updateGraphVisualization();
            } catch (chunkErr) {
                logMsg(`Failed to process Chunk ${i + 1}: ${(chunkErr as Error).message}`, 'error');
            }
        });

        await Promise.all(chunkPromises);

        logMsg("Pipeline ingestion complete! Graph is fully hydrated.", "action");
        if (network) network.fit({ animation: true });

    } catch (err) {
        logMsg((err as Error).message, "error");
    } finally {
        btn.disabled = false;
        btn.innerHTML = `<i class="fa-solid fa-bolt"></i> Extract & Build Graph`;
    }
}

// --- 6. Phase 2: Graph-RAG Queries ---
async function askGraph(): Promise<void> {
    const query = (document.getElementById('query-input') as HTMLInputElement).value.trim();
    if (!query) return;

    const btn = document.getElementById('btn-query') as HTMLButtonElement;
    const outputEl = document.getElementById('rag-output')!;

    btn.disabled = true;
    btn.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i>`;
    outputEl.innerHTML = `<div class="animate-pulse text-purple-400">Step 1: Extracting entry-point entities from query...</div>`;

    try {
        const queryExtPayload = {
            contents: [{ parts: [{ text: `Extract the core entity names from this question to search a graph database. Question: "${query}"` }] }],
            generationConfig: {
                responseMimeType: "application/json",
                responseSchema: {
                    type: "OBJECT" as const,
                    properties: { entities: { type: "ARRAY" as const, items: { type: "STRING" as const } } }
                }
            }
        };

        const extJson = await callGemini(queryExtPayload);
        const queryEntities = JSON.parse(extJson).entities || [];
        logMsg(`GraphRAG - Parsed Query Entities: [${queryEntities.join(', ')}]`, 'action');

        outputEl.innerHTML += `<div class="animate-pulse text-indigo-400 mt-2">Step 2: Traversing local graph for subgraph context...</div>`;

        const graphContext = db.getSubgraphContext(queryEntities);

        outputEl.innerHTML += `<div class="animate-pulse text-blue-400 mt-2">Step 3: Synthesizing final answer grounded in graph...</div>`;

        const synthPayload = {
            contents: [{
                parts: [{
                    text: `You are an AI assistant powered by a Knowledge Graph. Answer the user's question based strictly and ONLY on the provided Graph Context triplets. If the answer cannot be determined from the context, clearly state that.

GRAPH CONTEXT (Extracted Relationships):
${graphContext}

USER QUESTION:
${query}

ANSWER:`
                }]
            }]
        };

        const finalAnswer = await callGemini(synthPayload);

        outputEl.innerHTML = `
            <div class="mb-4">
                <span class="text-xs text-slate-500 uppercase font-semibold">User Query:</span>
                <div class="text-slate-200 mt-1">${query}</div>
            </div>
            <div class="mb-4">
                <span class="text-xs text-purple-400 uppercase font-semibold">Graph-Grounded Answer:</span>
                <div class="text-white mt-1 leading-relaxed">${finalAnswer.replace(/\n/g, '<br/>')}</div>
            </div>
            <div class="border-t border-slate-800 pt-3 mt-3">
                <details>
                    <summary class="text-xs text-slate-500 cursor-pointer hover:text-slate-300 transition-colors">View Retrieved Graph Context</summary>
                    <div class="mt-2 text-xs font-mono text-slate-400 bg-black p-2 rounded whitespace-pre-wrap">${graphContext}</div>
                </details>
            </div>
        `;

        (document.getElementById('query-input') as HTMLInputElement).value = '';

    } catch (err) {
        outputEl.innerHTML = `<div class="text-red-400"><i class="fa-solid fa-triangle-exclamation"></i> Error: ${(err as Error).message}</div>`;
        logMsg(`GraphRAG Error: ${(err as Error).message}`, 'error');
    } finally {
        btn.disabled = false;
        btn.innerHTML = `<i class="fa-solid fa-paper-plane"></i> Ask`;
    }
}

// Expose functions to global scope for inline onclick handlers
(window as unknown as Record<string, unknown>).processCorpus = processCorpus;
(window as unknown as Record<string, unknown>).askGraph = askGraph;

// Initialize Vis.js on load
window.onload = () => {
    initGraph();
};
