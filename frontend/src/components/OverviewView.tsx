import React from 'react';
import { 
  ShieldAlert, Clock, MapPin, Video, AlertTriangle, Lightbulb, 
  CheckCircle2, HelpCircle, ArrowRight, Layers, FileQuestion, PlusCircle, Radio
} from 'lucide-react';
import { Case, Evidence, Observation, CandidateRoute, Contradiction, InvestigativeLead } from '../lib/api';

interface OverviewProps {
  activeCase: Case | null;
  evidence: Evidence[];
  observations: Observation[];
  routes: CandidateRoute[];
  contradictions: Contradiction[];
  leads: InvestigativeLead[];
  onNavigate: (view: string) => void;
  onOpenCreateCase: () => void;
  onTriggerReconstruct: () => void;
  isReconstructing: boolean;
}

export const OverviewView: React.FC<OverviewProps> = ({
  activeCase,
  evidence,
  observations,
  routes,
  contradictions,
  leads,
  onNavigate,
  onOpenCreateCase,
  onTriggerReconstruct,
  isReconstructing
}) => {
  // Empty State Handling (Requirement #63)
  if (!activeCase) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[70vh] text-center px-4">
        <div className="h-16 w-16 rounded-2xl bg-investigation-card border border-investigation-border flex items-center justify-center text-blue-400 mb-5 shadow-inner">
          <ShieldAlert className="h-8 w-8" />
        </div>
        <h2 className="text-xl font-bold text-slate-100 mb-2">No investigation data has been added.</h2>
        <p className="text-sm text-slate-400 max-w-md mb-6">
          Create an authorized case and connect real data sources (CCTV RTSP/footage, authentic GPS logs, witness statements) to begin spatiotemporal movement reconstruction.
        </p>

        {/* Real Data Initial Counters */}
        <div className="grid grid-cols-4 gap-4 max-w-lg w-full mb-8">
          <div className="bg-investigation-card/80 border border-investigation-border p-3 rounded-lg">
            <div className="text-2xl font-bold font-mono text-slate-200">0</div>
            <div className="text-[11px] text-slate-400 uppercase tracking-wider">Cases</div>
          </div>
          <div className="bg-investigation-card/80 border border-investigation-border p-3 rounded-lg">
            <div className="text-2xl font-bold font-mono text-slate-200">0</div>
            <div className="text-[11px] text-slate-400 uppercase tracking-wider">Evidence Items</div>
          </div>
          <div className="bg-investigation-card/80 border border-investigation-border p-3 rounded-lg">
            <div className="text-2xl font-bold font-mono text-slate-200">0</div>
            <div className="text-[11px] text-slate-400 uppercase tracking-wider">Cameras</div>
          </div>
          <div className="bg-investigation-card/80 border border-investigation-border p-3 rounded-lg">
            <div className="text-2xl font-bold font-mono text-slate-200">0</div>
            <div className="text-[11px] text-slate-400 uppercase tracking-wider">Sightings</div>
          </div>
        </div>

        <button
          onClick={onOpenCreateCase}
          className="flex items-center space-x-2 bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold px-5 py-2.5 rounded-lg shadow-lg shadow-blue-500/20 transition-all"
        >
          <PlusCircle className="h-5 w-5" />
          <span>Create Investigation Case</span>
        </button>
      </div>
    );
  }

  // Calculate metrics for active case
  const confirmedObs = observations.filter(o => o.status === 'CONFIRMED' || o.human_verified);
  const derivedObs = observations.filter(o => o.status === 'DERIVED' && !o.human_verified);
  const lastConfirmed = confirmedObs[confirmedObs.length - 1];

  const primaryRoute = routes[0];

  return (
    <div className="space-y-6 pb-12">
      {/* Top Banner / Case Header */}
      <div className="glass-panel p-5 rounded-xl flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-3">
            <h2 className="text-lg font-bold text-slate-100">{activeCase.title}</h2>
            <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
              {activeCase.case_status}
            </span>
            <span className="px-2 py-0.5 rounded text-[11px] font-mono text-slate-300 bg-investigation-card border border-investigation-border">
              AUTH: {activeCase.authorization_reference}
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Authorized by {activeCase.created_by} • Retention Policy: {activeCase.retention_policy}
          </p>
        </div>

        <div className="flex items-center space-x-3">
          <button
            onClick={onTriggerReconstruct}
            disabled={isReconstructing}
            className={`flex items-center space-x-2 px-4 py-2 rounded-lg text-xs font-semibold shadow transition-all ${
              isReconstructing
                ? 'bg-purple-600/50 text-purple-200 cursor-not-allowed'
                : 'bg-purple-600 hover:bg-purple-500 text-white shadow-purple-500/20'
            }`}
          >
            <Radio className={`h-4 w-4 ${isReconstructing ? 'animate-spin' : ''}`} />
            <span>{isReconstructing ? 'Reasoning...' : 'Run Spatiotemporal Fusion'}</span>
          </button>
        </div>
      </div>

      {/* Critical Core Cards: Last Confirmed vs Most Probable Current Area */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Card 1: LAST CONFIRMED LOCATION */}
        <div className="glass-card p-5 rounded-xl border-l-4 border-l-cyan-500 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-bold uppercase tracking-wider text-cyan-400 flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4" />
                Last Confirmed Location
              </span>
              <span className="text-[10px] px-2 py-0.5 rounded bg-cyan-500/10 text-cyan-300 border border-cyan-500/30 font-mono">
                CONFIRMED EVIDENCE
              </span>
            </div>

            {lastConfirmed ? (
              <div className="space-y-3">
                <div className="text-2xl font-bold text-slate-100 flex items-center gap-2">
                  <MapPin className="h-6 w-6 text-cyan-400 shrink-0" />
                  <span>
                    {lastConfirmed.latitude?.toFixed(4)}, {lastConfirmed.longitude?.toFixed(4)}
                  </span>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  {lastConfirmed.description}
                </p>
                <div className="grid grid-cols-3 gap-2 pt-2 border-t border-investigation-border/60 text-[11px]">
                  <div>
                    <span className="text-slate-500 block">Time</span>
                    <span className="font-mono text-slate-200">{new Date(lastConfirmed.timestamp_start).toLocaleTimeString()} UTC</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Source</span>
                    <span className="text-slate-200">{lastConfirmed.source_type} ({lastConfirmed.source_id})</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Human Verified</span>
                    <span className="text-emerald-400 font-semibold">{lastConfirmed.human_verified ? 'Yes' : 'Pending Review'}</span>
                  </div>
                </div>
              </div>
            ) : (
              <div className="text-xs text-slate-400 py-6 text-center">
                No confirmed observations recorded yet. Ingest verified GPS or CCTV footage.
              </div>
            )}
          </div>

          <div className="mt-4 pt-3 border-t border-investigation-border/40 text-[11px] text-slate-400 italic">
            Directly supported by authenticated source evidence. Never modified or assumed.
          </div>
        </div>

        {/* Card 2: MOST PROBABLE CURRENT CANDIDATE AREA */}
        <div className="glass-card p-5 rounded-xl border-l-4 border-l-purple-500 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-bold uppercase tracking-wider text-purple-400 flex items-center gap-1.5">
                <Lightbulb className="h-4 w-4" />
                Current Candidate Area (Hypothesis)
              </span>
              <span className="text-[10px] px-2 py-0.5 rounded bg-purple-500/10 text-purple-300 border border-purple-500/30 font-mono">
                INFERRED STATUS
              </span>
            </div>

            {primaryRoute ? (
              <div className="space-y-3">
                <div className="text-2xl font-bold text-slate-100 flex items-center justify-between">
                  <span>{primaryRoute.route_label}</span>
                  <span className="text-lg font-mono text-purple-400">
                    {Math.round(primaryRoute.probability * 100)}% Likelihood
                  </span>
                </div>
                <p className="text-xs text-slate-300">
                  Estimated corridor distance: {(primaryRoute.distance_meters / 1000).toFixed(2)} km • Estimated duration: {Math.round(primaryRoute.estimated_duration_seconds / 60)} mins
                </p>
                <div className="grid grid-cols-3 gap-2 pt-2 border-t border-investigation-border/60 text-[11px]">
                  <div>
                    <span className="text-slate-500 block">Supporting Evidence</span>
                    <span className="font-mono text-slate-200">{primaryRoute.supporting_evidence_ids.length} files</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Unexplained Gaps</span>
                    <span className="text-amber-400 font-mono">{primaryRoute.unexplained_gaps_json.length} intervals</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Status</span>
                    <span className="text-purple-300">Hypothesis Only</span>
                  </div>
                </div>
              </div>
            ) : (
              <div className="text-xs text-slate-400 py-6 text-center">
                Run Spatiotemporal Fusion to compute reachable envelopes and candidate route hypotheses.
              </div>
            )}
          </div>

          <div className="mt-4 pt-3 border-t border-investigation-border/40 text-[11px] text-purple-300/80">
            ⚠ Probabilistic hypothesis based on evidence network. Never treated as confirmed fact.
          </div>
        </div>
      </div>

      {/* Metrics Summary Strip */}
      <div className="grid grid-cols-2 md:grid-cols-6 gap-3">
        <div className="bg-investigation-card p-3 rounded-lg border border-investigation-border">
          <div className="text-xs text-slate-400">Confirmed Sightings</div>
          <div className="text-xl font-bold font-mono text-cyan-400 mt-1">{confirmedObs.length}</div>
        </div>
        <div className="bg-investigation-card p-3 rounded-lg border border-investigation-border">
          <div className="text-xs text-slate-400">Candidate Matches</div>
          <div className="text-xl font-bold font-mono text-purple-400 mt-1">{derivedObs.length}</div>
        </div>
        <div className="bg-investigation-card p-3 rounded-lg border border-investigation-border">
          <div className="text-xs text-slate-400">Contradictions</div>
          <div className={`text-xl font-bold font-mono mt-1 ${contradictions.length > 0 ? 'text-red-400' : 'text-slate-200'}`}>
            {contradictions.length}
          </div>
        </div>
        <div className="bg-investigation-card p-3 rounded-lg border border-investigation-border">
          <div className="text-xs text-slate-400">Investigative Leads</div>
          <div className="text-xl font-bold font-mono text-amber-400 mt-1">{leads.length}</div>
        </div>
        <div className="bg-investigation-card p-3 rounded-lg border border-investigation-border">
          <div className="text-xs text-slate-400">Evidence Files</div>
          <div className="text-xl font-bold font-mono text-slate-200 mt-1">{evidence.length}</div>
        </div>
        <div className="bg-investigation-card p-3 rounded-lg border border-investigation-border">
          <div className="text-xs text-slate-400">Candidate Routes</div>
          <div className="text-xl font-bold font-mono text-blue-400 mt-1">{routes.length}</div>
        </div>
      </div>

      {/* Recommended Evidence to Review (Investigative Leads) & Key Evidence Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recommended Leads */}
        <div className="glass-card p-5 rounded-xl">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-bold text-slate-100 flex items-center gap-2">
              <Lightbulb className="h-4 w-4 text-amber-400" />
              Recommended Evidence to Review
            </h3>
            <button
              onClick={() => onNavigate('leads')}
              className="text-xs text-blue-400 hover:text-blue-300 flex items-center gap-1"
            >
              <span>View all leads</span>
              <ArrowRight className="h-3 w-3" />
            </button>
          </div>

          {leads.length > 0 ? (
            <div className="space-y-3">
              {leads.slice(0, 3).map((lead) => (
                <div key={lead.lead_id} className="p-3 rounded-lg bg-investigation-dark/60 border border-investigation-border">
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-200 mb-1">
                    <span>{lead.title}</span>
                    <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 text-[10px]">
                      Score: {lead.information_value_score}
                    </span>
                  </div>
                  <p className="text-xs text-slate-300 mb-1.5">{lead.description}</p>
                  <p className="text-[11px] text-slate-400 italic">Rationale: {lead.rationale}</p>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-slate-400 py-4 text-center">
              No evidence gaps or camera review leads currently detected.
            </p>
          )}
        </div>

        {/* Source Health & Status */}
        <div className="glass-card p-5 rounded-xl">
          <h3 className="text-sm font-bold text-slate-100 mb-4 flex items-center gap-2">
            <Radio className="h-4 w-4 text-blue-400" />
            Active Source Connectors
          </h3>

          <div className="space-y-2.5 text-xs">
            <div className="flex items-center justify-between p-2.5 rounded-lg bg-investigation-dark/60 border border-investigation-border">
              <span className="text-slate-300 font-medium">Authorized CCTV Streams</span>
              <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-400 font-mono text-[11px]">
                ACTIVE & MONITORED
              </span>
            </div>
            <div className="flex items-center justify-between p-2.5 rounded-lg bg-investigation-dark/60 border border-investigation-border">
              <span className="text-slate-300 font-medium">GPS Location Ingestion (GPX/Timeline)</span>
              <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-400 font-mono text-[11px]">
                {evidence.filter(e => e.source_type === 'GPS').length} LOADED
              </span>
            </div>
            <div className="flex items-center justify-between p-2.5 rounded-lg bg-investigation-dark/60 border border-investigation-border">
              <span className="text-slate-300 font-medium">Witness Audio & Statement Module</span>
              <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-400 font-mono text-[11px]">
                {evidence.filter(e => e.source_type === 'WITNESS').length} STATEMENTS
              </span>
            </div>
            <div className="flex items-center justify-between p-2.5 rounded-lg bg-investigation-dark/60 border border-investigation-border">
              <span className="text-slate-300 font-medium">Public Mastodon / RSS Notices</span>
              <span className="px-2 py-0.5 rounded bg-blue-500/20 text-blue-400 font-mono text-[11px]">
                CONNECTED
              </span>
            </div>
            <div className="flex items-center justify-between p-2.5 rounded-lg bg-investigation-dark/60 border border-investigation-border">
              <span className="text-slate-400 font-medium">Telecommunications CDR / Tower Records</span>
              <span className="px-2 py-0.5 rounded bg-slate-500/20 text-slate-400 font-mono text-[11px]">
                NO TELECOM RECORD PROVIDED
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
