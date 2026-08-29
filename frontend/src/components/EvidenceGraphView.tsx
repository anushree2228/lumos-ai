import React, { useEffect, useRef, useState } from 'react';
import { Network, ShieldCheck, Info, Layers, RefreshCw } from 'lucide-react';
import { api, Case } from '../lib/api';

interface EvidenceGraphProps {
  activeCase: Case | null;
}

export const EvidenceGraphView: React.FC<EvidenceGraphProps> = ({ activeCase }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [graphData, setGraphData] = useState<{ nodes: any[]; edges: any[] }>({ nodes: [], edges: [] });
  const [selectedElement, setSelectedElement] = useState<any | null>(null);
  const [loading, setLoading] = useState(false);

  const fetchGraph = async () => {
    if (!activeCase) return;
    setLoading(true);
    try {
      const data = await api.getGraph(activeCase.case_id);
      setGraphData(data);
    } catch (err) {
      console.error("Failed to load graph", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchGraph();
  }, [activeCase]);

  // Render graph on canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const nodes = graphData.nodes || [];
    const edges = graphData.edges || [];

    if (nodes.length === 0) {
      ctx.fillStyle = '#64748b';
      ctx.font = '13px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('No graph nodes present. Run spatiotemporal fusion to generate evidence graph.', canvas.width / 2, canvas.height / 2);
      return;
    }

    // Compute circular layout for nodes
    const centerX = canvas.width / 2;
    const centerY = canvas.height / 2;
    const radius = Math.min(centerX, centerY) * 0.7;

    const nodePositions: { [id: string]: { x: number; y: number; node: any } } = {};
    nodes.forEach((n, idx) => {
      const angle = (2 * Math.PI * idx) / nodes.length;
      nodePositions[n.id] = {
        x: centerX + radius * Math.cos(angle),
        y: centerY + radius * Math.sin(angle),
        node: n
      };
    });

    // Draw Edges
    edges.forEach((e) => {
      const source = nodePositions[e.source];
      const target = nodePositions[e.target];
      if (source && target) {
        ctx.beginPath();
        ctx.moveTo(source.x, source.y);
        ctx.lineTo(target.x, target.y);
        ctx.strokeStyle = e.relation === 'CONTRADICTS' ? '#ef4444' : (e.relation === 'CORROBORATES' ? '#10b981' : '#3b82f6');
        ctx.lineWidth = e.relation === 'CONTRADICTS' ? 2.5 : 1.5;
        if (e.relation === 'CONTRADICTS') {
          ctx.setLineDash([4, 4]);
        } else {
          ctx.setLineDash([]);
        }
        ctx.stroke();

        // Edge label
        const midX = (source.x + target.x) / 2;
        const midY = (source.y + target.y) / 2;
        ctx.fillStyle = '#94a3b8';
        ctx.font = '9px monospace';
        ctx.fillText(e.relation, midX, midY);
      }
    });

    // Draw Nodes
    nodes.forEach((n) => {
      const pos = nodePositions[n.id];
      if (pos) {
        ctx.beginPath();
        ctx.arc(pos.x, pos.y, 18, 0, 2 * Math.PI);
        ctx.fillStyle = n.type === 'PERSON' ? '#3b82f6' : (n.type === 'ROUTE' ? '#8b5cf6' : '#06b6d4');
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        // Label
        ctx.fillStyle = '#f1f5f9';
        ctx.font = '10px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(n.label.substring(0, 14), pos.x, pos.y + 30);
      }
    });
  }, [graphData]);

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <div className="glass-panel p-4 rounded-xl flex items-center justify-between">
        <div>
          <h2 className="text-base font-bold text-slate-100 flex items-center gap-2">
            <Network className="h-5 w-5 text-blue-400" />
            Evidence Knowledge Graph ({graphData.nodes?.length || 0} Nodes, {graphData.edges?.length || 0} Relations)
          </h2>
          <p className="text-xs text-slate-400">
            Multi-relational graph connecting people, sightings, cameras, devices, and algorithmic deductions.
          </p>
        </div>

        <button
          onClick={fetchGraph}
          className="flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-investigation-dark border border-investigation-border text-xs text-slate-300 hover:text-white"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh Graph</span>
        </button>
      </div>

      {/* Graph Canvas & Side Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 glass-card p-4 rounded-xl relative">
          <canvas
            ref={canvasRef}
            width={750}
            height={500}
            className="w-full h-[500px] bg-investigation-dark/90 rounded-lg border border-investigation-border"
          />
          <div className="absolute bottom-6 left-6 text-[10px] text-slate-400 font-mono flex gap-4 bg-black/60 px-3 py-1.5 rounded-lg border border-investigation-border backdrop-blur">
            <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-blue-500" /> Person</span>
            <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-cyan-400" /> Observation</span>
            <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-purple-500" /> Route</span>
            <span className="flex items-center gap-1"><span className="h-2 w-2 bg-red-500" /> Contradiction</span>
          </div>
        </div>

        {/* Edge / Node Explanations */}
        <div className="glass-card p-5 rounded-xl space-y-4">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
            Algorithmic Relationship Explanations
          </h3>

          <div className="space-y-3 overflow-y-auto max-h-[440px] pr-1">
            {graphData.edges && graphData.edges.length > 0 ? (
              graphData.edges.map((e, idx) => (
                <div key={idx} className="p-3 rounded-lg bg-investigation-dark/60 border border-investigation-border space-y-1.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-bold text-blue-400">{e.relation}</span>
                    <span className="px-1.5 py-0.5 rounded bg-blue-500/10 text-blue-300 text-[10px] font-mono">
                      Conf: {Math.round(e.confidence * 100)}%
                    </span>
                  </div>
                  <p className="text-slate-300 text-[11px] leading-relaxed">{e.reason}</p>
                  <div className="text-[10px] text-slate-500 font-mono pt-1">
                    Algorithm: {e.algorithm}
                  </div>
                </div>
              ))
            ) : (
              <p className="text-xs text-slate-400 py-4 text-center">
                No graph edges computed yet.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
