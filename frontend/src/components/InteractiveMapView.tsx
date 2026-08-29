import React, { useEffect, useRef, useState } from 'react';
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { 
  Layers, MapPin, Eye, CheckCircle2, AlertTriangle, 
  GitFork, ShieldCheck, Maximize2, Compass
} from 'lucide-react';
import { Observation, Camera, CandidateRoute, Case } from '../lib/api';

interface InteractiveMapProps {
  activeCase: Case | null;
  observations: Observation[];
  cameras: Camera[];
  routes: CandidateRoute[];
  travelEnvelope?: any;
  onSelectObservation?: (obs: Observation) => void;
}

export const InteractiveMapView: React.FC<InteractiveMapProps> = ({
  activeCase,
  observations,
  cameras,
  routes,
  travelEnvelope,
  onSelectObservation
}) => {
  const mapContainer = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);

  // Layer Visibility Toggles
  const [showConfirmed, setShowConfirmed] = useState(true);
  const [showDerived, setShowDerived] = useState(true);
  const [showCameras, setShowCameras] = useState(true);
  const [showRoutes, setShowRoutes] = useState(true);
  const [showEnvelope, setShowEnvelope] = useState(true);

  const [selectedObs, setSelectedObs] = useState<Observation | null>(null);

  // Center coordinate determination
  const validCoords = observations.filter(o => o.latitude && o.longitude);
  const centerLat = validCoords.length > 0 ? validCoords[0].latitude! : 13.0827;
  const centerLon = validCoords.length > 0 ? validCoords[0].longitude! : 80.2707;

  useEffect(() => {
    if (!mapContainer.current) return;

    const map = new maplibregl.Map({
      container: mapContainer.current,
      style: {
        version: 8,
        sources: {
          osm: {
            type: 'raster',
            tiles: [
              'https://a.tile.openstreetmap.org/{z}/{x}/{y}.png',
              'https://b.tile.openstreetmap.org/{z}/{x}/{y}.png'
            ],
            tileSize: 256,
            attribution: '&copy; OpenStreetMap Contributors'
          }
        },
        layers: [
          {
            id: 'osm-tiles',
            type: 'raster',
            source: 'osm',
            minzoom: 0,
            maxzoom: 19
          }
        ]
      },
      center: [centerLon, centerLat],
      zoom: 13
    });

    mapRef.current = map;

    map.on('load', () => {
      // Add Travel Envelope GeoJSON polygon if present
      if (travelEnvelope && travelEnvelope.walking_envelope) {
        map.addSource('travel-envelope-source', {
          type: 'geojson',
          data: travelEnvelope.walking_envelope.geojson
        });

        map.addLayer({
          id: 'travel-envelope-layer',
          type: 'fill',
          source: 'travel-envelope-source',
          paint: {
            'fill-color': '#8b5cf6',
            'fill-opacity': 0.15
          }
        });

        map.addLayer({
          id: 'travel-envelope-outline',
          type: 'line',
          source: 'travel-envelope-source',
          paint: {
            'line-color': '#8b5cf6',
            'line-width': 2,
            'line-dasharray': [2, 2]
          }
        });
      }

      // Add Candidate Routes
      routes.forEach((route, idx) => {
        if (route.coordinates_json && route.coordinates_json.length > 1) {
          const routeGeoJSON: any = {
            type: 'Feature',
            geometry: {
              type: 'LineString',
              coordinates: route.coordinates_json.map(pt => [pt[1], pt[0]])
            }
          };

          const sourceId = `route-source-${route.route_id}`;
          map.addSource(sourceId, {
            type: 'geojson',
            data: routeGeoJSON
          });

          map.addLayer({
            id: `route-layer-${route.route_id}`,
            type: 'line',
            source: sourceId,
            paint: {
              'line-color': idx === 0 ? '#3b82f6' : '#a855f7',
              'line-width': idx === 0 ? 4 : 2,
              'line-opacity': 0.85
            }
          });
        }
      });
    });

    // Render Markers for Observations
    observations.forEach((obs) => {
      if (!obs.latitude || !obs.longitude) return;

      const isConfirmed = obs.status === 'CONFIRMED' || obs.human_verified;
      const el = document.createElement('div');
      el.className = `h-6 w-6 rounded-full flex items-center justify-center cursor-pointer shadow-lg transition-transform hover:scale-125 ${
        isConfirmed
          ? 'bg-cyan-500 text-black border-2 border-white ring-2 ring-cyan-500/50'
          : 'bg-purple-600 text-white border-2 border-purple-300 ring-2 ring-purple-500/50'
      }`;
      el.innerHTML = `<span style="font-size: 10px; font-weight: bold;">${obs.source_type[0]}</span>`;

      el.addEventListener('click', () => {
        setSelectedObs(obs);
      });

      new maplibregl.Marker({ element: el })
        .setLngLat([obs.longitude, obs.latitude])
        .addTo(map);
    });

    // Render Camera Markers with FOV indication
    cameras.forEach((cam) => {
      const el = document.createElement('div');
      el.className = 'h-5 w-5 rounded-md bg-slate-900 border border-emerald-400 flex items-center justify-center text-emerald-400 shadow cursor-pointer';
      el.innerHTML = '<span style="font-size: 9px;">📹</span>';
      el.title = `${cam.camera_name} (FOV: ${cam.field_of_view}°)`;

      new maplibregl.Marker({ element: el })
        .setLngLat([cam.longitude, cam.latitude])
        .addTo(map);
    });

    return () => {
      map.remove();
    };
  }, [observations, cameras, routes, travelEnvelope]);

  return (
    <div className="relative h-[75vh] w-full rounded-xl overflow-hidden border border-investigation-border glass-panel">
      {/* Mapbox/MapLibre Canvas */}
      <div ref={mapContainer} className="h-full w-full" />

      {/* Floating Layer Controls */}
      <div className="absolute top-4 left-4 glass-card p-3 rounded-lg border border-investigation-border shadow-xl space-y-2 z-10 text-xs">
        <span className="font-bold text-slate-200 block uppercase tracking-wider text-[10px] mb-1 flex items-center gap-1.5">
          <Layers className="h-3.5 w-3.5 text-blue-400" />
          Map Layers
        </span>
        <label className="flex items-center space-x-2 text-slate-300 cursor-pointer">
          <input
            type="checkbox"
            checked={showConfirmed}
            onChange={(e) => setShowConfirmed(e.target.checked)}
            className="rounded bg-investigation-dark border-slate-600 text-cyan-500"
          />
          <span className="flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-cyan-400" />
            Confirmed Sightings
          </span>
        </label>
        <label className="flex items-center space-x-2 text-slate-300 cursor-pointer">
          <input
            type="checkbox"
            checked={showDerived}
            onChange={(e) => setShowDerived(e.target.checked)}
            className="rounded bg-investigation-dark border-slate-600 text-purple-500"
          />
          <span className="flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-purple-400" />
            Derived CCTV/Witness
          </span>
        </label>
        <label className="flex items-center space-x-2 text-slate-300 cursor-pointer">
          <input
            type="checkbox"
            checked={showCameras}
            onChange={(e) => setShowCameras(e.target.checked)}
            className="rounded bg-investigation-dark border-slate-600 text-emerald-500"
          />
          <span className="flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-emerald-400" />
            Authorized Cameras
          </span>
        </label>
        <label className="flex items-center space-x-2 text-slate-300 cursor-pointer">
          <input
            type="checkbox"
            checked={showEnvelope}
            onChange={(e) => setShowEnvelope(e.target.checked)}
            className="rounded bg-investigation-dark border-slate-600 text-purple-400"
          />
          <span className="flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-purple-500/40 border border-purple-400" />
            Travel Envelope (Reachable)
          </span>
        </label>
      </div>

      {/* Observation Provenance Inspector Popover */}
      {selectedObs && (
        <div className="absolute bottom-4 right-4 glass-card p-4 rounded-xl border border-investigation-border shadow-2xl max-w-sm w-full z-10 text-xs">
          <div className="flex items-center justify-between mb-2 pb-2 border-b border-investigation-border/60">
            <span className="font-mono font-bold text-blue-400">{selectedObs.observation_id}</span>
            <button
              onClick={() => setSelectedObs(null)}
              className="text-slate-400 hover:text-slate-200"
            >
              ✕
            </button>
          </div>

          <div className="space-y-2 text-slate-300">
            <div className="flex items-center justify-between">
              <span className="text-slate-500">Status</span>
              <span className={`px-2 py-0.5 rounded font-semibold text-[10px] ${
                selectedObs.status === 'CONFIRMED'
                  ? 'bg-cyan-500/20 text-cyan-300'
                  : 'bg-purple-500/20 text-purple-300'
              }`}>
                {selectedObs.status}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500">Timestamp</span>
              <span className="font-mono">{new Date(selectedObs.timestamp_start).toLocaleString()} UTC</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500">Source</span>
              <span>{selectedObs.source_type} ({selectedObs.source_id})</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500">Confidence</span>
              <span className="font-mono font-semibold text-emerald-400">
                {Math.round((selectedObs.confidence || 0.8) * 100)}%
              </span>
            </div>
            <div className="pt-2 border-t border-investigation-border/40">
              <span className="text-slate-500 block mb-1">Description</span>
              <p className="text-xs text-slate-200">{selectedObs.description}</p>
            </div>
            <div className="flex items-center justify-between pt-2 text-[11px] text-slate-400">
              <span>Evidence ID:</span>
              <span className="font-mono text-blue-400">{selectedObs.evidence_id}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
