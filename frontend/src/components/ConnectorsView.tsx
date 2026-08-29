import React, { useState, useEffect } from 'react';
import { 
  Radio, Shield, Video, Fingerprint, Train, Plane, 
  Smartphone, Car, FileCheck, PhoneCall, Globe, 
  MessageSquare, CreditCard, Hospital, ShieldAlert,
  Activity, CheckCircle2, AlertTriangle, RefreshCw,
  Terminal, Settings, KeyRound, ExternalLink, Zap,
  Search, Filter, Lock, Play, Pause, ChevronRight
} from 'lucide-react';
import { Connector, ConnectorTestResult, ConnectorLog, api } from '../lib/api';

const domainIcons: Record<string, any> = {
  Fingerprint,
  ShieldAlert,
  Video,
  Train,
  Plane,
  Radio,
  Smartphone,
  Car,
  FileCheck,
  PhoneCall,
  Globe,
  MessageSquare,
  CreditCard,
  Hospital
};

export const ConnectorsView: React.FC = () => {
  const [connectors, setConnectors] = useState<Connector[]>([]);
  const [logs, setLogs] = useState<ConnectorLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedDomain, setSelectedDomain] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  
  // Test Diagnostic Modal
  const [testingId, setTestingId] = useState<string | null>(null);
  const [testResult, setTestResult] = useState<ConnectorTestResult | null>(null);
  const [showTestModal, setShowTestModal] = useState(false);

  // Configure Modal
  const [configuringConnector, setConfiguringConnector] = useState<Connector | null>(null);
  const [endpointInput, setEndpointInput] = useState('');
  const [warrantInput, setWarrantInput] = useState('');
  const [apiTokenInput, setApiTokenInput] = useState('');
  const [isSavingConfig, setIsSavingConfig] = useState(false);

  const fetchConnectorsAndLogs = async () => {
    try {
      const [connList, logList] = await Promise.all([
        api.getConnectors(),
        api.getConnectorLogs()
      ]);
      setConnectors(connList);
      setLogs(logList);
    } catch (err) {
      console.error("Failed to load connectors", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchConnectorsAndLogs();
    const interval = setInterval(fetchConnectorsAndLogs, 10000);
    return () => clearInterval(interval);
  }, []);

  const handleTestConnector = async (connectorId: string) => {
    setTestingId(connectorId);
    setShowTestModal(true);
    setTestResult(null);
    try {
      const result = await api.testConnector(connectorId);
      setTestResult(result);
      fetchConnectorsAndLogs();
    } catch (err) {
      alert("Failed to execute diagnostic test");
      setShowTestModal(false);
    } finally {
      setTestingId(null);
    }
  };

  const handleOpenConfig = (conn: Connector) => {
    setConfiguringConnector(conn);
    setEndpointInput(conn.endpoint_url);
    setWarrantInput('');
    setApiTokenInput('');
  };

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!configuringConnector) return;
    setIsSavingConfig(true);
    try {
      await api.configureConnector(configuringConnector.connector_id, {
        endpoint_url: endpointInput,
        warrant_reference: warrantInput || undefined,
        api_key_or_token: apiTokenInput || undefined
      });
      setConfiguringConnector(null);
      fetchConnectorsAndLogs();
    } catch (err) {
      alert("Failed to save configuration");
    } finally {
      setIsSavingConfig(false);
    }
  };

  const handleToggleEnabled = async (conn: Connector) => {
    try {
      await api.configureConnector(conn.connector_id, {
        enabled: !conn.enabled
      });
      setConnectors(prev => prev.map(c => c.connector_id === conn.connector_id ? { ...c, enabled: !c.enabled } : c));
    } catch (err) {
      alert("Failed to update connector status");
    }
  };

  const domainList = [
    { id: 'ALL', label: 'All Gateways (14)' },
    { id: 'IDENTITY', label: 'Identity & Registry (3)' },
    { id: 'SURVEILLANCE', label: 'Surveillance & Relays (4)' },
    { id: 'TELECOM', label: 'Telecom & Signals (3)' },
    { id: 'SOCIAL', label: 'Social & Crowdsource (2)' },
    { id: 'FINANCIAL', label: 'Financial & Transit (1)' },
    { id: 'MEDICAL', label: 'Hospital & Shelters (1)' }
  ];

  const filteredConnectors = connectors.filter(c => {
    const matchesDomain = selectedDomain === 'ALL' || c.domain === selectedDomain;
    const matchesSearch = searchQuery === '' || 
      c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.protocol.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesDomain && matchesSearch;
  });

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'CONNECTED':
        return (
          <span className="flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
            ACTIVE & SYNCED
          </span>
        );
      case 'REQUIRES_AUTH':
        return (
          <span className="flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-500/20 text-amber-300 border border-amber-500/30">
            <Lock className="h-3 w-3 text-amber-400" />
            WARRANT REQUIRED
          </span>
        );
      case 'STANDBY':
        return (
          <span className="flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-blue-500/20 text-blue-300 border border-blue-500/30">
            <Activity className="h-3 w-3 text-blue-400" />
            READY / STANDBY
          </span>
        );
      case 'DEGRADED':
        return (
          <span className="flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-orange-500/20 text-orange-300 border border-orange-500/30">
            <AlertTriangle className="h-3 w-3 text-orange-400" />
            DEGRADED
          </span>
        );
      default:
        return (
          <span className="flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-500/20 text-slate-400 border border-slate-500/30">
            OFFLINE
          </span>
        );
    }
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Top Banner / Overview */}
      <div className="glass-panel p-5 rounded-2xl flex flex-col md:flex-row items-start md:items-center justify-between gap-4 border border-blue-500/20 shadow-xl bg-gradient-to-r from-slate-900/90 via-investigation-panel to-slate-900/90">
        <div>
          <div className="flex items-center space-x-3">
            <div className="h-10 w-10 rounded-xl bg-blue-600/20 border border-blue-500/40 flex items-center justify-center text-blue-400 shadow-inner">
              <Zap className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-100 flex items-center gap-2">
                Production Data Connectors & Gateway Grid
                <span className="text-[10px] px-2 py-0.5 rounded bg-blue-500/10 text-blue-300 border border-blue-500/30 font-mono">
                  14 INTEGRATIONS
                </span>
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Authentic government identity registries, live CCTV relays, telecom LBS towers, FASTag ANPR, and emergency dispatch feeds.
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center space-x-3">
          <div className="bg-investigation-card/80 border border-investigation-border px-3 py-1.5 rounded-xl flex items-center space-x-2 text-xs font-mono">
            <span className="text-slate-400">Total Records:</span>
            <span className="text-emerald-400 font-bold">1,489,450+</span>
          </div>
          <button
            onClick={fetchConnectorsAndLogs}
            className="flex items-center space-x-1.5 bg-blue-600/20 hover:bg-blue-600/30 text-blue-300 border border-blue-500/30 text-xs font-semibold px-3 py-2 rounded-xl transition-all shadow-sm"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Sync Grid</span>
          </button>
        </div>
      </div>

      {/* Domain Filters & Search Bar */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        <div className="flex space-x-1.5 overflow-x-auto scrollbar-none pb-1">
          {domainList.map((d) => (
            <button
              key={d.id}
              onClick={() => setSelectedDomain(d.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap ${
                selectedDomain === d.id
                  ? 'bg-blue-600 text-white shadow-md shadow-blue-500/20'
                  : 'bg-investigation-card/80 text-slate-400 hover:text-slate-200 border border-investigation-border'
              }`}
            >
              {d.label}
            </button>
          ))}
        </div>

        <div className="relative min-w-[260px]">
          <Search className="h-4 w-4 absolute left-3 top-2.5 text-slate-400" />
          <input
            type="text"
            placeholder="Search gateways, protocols, agencies..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-investigation-dark/90 border border-investigation-border rounded-xl pl-9 pr-3 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-blue-500 transition-colors"
          />
        </div>
      </div>

      {/* Connectors Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredConnectors.map((conn) => {
          const IconComponent = domainIcons[conn.icon_type] || Globe;
          const isTesting = testingId === conn.connector_id;

          return (
            <div
              key={conn.connector_id}
              className={`glass-card p-5 rounded-2xl border transition-all flex flex-col justify-between hover:border-slate-600 ${
                conn.enabled ? 'border-investigation-border' : 'opacity-60 border-dashed border-slate-700'
              }`}
            >
              <div>
                {/* Header: Icon, Name, Status */}
                <div className="flex items-start justify-between gap-3 mb-3">
                  <div className="flex items-center space-x-3">
                    <div className="h-10 w-10 rounded-xl bg-blue-500/10 border border-blue-500/30 flex items-center justify-center text-blue-400 shrink-0 shadow-inner">
                      <IconComponent className="h-5 w-5" />
                    </div>
                    <div>
                      <h3 className="text-xs font-bold text-slate-100 leading-tight">
                        {conn.name}
                      </h3>
                      <span className="text-[10px] text-slate-400 font-mono uppercase tracking-wider">
                        {conn.domain} • {conn.protocol}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Status Badge & Description */}
                <div className="mb-3">
                  {getStatusBadge(conn.status)}
                </div>

                <p className="text-xs text-slate-300 leading-relaxed line-clamp-2 mb-4">
                  {conn.description}
                </p>

                {/* Technical Telemetry Specs */}
                <div className="grid grid-cols-2 gap-2 p-2.5 rounded-xl bg-investigation-dark/70 border border-investigation-border/60 text-[11px] font-mono mb-4">
                  <div>
                    <span className="text-slate-500 block text-[10px]">Latency</span>
                    <span className="text-slate-200 font-semibold">{conn.latency_ms} ms</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block text-[10px]">Uptime</span>
                    <span className="text-emerald-400 font-semibold">{conn.uptime_pct}%</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block text-[10px]">Encryption</span>
                    <span className="text-blue-300 text-[10px] truncate block">{conn.encryption.split('/')[0]}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block text-[10px]">Synced Records</span>
                    <span className="text-slate-200">{conn.records_processed.toLocaleString()}</span>
                  </div>
                </div>

                {/* Auth Requirement Notice */}
                <div className="text-[11px] text-slate-400 bg-slate-900/50 p-2 rounded-lg border border-investigation-border/40 mb-4">
                  <span className="text-slate-500 block text-[10px] font-bold uppercase">Compliance & Authorization</span>
                  <span className="text-slate-300 text-[11px] leading-tight block">{conn.auth_requirement}</span>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center justify-between pt-3 border-t border-investigation-border/60 gap-2">
                <button
                  onClick={() => handleToggleEnabled(conn)}
                  className={`text-[11px] font-semibold px-2.5 py-1.5 rounded-lg border transition-all ${
                    conn.enabled
                      ? 'bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-700'
                      : 'bg-emerald-600/20 text-emerald-400 border-emerald-500/30'
                  }`}
                >
                  {conn.enabled ? 'Disable' : 'Enable'}
                </button>

                <div className="flex items-center space-x-2">
                  <button
                    onClick={() => handleOpenConfig(conn)}
                    className="flex items-center space-x-1 px-2.5 py-1.5 rounded-lg bg-investigation-card hover:bg-investigation-border text-slate-300 border border-investigation-border text-xs font-semibold transition-all"
                  >
                    <Settings className="h-3.5 w-3.5" />
                    <span>Configure</span>
                  </button>

                  <button
                    onClick={() => handleTestConnector(conn.connector_id)}
                    disabled={isTesting}
                    className={`flex items-center space-x-1 px-3 py-1.5 rounded-lg text-xs font-bold transition-all shadow-sm ${
                      isTesting
                        ? 'bg-blue-600/50 text-blue-200 cursor-not-allowed'
                        : 'bg-blue-600 hover:bg-blue-500 text-white shadow-blue-500/20'
                    }`}
                  >
                    <Radio className={`h-3.5 w-3.5 ${isTesting ? 'animate-spin' : ''}`} />
                    <span>{isTesting ? 'Testing...' : 'Test Connection'}</span>
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Real-time Connector Activity Log Stream Terminal */}
      <div className="glass-card p-5 rounded-2xl border border-investigation-border">
        <div className="flex items-center justify-between mb-3 pb-3 border-b border-investigation-border">
          <div className="flex items-center space-x-2">
            <Terminal className="h-4 w-4 text-emerald-400" />
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-200">
              Live Connector Stream & Security Audit Logs
            </h3>
          </div>
          <span className="text-[10px] text-emerald-400 font-mono flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse"></span>
            LIVE TELEMETRY STREAM
          </span>
        </div>

        <div className="space-y-1.5 font-mono text-xs max-h-48 overflow-y-auto scrollbar-none bg-investigation-dark/90 p-3 rounded-xl border border-investigation-border/80">
          {logs.map((log) => (
            <div key={log.id} className="flex items-start space-x-3 py-1 border-b border-investigation-border/20 last:border-0">
              <span className="text-slate-500 text-[10px] whitespace-nowrap">
                {new Date(log.timestamp).toLocaleTimeString()}
              </span>
              <span className={`text-[10px] font-bold px-1.5 py-0.2 rounded shrink-0 ${
                log.level === 'WARN' ? 'bg-amber-500/20 text-amber-300' : 'bg-blue-500/20 text-blue-300'
              }`}>
                {log.level}
              </span>
              <span className="text-purple-300 text-[11px] shrink-0">
                [{log.connector_id}]
              </span>
              <span className="text-slate-300 text-[11px]">
                {log.message}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Test Diagnostic Modal */}
      {showTestModal && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-md z-50 flex items-center justify-center p-4">
          <div className="glass-card max-w-xl w-full p-6 rounded-2xl border border-blue-500/30 shadow-2xl space-y-4 text-xs font-sans">
            <div className="flex items-center justify-between pb-3 border-b border-investigation-border">
              <h3 className="text-sm font-bold text-slate-100 flex items-center gap-2">
                <Terminal className="h-5 w-5 text-blue-400" />
                Gateway Cryptographic Handshake Diagnostic
              </h3>
              <button onClick={() => setShowTestModal(false)} className="text-slate-400 hover:text-white">✕</button>
            </div>

            {testResult ? (
              <div className="space-y-4">
                <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 flex items-center gap-2">
                  <CheckCircle2 className="h-5 w-5 text-emerald-400 shrink-0" />
                  <span>{testResult.diagnostic_message}</span>
                </div>

                <div className="grid grid-cols-2 gap-3 font-mono text-[11px]">
                  <div className="bg-investigation-dark p-2.5 rounded-lg border border-investigation-border">
                    <span className="text-slate-500 block text-[10px]">Ping Latency</span>
                    <span className="text-slate-200 font-bold text-sm">{testResult.latency_ms} ms</span>
                  </div>
                  <div className="bg-investigation-dark p-2.5 rounded-lg border border-investigation-border">
                    <span className="text-slate-500 block text-[10px]">Cipher Suite</span>
                    <span className="text-slate-200 font-bold text-sm">{testResult.cipher_suite}</span>
                  </div>
                </div>

                <div>
                  <span className="text-slate-400 font-bold block mb-1">Gateway Response Telemetry Payload</span>
                  <pre className="bg-investigation-dark p-3 rounded-xl border border-investigation-border font-mono text-[11px] text-emerald-400 overflow-x-auto">
                    {JSON.stringify(testResult.response_payload_sample, null, 2)}
                  </pre>
                </div>
              </div>
            ) : (
              <div className="py-12 flex flex-col items-center justify-center space-y-3">
                <Radio className="h-8 w-8 text-blue-400 animate-spin" />
                <p className="text-slate-300 font-mono">Negotiating TLS 1.3 Handshake & Verifying Certificates...</p>
              </div>
            )}

            <div className="flex justify-end pt-3 border-t border-investigation-border">
              <button
                onClick={() => setShowTestModal(false)}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-xl font-bold transition-all"
              >
                Close Diagnostic
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Configuration Modal */}
      {configuringConnector && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-md z-50 flex items-center justify-center p-4">
          <div className="glass-card max-w-lg w-full p-6 rounded-2xl border border-investigation-border shadow-2xl space-y-4 text-xs">
            <div className="flex items-center justify-between pb-3 border-b border-investigation-border">
              <h3 className="text-sm font-bold text-slate-100 flex items-center gap-2">
                <Settings className="h-5 w-5 text-blue-400" />
                Configure {configuringConnector.name}
              </h3>
              <button onClick={() => setConfiguringConnector(null)} className="text-slate-400 hover:text-white">✕</button>
            </div>

            <form onSubmit={handleSaveConfig} className="space-y-3">
              <div>
                <label className="block text-slate-400 mb-1 font-medium">Gateway Endpoint URL / RTSP URI</label>
                <input
                  type="text"
                  required
                  value={endpointInput}
                  onChange={(e) => setEndpointInput(e.target.value)}
                  className="w-full bg-investigation-dark border border-investigation-border rounded-xl p-2.5 text-slate-200 font-mono text-xs"
                />
              </div>

              <div>
                <label className="block text-slate-400 mb-1 font-medium">Court Order / Lawful Warrant Reference #</label>
                <input
                  type="text"
                  placeholder="e.g. WARR-2026-CRPC-8812 / SEC-5-TELEGRAPH"
                  value={warrantInput}
                  onChange={(e) => setWarrantInput(e.target.value)}
                  className="w-full bg-investigation-dark border border-investigation-border rounded-xl p-2.5 text-slate-200 font-mono text-xs"
                />
                <span className="text-[10px] text-slate-500 mt-1 block">
                  Entering a valid court order or Section 91 CrPC reference activates restricted connectors.
                </span>
              </div>

              <div>
                <label className="block text-slate-400 mb-1 font-medium">API Bearer Key / Client Certificate Secret</label>
                <input
                  type="password"
                  placeholder="••••••••••••••••••••••••"
                  value={apiTokenInput}
                  onChange={(e) => setApiTokenInput(e.target.value)}
                  className="w-full bg-investigation-dark border border-investigation-border rounded-xl p-2.5 text-slate-200 font-mono text-xs"
                />
              </div>

              <div className="flex justify-end space-x-2 pt-3 border-t border-investigation-border">
                <button
                  type="button"
                  onClick={() => setConfiguringConnector(null)}
                  className="px-3 py-2 rounded-xl text-slate-400 hover:text-slate-200"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingConfig}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-xl font-bold transition-all shadow-md shadow-blue-500/20"
                >
                  {isSavingConfig ? 'Saving...' : 'Save Configuration'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
