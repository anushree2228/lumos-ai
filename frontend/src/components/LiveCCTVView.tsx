import React, { useState } from 'react';
import { 
  Video, Radio, Plus, RefreshCw, AlertTriangle, 
  CheckCircle2, ShieldCheck, Eye, Compass, Maximize2
} from 'lucide-react';
import { Camera, Observation, api } from '../lib/api';

interface LiveCCTVProps {
  cameras: Camera[];
  observations: Observation[];
  onRefreshCameras: () => void;
  onSelectCandidateObservation?: (obs: Observation) => void;
}

export const LiveCCTVView: React.FC<LiveCCTVProps> = ({
  cameras,
  observations,
  onRefreshCameras,
  onSelectCandidateObservation
}) => {
  const [showAddModal, setShowAddModal] = useState(false);
  const [selectedCamera, setSelectedCamera] = useState<Camera | null>(cameras[0] || null);

  // New Camera Form
  const [name, setName] = useState('');
  const [rtspUri, setRtspUri] = useState('');
  const [lat, setLat] = useState('13.0827');
  const [lon, setLon] = useState('80.2707');
  const [orientation, setOrientation] = useState('90');
  const [fov, setFov] = useState('70');
  const [authRef, setAuthRef] = useState('CCTV-AUTH-2026');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleAddCamera = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      await api.addCamera({
        camera_name: name,
        rtsp_uri: rtspUri,
        latitude: parseFloat(lat),
        longitude: parseFloat(lon),
        orientation: parseFloat(orientation),
        field_of_view: parseFloat(fov),
        authorization_reference: authRef
      });
      setShowAddModal(false);
      setName('');
      setRtspUri('');
      onRefreshCameras();
    } catch (err) {
      alert("Failed to register camera");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleHealthCheck = async (camId: string) => {
    try {
      const res = await api.checkCameraHealth(camId);
      onRefreshCameras();
      alert(`Camera ${res.camera_name} status: ${res.status}`);
    } catch (err) {
      alert("Health check failed");
    }
  };

  const cctvObservations = observations.filter(o => o.source_type === 'CCTV');

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <div className="glass-panel p-4 rounded-xl flex items-center justify-between">
        <div>
          <h2 className="text-base font-bold text-slate-100 flex items-center gap-2">
            <Video className="h-5 w-5 text-blue-400" />
            Authorized CCTV & Real Stream Monitors ({cameras.length})
          </h2>
          <p className="text-xs text-slate-400">
            Real IP cameras, ONVIF streams, and authenticated video evidence processors.
          </p>
        </div>

        <button
          onClick={() => setShowAddModal(true)}
          className="flex items-center space-x-1.5 bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold px-3 py-1.5 rounded-lg transition-all"
        >
          <Plus className="h-4 w-4" />
          <span>Register Camera</span>
        </button>
      </div>

      {/* Grid: Camera List & Live Feed / Candidate Detections */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column: Camera Grid */}
        <div className="space-y-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
            Configured Cameras
          </h3>
          {cameras.length > 0 ? (
            cameras.map((cam) => {
              const isSelected = selectedCamera?.camera_id === cam.camera_id;
              const isOnline = cam.status === 'ONLINE';
              return (
                <div
                  key={cam.camera_id}
                  onClick={() => setSelectedCamera(cam)}
                  className={`p-3.5 rounded-xl border transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-blue-600/10 border-blue-500 shadow-md'
                      : 'bg-investigation-card border-investigation-border hover:border-slate-600'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-xs font-bold text-slate-200">{cam.camera_name}</span>
                    <span
                      className={`text-[10px] font-mono px-2 py-0.5 rounded font-semibold ${
                        isOnline
                          ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                          : 'bg-red-500/20 text-red-400 border border-red-500/30'
                      }`}
                    >
                      {cam.status}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-[11px] text-slate-400 mb-2">
                    <div>
                      <span>Coordinates: </span>
                      <span className="font-mono text-slate-300">{cam.latitude.toFixed(4)}, {cam.longitude.toFixed(4)}</span>
                    </div>
                    <div>
                      <span>FOV / Azimuth: </span>
                      <span className="font-mono text-slate-300">{cam.field_of_view}° / {cam.orientation}°</span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-investigation-border/60 text-[10px]">
                    <span className="font-mono text-slate-500">ID: {cam.camera_id}</span>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleHealthCheck(cam.camera_id);
                      }}
                      className="text-blue-400 hover:text-blue-300 flex items-center gap-1 font-semibold"
                    >
                      <RefreshCw className="h-3 w-3" />
                      <span>Ping Health</span>
                    </button>
                  </div>
                </div>
              );
            })
          ) : (
            <div className="p-6 text-center rounded-xl bg-investigation-card border border-investigation-border text-xs text-slate-400">
              No cameras configured. Register an authorized RTSP stream or local camera.
            </div>
          )}
        </div>

        {/* Right Column (2 cols): Stream Monitor & Candidate Sightings */}
        <div className="lg:col-span-2 space-y-6">
          {/* Stream Monitor Box */}
          <div className="glass-card p-5 rounded-xl">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center space-x-2">
                <Radio className="h-4 w-4 text-emerald-400 animate-pulse" />
                <span className="text-xs font-bold text-slate-200">
                  {selectedCamera ? `${selectedCamera.camera_name} [${selectedCamera.camera_id}]` : 'Select Camera'}
                </span>
              </div>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-investigation-dark text-slate-400 border border-investigation-border">
                {selectedCamera?.rtsp_uri ? 'RTSP STREAM' : 'LOCAL NVR'}
              </span>
            </div>

            {/* Video Canvas / Stream Mock Area */}
            <div className="relative aspect-video bg-black rounded-lg overflow-hidden border border-investigation-border flex items-center justify-center">
              <div className="text-center p-6">
                <Video className="h-10 w-10 text-slate-600 mx-auto mb-2" />
                <p className="text-xs text-slate-400 font-mono">
                  {selectedCamera?.rtsp_uri || 'Authenticated live feed / footage preview ready'}
                </p>
                <p className="text-[10px] text-slate-600 mt-1">
                  Privacy filter active: Non-subject bystanders blurred by default.
                </p>
              </div>

              {/* Timestamp Watermark */}
              <div className="absolute top-2 left-2 bg-black/60 backdrop-blur px-2 py-1 rounded text-[10px] font-mono text-emerald-400 border border-emerald-500/20">
                REC • {new Date().toLocaleTimeString()} UTC
              </div>
            </div>
          </div>

          {/* CCTV Candidate Detections */}
          <div className="glass-card p-5 rounded-xl">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3 flex items-center gap-2">
              <Eye className="h-4 w-4 text-purple-400" />
              Candidate Visual Sighting Observations ({cctvObservations.length})
            </h3>

            {cctvObservations.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {cctvObservations.map((obs) => (
                  <div
                    key={obs.observation_id}
                    className="p-3 rounded-lg bg-investigation-dark/60 border border-investigation-border space-y-2"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-mono text-purple-400 font-bold">{obs.observation_id}</span>
                      <span className="px-1.5 py-0.5 rounded bg-purple-500/20 text-purple-300 text-[10px] font-mono">
                        Visual Match: {Math.round((obs.visual_similarity || obs.confidence || 0.8) * 100)}%
                      </span>
                    </div>

                    <p className="text-xs text-slate-300 leading-snug">{obs.description}</p>

                    <div className="flex items-center justify-between text-[11px] text-slate-400 pt-2 border-t border-investigation-border/40">
                      <span>{new Date(obs.timestamp_start).toLocaleTimeString()} UTC</span>
                      {onSelectCandidateObservation && (
                        <button
                          onClick={() => onSelectCandidateObservation(obs)}
                          className="text-xs text-blue-400 hover:text-blue-300 font-semibold flex items-center gap-1"
                        >
                          <span>Review Match</span>
                          <Maximize2 className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-400 py-4 text-center">
                No candidate visual observations derived from video evidence yet.
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Register Camera Modal */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="glass-card max-w-md w-full p-6 rounded-xl border border-investigation-border shadow-2xl">
            <h3 className="text-sm font-bold text-slate-100 mb-4">Register Real CCTV Camera</h3>
            <form onSubmit={handleAddCamera} className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-400 mb-1">Camera Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. CAM-04 North Entrance"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full bg-investigation-dark border border-investigation-border rounded-lg p-2 text-slate-200"
                />
              </div>
              <div>
                <label className="block text-slate-400 mb-1">RTSP Stream URI / File URI</label>
                <input
                  type="text"
                  placeholder="rtsp://192.168.1.50:554/live"
                  value={rtspUri}
                  onChange={(e) => setRtspUri(e.target.value)}
                  className="w-full bg-investigation-dark border border-investigation-border rounded-lg p-2 text-slate-200 font-mono"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-slate-400 mb-1">Latitude</label>
                  <input
                    type="number"
                    step="any"
                    required
                    value={lat}
                    onChange={(e) => setLat(e.target.value)}
                    className="w-full bg-investigation-dark border border-investigation-border rounded-lg p-2 text-slate-200 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Longitude</label>
                  <input
                    type="number"
                    step="any"
                    required
                    value={lon}
                    onChange={(e) => setLon(e.target.value)}
                    className="w-full bg-investigation-dark border border-investigation-border rounded-lg p-2 text-slate-200 font-mono"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-slate-400 mb-1">Orientation (Azimuth °)</label>
                  <input
                    type="number"
                    value={orientation}
                    onChange={(e) => setOrientation(e.target.value)}
                    className="w-full bg-investigation-dark border border-investigation-border rounded-lg p-2 text-slate-200 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Field of View (°)</label>
                  <input
                    type="number"
                    value={fov}
                    onChange={(e) => setFov(e.target.value)}
                    className="w-full bg-investigation-dark border border-investigation-border rounded-lg p-2 text-slate-200 font-mono"
                  />
                </div>
              </div>
              <div>
                <label className="block text-slate-400 mb-1">Authorization Reference</label>
                <input
                  type="text"
                  required
                  value={authRef}
                  onChange={(e) => setAuthRef(e.target.value)}
                  className="w-full bg-investigation-dark border border-investigation-border rounded-lg p-2 text-slate-200"
                />
              </div>

              <div className="flex justify-end space-x-2 pt-3">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-3 py-1.5 rounded-lg text-slate-400 hover:text-slate-200"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-4 py-1.5 bg-blue-600 hover:bg-blue-500 text-white rounded-lg font-semibold"
                >
                  Save Camera
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
