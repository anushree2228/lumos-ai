import React, { useState } from 'react';
import { 
  Clock, MapPin, Video, Users, HelpCircle, 
  AlertTriangle, Filter, CheckCircle2, FileQuestion
} from 'lucide-react';
import { Observation, Case } from '../lib/api';

interface TimelineProps {
  activeCase: Case | null;
  observations: Observation[];
  onSelectObservation?: (obs: Observation) => void;
}

export const TimelineView: React.FC<TimelineProps> = ({
  activeCase,
  observations,
  onSelectObservation
}) => {
  const [filterType, setFilterType] = useState<string>('ALL');

  const filtered = observations.filter((obs) => {
    if (filterType === 'ALL') return true;
    if (filterType === 'CONFIRMED') return obs.status === 'CONFIRMED' || obs.human_verified;
    if (filterType === 'CCTV') return obs.source_type === 'CCTV';
    if (filterType === 'GPS') return obs.source_type === 'GPS';
    if (filterType === 'WITNESS') return obs.source_type === 'WITNESS';
    return true;
  });

  return (
    <div className="space-y-6 pb-12">
      {/* Header & Filter Pills */}
      <div className="glass-panel p-4 rounded-xl flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-bold text-slate-100 flex items-center gap-2">
            <Clock className="h-5 w-5 text-blue-400" />
            Chronological Evidence Timeline ({filtered.length} Events)
          </h2>
          <p className="text-xs text-slate-400">
            Ordered sequence of multi-source observations with explicit gap exposure.
          </p>
        </div>

        {/* Filter Pills */}
        <div className="flex items-center space-x-1.5 bg-investigation-dark p-1 rounded-lg border border-investigation-border text-xs">
          {['ALL', 'CONFIRMED', 'CCTV', 'GPS', 'WITNESS'].map((f) => (
            <button
              key={f}
              onClick={() => setFilterType(f)}
              className={`px-3 py-1 rounded-md font-medium transition-all ${
                filterType === f
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {f}
            </button>
          ))}
        </div>
      </div>

      {/* Timeline Stream */}
      <div className="glass-card p-6 rounded-xl max-w-4xl mx-auto">
        {filtered.length > 0 ? (
          <div className="relative border-l-2 border-investigation-border/80 ml-4 pl-6 space-y-8">
            {filtered.map((obs, idx) => {
              const isConfirmed = obs.status === 'CONFIRMED' || obs.human_verified;
              const dateStr = new Date(obs.timestamp_start).toLocaleTimeString();

              // Check if there was a gap with preceding observation
              let gapDurationMin = 0;
              if (idx > 0) {
                const prevTime = new Date(filtered[idx - 1].timestamp_start).getTime();
                const currTime = new Date(obs.timestamp_start).getTime();
                const diffMin = (currTime - prevTime) / 60000;
                if (diffMin > 15) {
                  gapDurationMin = Math.round(diffMin);
                }
              }

              return (
                <React.Fragment key={obs.observation_id}>
                  {/* Explicit Gap Block (Requirement #14 & #35) */}
                  {gapDurationMin > 0 && (
                    <div className="my-4 -ml-9 p-3.5 rounded-xl border border-amber-500/40 bg-amber-500/10 backdrop-blur-md flex items-center justify-between text-xs text-amber-300 shadow-inner">
                      <div className="flex items-center space-x-2">
                        <FileQuestion className="h-5 w-5 text-amber-400 animate-pulse" />
                        <div>
                          <span className="font-bold font-mono tracking-wide uppercase block">
                            EVIDENCE GAP • LOCATION UNKNOWN
                          </span>
                          <span className="text-[11px] text-amber-400/80">
                            {gapDurationMin} minutes without authenticated digital fixes. Absence of evidence is not permission to invent movement.
                          </span>
                        </div>
                      </div>
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-amber-500/20 border border-amber-500/40 font-bold">
                        GAP
                      </span>
                    </div>
                  )}

                  {/* Observation Item Node */}
                  <div className="relative group">
                    {/* Node Dot */}
                    <div className={`absolute -left-[31px] top-1.5 h-4 w-4 rounded-full border-2 border-investigation-panel shadow flex items-center justify-center ${
                      isConfirmed ? 'bg-cyan-400 ring-2 ring-cyan-500/40' : 'bg-purple-500 ring-2 ring-purple-500/40'
                    }`} />

                    <div className="p-4 rounded-xl bg-investigation-dark/70 border border-investigation-border hover:border-slate-600 transition-all space-y-2">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-2">
                          <span className="font-mono text-xs font-bold text-slate-200">{dateStr} UTC</span>
                          <span className={`px-2 py-0.5 rounded text-[10px] font-semibold uppercase ${
                            isConfirmed ? 'bg-cyan-500/20 text-cyan-300' : 'bg-purple-500/20 text-purple-300'
                          }`}>
                            {obs.source_type} {obs.status}
                          </span>
                        </div>
                        <span className="text-[10px] font-mono text-slate-400">
                          {obs.observation_id} • EVID: {obs.evidence_id}
                        </span>
                      </div>

                      <p className="text-xs text-slate-200 leading-relaxed">
                        {obs.description}
                      </p>

                      <div className="flex items-center justify-between text-[11px] text-slate-400 pt-2 border-t border-investigation-border/40">
                        <span>Source: {obs.source_id}</span>
                        <span className="font-mono text-emerald-400 font-semibold">
                          Confidence: {Math.round((obs.confidence || 0.8) * 100)}%
                        </span>
                      </div>
                    </div>
                  </div>
                </React.Fragment>
              );
            })}
          </div>
        ) : (
          <p className="text-xs text-slate-400 text-center py-8">
            No chronological observations available for this filter.
          </p>
        )}
      </div>
    </div>
  );
};
