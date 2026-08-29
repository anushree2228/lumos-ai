/** API Client for Real-Data Missing Person Investigation Agent */

const API_BASE = "https://lumos-ai-backend.onrender.com/api";

export interface Case {
  case_id: string;
  title: string;
  case_status: string;
  authorization_type: string;
  authorization_reference: string;
  authorized_sources: string[];
  created_by: string;
  created_at: string;
  retention_policy: string;
  notes?: string;
  last_reconstruction_at?: string;
}

export interface CaseSubject {
  subject_id: string;
  case_id: string;
  full_name: string;
  age?: number;
  gender?: string;
  height_cm?: number;
  clothing_description?: string;
  identifying_features?: string;
  last_seen_time?: string;
  last_seen_location_name?: string;
  reference_image_path?: string;
  reference_embedding?: number[];
}

export interface Evidence {
  evidence_id: string;
  case_id: string;
  source_type: string;
  source_name: string;
  source_uri_or_device_id: string;
  acquisition_method: string;
  acquired_at: string;
  original_timestamp: string;
  timestamp_timezone: string;
  content_hash_sha256: string;
  raw_file_reference: string;
  collector: string;
  authorization_reference: string;
  processing_status: string;
  confidence?: number;
  human_verified: boolean;
  chain_of_custody_status: string;
}

export interface Camera {
  camera_id: string;
  camera_name: string;
  rtsp_uri?: string;
  latitude: number;
  longitude: number;
  orientation: number;
  field_of_view: number;
  status: string;
  last_health_check?: string;
  authorization_reference: string;
}

export interface Observation {
  observation_id: string;
  case_id: string;
  source_type: string;
  source_id: string;
  evidence_id: string;
  event_type: string;
  timestamp_start: string;
  timestamp_end: string;
  latitude?: number;
  longitude?: number;
  description: string;
  confidence?: number;
  source_reliability?: number;
  status: "CONFIRMED" | "DERIVED" | "INFERRED" | "REJECTED_BY_INVESTIGATOR";
  human_verified: boolean;
  verification_status: "UNREVIEWED" | "CONFIRMED" | "REJECTED" | "UNCERTAIN";
  verification_notes?: string;
  thumbnail_url?: string;
  visual_similarity?: number;
  raw_metadata?: any;
}

export interface CandidateRoute {
  route_id: string;
  case_id: string;
  route_label: string;
  probability: number;
  distance_meters: number;
  estimated_duration_seconds: number;
  start_time: string;
  end_time: string;
  coordinates_json: [number, number][];
  supporting_evidence_ids: string[];
  contradicting_evidence_ids: string[];
  unexplained_gaps_json: any[];
  status: string;
}

export interface Contradiction {
  contradiction_id: string;
  case_id: string;
  observation_a_id: string;
  observation_b_id: string;
  severity: "HIGH" | "MEDIUM" | "LOW";
  reason: string;
  distance_meters: number;
  time_diff_seconds: number;
  required_speed_kmh: number;
  detected_at: string;
  status: string;
}

export interface InvestigativeLead {
  lead_id: string;
  case_id: string;
  priority: "CRITICAL" | "HIGH" | "MEDIUM" | "LOW";
  title: string;
  description: string;
  target_camera_id?: string;
  target_time_start?: string;
  target_time_end?: string;
  rationale: string;
  information_value_score: number;
  status: string;
}

export interface Connector {
  connector_id: string;
  name: string;
  domain: "IDENTITY" | "SURVEILLANCE" | "TELECOM" | "SOCIAL" | "FINANCIAL" | "MEDICAL";
  description: string;
  protocol: string;
  encryption: string;
  status: "CONNECTED" | "STANDBY" | "REQUIRES_AUTH" | "DEGRADED" | "OFFLINE";
  latency_ms: number;
  uptime_pct: number;
  last_sync: string;
  records_processed: number;
  endpoint_url: string;
  auth_requirement: string;
  warrant_required: boolean;
  enabled: boolean;
  icon_type: string;
}

