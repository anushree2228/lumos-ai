import React, { useState, useRef } from 'react';
import { 
  Sparkles, Upload, User, CheckCircle2, Radio, 
  MapPin, Clock, Video, Eye, ArrowRight, ShieldCheck,
  AlertTriangle, RefreshCw, X, Zap
} from 'lucide-react';
import { api, MockSimulationResult } from '../lib/api';

interface MockSimulationModalProps {
  onClose: () => void;
  onSimulationComplete: (result: MockSimulationResult) => void;
}

const PRESET_AVATARS = [
  {
    id: 'student',
    name: 'Rahul Sharma',
    age: 24,
    gender: 'Male',
    clothing: 'Navy blue hoodie, dark blue denim jeans, white sneakers, black backpack',
    location: 'Central Railway Station North Exit',
    label: 'College Student (Rahul)'
  },
  {
    id: 'elder',
    name: 'Lakshmi Devi',
    age: 72,
    gender: 'Female',
    clothing: 'Maroon traditional saree, silver frame spectacles, black leather footwear, walking stick',
    location: 'Gandhi Road Bus Stop',
    label: 'Elderly Citizen (Lakshmi)'
  },
  {
    id: 'child',
    name: 'Aryan Verma',
    age: 9,
    gender: 'Male',
    clothing: 'Yellow school polo shirt, navy shorts, blue cartoon backpack, red running shoes',
    location: 'City Public Park Main Gate',
    label: 'Lost Child (Aryan)'
  },
  {
    id: 'professional',
    name: 'Elena Rostova',
    age: 31,
    gender: 'Female',
    clothing: 'Beige trench coat, dark sunglasses, brown leather tote bag, white sports shoes',
    location: 'Metro Concourse Plaza',
    label: 'Visiting Professional (Elena)'
  }
];

