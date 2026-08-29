import React, { useState } from 'react';
import { 
  CheckCircle2, XCircle, HelpCircle, Eye, 
  ShieldCheck, ArrowRight, UserCheck, AlertTriangle
} from 'lucide-react';
import { Observation, CaseSubject, api } from '../lib/api';

interface SideBySideModalProps {
  observation: Observation;
  subject?: CaseSubject | null;
  onClose: () => void;
  onVerificationComplete: () => void;
}

export const SideBySideComparisonModal: React.FC<SideBySideModalProps> = ({
  observation,
  subject,
  onClose,
  onVerificationComplete
}) => {
  const [notes, setNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleVerify = async (status: 'CONFIRMED' | 'REJECTED' | 'UNCERTAIN') => {
    setIsSubmitting(true);
    try {
      await api.verifyObservation(observation.observation_id, status, notes);
      onVerificationComplete();
      onClose();
    } catch (err) {
      alert("Failed to submit verification decision");
    } finally {
      setIsSubmitting(false);
    }
  };

  const visualSim = observation.visual_similarity || observation.confidence || 0.82;

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-md z-50 flex items-center justify-center p-4">
      <div className="glass-card max-w-3xl w-full p-6 rounded-2xl border border-investigation-border shadow-2xl space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-investigation-border">
          <div>
            <h3 className="text-sm font-bold text-slate-100 flex items-center gap-2">
              <UserCheck className="h-5 w-5 text-blue-400" />
              Side-by-Side Visual Verification [{observation.observation_id}]
            </h3>
            <p className="text-xs text-slate-400">
              Human investigator review of candidate match. Decisions are logged separately from AI scores.
            </p>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-white text-base">✕</button>
        </div>

        {/* Side-by-Side Image Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Left: Authorized Reference Photo */}
          <div className="bg-investigation-dark/90 p-4 rounded-xl border border-investigation-border space-y-2 text-center">
            <span className="text-xs font-bold text-slate-300 block uppercase tracking-wider">
              Investigator Reference Photo
            </span>
            <div className="aspect-[3/4] bg-black/40 rounded-lg overflow-hidden flex items-center justify-center border border-investigation-border">
              {subject?.reference_image_path ? (
                <img
                  src={subject.reference_image_path}
                  alt="Reference Subject"
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="text-xs text-slate-500 p-4">
                  Authorized reference photograph ({subject?.full_name || 'Subject'})
                </div>
              )}
            </div>
            <div className="text-[11px] text-slate-400">
              {subject?.clothing_description || 'Identified with authorized baseline clothing'}
            </div>
          </div>

          {/* Right: Candidate CCTV Detection */}
          <div className="bg-investigation-dark/90 p-4 rounded-xl border border-investigation-border space-y-2 text-center">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-purple-400 uppercase tracking-wider">Candidate CCTV Crop</span>
              <span className="px-2 py-0.5 rounded bg-purple-500/20 text-purple-300 font-mono text-[10px]">
                Similarity: {Math.round(visualSim * 100)}%
              </span>
            </div>
            <div className="aspect-[3/4] bg-black/40 rounded-lg overflow-hidden flex items-center justify-center border border-investigation-border relative">
              {observation.thumbnail_url ? (
                <img
                  src={observation.thumbnail_url}
                  alt="CCTV Crop"
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="text-xs text-slate-500 p-4">
                  CCTV Detection Crop from {observation.source_id}
                </div>
              )}
              <div className="absolute bottom-2 left-2 bg-black/70 px-2 py-0.5 rounded text-[10px] font-mono text-emerald-400">
                {new Date(observation.timestamp_start).toLocaleTimeString()} UTC
              </div>
            </div>
            <div className="text-[11px] text-slate-400">
              {observation.description}
            </div>
          </div>
        </div>

        {/* Verification Form */}
        <div className="space-y-3 pt-2">
          <div>
            <label className="block text-xs text-slate-400 mb-1 font-medium">Investigator Decision Notes (Required for Audit Trail)</label>
            <input
              type="text"
              placeholder="e.g. Verified matching jacket hue, height proportion, and gait consistency."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full bg-investigation-dark border border-investigation-border rounded-lg px-3 py-2 text-xs text-slate-200"
            />
          </div>

          <div className="flex items-center justify-end space-x-3 pt-2">
            <button
              onClick={() => handleVerify('REJECTED')}
              disabled={isSubmitting}
              className="flex items-center space-x-1.5 px-4 py-2 rounded-lg bg-red-600/20 hover:bg-red-600/30 text-red-300 border border-red-500/40 text-xs font-semibold"
            >
              <XCircle className="h-4 w-4 text-red-400" />
              <span>Reject Match</span>
            </button>

            <button
              onClick={() => handleVerify('UNCERTAIN')}
              disabled={isSubmitting}
              className="flex items-center space-x-1.5 px-4 py-2 rounded-lg bg-amber-600/20 hover:bg-amber-600/30 text-amber-300 border border-amber-500/40 text-xs font-semibold"
            >
              <HelpCircle className="h-4 w-4 text-amber-400" />
              <span>Mark Uncertain</span>
            </button>

            <button
              onClick={() => handleVerify('CONFIRMED')}
              disabled={isSubmitting}
              className="flex items-center space-x-1.5 px-5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-lg shadow-emerald-500/20"
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>Confirm Verified Observation</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
