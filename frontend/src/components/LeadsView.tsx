import React from 'react';
import { 
  Lightbulb, Video, Clock, CheckCircle2, 
  ArrowRight, ShieldCheck, Target, Sparkles
} from 'lucide-react';
import { InvestigativeLead, Case } from '../lib/api';

interface LeadsProps {
  activeCase: Case | null;
  leads: InvestigativeLead[];
}

export const LeadsView: React.FC<LeadsProps> = ({
  activeCase,
  leads
}) => {
  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <div className="glass-panel p-4 rounded-xl flex items-center justify-between">
        <div>
          <h2 className="text-base font-bold text-slate-100 flex items-center gap-2">
            <Lightbulb className="h-5 w-5 text-amber-400" />
            Investigative Leads & Evidence Gap Recommendations ({leads.length})
          </h2>
          <p className="text-xs text-slate-400">
            Targeted recommendations for evidence acquisition at key decision points along candidate corridors.
          </p>
        </div>
        <span className="text-[10px] font-mono px-2.5 py-1 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30 font-semibold">
          DISCRIMINATION VALUE SCORING
        </span>
      </div>

      {leads.length > 0 ? (
        <div className="space-y-4">
          {leads.map((lead) => (
            <div
              key={lead.lead_id}
              className="glass-card p-5 rounded-xl border-l-4 border-l-amber-500 space-y-4"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <h3 className="text-sm font-bold text-slate-100">{lead.title}</h3>
                  <span className="px-2 py-0.5 rounded text-[10px] font-mono font-semibold bg-amber-500/20 text-amber-300 border border-amber-500/30">
                    PRIORITY: {lead.priority}
                  </span>
                </div>
                <div className="text-right">
                  <span className="text-sm font-mono font-bold text-amber-400">
                    Score: {lead.information_value_score}
                  </span>
                  <span className="text-[10px] text-slate-500 block">Information Value</span>
                </div>
              </div>

              <p className="text-xs text-slate-200 leading-relaxed font-semibold">
                {lead.description}
              </p>

              {/* Rationale Box */}
              <div className="p-3 rounded-lg bg-amber-950/20 border border-amber-500/20 text-xs text-amber-200">
                <span className="font-bold block mb-1">Investigative Rationale:</span>
                {lead.rationale}
              </div>

              {/* Target Window & Metadata */}
              <div className="grid grid-cols-2 md:grid-cols-3 gap-3 pt-2 border-t border-investigation-border/40 text-xs">
                <div>
                  <span className="text-slate-500 block text-[10px] uppercase">Target Camera</span>
                  <span className="text-slate-300 font-mono">{lead.target_camera_id || 'Corridor Intersection'}</span>
                </div>
                <div>
                  <span className="text-slate-500 block text-[10px] uppercase">Target Time Window</span>
                  <span className="text-slate-300 font-mono">
                    {lead.target_time_start ? `${new Date(lead.target_time_start).toLocaleTimeString()} - ${new Date(lead.target_time_end!).toLocaleTimeString()}` : 'Immediate'}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block text-[10px] uppercase">Status</span>
                  <span className="text-emerald-400 font-semibold">{lead.status}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="p-8 text-center glass-card rounded-xl text-xs text-slate-400">
          No active investigative leads. All candidate corridors are currently covered or no additional camera intersections were identified along the gaps.
        </div>
      )}
    </div>
  );
};
