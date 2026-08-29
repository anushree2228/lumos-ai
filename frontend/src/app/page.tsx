'use client';

import React, { useEffect, useState } from 'react';
import { 
  api, Case, Evidence, Camera, Observation, 
  CandidateRoute, Contradiction, InvestigativeLead, MockSimulationResult 
} from '../lib/api';

import { Navigation } from '../components/Navigation';
import { OverviewView } from '../components/OverviewView';
import { ConnectorsView } from '../components/ConnectorsView';
import { EvidenceGatewayView } from '../components/EvidenceGatewayView';
import { LiveCCTVView } from '../components/LiveCCTVView';
import { InteractiveMapView } from '../components/InteractiveMapView';
import { TimelineView } from '../components/TimelineView';
import { CandidateRoutesView } from '../components/CandidateRoutesView';
import { WitnessModuleView } from '../components/WitnessModuleView';
import { EvidenceGraphView } from '../components/EvidenceGraphView';
import { ContradictionsView } from '../components/ContradictionsView';
import { LeadsView } from '../components/LeadsView';
import { AssistantView } from '../components/AssistantView';
import { AuditReportView } from '../components/AuditReportView';
import { BenchmarkView } from '../components/BenchmarkView';
import { CreateCaseModal } from '../components/CreateCaseModal';
import { MockSimulationModal } from '../components/MockSimulationModal';
import { SideBySideComparisonModal } from '../components/SideBySideComparisonModal';
import { Sparkles, ArrowRight, Shield } from 'lucide-react';