export interface ConnectorTestResult {
  connector_id: string;
  name: string;
  status: string;
  latency_ms: number;
  cipher_suite: string;
  tls_version: string;
  handshake_successful: boolean;
  response_payload_sample: any;
  diagnostic_message: string;
  tested_at: string;
}

export interface ConnectorLog {
  id: string;
  timestamp: string;
  connector_id: string;
  event_type: string;
  level: "INFO" | "WARN" | "ERROR";
  message: string;
}

export interface MockSimulationResult {
  status: string;
  case_id: string;
  subject: {
    name: string;
    clothing: string;
    reference_image: string;
    feature_dim: number;
  };
  spotted_cameras_count: number;
  sightings: {
    observation_id: string;
    camera_name: string;
    latitude: number;
    longitude: number;
    timestamp: string;
    similarity_pct: number;
    human_verified: boolean;
    thumbnail_url: string;
    description: string;
  }[];
  contradictions_detected: number;
  candidate_routes: any[];
  travel_envelope: any;
  leads_generated: number;
  message: string;
}

async function handleResponse<T>(res: Response): Promise<T> {
  const text = await res.text();
  let data: any = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch (e) {
    if (!res.ok) {
      throw new Error(`Server returned error (${res.status}): ${text || res.statusText || "Internal Server Error"}`);
    }
    throw new Error(`Invalid response received from server (${res.status})`);
  }

  if (!res.ok) {
    const errorMsg = data?.detail || data?.message || data?.error || `Request failed with status ${res.status}`;
    throw new Error(typeof errorMsg === 'string' ? errorMsg : JSON.stringify(errorMsg));
  }

  return data as T;
}