export const MockSimulationModal: React.FC<MockSimulationModalProps> = ({
  onClose,
  onSimulationComplete
}) => {
  const [selectedPreset, setSelectedPreset] = useState<string>('student');
  const [name, setName] = useState('Rahul Sharma');
  const [age, setAge] = useState<number>(24);
  const [gender, setGender] = useState('Male');
  const [clothing, setClothing] = useState('Navy blue hoodie, dark blue denim jeans, white sneakers, black backpack');
  const [location, setLocation] = useState('Central Railway Station North Exit');
  const [minutesAgo, setMinutesAgo] = useState(60);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Simulation execution state
  const [isRunning, setIsRunning] = useState(false);
  const [currentStep, setCurrentStep] = useState<number>(0);
  const [simulationResult, setSimulationResult] = useState<MockSimulationResult | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const simulationSteps = [
    { title: "Extracting Visual Re-ID Embedding Vector & Color Signatures...", icon: Sparkles },
    { title: "Scanning Safe City CCTV Surveillance Grid & Spotting Person...", icon: Video },
    { title: "Corroborating Cell Tower Triangulation & Transit Turnstile Records...", icon: Radio },
    { title: "Computing Spatiotemporal Trajectory & Travel Envelope...", icon: MapPin },
    { title: "Detecting Inconsistent Signals & Generating AI Leads...", icon: ShieldCheck }
  ];

  const handleSelectPreset = (presetId: string) => {
    setSelectedPreset(presetId);
    setErrorMessage(null);
    const p = PRESET_AVATARS.find(a => a.id === presetId);
    if (p) {
      setName(p.name);
      setAge(p.age);
      setGender(p.gender);
      setClothing(p.clothing);
      setLocation(p.location);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setSelectedFile(file);
      const url = URL.createObjectURL(file);
      setPreviewUrl(url);
      setErrorMessage(null);
    }
  };

  const handleRunSimulation = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsRunning(true);
    setCurrentStep(0);
    setErrorMessage(null);

    // Animate progress steps
    const stepInterval = setInterval(() => {
      setCurrentStep((prev) => (prev < 4 ? prev + 1 : prev));
    }, 900);

    try {
      const formData = new FormData();
      formData.append("full_name", name);
      formData.append("age", (age || 24).toString());
      formData.append("gender", gender);
      formData.append("clothing_description", clothing);
      formData.append("last_seen_location", location);
      formData.append("last_seen_time_minutes_ago", (minutesAgo || 60).toString());
      if (selectedFile) {
        formData.append("file", selectedFile);
      }

      const result = await api.runMockSimulation(formData);
      clearInterval(stepInterval);
      setCurrentStep(4);
      setSimulationResult(result);
      onSimulationComplete(result);
    } catch (err: any) {
      clearInterval(stepInterval);
      console.error("Simulation failure:", err);
      setErrorMessage(err?.message || "Simulation execution failed. Please verify that the backend API server is active on port 8000.");
      setIsRunning(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/85 backdrop-blur-md z-50 flex items-center justify-center p-4">
      <div className="glass-card max-w-2xl w-full p-6 rounded-2xl border border-purple-500/40 shadow-2xl space-y-4 text-xs font-sans max-h-[90vh] overflow-y-auto scrollbar-none">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-investigation-border">
          <div className="flex items-center space-x-2.5">
            <div className="h-9 w-9 rounded-xl bg-purple-600/20 border border-purple-500/40 flex items-center justify-center text-purple-400 shadow-inner">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-100 flex items-center gap-2">
                Mock Simulation Mode: Multi-Camera Person Spotting
                <span className="text-[10px] px-2 py-0.5 rounded bg-purple-500/20 text-purple-300 border border-purple-500/30 font-mono">
                  DEMO SANDBOX
                </span>
              </h3>
              <p className="text-[11px] text-slate-400">
                Upload any person's photo to simulate real-time CCTV spotting, trajectory reconstruction, and AI leads.
              </p>
            </div>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-white p-1">
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* If Simulation Completed Successfully */}
        {simulationResult ? (
          <div className="space-y-4 py-2">
            <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 flex items-center space-x-3">
              <CheckCircle2 className="h-7 w-7 text-emerald-400 shrink-0" />
              <div>
                <h4 className="text-sm font-bold text-emerald-200">Person Successfully Spotted Across Surveillance Grid!</h4>
                <p className="text-xs text-emerald-300/80 mt-0.5">
                  {simulationResult.message}
                </p>
              </div>
            </div>

            {/* Spotted Sightings Breakdown */}
            <div className="space-y-2">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400 block">
                Synchronized CCTV Sighting Sequence ({simulationResult.sightings.length} Cameras)
              </span>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {simulationResult.sightings.map((s, idx) => (
                  <div key={s.observation_id} className="p-3 rounded-xl bg-investigation-dark/90 border border-investigation-border space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-200 truncate">{s.camera_name}</span>
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-purple-500/20 text-purple-300 font-bold border border-purple-500/30">
                        {s.similarity_pct}% Match
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400 line-clamp-2">{s.description}</p>
                    <div className="flex items-center justify-between text-[10px] text-slate-500 pt-1 border-t border-investigation-border/40 font-mono">
                      <span>{new Date(s.timestamp).toLocaleTimeString()}</span>
                      <span className="text-cyan-400">{s.latitude.toFixed(4)}, {s.longitude.toFixed(4)}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Generated Reasoning Summary */}
            <div className="grid grid-cols-3 gap-2 text-center font-mono">
              <div className="bg-investigation-dark p-2.5 rounded-xl border border-investigation-border">
                <span className="text-slate-500 block text-[10px]">Routes Found</span>
                <span className="text-blue-400 font-bold text-sm">{simulationResult.candidate_routes.length} Corridors</span>
              </div>
              <div className="bg-investigation-dark p-2.5 rounded-xl border border-investigation-border">
                <span className="text-slate-500 block text-[10px]">Conflict Flag</span>
                <span className="text-red-400 font-bold text-sm">{simulationResult.contradictions_detected} Contradiction</span>
              </div>
              <div className="bg-investigation-dark p-2.5 rounded-xl border border-investigation-border">
                <span className="text-slate-500 block text-[10px]">AI Leads</span>
                <span className="text-amber-400 font-bold text-sm">{simulationResult.leads_generated} Actions</span>
              </div>
            </div>

            <div className="flex items-center justify-end space-x-2 pt-3 border-t border-investigation-border">
              <button
                onClick={() => {
                  setSimulationResult(null);
                  setIsRunning(false);
                }}
                className="px-3 py-2 rounded-xl text-slate-400 hover:text-slate-200 border border-investigation-border"
              >
                Run Another Demo
              </button>
              <button
                onClick={onClose}
                className="px-5 py-2 bg-purple-600 hover:bg-purple-500 text-white rounded-xl font-bold shadow-lg shadow-purple-500/20 transition-all flex items-center space-x-1.5"
              >
                <span>Explore Full Dashboard</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        ) : isRunning ? (
          /* Running Step-by-Step Tracker */
          <div className="py-12 px-6 flex flex-col items-center justify-center space-y-6">
            <div className="relative">
              <div className="h-16 w-16 rounded-full border-4 border-purple-500/20 border-t-purple-500 animate-spin flex items-center justify-center"></div>
              <Sparkles className="h-7 w-7 text-purple-400 absolute inset-0 m-auto" />
            </div>

            <div className="w-full max-w-md space-y-3">
              {simulationSteps.map((step, idx) => {
                const StepIcon = step.icon;
                const isPassed = idx < currentStep;
                const isCurrent = idx === currentStep;

                return (
                  <div
                    key={idx}
                    className={`flex items-center space-x-3 p-2.5 rounded-xl border transition-all text-xs ${
                      isCurrent
                        ? 'bg-purple-600/20 border-purple-500 text-purple-200 font-semibold shadow-md'
                        : isPassed
                        ? 'bg-investigation-dark/80 border-emerald-500/30 text-emerald-300'
                        : 'bg-investigation-dark/40 border-investigation-border/40 text-slate-600'
                    }`}
                  >
                    {isPassed ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                    ) : (
                      <StepIcon className={`h-4 w-4 shrink-0 ${isCurrent ? 'text-purple-400 animate-bounce' : 'text-slate-600'}`} />
                    )}
                    <span className="flex-1">{step.title}</span>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          /* Initial Configuration Form */
          <form onSubmit={handleRunSimulation} className="space-y-4">
            {errorMessage && (
              <div className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 flex items-start space-x-2.5">
                <AlertTriangle className="h-5 w-5 text-red-400 shrink-0 mt-0.5" />
                <div className="flex-1">
                  <h4 className="text-xs font-bold text-red-200">Simulation Error</h4>
                  <p className="text-[11px] text-red-300/90 mt-0.5 font-mono">{errorMessage}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setErrorMessage(null)}
                  className="text-red-400 hover:text-red-200 p-0.5"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}

            {/* Quick Demo Presets */}
            <div>
              <label className="block text-slate-400 mb-1.5 font-semibold">1. Choose a Quick Demo Persona or Upload Custom Photo</label>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                {PRESET_AVATARS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => handleSelectPreset(p.id)}
                    className={`p-2.5 rounded-xl border text-left transition-all ${
                      selectedPreset === p.id && !selectedFile
                        ? 'bg-purple-600/20 border-purple-500 text-purple-200 shadow-md'
                        : 'bg-investigation-dark/80 border-investigation-border text-slate-400 hover:border-slate-600'
                    }`}
                  >
                    <span className="block font-bold text-xs text-slate-200 truncate">{p.label}</span>
                    <span className="block text-[10px] text-slate-500 mt-0.5">{p.age}y • {p.gender}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Photo Upload Dropzone */}
            <div
              onClick={() => fileInputRef.current?.click()}
              className={`p-4 border-2 border-dashed rounded-2xl cursor-pointer flex flex-col items-center justify-center transition-all ${
                previewUrl
                  ? 'border-purple-500 bg-purple-500/10'
                  : 'border-investigation-border hover:border-purple-400/60 bg-investigation-dark/60'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleFileChange}
              />
              {previewUrl ? (
                <div className="flex items-center space-x-4">
                  <img
                    src={previewUrl}
                    alt="Uploaded Reference"
                    className="h-16 w-16 rounded-xl object-cover border border-purple-400 shadow-md"
                  />
                  <div className="text-left">
                    <span className="text-xs font-bold text-purple-200 block">Custom Reference Image Attached</span>
                    <span className="text-[10px] text-slate-400">Click to change photo • ResNet-50 feature vectorizer ready</span>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col items-center space-y-1.5 text-center">
                  <div className="h-9 w-9 rounded-xl bg-purple-500/10 border border-purple-500/30 flex items-center justify-center text-purple-400">
                    <Upload className="h-4 w-4" />
                  </div>
                  <span className="text-xs font-semibold text-slate-200">Click or Drag & Drop Any Person's Photo</span>
                  <span className="text-[10px] text-slate-500">Supports JPG, PNG (Portrait, CCTV crop, or selfie)</span>
                </div>
              )}
            </div>

            {/* Subject Details */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-slate-400 mb-1 font-medium">Subject Full Name</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full bg-investigation-dark border border-investigation-border rounded-xl p-2 text-slate-200 text-xs"
                />
              </div>
              <div>
                <label className="block text-slate-400 mb-1 font-medium">Last Seen Location</label>
                <input
                  type="text"
                  required
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  className="w-full bg-investigation-dark border border-investigation-border rounded-xl p-2 text-slate-200 text-xs"
                />
              </div>
            </div>

            <div>
              <label className="block text-slate-400 mb-1 font-medium">Clothing & Visual Appearance Description</label>
              <input
                type="text"
                required
                value={clothing}
                onChange={(e) => setClothing(e.target.value)}
                className="w-full bg-investigation-dark border border-investigation-border rounded-xl p-2 text-slate-200 text-xs"
              />
            </div>

            <div className="flex items-center justify-end space-x-2 pt-3 border-t border-investigation-border">
              <button
                type="button"
                onClick={onClose}
                className="px-3 py-2 rounded-xl text-slate-400 hover:text-slate-200"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2.5 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white rounded-xl font-bold shadow-lg shadow-purple-500/20 transition-all flex items-center space-x-2"
              >
                <Zap className="h-4 w-4" />
                <span>Run End-to-End Spotting Simulation</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
