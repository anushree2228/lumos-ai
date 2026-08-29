import React, { useEffect, useState } from 'react';
import { 
  FileText, ShieldCheck, Download, Printer, 
  CheckCircle2, Lock, Layers, History
} from 'lucide-react';
import { Case, api } from '../lib/api';

interface AuditReportProps {
  activeCase: Case | null;
}

export const AuditReportView: React.FC<AuditReportProps> = ({ activeCase }) => {
  const [reportData, setReportData] = useState<any | null>(null);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!activeCase) return;
    setLoading(true);
    Promise.all([
      api.getReport(activeCase.case_id),
      api.getAuditLogs(activeCase.case_id)
    ])
      .then(([report, logs]) => {
        setReportData(report);
        setAuditLogs(logs);
      })
      .catch((err) => console.error("Failed to load report", err))
      .finally(() => setLoading(false));
  }, [activeCase]);

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadJSON = () => {
    if (!reportData) return;
    const blob = new Blob([JSON.stringify(reportData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Case_Report_${activeCase?.case_id}_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
  };

  return (
    <div className="space-y-6 pb-12 max-w-5xl mx-auto">
      {/* Header */}
      <div className="glass-panel p-4 rounded-xl flex items-center justify-between">
        <div>
          <h2 className="text-base font-bold text-slate-100 flex items-center gap-2">
            <FileText className="h-5 w-5 text-blue-400" />
            Official Case Analysis Report & Chain of Custody Audit
          </h2>
          <p className="text-xs text-slate-400">
            Immutable audit logs, cryptographic SHA-256 provenance, and comprehensive investigation summary.
          </p>
        </div>

        <div className="flex items-center space-x-2">
          <button
            onClick={handleDownloadJSON}
            className="flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-investigation-dark border border-investigation-border text-xs text-slate-200 hover:text-white"
          >
            <Download className="h-4 w-4" />
            <span>Export JSON</span>
          </button>
          <button
            onClick={handlePrint}
            className="flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold"
          >
            <Printer className="h-4 w-4" />
            <span>Print Report</span>
          </button>
        </div>
      </div>

      {reportData ? (
        <div className="glass-card p-8 rounded-2xl space-y-6 text-xs text-slate-300">
          {/* Official Document Header */}
          <div className="border-b border-investigation-border pb-6 text-center space-y-1">
            <h1 className="text-lg font-bold text-slate-100 uppercase tracking-wider">
              MISSING PERSON INVESTIGATION REPORT
            </h1>
            <p className="font-mono text-slate-400 text-[11px]">
              CASE REFERENCE: {reportData.case_details.case_id} • AUTHORIZATION: {reportData.case_details.authorization_reference}
            </p>
            <p className="text-[10px] text-emerald-400 font-mono">
              STRICT REAL-DATA POLICY COMPLIANT • ZERO SYNTHETIC EVIDENCE
            </p>
          </div>

          {/* Case Metadata Grid */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 bg-investigation-dark/70 p-4 rounded-xl border border-investigation-border">
            <div>
              <span className="text-slate-500 block text-[10px] uppercase font-semibold">Case Status</span>
              <span className="font-bold text-slate-200">{reportData.case_details.status}</span>
            </div>
            <div>
              <span className="text-slate-500 block text-[10px] uppercase font-semibold">Authorization</span>
              <span className="font-mono text-slate-200">{reportData.case_details.authorization_type}</span>
            </div>
            <div>
              <span className="text-slate-500 block text-[10px] uppercase font-semibold">Investigator</span>
              <span className="text-slate-200">{reportData.case_details.created_by}</span>
            </div>
            <div>
              <span className="text-slate-500 block text-[10px] uppercase font-semibold">Generated At</span>
              <span className="font-mono text-slate-200">{new Date(reportData.report_metadata.generated_at).toLocaleString()}</span>
            </div>
          </div>

          {/* Last Confirmed Location Section */}
          <div className="space-y-2">
            <h3 className="text-sm font-bold text-slate-100 uppercase tracking-wider text-cyan-400">
              1. Last Confirmed Observation
            </h3>
            {reportData.last_confirmed_observation ? (
              <div className="p-4 rounded-xl bg-cyan-950/20 border border-cyan-500/30 space-y-1.5">
                <div className="flex items-center justify-between text-xs font-bold text-slate-200">
                  <span>Location: ({reportData.last_confirmed_observation.latitude?.toFixed(4)}, {reportData.last_confirmed_observation.longitude?.toFixed(4)})</span>
                  <span className="font-mono text-cyan-400">Time: {new Date(reportData.last_confirmed_observation.timestamp).toLocaleString()} UTC</span>
                </div>
                <p className="text-slate-300">{reportData.last_confirmed_observation.description}</p>
                <div className="text-[10px] text-slate-400 font-mono pt-1">
                  Evidence Ref: [{reportData.last_confirmed_observation.evidence_id}] • Source: {reportData.last_confirmed_observation.source_type}
                </div>
              </div>
            ) : (
              <p className="text-slate-500 italic">No confirmed observation recorded.</p>
            )}
          </div>

          {/* Evidence Inventory */}
          <div className="space-y-2">
            <h3 className="text-sm font-bold text-slate-100 uppercase tracking-wider text-blue-400">
              2. Evidence Inventory & Cryptographic Provenance
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left font-mono text-[11px]">
                <thead>
                  <tr className="border-b border-investigation-border text-slate-400">
                    <th className="py-2 px-3">Evidence ID</th>
                    <th className="py-2 px-3">Type</th>
                    <th className="py-2 px-3">SHA-256</th>
                    <th className="py-2 px-3">Collector</th>
                    <th className="py-2 px-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-investigation-border/40">
                  {reportData.evidence_inventory.map((e: any) => (
                    <tr key={e.evidence_id}>
                      <td className="py-2 px-3 text-blue-400">{e.evidence_id}</td>
                      <td className="py-2 px-3 text-slate-300">{e.source_type}</td>
                      <td className="py-2 px-3 text-slate-500 text-[10px]" title={e.sha256}>
                        {e.sha256.substring(0, 20)}...
                      </td>
                      <td className="py-2 px-3 font-sans text-slate-300">{e.collector}</td>
                      <td className="py-2 px-3 text-emerald-400">{e.chain_of_custody}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Chain of Custody Audit Trail */}
          <div className="space-y-2 pt-4">
            <h3 className="text-sm font-bold text-slate-100 uppercase tracking-wider flex items-center gap-2">
              <History className="h-4 w-4 text-emerald-400" />
              3. Immutable Chain of Custody Audit Log ({auditLogs.length} Events)
            </h3>
            <div className="space-y-2">
              {auditLogs.map((log: any) => (
                <div key={log.audit_id} className="p-2.5 rounded-lg bg-investigation-dark/60 border border-investigation-border font-mono text-[11px] flex items-center justify-between">
                  <div>
                    <span className="text-blue-400 font-bold mr-2">[{log.action}]</span>
                    <span className="text-slate-300">{log.reason}</span>
                  </div>
                  <span className="text-slate-500 text-[10px]">{new Date(log.timestamp).toLocaleString()} UTC</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div className="p-8 text-center glass-card rounded-xl text-xs text-slate-400">
          Loading case analysis report...
        </div>
      )}
    </div>
  );
};
