import React, { useState } from 'react';
import { 
  Upload, Layers, ShieldCheck, FileCheck, Video, 
  MapPin, Mic, FileText, AlertCircle, CheckCircle2, Lock
} from 'lucide-react';
import { Case, Evidence, api } from '../lib/api';

interface EvidenceGatewayProps {
  activeCase: Case | null;
  evidenceList: Evidence[];
  onEvidenceUploaded: () => void;
}

export const EvidenceGatewayView: React.FC<EvidenceGatewayProps> = ({
  activeCase,
  evidenceList,
  onEvidenceUploaded
}) => {
  const [activeTab, setActiveTab] = useState<'upload' | 'witness' | 'inventory'>('upload');
  
  // Generic Upload Form State
  const [sourceType, setSourceType] = useState('VIDEO');
  const [sourceName, setSourceName] = useState('');
  const [sourceUri, setSourceUri] = useState('');
  const [acquisitionMethod, setAcquisitionMethod] = useState('LEGAL_CCTV_EXPORT');
  const [originalTimestamp, setOriginalTimestamp] = useState(new Date().toISOString().slice(0, 16));
  const [collector, setCollector] = useState('Lead Investigator');
  const [authRef, setAuthRef] = useState(activeCase?.authorization_reference || '');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  
  // Witness Form State
  const [witnessName, setWitnessName] = useState('');
  const [contactRef, setContactRef] = useState('');
  const [relationship, setRelationship] = useState('Bystander');
  const [witnessStatement, setWitnessStatement] = useState('');
  const [witnessTimestamp, setWitnessTimestamp] = useState(new Date().toISOString().slice(0, 16));

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  if (!activeCase) {
    return (
      <div className="glass-panel p-8 rounded-xl text-center">
        <AlertCircle className="h-8 w-8 text-amber-400 mx-auto mb-2" />
        <h3 className="text-base font-bold text-slate-100">No active case selected</h3>
        <p className="text-xs text-slate-400">Please select or create an investigation case before ingesting evidence.</p>
      </div>
    );
  }

  const handleGenericUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile) {
      setStatusMessage({ type: 'error', text: 'Please select a real evidence file.' });
      return;
    }

    setIsSubmitting(true);
    setStatusMessage(null);

    try {
      const formData = new FormData();
      formData.append('source_type', sourceType);
      formData.append('source_name', sourceName || `${sourceType} Source`);
      formData.append('source_uri_or_device_id', sourceUri || 'DEVICE-01');
      formData.append('acquisition_method', acquisitionMethod);
      formData.append('original_timestamp', new Date(originalTimestamp).toISOString());
      formData.append('collector', collector);
      formData.append('authorization_reference', authRef || activeCase.authorization_reference);
      formData.append('file', selectedFile);

      const res = await api.uploadEvidence(activeCase.case_id, formData);
      setStatusMessage({
        type: 'success',
        text: `Evidence [${res.evidence_id}] verified with SHA-256: ${res.sha256}`
      });
      setSelectedFile(null);
      onEvidenceUploaded();
    } catch (err: any) {
      setStatusMessage({ type: 'error', text: err.message || 'Evidence upload failed' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleWitnessSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!witnessName || !witnessStatement) {
      setStatusMessage({ type: 'error', text: 'Witness name and statement text are required.' });
      return;
    }

    setIsSubmitting(true);
    setStatusMessage(null);

    try {
      const res = await api.ingestWitness(activeCase.case_id, {
        witness_name: witnessName,
        contact_reference: contactRef,
        relationship: relationship,
        interview_timestamp: new Date(witnessTimestamp).toISOString(),
        interviewer: collector,
        authorization_reference: authRef || activeCase.authorization_reference,
        statement_text: witnessStatement
      });

      setStatusMessage({
        type: 'success',
        text: `Witness statement ingested. ${res.claims_extracted} structured claims extracted with null preservation.`
      });
      setWitnessStatement('');
      setWitnessName('');
      onEvidenceUploaded();
    } catch (err: any) {
      setStatusMessage({ type: 'error', text: err.message || 'Witness ingestion failed' });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Top Tabs */}
      <div className="flex border-b border-investigation-border space-x-4">
        <button
          onClick={() => setActiveTab('upload')}
          className={`pb-3 text-xs font-bold transition-colors flex items-center gap-2 ${
            activeTab === 'upload'
              ? 'text-blue-400 border-b-2 border-blue-500'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Upload className="h-4 w-4" />
          <span>Upload Real Evidence (CCTV / GPS / Files)</span>
        </button>
        <button
          onClick={() => setActiveTab('witness')}
          className={`pb-3 text-xs font-bold transition-colors flex items-center gap-2 ${
            activeTab === 'witness'
              ? 'text-blue-400 border-b-2 border-blue-500'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Mic className="h-4 w-4" />
          <span>Ingest Witness Statement</span>
        </button>
        <button
          onClick={() => setActiveTab('inventory')}
          className={`pb-3 text-xs font-bold transition-colors flex items-center gap-2 ${
            activeTab === 'inventory'
              ? 'text-blue-400 border-b-2 border-blue-500'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Layers className="h-4 w-4" />
          <span>Evidence Inventory ({evidenceList.length})</span>
        </button>
      </div>

      {statusMessage && (
        <div
          className={`p-3 rounded-lg text-xs font-medium flex items-center gap-2 ${
            statusMessage.type === 'success'
              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
              : 'bg-red-500/20 text-red-300 border border-red-500/30'
          }`}
        >
          {statusMessage.type === 'success' ? (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0 text-red-400" />
          )}
          <span>{statusMessage.text}</span>
        </div>
      )}

      {/* Tab 1: File Upload */}
      {activeTab === 'upload' && (
        <div className="glass-card p-6 rounded-xl max-w-3xl mx-auto">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-bold text-slate-100 flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-blue-400" />
              Ingest Authentic Digital Evidence
            </h3>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-blue-500/10 text-blue-400 border border-blue-500/30">
              MANDATORY PROVENANCE
            </span>
          </div>

          <form onSubmit={handleGenericUpload} className="space-y-4 text-xs">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-slate-400 mb-1 font-medium">Source Type</label>
                <select
                  value={sourceType}
                  onChange={(e) => setSourceType(e.target.value)}
                  className="w-full bg-investigation-dark border border-investigation-border rounded-lg px-3 py-2 text-slate-200 focus:outline-none focus:border-blue-500"
                >
                  <option value="VIDEO">CCTV / Video Footage (.mp4, .mkv)</option>
                  <option value="GPS">GPS Log (.gpx, .kml, .geojson, Google Timeline JSON)</option>
                  <option value="IMAGE">Authentic Photograph / Stills (.jpg, .png)</option>
                  <option value="AUDIO">Interview Audio Recording (.mp3, .wav)</option>
                  <option value="DOCUMENT">Authorized Record (.pdf, .csv, .json)</option>
                </select>
              </div>

              <div>
                <label className="block text-slate-400 mb-1 font-medium">Source Device / Camera Identifier</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Axis CAM-04 or Pixel 8 GPS Logger"
                  value={sourceUri}
                  onChange={(e) => setSourceUri(e.target.value)}
                  className="w-full bg-investigation-dark border border-investigation-border rounded-lg px-3 py-2 text-slate-200 focus:outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-slate-400 mb-1 font-medium">Source Description / Location Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Central Bus Terminal East Gate"
                  value={sourceName}
                  onChange={(e) => setSourceName(e.target.value)}
                  className="w-full bg-investigation-dark border border-investigation-border rounded-lg px-3 py-2 text-slate-200 focus:outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-slate-400 mb-1 font-medium">Acquisition Method</label>
                <select
                  value={acquisitionMethod}
                  onChange={(e) => setAcquisitionMethod(e.target.value)}
                  className="w-full bg-investigation-dark border border-investigation-border rounded-lg px-3 py-2 text-slate-200 focus:outline-none focus:border-blue-500"
                >
                  <option value="LEGAL_CCTV_EXPORT">Legal CCTV Extraction / Export</option>
                  <option value="CONSENTED_DEVICE_EXTRACTION">Consented Device Location Export</option>
                  <option value="VOLUNTARY_WITNESS_SUBMISSION">Voluntary Witness Submission</option>
                  <option value="OFFICIAL_RECORD_REQUEST">Official Agency Record Request</option>
                </select>
              </div>

              <div>
                <label className="block text-slate-400 mb-1 font-medium">Original Timestamp (UTC/Local)</label>
                <input
                  type="datetime-local"
                  required
                  value={originalTimestamp}
                  onChange={(e) => setOriginalTimestamp(e.target.value)}
                  className="w-full bg-investigation-dark border border-investigation-border rounded-lg px-3 py-2 text-slate-200 focus:outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-slate-400 mb-1 font-medium">Evidence Collector / Officer</label>
                <input
                  type="text"
                  required
                  value={collector}
                  onChange={(e) => setCollector(e.target.value)}
                  className="w-full bg-investigation-dark border border-investigation-border rounded-lg px-3 py-2 text-slate-200 focus:outline-none focus:border-blue-500"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-slate-400 mb-1 font-medium">Authorization Reference (Court Order / Warrant)</label>
                <input
                  type="text"
                  required
                  value={authRef}
                  onChange={(e) => setAuthRef(e.target.value)}
                  className="w-full bg-investigation-dark border border-investigation-border rounded-lg px-3 py-2 text-slate-200 focus:outline-none focus:border-blue-500"
                />
              </div>
            </div>

            {/* File Dropzone */}
            <div className="border-2 border-dashed border-investigation-border hover:border-blue-500/60 rounded-xl p-6 text-center transition-colors bg-investigation-dark/40">
              <input
                type="file"
                id="file-upload"
                className="hidden"
                onChange={(e) => setSelectedFile(e.target.files ? e.target.files[0] : null)}
              />
              <label htmlFor="file-upload" className="cursor-pointer block">
                <Upload className="h-8 w-8 text-blue-400 mx-auto mb-2" />
                <span className="text-xs font-semibold text-slate-200 block">
                  {selectedFile ? selectedFile.name : 'Click to browse authentic file'}
                </span>
                <span className="text-[11px] text-slate-500 mt-1 block">
                  {selectedFile ? `${(selectedFile.size / 1024 / 1024).toFixed(2)} MB` : 'Original files are stored immutably with SHA-256 checksums'}
                </span>
              </label>
            </div>

            <button
              type="submit"
              disabled={isSubmitting || !selectedFile}
              className={`w-full py-2.5 rounded-lg text-xs font-bold text-white transition-all shadow ${
                isSubmitting || !selectedFile
                  ? 'bg-blue-600/40 cursor-not-allowed text-slate-300'
                  : 'bg-blue-600 hover:bg-blue-500 shadow-blue-500/20'
              }`}
            >
              {isSubmitting ? 'Computing SHA-256 and Validating...' : 'Validate Provenance & Ingest Evidence'}
            </button>
          </form>
        </div>
      )}

      {/* Tab 2: Witness Statement */}
      {activeTab === 'witness' && (
        <div className="glass-card p-6 rounded-xl max-w-3xl mx-auto">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-bold text-slate-100 flex items-center gap-2">
              <Mic className="h-4 w-4 text-emerald-400" />
              Ingest Witness Statement
            </h3>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
              SPAN GROUNDING NLP
            </span>
          </div>

          <form onSubmit={handleWitnessSubmit} className="space-y-4 text-xs">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-slate-400 mb-1 font-medium">Witness Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Marcus Vance"
                  value={witnessName}
                  onChange={(e) => setWitnessName(e.target.value)}
                  className="w-full bg-investigation-dark border border-investigation-border rounded-lg px-3 py-2 text-slate-200 focus:outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-slate-400 mb-1 font-medium">Relationship / Role</label>
                <input
                  type="text"
                  placeholder="e.g. Shopkeeper / Colleague / Passerby"
                  value={relationship}
                  onChange={(e) => setRelationship(e.target.value)}
                  className="w-full bg-investigation-dark border border-investigation-border rounded-lg px-3 py-2 text-slate-200 focus:outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-slate-400 mb-1 font-medium">Interview Timestamp</label>
                <input
                  type="datetime-local"
                  required
                  value={witnessTimestamp}
                  onChange={(e) => setWitnessTimestamp(e.target.value)}
                  className="w-full bg-investigation-dark border border-investigation-border rounded-lg px-3 py-2 text-slate-200 focus:outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-slate-400 mb-1 font-medium">Contact Reference</label>
                <input
                  type="text"
                  placeholder="e.g. Phone or Verified ID"
                  value={contactRef}
                  onChange={(e) => setContactRef(e.target.value)}
                  className="w-full bg-investigation-dark border border-investigation-border rounded-lg px-3 py-2 text-slate-200 focus:outline-none focus:border-blue-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-slate-400 mb-1 font-medium">Raw Statement Text (Exact Transcript)</label>
              <textarea
                rows={4}
                required
                placeholder="Enter exact verbatim statement (e.g. 'I think I saw him near the bus stand sometime after 4 PM wearing a dark jacket...')"
                value={witnessStatement}
                onChange={(e) => setWitnessStatement(e.target.value)}
                className="w-full bg-investigation-dark border border-investigation-border rounded-lg p-3 text-slate-200 focus:outline-none focus:border-blue-500"
              />
              <p className="text-[11px] text-slate-500 mt-1">
                The NLP engine extracts locations, timestamps, clothing, and activities while strictly preserving original quote spans.
              </p>
            </div>

            <button
              type="submit"
              disabled={isSubmitting || !witnessStatement}
              className={`w-full py-2.5 rounded-lg text-xs font-bold text-white transition-all shadow ${
                isSubmitting || !witnessStatement
                  ? 'bg-emerald-600/40 cursor-not-allowed text-slate-300'
                  : 'bg-emerald-600 hover:bg-emerald-500 shadow-emerald-500/20'
              }`}
            >
              {isSubmitting ? 'Extracting Claims & Computing Reliability...' : 'Ingest Witness Statement'}
            </button>
          </form>
        </div>
      )}

      {/* Tab 3: Inventory */}
      {activeTab === 'inventory' && (
        <div className="glass-card p-6 rounded-xl">
          <h3 className="text-sm font-bold text-slate-100 mb-4 flex items-center gap-2">
            <Layers className="h-4 w-4 text-blue-400" />
            Authenticated Evidence Chain ({evidenceList.length})
          </h3>

          {evidenceList.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-investigation-border text-slate-400 font-mono uppercase text-[10px]">
                    <th className="py-2.5 px-3">Evidence ID</th>
                    <th className="py-2.5 px-3">Type</th>
                    <th className="py-2.5 px-3">Source Name</th>
                    <th className="py-2.5 px-3">Original Time</th>
                    <th className="py-2.5 px-3">SHA-256 Hash</th>
                    <th className="py-2.5 px-3">Collector</th>
                    <th className="py-2.5 px-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-investigation-border/40">
                  {evidenceList.map((item) => (
                    <tr key={item.evidence_id} className="hover:bg-investigation-dark/40 font-mono">
                      <td className="py-2.5 px-3 font-semibold text-blue-400">{item.evidence_id}</td>
                      <td className="py-2.5 px-3 text-slate-300">{item.source_type}</td>
                      <td className="py-2.5 px-3 text-slate-200 font-sans">{item.source_name}</td>
                      <td className="py-2.5 px-3 text-slate-400">{new Date(item.original_timestamp).toLocaleString()}</td>
                      <td className="py-2.5 px-3 text-slate-400 text-[10px]" title={item.content_hash_sha256}>
                        {item.content_hash_sha256.substring(0, 16)}...
                      </td>
                      <td className="py-2.5 px-3 text-slate-300 font-sans">{item.collector}</td>
                      <td className="py-2.5 px-3">
                        <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-400 text-[10px] font-semibold">
                          {item.chain_of_custody_status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-xs text-slate-400 text-center py-8">
              No evidence files have been ingested for this case yet.
            </p>
          )}
        </div>
      )}
    </div>
  );
};
