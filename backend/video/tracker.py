"""Multi-Object Tracking (ByteTrack / SORT style) across CCTV video frames."""
import numpy as np
from typing import List, Dict, Any, Tuple


def calculate_iou(bbox1: List[int], bbox2: List[int]) -> float:
    """Calculate Intersection over Union (IoU) between two bounding boxes."""
    x1 = max(bbox1[0], bbox2[0])
    y1 = max(bbox1[1], bbox2[1])
    x2 = min(bbox1[2], bbox2[2])
    y2 = min(bbox1[3], bbox2[3])

    intersection_area = max(0, x2 - x1) * max(0, y2 - y1)
    area1 = (bbox1[2] - bbox1[0]) * (bbox1[3] - bbox1[1])
    area2 = (bbox2[2] - bbox2[0]) * (bbox2[3] - bbox2[1])

    union_area = area1 + area2 - intersection_area
    if union_area <= 0:
        return 0.0
    return intersection_area / union_area


class SingleTrack:
    def __init__(self, track_id: int, bbox: List[int], confidence: float, frame_idx: int, crop: np.ndarray):
        self.track_id = track_id
        self.bbox = bbox
        self.confidence = confidence
        self.start_frame = frame_idx
        self.end_frame = frame_idx
        self.crops = [crop]
        self.bbox_history = [bbox]
        self.confidence_history = [confidence]
        self.time_since_update = 0
        self.hits = 1

    def update(self, bbox: List[int], confidence: float, frame_idx: int, crop: np.ndarray):
        self.bbox = bbox
        self.confidence = confidence
        self.end_frame = frame_idx
        self.crops.append(crop)
        self.bbox_history.append(bbox)
        self.confidence_history.append(confidence)
        self.time_since_update = 0
        self.hits += 1

    def predict(self):
        self.time_since_update += 1


class MultiObjectTracker:
    def __init__(self, max_age: int = 30, min_hits: int = 3, iou_threshold: float = 0.3):
        self.max_age = max_age
        self.min_hits = min_hits
        self.iou_threshold = iou_threshold
        self.tracks: List[SingleTrack] = []
        self.completed_tracks: List[SingleTrack] = []
        self.next_track_id = 1

    def update(self, detections: List[Dict[str, Any]], frame_idx: int) -> List[Dict[str, Any]]:
        """
        Update tracker with new frame detections. Returns current active matched tracks.
        """
        for t in self.tracks:
            t.predict()

        matched_tracks = []
        unmatched_dets = list(range(len(detections)))
        unmatched_tracks = list(range(len(self.tracks)))

        if len(self.tracks) > 0 and len(detections) > 0:
            # Build IoU cost matrix
            iou_matrix = np.zeros((len(self.tracks), len(detections)), dtype=np.float32)
            for t_idx, track in enumerate(self.tracks):
                for d_idx, det in enumerate(detections):
                    iou_matrix[t_idx, d_idx] = calculate_iou(track.bbox, det["bbox"])

            # Greedy matching on highest IoU
            while True:
                max_iou = np.max(iou_matrix) if iou_matrix.size > 0 else 0
                if max_iou < self.iou_threshold:
                    break
                t_idx, d_idx = np.unravel_index(np.argmax(iou_matrix), iou_matrix.shape)
                track = self.tracks[t_idx]
                det = detections[d_idx]

                track.update(det["bbox"], det["confidence"], frame_idx, det["crop"])
                matched_tracks.append({
                    "track_id": track.track_id,
                    "bbox": track.bbox,
                    "confidence": track.confidence,
                    "crop": det["crop"]
                })

                iou_matrix[t_idx, :] = -1
                iou_matrix[:, d_idx] = -1
                if d_idx in unmatched_dets:
                    unmatched_dets.remove(d_idx)
                if t_idx in unmatched_tracks:
                    unmatched_tracks.remove(t_idx)

        # Create new tracks for unmatched detections
        for d_idx in unmatched_dets:
            det = detections[d_idx]
            new_track = SingleTrack(
                track_id=self.next_track_id,
                bbox=det["bbox"],
                confidence=det["confidence"],
                frame_idx=frame_idx,
                crop=det["crop"]
            )
            self.next_track_id += 1
            self.tracks.append(new_track)
            matched_tracks.append({
                "track_id": new_track.track_id,
                "bbox": new_track.bbox,
                "confidence": new_track.confidence,
                "crop": det["crop"]
            })

        # Retire dead tracks
        surviving_tracks = []
        for track in self.tracks:
            if track.time_since_update > self.max_age:
                if track.hits >= self.min_hits:
                    self.completed_tracks.append(track)
            else:
                surviving_tracks.append(track)
        self.tracks = surviving_tracks

        return matched_tracks

    def finalize(self) -> List[SingleTrack]:
        """Finalize and return all completed tracks."""
        for t in self.tracks:
            if t.hits >= self.min_hits:
                self.completed_tracks.append(t)
        self.tracks = []
        return self.completed_tracks
