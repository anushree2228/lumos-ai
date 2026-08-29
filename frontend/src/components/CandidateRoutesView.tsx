import React from 'react';
import { 
  GitFork, CheckCircle2, AlertTriangle, HelpCircle, 
  Layers, MapPin, ArrowRight, ShieldAlert, Sparkles
} from 'lucide-react';
import { CandidateRoute, Case } from '../lib/api';

interface CandidateRoutesProps {
  activeCase: Case | null;
  routes: CandidateRoute[];
}

export const CandidateRoutesView: React.FC<CandidateRoutesProps> = ({
  activeCase,
  routes
}) => {
  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <div className="glass-panel p-4 rounded-xl flex items-center justify-between">
        <div>
          <h2 className="text-base font-bold text-slate-100 flex items-center gap-2">
            <GitFork className="h-5 w-5 text-purple-400" />
            Probabilistic Movement Hypotheses ({routes.length} Routes)
          </h2>
          <p className="text-xs text-slate-400">
            Algorithmic movement corridors computed from authentic multi-source evidence.
          </p>
        </div>
        <span className="text-[11px] px-2.5 py-1 rounded bg-purple-500/20 text-purple-300 border border-purple-500/30 font-semibold">
          HYPOTHESES • NOT CONFIRMED
        </span>
      </div>

      {/* Mandatory Disclaimer Box */}
      <div className="p-3.5 rounded-xl border border-purple-500/30 bg-purple-500/10 text-xs text-purple-200 flex items-center gap-3">
        <ShieldAlert className="h-5 w-5 text-purple-400 shrink-0" />
        <div>
          <span className="font-bold block">Investigative Guidance:</span>
          Never treat candidate routes as confirmed physical paths. Every hypothesis exposes its underlying supporting evidence, unexplained intervals, and probability weights.
        </div>
      </div>

      {/* Route Cards */}
      {routes.length > 0 ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {routes.map((route, idx) => (
            <div
              key={route.route_id}
              className={`glass-card p-5 rounded-xl border-l-4 space-y-4 ${
                idx === 0 ? 'border-l-blue-500' : 'border-l-purple-500'
              }`}
            >
              {/* Card Header */}
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-slate-100">{route.route_label}</h3>
                  <span className="text-[11px] text-slate-400 font-mono">ID: {route.route_id}</span>
                </div>
                <div className="text-right">
                  <span className="text-xl font-bold font-mono text-blue-400">
                    {Math.round(route.probability * 100)}%
                  </span>
                  <span className="text-[10px] text-slate-500 block">P(Route | Evidence)</span>
                </div>
              </div>

              {/* Stats Grid */}
              <div className="grid grid-cols-3 gap-2 bg-investigation-dark/60 p-3 rounded-lg border border-investigation-border text-xs">
                <div>
                  <span className="text-slate-500 block text-[10px] uppercase">Corridor Distance</span>
                  <span className="font-mono text-slate-200 font-semibold">
                    {(route.distance_meters / 1000).toFixed(2)} km
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block text-[10px] uppercase">Estimated Duration</span>
                  <span className="font-mono text-slate-200 font-semibold">
                    {Math.round(route.estimated_duration_seconds / 60)} minutes
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block text-[10px] uppercase">Waypoints</span>
                  <span className="font-mono text-slate-200 font-semibold">
                    {route.coordinates_json.length} fixes
                  </span>
                </div>
              </div>

              {/* Supporting Evidence Chain */}
              <div className="space-y-1.5">
                <span className="text-xs font-bold text-slate-300 block">Supporting Evidence Chain</span>
                <div className="flex flex-wrap gap-1.5">
                  {route.supporting_evidence_ids.map((eid) => (
                    <span
                      key={eid}
                      className="px-2 py-0.5 rounded bg-blue-500/10 text-blue-300 border border-blue-500/30 text-[10px] font-mono"
                    >
                      {eid}
                    </span>
                  ))}
                </div>
              </div>

              {/* Unexplained Gaps */}
              <div className="space-y-1.5">
                <span className="text-xs font-bold text-slate-300 block">Unexplained Intervals in Route</span>
                {route.unexplained_gaps_json.length > 0 ? (
                  route.unexplained_gaps_json.map((g, gIdx) => (
                    <div key={gIdx} className="text-[11px] p-2 rounded bg-amber-500/10 text-amber-300 border border-amber-500/20 font-mono">
                      Gap {gIdx + 1}: {g.gap_duration_minutes} mins ({new Date(g.start_time).toLocaleTimeString()} - {new Date(g.end_time).toLocaleTimeString()})
                    </div>
                  ))
                ) : (
                  <span className="text-xs text-emerald-400">Continuous coverage without major gaps</span>
                )}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="p-8 text-center glass-card rounded-xl text-xs text-slate-400">
          No candidate routes reconstructed yet. Trigger Spatiotemporal Fusion from the Overview or Ingest additional evidence.
        </div>
      )}
    </div>
  );
};