export default function InvestigationDashboard() {
  const [cases, setCases] = useState<Case[]>([]);
  const [activeCase, setActiveCase] = useState<Case | null>(null);
  const [activeView, setActiveView] = useState<string>('overview');

  // Mode State: Real Data Mode vs Mock Demo Mode
  const [isMockMode, setIsMockMode] = useState<boolean>(false);

  // Case Data State
  const [evidenceList, setEvidenceList] = useState<Evidence[]>([]);
  const [cameras, setCameras] = useState<Camera[]>([]);
  const [observations, setObservations] = useState<Observation[]>([]);
  const [routes, setRoutes] = useState<CandidateRoute[]>([]);
  const [contradictions, setContradictions] = useState<Contradiction[]>([]);
  const [leads, setLeads] = useState<InvestigativeLead[]>([]);
  const [travelEnvelope, setTravelEnvelope] = useState<any>(null);

  // Modals & Interactivity
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showMockModal, setShowMockModal] = useState(false);
  const [selectedObsForReview, setSelectedObsForReview] = useState<Observation | null>(null);
  const [isReconstructing, setIsReconstructing] = useState(false);

  // 1. Initial Load: Fetch Cases & Cameras
  const loadInitialData = async () => {
    try {
      const [caseList, camList] = await Promise.all([
        api.getCases(),
        api.getCameras()
      ]);
      setCases(caseList);
      setCameras(camList);
      if (caseList.length > 0) {
        setActiveCase(caseList[0]);
      }
    } catch (err) {
      console.error("Initial load failed", err);
    }
  };

  useEffect(() => {
    loadInitialData();
  }, []);

  // 2. Load Active Case Specific Records
  const loadCaseData = async (caseId: string) => {
    try {
      const [evList, obsList, rList, contrList, leadList, env] = await Promise.all([
        api.getEvidence(caseId),
        api.getObservations(caseId),
        api.getRoutes(caseId),
        api.getContradictions(caseId),
        api.getLeads(caseId),
        api.getTravelEnvelope(caseId).catch(() => null)
      ]);
      setEvidenceList(evList);
      setObservations(obsList);
      setRoutes(rList);
      setContradictions(contrList);
      setLeads(leadList);
      setTravelEnvelope(env);
    } catch (err) {
      console.error("Case data load failed", err);
    }
  };

  useEffect(() => {
    if (activeCase) {
      loadCaseData(activeCase.case_id);
    }
  }, [activeCase]);

  // 3. Trigger Movement Reconstruction & Multimodal Fusion
  const handleTriggerReconstruct = async () => {
    if (!activeCase) return;
    setIsReconstructing(true);
    try {
      await api.reconstructMovement(activeCase.case_id);
      await loadCaseData(activeCase.case_id);
    } catch (err) {
      alert("Movement reconstruction failed");
    } finally {
      setIsReconstructing(false);
    }
  };

  // 4. Handle Mock Simulation Completion
  const handleSimulationComplete = async (result: MockSimulationResult) => {
    try {
      const [caseList, camList] = await Promise.all([
        api.getCases(),
        api.getCameras()
      ]);
      setCases(caseList);
      setCameras(camList);
      const demoCase = caseList.find(c => c.case_id === result.case_id);
      if (demoCase) {
        setActiveCase(demoCase);
        await loadCaseData(demoCase.case_id);
      }
    } catch (err) {
      console.error("Failed to refresh demo case", err);
    }
  };

  return (
    <div className="min-h-screen bg-investigation-dark text-slate-100 flex flex-col font-sans">
      {/* Top Navigation */}
      <Navigation
        cases={cases}
        activeCase={activeCase}
        onSelectCase={(c) => setActiveCase(c)}
        activeView={activeView}
        onSelectView={(v) => setActiveView(v)}
        onOpenCreateCase={() => setShowCreateModal(true)}
        isMockMode={isMockMode}
        onToggleMockMode={() => setIsMockMode(!isMockMode)}
        onOpenMockSimulation={() => setShowMockModal(true)}
      />

      {/* Mock Mode Interactive Banner */}
      {isMockMode && (
        <div className="bg-gradient-to-r from-purple-900/60 via-indigo-900/60 to-purple-900/60 border-b border-purple-500/30 px-4 py-2 text-xs flex items-center justify-between shadow-inner">
          <div className="max-w-[1720px] mx-auto w-full flex items-center justify-between gap-4">
            <div className="flex items-center space-x-2.5">
              <Sparkles className="h-4 w-4 text-purple-300 animate-pulse shrink-0" />
              <span className="text-purple-200">
                <strong>Mock Demonstration Mode:</strong> Upload any portrait photo or pick a persona to simulate real-time multi-camera spotting, cell tower pings, trajectory mapping, and lead generation.
              </span>
            </div>
            <button
              onClick={() => setShowMockModal(true)}
              className="flex items-center space-x-1 px-3 py-1 rounded-lg bg-purple-600 hover:bg-purple-500 text-white font-bold text-[11px] shadow-sm transition-all shrink-0"
            >
              <span>Upload Photo to Spot</span>
              <ArrowRight className="h-3 w-3" />
            </button>
          </div>
        </div>
      )}

      {/* Main Investigation Workspace */}
      <main className="flex-1 max-w-[1720px] w-full mx-auto p-4 md:p-6">
        {activeView === 'overview' && (
          <OverviewView
            activeCase={activeCase}
            evidence={evidenceList}
            observations={observations}
            routes={routes}
            contradictions={contradictions}
            leads={leads}
            onNavigate={(v) => setActiveView(v)}
            onOpenCreateCase={() => isMockMode ? setShowMockModal(true) : setShowCreateModal(true)}
            onTriggerReconstruct={handleTriggerReconstruct}
            isReconstructing={isReconstructing}
          />
        )}

        {activeView === 'connectors' && (
          <ConnectorsView />
        )}

        {activeView === 'evidence' && (
          <EvidenceGatewayView
            activeCase={activeCase}
            evidenceList={evidenceList}
            onEvidenceUploaded={() => activeCase && loadCaseData(activeCase.case_id)}
          />
        )}

        {activeView === 'cctv' && (
          <LiveCCTVView
            cameras={cameras}
            observations={observations}
            onRefreshCameras={() => api.getCameras().then(setCameras)}
            onSelectCandidateObservation={(obs) => setSelectedObsForReview(obs)}
          />
        )}

        {activeView === 'map' && (
          <InteractiveMapView
            activeCase={activeCase}
            observations={observations}
            cameras={cameras}
            routes={routes}
            travelEnvelope={travelEnvelope}
            onSelectObservation={(obs) => setSelectedObsForReview(obs)}
          />
        )}

        {activeView === 'timeline' && (
          <TimelineView
            activeCase={activeCase}
            observations={observations}
            onSelectObservation={(obs) => setSelectedObsForReview(obs)}
          />
        )}

        {activeView === 'routes' && (
          <CandidateRoutesView
            activeCase={activeCase}
            routes={routes}
          />
        )}

        {activeView === 'witnesses' && (
          <WitnessModuleView
            activeCase={activeCase}
            evidenceList={evidenceList}
            observations={observations}
          />
        )}

        {activeView === 'graph' && (
          <EvidenceGraphView
            activeCase={activeCase}
          />
        )}

        {activeView === 'contradictions' && (
          <ContradictionsView
            activeCase={activeCase}
            contradictions={contradictions}
          />
        )}

        {activeView === 'leads' && (
          <LeadsView
            activeCase={activeCase}
            leads={leads}
          />
        )}

        {activeView === 'assistant' && (
          <AssistantView
            activeCase={activeCase}
          />
        )}

        {activeView === 'benchmarks' && (
          <BenchmarkView />
        )}

        {activeView === 'reports' && (
          <AuditReportView
            activeCase={activeCase}
          />
        )}
      </main>

      {/* Modals */}
      {showCreateModal && (
        <CreateCaseModal
          onClose={() => setShowCreateModal(false)}
          onCaseCreated={(newCase) => {
            setCases((prev) => [newCase, ...prev]);
            setActiveCase(newCase);
          }}
        />
      )}

      {showMockModal && (
        <MockSimulationModal
          onClose={() => setShowMockModal(false)}
          onSimulationComplete={handleSimulationComplete}
        />
      )}

      {selectedObsForReview && (
        <SideBySideComparisonModal
          observation={selectedObsForReview}
          onClose={() => setSelectedObsForReview(null)}
          onVerificationComplete={() => activeCase && loadCaseData(activeCase.case_id)}
        />
      )}
    </div>
  );
}
