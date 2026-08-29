import React, { useState } from 'react';
import { ShieldCheck, PlusCircle } from 'lucide-react';
import { api } from '../lib/api';

interface CreateCaseModalProps {
  onClose: () => void;
  onCaseCreated: (newCase: any) => void;
}

export const CreateCaseModal: React.FC<CreateCaseModalProps> = ({
  onClose,
  onCaseCreated
}) => {
  const [title, setTitle] = useState('');
  const [authType, setAuthType] = useState('INVESTIGATOR_WARRANT');
  const [authRef, setAuthRef] = useState('');
  const [collector, setCollector] = useState('Lead Investigator');
  const [retention, setRetention] = useState('90_DAYS_LEGAL_HOLD');
  const [notes, setNotes] = useState('');
  const [subjectName, setSubjectName] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title || !authRef) {
      alert("Title and authorization reference are mandatory.");
      return;
    }

    setIsSubmitting(true);
    try {
      const createdCase = await api.createCase({
        title,
        authorization_type: authType,
        authorization_reference: authRef,
        authorized_sources: ["CCTV", "GPS", "WITNESS", "PUBLIC_RSS"],
        created_by: collector,
        retention_policy: retention,
        notes
      });

      if (subjectName) {
        await api.addSubject(createdCase.case_id, {
          full_name: subjectName,
          clothing_description: "Initial description as reported"
        });
      }

      onCaseCreated(createdCase);
      onClose();
    } catch (err) {
      alert("Failed to create investigation case");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-md z-50 flex items-center justify-center p-4">
      <div className="glass-card max-w-lg w-full p-6 rounded-2xl border border-investigation-border shadow-2xl space-y-4 text-xs">
        <div className="flex items-center justify-between pb-3 border-b border-investigation-border">
          <h3 className="text-sm font-bold text-slate-100 flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-blue-400" />
            Create Authorized Investigation Case
          </h3>
          <button onClick={onClose} className="text-slate-400 hover:text-white">✕</button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label className="block text-slate-400 mb-1 font-medium">Case Title / Field Exercise Name</label>
            <input
              type="text"
              required
              placeholder="e.g. Authorized Field Exercise - Sector 4"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full bg-investigation-dark border border-investigation-border rounded-lg p-2.5 text-slate-200"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-400 mb-1 font-medium">Authorization Type</label>
              <select
                value={authType}
                onChange={(e) => setAuthType(e.target.value)}
                className="w-full bg-investigation-dark border border-investigation-border rounded-lg p-2.5 text-slate-200"
              >
                <option value="INVESTIGATOR_WARRANT">Investigator Warrant</option>
                <option value="COURT_ORDER">Court Order</option>
                <option value="CONSENT_FORM_FIELD_TEST">Participant Consent Form (Field Test)</option>
                <option value="LEGAL_GUARDIAN_REQUEST">Legal Guardian Request</option>
              </select>
            </div>
            <div>
              <label className="block text-slate-400 mb-1 font-medium">Authorization Reference #</label>
              <input
                type="text"
                required
                placeholder="e.g. WARR-2026-8812"
                value={authRef}
                onChange={(e) => setAuthRef(e.target.value)}
                className="w-full bg-investigation-dark border border-investigation-border rounded-lg p-2.5 text-slate-200 font-mono"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-400 mb-1 font-medium">Lead Investigator</label>
              <input
                type="text"
                required
                value={collector}
                onChange={(e) => setCollector(e.target.value)}
                className="w-full bg-investigation-dark border border-investigation-border rounded-lg p-2.5 text-slate-200"
              />
            </div>
            <div>
              <label className="block text-slate-400 mb-1 font-medium">Subject / Person of Interest Name</label>
              <input
                type="text"
                placeholder="e.g. Consenting Participant A"
                value={subjectName}
                onChange={(e) => setSubjectName(e.target.value)}
                className="w-full bg-investigation-dark border border-investigation-border rounded-lg p-2.5 text-slate-200"
              />
            </div>
          </div>

          <div>
            <label className="block text-slate-400 mb-1 font-medium">Case Notes</label>
            <textarea
              rows={2}
              placeholder="Initial circumstances, authorized perimeter, or field exercise parameters..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full bg-investigation-dark border border-investigation-border rounded-lg p-2.5 text-slate-200"
            />
          </div>

          <div className="flex justify-end space-x-2 pt-3 border-t border-investigation-border">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-2 rounded-lg text-slate-400 hover:text-slate-200"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg font-bold shadow"
            >
              {isSubmitting ? 'Creating Case...' : 'Create Case & Start Ingestion'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
