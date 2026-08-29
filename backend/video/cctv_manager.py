"""CCTV stream connector, camera health manager, and video processing engine."""
import cv2
import os
import numpy as np
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import List, Dict, Any, Optional, Tuple
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, update

from backend.core.config import settings
from backend.core.constants import (
    CameraStatus, ObservationStatus, SourceType, ProcessingStatus, VerificationStatus
)
from backend.models.models import (
    Camera, CameraHealthLog, VideoFrame, PersonTrack, Observation, CaseSubject, Evidence, generate_uuid
)
from backend.video.detector import PersonDetector
from backend.video.tracker import MultiObjectTracker
from backend.reid.extractor import ReIDExtractor


class CCTVManager:
    def __init__(self):
        self.detector = PersonDetector(confidence_threshold=settings.DETECTION_CONFIDENCE_THRESHOLD)
        self.reid = ReIDExtractor()

    @staticmethod
    async def check_camera_health(camera: Camera) -> Tuple[CameraStatus, Optional[str]]:
        """
        Verify live connection to real camera via RTSP/HTTP stream or video source.
        """
        if not camera.enabled:
            return CameraStatus.OFFLINE, "Camera administratively disabled"

        target_uri = camera.rtsp_uri or camera.onvif_uri
        if not target_uri:
            return CameraStatus.OFFLINE, "No RTSP or ONVIF URI configured"

        # Check if local video file or network RTSP
        try:
            cap = cv2.VideoCapture(target_uri)
            if not cap.isOpened():
                return CameraStatus.OFFLINE, "Unable to establish RTSP/video stream connection"
            ret, frame = cap.read()
            cap.release()
            if not ret or frame is None:
                return CameraStatus.STREAM_ERROR, "Stream opened but failed to capture video frame"
            return CameraStatus.ONLINE, None
        except Exception as e:
            return CameraStatus.STREAM_ERROR, f"Stream exception: {str(e)}"

    async def process_video_evidence(
        self,
        db: AsyncSession,
        evidence: Evidence,
        case_subject: Optional[CaseSubject] = None,
        camera: Optional[Camera] = None,
        sample_fps: float = 2.0  # Process 2 frames per second
    ) -> Dict[str, Any]:
        """
        Process authentic video evidence through detection, tracking, Re-ID, and observation creation.
        """
        video_path = evidence.raw_file_reference
        if not os.path.exists(video_path):
            raise FileNotFoundError(f"Video evidence file not found at {video_path}")

        cap = cv2.VideoCapture(video_path)
        if not cap.isOpened():
            raise ValueError(f"Failed to open video file {video_path}")

        fps = cap.get(cv2.CAP_PROP_FPS) or 25.0
        total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
        frame_interval = max(1, int(fps / sample_fps))

        tracker = MultiObjectTracker(max_age=15, min_hits=2, iou_threshold=0.25)

        base_time = evidence.original_timestamp
        processed_frames_count = 0
        all_detections_count = 0
        candidate_matches: List[Dict[str, Any]] = []

        frame_idx = 0
        while cap.isOpened():
            ret, frame = cap.read()
            if not ret or frame is None:
                break

            if frame_idx % frame_interval == 0:
                frame_time = base_time + timedelta(seconds=(frame_idx / fps))

                # Step 1: Detect persons
                detections = self.detector.detect_persons(frame, blur_bystanders=settings.BLUR_BYSTANDERS)
                all_detections_count += len(detections)

                # Step 2: Track persons
                active_tracks = tracker.update(detections, frame_idx)

                # Save sample frame record
                frame_filename = f"frm_{evidence.evidence_id}_{frame_idx}.jpg"
                frame_path = settings.THUMBNAIL_DIR / frame_filename
                cv2.imwrite(str(frame_path), frame)

                vframe = VideoFrame(
                    evidence_id=evidence.evidence_id,
                    camera_id=camera.camera_id if camera else None,
                    frame_number=frame_idx,
                    timestamp=frame_time,
                    file_path=str(frame_path),
                    detections_count=len(detections)
                )
                db.add(vframe)

                # Step 3: Re-ID & Feature comparison against CaseSubject if reference is provided
                if case_subject and case_subject.reference_embedding:
                    ref_embed = case_subject.reference_embedding
                    for trk in active_tracks:
                        crop = trk["crop"]
                        features = self.reid.extract_features(crop)
                        sim = self.reid.compute_cosine_similarity(features["embedding"], ref_embed)

                        if sim >= settings.REID_SIMILARITY_THRESHOLD:
                            # Save thumbnail of candidate crop
                            thumb_filename = f"thumb_{evidence.evidence_id}_trk{trk['track_id']}_{frame_idx}.jpg"
                            thumb_path = settings.THUMBNAIL_DIR / thumb_filename
                            cv2.imwrite(str(thumb_path), crop)

                            candidate_matches.append({
                                "track_id": trk["track_id"],
                                "frame_idx": frame_idx,
                                "timestamp": frame_time,
                                "bbox": trk["bbox"],
                                "confidence": trk["confidence"],
                                "visual_similarity": sim,
                                "thumbnail_path": str(thumb_path),
                                "features": features
                            })

                processed_frames_count += 1

            frame_idx += 1

        cap.release()

        # Step 4: Aggregate candidate observations from tracks
        observations_created = []
        # Group by track_id to create consolidated visual observations
        tracks_grouped: Dict[int, List[Dict[str, Any]]] = {}
        for m in candidate_matches:
            tracks_grouped.setdefault(m["track_id"], []).append(m)

        for track_id, matches in tracks_grouped.items():
            best_match = max(matches, key=lambda x: x["visual_similarity"])
            start_time = min(m["timestamp"] for m in matches)
            end_time = max(m["timestamp"] for m in matches)
            avg_sim = float(np.mean([m["visual_similarity"] for m in matches]))
            avg_det_conf = float(np.mean([m["confidence"] for m in matches]))

            # Overall candidate observation confidence
            overall_confidence = float(0.6 * avg_sim + 0.4 * avg_det_conf)

            cam_lat = camera.latitude if camera else None
            cam_lon = camera.longitude if camera else None
            cam_name = camera.camera_name if camera else evidence.source_name

            desc = (
                f"Candidate visual match in CCTV track #{track_id} at {cam_name}. "
                f"Visual similarity: {avg_sim:.2f}, Detection confidence: {avg_det_conf:.2f}."
            )

            obs = Observation(
                case_id=evidence.case_id,
                subject_id=case_subject.subject_id if case_subject else None,
                source_type=SourceType.CCTV.value,
                source_id=camera.camera_id if camera else evidence.source_uri_or_device_id,
                evidence_id=evidence.evidence_id,
                event_type="CCTV_CANDIDATE_SIGHTING",
                timestamp_start=start_time,
                timestamp_end=end_time,
                time_uncertainty_seconds=2.0,
                latitude=cam_lat,
                longitude=cam_lon,
                spatial_uncertainty_meters=15.0 if camera else 50.0,
                description=desc,
                confidence=overall_confidence,
                source_reliability=0.95,
                status=ObservationStatus.DERIVED.value,  # Algorithmically generated
                human_verified=False,
                verification_status=VerificationStatus.UNREVIEWED.value,
                thumbnail_url=f"/storage/thumbnails/{Path(best_match['thumbnail_path']).name}",
                visual_similarity=avg_sim,
                temporal_plausibility=1.0,
                spatial_plausibility=1.0,
                raw_metadata={
                    "track_id": track_id,
                    "frame_count": len(matches),
                    "best_bbox": best_match["bbox"],
                    "color_features": best_match["features"]["color_features"]
                }
            )
            db.add(obs)
            observations_created.append(obs)

        # Update evidence processing status
        evidence.processing_status = ProcessingStatus.COMPLETED.value
        evidence.confidence = float(np.mean([o.confidence for o in observations_created])) if observations_created else 0.0
        evidence.model_used = f"{self.detector.model_name}+{self.reid.model_name}"
        evidence.model_version = "1.0.0"

        await db.commit()

        return {
            "evidence_id": evidence.evidence_id,
            "processed_frames": processed_frames_count,
            "total_detections": all_detections_count,
            "candidate_observations": len(observations_created),
            "status": "COMPLETED"
        }
