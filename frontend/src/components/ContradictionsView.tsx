import React from 'react';
import { 
  AlertTriangle, ShieldAlert, CheckCircle2, 
  HelpCircle, ArrowRight, Eye, Gauge
} from 'lucide-react';
import { Contradiction, Case } from '../lib/api';

interface ContradictionsProps {
  activeCase: Case | null;
  contradictions: Contradiction[];
}

export const ContradictionsView: React.FC<ContradictionsProps> = ({
  activeCase,
  contradictions
}) => {
  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <div className="glass-panel p-4 rounded-xl flex items-center justify-between">
        <div>
          <h2 className="text-base font-bold text-slate-100 flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-red-400" />
            Spatiotemporal Contradiction Detector ({contradictions.length} Active Conflicts)
          </h2>
          <p className="text-xs text-slate-400">
            Automated detection of physical impossibilities and spatial/temporal conflicts between independent observations.
          </p>
        </div>
        <span className="text-[10px] font-mono px-2.5 py-1 rounded bg-red-500/20 text-red-300 border border-red-500/30 font-semibold">
          PRESERVES BOTH SIGHTINGS
        </span>
      </div>

      {/* Policy Disclaimer */}
      <div className="p-3.5 rounded-xl border border-red-500/30 bg-red-500/10 text-xs text-red-200 flex items-center gap-3">
        <ShieldAlert className="h-5 w-5 text-red-400 shrink-0" />
        <div>
          <span className="font-bold block">Investigative Principle:</span>
          When observations conflict, the system marks the contradiction and presents both alternative records side by side. Lower-confidence records are never silently erased.
        </div>
      </div>

      {/* Contradictions List */}
      {contradictions.length > 0 ? (
        <div className="space-y-4">
          {contradictions.map((c) => (
            <div
              key={c.contradiction_id}
              className="glass-card p-5 rounded-xl border-l-4 border-l-red-500 space-y-4"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <span className="text-xs font-bold text-slate-100">
                    Conflict Between [{c.observation_a_id}] and [{c.observation_b_id}]
                  </span>
                  <span className="px-2 py-0.5 rounded text-[10px] font-mono font-semibold bg-red-500/20 text-red-400 border border-red-500/30">
                    SEVERITY: {c.severity}
                  </span>
                </div>
                <span className="text-[11px] font-mono text-slate-400">
                  ID: {c.contradiction_id}
                </span>
              </div>

              {/* Feasibility Statistics Strip */}
              <div className="grid grid-cols-3 gap-3 bg-investigation-dark/80 p-3 rounded-lg border border-investigation-border text-xs">
                <div>
                  <span className="text-slate-500 block text-[10px] uppercase">Physical Distance</span>
                  <span className="font-mono text-slate-200 font-bold">
                    {(c.distance_meters / 1000).toFixed(2)} km
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block text-[10px] uppercase">Time Difference</span>
                  <span className="font-mono text-slate-200 font-bold">
                    {(c.time_diff_seconds / 60).toFixed(1)} minutes
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block text-[10px] uppercase">Required Speed</span>
                  <span className="font-mono text-red-400 font-bold flex items-center gap-1">
                    <Gauge className="h-3.5 w-3.5" />
                    {c.required_speed_kmh.toFixed(1)} km/h
                  </span>
                </div>
              </div>

              {/* Rationale Text */}
              <div className="p-3 rounded-lg bg-red-950/20 border border-red-500/20 text-xs text-red-200">
                {c.reason}
              </div>

              {/* Inspector Action Controls */}
              <div className="flex items-center justify-between pt-2 border-t border-investigation-border/40 text-xs text-slate-400">
                <span>Both observations remain visible in the active timeline for investigator review.</span>
                <span className="font-mono text-[11px] text-slate-500">
                  Detected: {new Date(c.detected_at).toLocaleString()} UTC
                </span>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="p-8 text-center glass-card rounded-xl text-xs text-slate-400">
          No physical or temporal contradictions detected among the active observations.
        </div>
      )}
    </div>
  );
};