export const api = {
  // Cases
  async getCases(): Promise<Case[]> {
    const res = await fetch(`${API_BASE}/cases`);
    return handleResponse<Case[]>(res);
  },
  async getCase(id: string): Promise<Case> {
    const res = await fetch(`${API_BASE}/cases/${id}`);
    return handleResponse<Case>(res);
  },
  async createCase(data: any): Promise<Case> {
    const res = await fetch(`${API_BASE}/cases`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    return handleResponse<Case>(res);
  },
  async addSubject(caseId: string, data: any): Promise<CaseSubject> {
    const res = await fetch(`${API_BASE}/cases/${caseId}/subjects`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    return handleResponse<CaseSubject>(res);
  },
  async uploadReferenceImage(caseId: string, formData: FormData) {
    const res = await fetch(`${API_BASE}/cases/${caseId}/reference-images`, {
      method: "POST",
      body: formData,
    });
    return handleResponse<any>(res);
  },

  // Evidence
  async getEvidence(caseId: string): Promise<Evidence[]> {
    const res = await fetch(`${API_BASE}/cases/${caseId}/evidence`);
    return handleResponse<Evidence[]>(res);
  },
  async uploadEvidence(caseId: string, formData: FormData) {
    const res = await fetch(`${API_BASE}/cases/${caseId}/evidence/upload`, {
      method: "POST",
      body: formData,
    });
    return handleResponse<any>(res);
  },
  async ingestWitness(caseId: string, data: any) {
    const res = await fetch(`${API_BASE}/cases/${caseId}/evidence/witness`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    return handleResponse<any>(res);
  },

  // Cameras
  async getCameras(): Promise<Camera[]> {
    const res = await fetch(`${API_BASE}/cameras`);
    return handleResponse<Camera[]>(res);
  },
  async addCamera(data: any): Promise<Camera> {
    const res = await fetch(`${API_BASE}/cameras`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    return handleResponse<Camera>(res);
  },
  async checkCameraHealth(id: string) {
    const res = await fetch(`${API_BASE}/cameras/${id}/health`);
    return handleResponse<any>(res);
  },

  // Observations & Verification
  async getObservations(caseId: string): Promise<Observation[]> {
    const res = await fetch(`${API_BASE}/cases/${caseId}/observations`);
    return handleResponse<Observation[]>(res);
  },
  async verifyObservation(id: string, status: string, notes?: string) {
    const res = await fetch(`${API_BASE}/observations/${id}/verify`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ verification_status: status, verification_notes: notes }),
    });
    return handleResponse<any>(res);
  },

  // Fusion & Reasoning
  async reconstructMovement(caseId: string) {
    const res = await fetch(`${API_BASE}/cases/${caseId}/reconstruct`, { method: "POST" });
    return handleResponse<any>(res);
  },
  async getRoutes(caseId: string): Promise<CandidateRoute[]> {
    const res = await fetch(`${API_BASE}/cases/${caseId}/routes`);
    return handleResponse<CandidateRoute[]>(res);
  },
  async getContradictions(caseId: string): Promise<Contradiction[]> {
    const res = await fetch(`${API_BASE}/cases/${caseId}/contradictions`);
    return handleResponse<Contradiction[]>(res);
  },
  async getLeads(caseId: string): Promise<InvestigativeLead[]> {
    const res = await fetch(`${API_BASE}/cases/${caseId}/leads`);
    return handleResponse<InvestigativeLead[]>(res);
  },
  async getGraph(caseId: string) {
    const res = await fetch(`${API_BASE}/cases/${caseId}/graph`);
    return handleResponse<any>(res);
  },
  async getTravelEnvelope(caseId: string) {
    const res = await fetch(`${API_BASE}/cases/${caseId}/travel-envelope`);
    return handleResponse<any>(res);
  },

  // Grounded Assistant & Reports
  async askAssistant(caseId: string, question: string) {
    const res = await fetch(`${API_BASE}/cases/${caseId}/assistant`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question }),
    });
    return handleResponse<any>(res);
  },
  async getReport(caseId: string) {
    const res = await fetch(`${API_BASE}/cases/${caseId}/report`);
    return handleResponse<any>(res);
  },
  async getAuditLogs(caseId: string) {
    const res = await fetch(`${API_BASE}/cases/${caseId}/audit`);
    return handleResponse<any>(res);
  },

  // Benchmarks & Health
  async getCvBenchmark() {
    const res = await fetch(`${API_BASE}/benchmarks/cv`);
    return handleResponse<any>(res);
  },
  async getGeoLifeBenchmark() {
    const res = await fetch(`${API_BASE}/benchmarks/geolife`);
    return handleResponse<any>(res);
  },
  async getSourcesHealth() {
    const res = await fetch(`${API_BASE}/health/sources`);
    return handleResponse<any>(res);
  },

  // Connectors
  async getConnectors(): Promise<Connector[]> {
    const res = await fetch(`${API_BASE}/connectors`);
    return handleResponse<Connector[]>(res);
  },
  async testConnector(connectorId: string): Promise<ConnectorTestResult> {
    const res = await fetch(`${API_BASE}/connectors/${connectorId}/test`, {
      method: "POST"
    });
    return handleResponse<ConnectorTestResult>(res);
  },
  async configureConnector(connectorId: string, data: any) {
    const res = await fetch(`${API_BASE}/connectors/${connectorId}/configure`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data)
    });
    return handleResponse<any>(res);
  },
  async getConnectorLogs(): Promise<ConnectorLog[]> {
    const res = await fetch(`${API_BASE}/connectors/logs/stream`);
    return handleResponse<ConnectorLog[]>(res);
  },

  // Mock Simulation Engine
  async runMockSimulation(formData: FormData): Promise<MockSimulationResult> {
    const res = await fetch(`${API_BASE}/mock/simulate`, {
      method: "POST",
      body: formData
    });
    return handleResponse<MockSimulationResult>(res);
  },
  async resetMockSimulation() {
    const res = await fetch(`${API_BASE}/mock/reset`, {
      method: "POST"
    });
    return handleResponse<any>(res);
  }
};

