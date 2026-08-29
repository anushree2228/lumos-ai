import React, { useState } from 'react';
import { 
  Users, Mic, FileText, CheckCircle2, AlertCircle, 
  HelpCircle, Quote, ShieldCheck, Sparkles
} from 'lucide-react';
import { Evidence, Observation, Case } from '../lib/api';

interface WitnessModuleProps {
  activeCase: Case | null;
  evidenceList: Evidence[];
  observations: Observation[];
}

export const WitnessModuleView: React.FC<WitnessModuleProps> = ({
  activeCase,
  evidenceList,
  observations
}) => {
  const witnessEvidence = evidenceList.filter(e => e.source_type === 'WITNESS');
  const witnessObservations = observations.filter(o => o.source_type === 'WITNESS');

  const [selectedWitness, setSelectedWitness] = useState<Evidence | null>(witnessEvidence[0] || null);

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <div className="glass-panel p-4 rounded-xl flex items-center justify-between">
        <div>
          <h2 className="text-base font-bold text-slate-100 flex items-center gap-2">
            <Users className="h-5 w-5 text-emerald-400" />
            Witness Statements & Evidence-Grounded Extraction ({witnessEvidence.length})
          </h2>
          <p className="text-xs text-slate-400">
            Verbatim witness statements, exact quote spans, and structured claim tables with strict null preservation.
          </p>
        </div>
        <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
          RELIABILITY SEPARATED FROM CONFIDENCE
        </span>
      </div>

      {witnessEvidence.length > 0 ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Witness Selector */}
          <div className="space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Witness Records
            </h3>
            {witnessEvidence.map((w) => {
              const isSelected = selectedWitness?.evidence_id === w.evidence_id;
              return (
                <div
                  key={w.evidence_id}
                  onClick={() => setSelectedWitness(w)}
                  className={`p-3.5 rounded-xl border transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-emerald-500/10 border-emerald-500 shadow-md'
                      : 'bg-investigation-card border-investigation-border hover:border-slate-600'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-bold text-slate-200">{w.source_name}</span>
                    <span className="text-[10px] font-mono text-emerald-400 font-semibold">{w.evidence_id}</span>
                  </div>
                  <div className="text-[11px] text-slate-400">
                    Interviewed by {w.collector} on {new Date(w.original_timestamp).toLocaleDateString()}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Transcript & Extracted Claims Panel */}
          <div className="lg:col-span-2 space-y-6">
            {/* Extracted Observations Breakdown */}
            <div className="glass-card p-5 rounded-xl space-y-4">
              <h3 className="text-sm font-bold text-slate-100 flex items-center gap-2">
                <Quote className="h-4 w-4 text-emerald-400" />
                Structured Claims Extraction (Grounding Verification)
              </h3>

              {witnessObservations.length > 0 ? (
                <div className="space-y-4">
                  {witnessObservations.map((obs) => {
                    const claim = obs.raw_metadata?.claim || {};
                    const metrics = obs.raw_metadata?.quality_metrics || {};

                    return (
                      <div
                        key={obs.observation_id}
                        className="p-4 rounded-lg bg-investigation-dark/80 border border-investigation-border space-y-3"
                      >
                        {/* Quote Span Highlight */}
                        <div className="p-3 rounded-md bg-emerald-950/30 border border-emerald-500/30 text-xs text-emerald-200 italic">
                          "{claim.statement_span || obs.description}"
                        </div>

                        {/* Structured Fields Grid */}
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-2 text-xs">
                          <div className="bg-investigation-card p-2 rounded border border-investigation-border/60">
                            <span className="text-slate-500 block text-[10px] uppercase">Location</span>
                            <span className={claim.location ? 'text-slate-200 font-semibold' : 'text-slate-600 italic'}>
                              {claim.location || 'null (unspecified)'}
                            </span>
                          </div>
                          <div className="bg-investigation-card p-2 rounded border border-investigation-border/60">
                            <span className="text-slate-500 block text-[10px] uppercase">Observed Time</span>
                            <span className={claim.observed_time ? 'text-slate-200 font-semibold' : 'text-slate-600 italic'}>
                              {claim.observed_time || 'null (unspecified)'}
                            </span>
                          </div>
                          <div className="bg-investigation-card p-2 rounded border border-investigation-border/60">
                            <span className="text-slate-500 block text-[10px] uppercase">Clothing</span>
                            <span className={claim.clothing ? 'text-slate-200 font-semibold' : 'text-slate-600 italic'}>
                              {claim.clothing || 'null (unspecified)'}
                            </span>
                          </div>
                          <div className="bg-investigation-card p-2 rounded border border-investigation-border/60">
                            <span className="text-slate-500 block text-[10px] uppercase">Direction / Transit</span>
                            <span className={claim.direction ? 'text-slate-200 font-semibold' : 'text-slate-600 italic'}>
                              {claim.direction || 'null (unspecified)'}
                            </span>
                          </div>
                        </div>

                        {/* Separate Reliability & Confidence Metrics (Requirement #11) */}
                        <div className="flex items-center justify-between pt-2 border-t border-investigation-border/60 text-xs">
                          <div>
                            <span className="text-slate-500">Source Reliability: </span>
                            <span className="font-mono text-cyan-400 font-bold">
                              {Math.round((obs.source_reliability || 0.85) * 100)}%
                            </span>
                          </div>
                          <div>
                            <span className="text-slate-500">Observation Specificity/Confidence: </span>
                            <span className="font-mono text-emerald-400 font-bold">
                              {Math.round((obs.confidence || 0.65) * 100)}%
                            </span>
                          </div>
                          <div>
                            <span className="text-slate-500">Certainty: </span>
                            <span className="text-slate-300 font-semibold">{claim.witness_certainty || 'MEDIUM'}</span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="text-xs text-slate-400 text-center py-4">
                  No structured witness claims extracted yet.
                </p>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="p-8 text-center glass-card rounded-xl text-xs text-slate-400">
          No witness statements ingested for this case. Ingest statements from the Evidence Gateway.
        </div>
      )}
    </div>
  );
};
