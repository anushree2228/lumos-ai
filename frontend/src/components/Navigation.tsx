import React from 'react';
import { 
  Shield, Eye, Video, Map, Clock, GitFork, 
  Users, Network, AlertTriangle, Lightbulb, 
  Bot, FileText, Activity, Layers, PlusCircle, CheckCircle2,
  Zap, Sparkles, Sliders
} from 'lucide-react';
import { Case } from '../lib/api';

interface NavigationProps {
  cases: Case[];
  activeCase: Case | null;
  onSelectCase: (c: Case) => void;
  activeView: string;
  onSelectView: (view: string) => void;
  onOpenCreateCase: () => void;
  isMockMode: boolean;
  onToggleMockMode: () => void;
  onOpenMockSimulation: () => void;
}

export const Navigation: React.FC<NavigationProps> = ({
  cases,
  activeCase,
  onSelectCase,
  activeView,
  onSelectView,
  onOpenCreateCase,
  isMockMode,
  onToggleMockMode,
  onOpenMockSimulation
}) => {
  const navItems = [
    { id: 'overview', label: 'Overview', icon: Eye },
    { id: 'connectors', label: 'Connectors Grid', icon: Zap },
    { id: 'evidence', label: 'Evidence Gateway', icon: Layers },
    { id: 'cctv', label: 'Live CCTV', icon: Video },
    { id: 'map', label: 'Interactive Map', icon: Map },
    { id: 'timeline', label: 'Timeline', icon: Clock },
    { id: 'routes', label: 'Candidate Routes', icon: GitFork },
    { id: 'witnesses', label: 'Witness Statements', icon: Users },
    { id: 'graph', label: 'Evidence Graph', icon: Network },
    { id: 'contradictions', label: 'Contradictions', icon: AlertTriangle },
    { id: 'leads', label: 'Investigative Leads', icon: Lightbulb },
    { id: 'assistant', label: 'AI Assistant', icon: Bot },
    { id: 'benchmarks', label: 'Research Benchmarks', icon: Activity },
    { id: 'reports', label: 'Audit & Reports', icon: FileText },
  ];

  return (
    <header className="bg-investigation-panel border-b border-investigation-border sticky top-0 z-50">
      <div className="max-w-[1720px] mx-auto px-4 py-2.5 flex flex-col md:flex-row items-center justify-between gap-3">
        {/* Brand & Project Identity */}
        <div className="flex items-center space-x-3 w-full md:w-auto justify-between md:justify-start">
          <div className="flex items-center space-x-3">
            <div className={`h-9 w-9 rounded-lg border flex items-center justify-center transition-all ${
              isMockMode 
                ? 'bg-purple-600/20 border-purple-500/40 text-purple-400 shadow-md shadow-purple-500/20'
                : 'bg-blue-600/20 border-blue-500/40 text-blue-400 shadow-md shadow-blue-500/10'
            }`}>
              {isMockMode ? <Sparkles className="h-5 w-5 animate-pulse" /> : <Shield className="h-5 w-5" />}
            </div>
            <div>
              <h1 className="text-sm font-bold tracking-wide uppercase text-slate-100 flex items-center gap-2">
                Missing Person Investigation Agent
                {isMockMode ? (
                  <span className="text-[10px] px-2 py-0.5 rounded bg-purple-500/20 text-purple-300 border border-purple-500/40 font-mono font-semibold">
                    MOCK SIMULATION MODE
                  </span>
                ) : (
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 font-mono font-medium">
                    REAL DATA ONLY
                  </span>
                )}
              </h1>
              <p className="text-[11px] text-slate-400 font-mono">
                {isMockMode 
                  ? 'Interactive Demo Sandbox • Photo Spotting • Zero Setup Needed'
                  : 'Spatiotemporal Fusion • Evidence Provenance • Zero Synthetic Data'
                }
              </p>
            </div>
          </div>
        </div>

        {/* Center: Real vs Mock Mode Toggle Switch */}
        <div className="flex items-center space-x-3 bg-investigation-dark/90 p-1 rounded-xl border border-investigation-border shadow-inner">
          <button
            onClick={() => isMockMode && onToggleMockMode()}
            className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
              !isMockMode
                ? 'bg-emerald-600/20 text-emerald-300 border border-emerald-500/40 shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Shield className="h-3.5 w-3.5 text-emerald-400" />
            <span>Real Data Mode</span>
          </button>

          <button
            onClick={() => !isMockMode && onToggleMockMode()}
            className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
              isMockMode
                ? 'bg-purple-600/30 text-purple-300 border border-purple-500/50 shadow-md shadow-purple-500/20'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5 text-purple-400" />
            <span>Mock Option (Demo)</span>
          </button>
        </div>

        {/* Case Selector & Case Actions */}
        <div className="flex items-center space-x-3 w-full md:w-auto justify-end">
          {isMockMode ? (
            <button
              onClick={onOpenMockSimulation}
              className="flex items-center space-x-1.5 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white text-xs font-bold px-3.5 py-1.5 rounded-lg transition-all shadow-md shadow-purple-500/20 animate-pulse"
            >
              <Sparkles className="h-4 w-4" />
              <span>Simulate Person Spotting</span>
            </button>
          ) : (
            <button
              onClick={onOpenCreateCase}
              className="flex items-center space-x-1.5 bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold px-3 py-1.5 rounded-lg transition-colors shadow-sm"
            >
              <PlusCircle className="h-4 w-4" />
              <span>New Case</span>
            </button>
          )}

          <div className="flex items-center space-x-2 bg-investigation-card px-3 py-1.5 rounded-lg border border-investigation-border">
            <span className="text-xs text-slate-400 font-medium">Case:</span>
            {cases.length > 0 ? (
              <select
                className="bg-transparent text-xs text-slate-200 font-semibold focus:outline-none cursor-pointer max-w-[200px] truncate"
                value={activeCase?.case_id || ''}
                onChange={(e) => {
                  const target = cases.find(c => c.case_id === e.target.value);
                  if (target) onSelectCase(target);
                }}
              >
                {cases.map((c) => (
                  <option key={c.case_id} value={c.case_id} className="bg-investigation-dark text-slate-200">
                    {c.title} ({c.authorization_reference})
                  </option>
                ))}
              </select>
            ) : (
              <span className="text-xs text-amber-400 font-mono">0 Active Cases</span>
            )}
          </div>
        </div>
      </div>

      {/* Main Horizontal Tab Navigation */}
      <div className="max-w-[1720px] mx-auto px-4 flex space-x-1 overflow-x-auto scrollbar-none border-t border-investigation-border/40 py-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeView === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onSelectView(item.id)}
              className={`flex items-center space-x-2 px-3 py-1.5 rounded-md text-xs font-medium transition-all whitespace-nowrap ${
                isActive
                  ? isMockMode
                    ? 'bg-purple-600/20 text-purple-300 border border-purple-500/40 shadow-sm'
                    : 'bg-blue-600/20 text-blue-400 border border-blue-500/40 shadow-sm'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-investigation-card/60'
              }`}
            >
              <Icon className={`h-3.5 w-3.5 ${
                isActive 
                  ? isMockMode ? 'text-purple-400' : 'text-blue-400'
                  : 'text-slate-400'
              }`} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>
    </header>
  );
};
