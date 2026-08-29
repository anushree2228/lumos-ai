"""Person Re-Identification (Re-ID) feature extraction and visual similarity matching."""
import cv2
import numpy as np
import torch
from typing import Dict, Any, List, Optional, Tuple


class ReIDExtractor:
    def __init__(self):
        self.device = "cuda" if torch.cuda.is_available() else "cpu"
        self.model_name = "torchvision_resnet50_reid"
        self.model_version = "1.0.0"
        self.feature_dim = 128
        self.model = None
        self._init_model()

    def _init_model(self):
        try:
            import torchvision.models as models
            # Standard ResNet50 backbone feature extractor
            weights = models.ResNet50_Weights.DEFAULT
            base_model = models.resnet50(weights=weights)
            # Remove final classification layer to produce raw feature embedding
            self.model = torch.nn.Sequential(*list(base_model.children())[:-1])
            self.model.to(self.device)
            self.model.eval()
        except Exception:
            # Fallback color histogram + spatial feature representation if weights download is restricted
            self.model = None
            self.model_name = "color_spatial_hist_reid"

    def extract_features(self, crop: np.ndarray) -> Dict[str, Any]:
        """
        Extract multi-signal visual representations from a person crop:
        1. Deep appearance embedding vector (normalized 128/512-dim)
        2. Color histograms (upper garment & lower garment)
        3. Aspect ratio / proportions
        """
        if crop is None or crop.size == 0 or crop.shape[0] < 10 or crop.shape[1] < 10:
            return {
                "embedding": [0.0] * 32,
                "color_features": {},
                "aspect_ratio": 1.0
            }

        h, w, _ = crop.shape
        aspect_ratio = float(h / max(w, 1))

        # Upper garment (top 50%) and lower garment (bottom 50%)
        upper_crop = crop[: h // 2, :]
        lower_crop = crop[h // 2 :, :]

        upper_hsv = cv2.cvtColor(upper_crop, cv2.COLOR_BGR2HSV) if upper_crop.size > 0 else None
        lower_hsv = cv2.cvtColor(lower_crop, cv2.COLOR_BGR2HSV) if lower_crop.size > 0 else None

        # Compute 16-bin Hue histogram for upper and lower garment
        upper_hist = cv2.calcHist([upper_hsv], [0], None, [16], [0, 180]) if upper_hsv is not None else np.zeros((16, 1))
        lower_hist = cv2.calcHist([lower_hsv], [0], None, [16], [0, 180]) if lower_hsv is not None else np.zeros((16, 1))

        upper_hist = (upper_hist / (np.sum(upper_hist) + 1e-6)).flatten().tolist()
        lower_hist = (lower_hist / (np.sum(lower_hist) + 1e-6)).flatten().tolist()

        if self.model is not None:
            # Deep ResNet embedding
            resized = cv2.resize(crop, (128, 256))
            img_tensor = torch.from_numpy(resized).permute(2, 0, 1).float() / 255.0
            img_tensor = img_tensor.unsqueeze(0).to(self.device)
            with torch.no_grad():
                feat = self.model(img_tensor).squeeze().cpu().numpy()
            # Pool to 128-dim and normalize
            if len(feat.shape) > 0 and feat.size > 128:
                feat = feat[:128]
            norm = np.linalg.norm(feat)
            if norm > 0:
                feat = feat / norm
            embedding = feat.tolist()
        else:
            # Spatial multi-channel representation
            resized = cv2.resize(crop, (32, 64))
            feat = cv2.cvtColor(resized, cv2.COLOR_BGR2YCrCb).flatten()
            norm = np.linalg.norm(feat)
            if norm > 0:
                feat = feat / norm
            embedding = feat[:64].tolist()

        return {
            "embedding": embedding,
            "color_features": {
                "upper_hue_hist": upper_hist,
                "lower_hue_hist": lower_hist
            },
            "aspect_ratio": aspect_ratio
        }

    @staticmethod
    def compute_cosine_similarity(vec1: List[float], vec2: List[float]) -> float:
        """Compute cosine similarity between two feature vectors (0.0 to 1.0)."""
        if not vec1 or not vec2:
            return 0.0
        min_len = min(len(vec1), len(vec2))
        v1 = np.array(vec1[:min_len], dtype=np.float32)
        v2 = np.array(vec2[:min_len], dtype=np.float32)

        norm1 = np.linalg.norm(v1)
        norm2 = np.linalg.norm(v2)
        if norm1 == 0 or norm2 == 0:
            return 0.0

        sim = float(np.dot(v1, v2) / (norm1 * norm2))
        # Clamp to [0, 1] range
        return max(0.0, min(1.0, (sim + 1.0) / 2.0 if sim < 0 else sim))

    @staticmethod
    def compute_transition_score(
        visual_similarity: float,
        distance_meters: float,
        time_diff_seconds: float,
        max_walking_speed_kmh: float = 6.0,
        max_vehicle_speed_kmh: float = 120.0,
        source_reliability: float = 0.95
    ) -> Tuple[float, float, float, bool]:
        """
        Calculates calibrated transition score:
        TransitionScore = VisualSimilarity * TemporalPlausibility * SpatialPlausibility * SourceReliability
        Returns (transition_score, spatial_plausibility, temporal_plausibility, is_feasible)
        """
        if time_diff_seconds <= 0:
            time_diff_seconds = 1.0  # Prevent division by zero

        # Speed required in km/h
        speed_kmh = (distance_meters / 1000.0) / (time_diff_seconds / 3600.0)

        # Walking feasibility (0 to 6 km/h)
        # Vehicle feasibility (up to 120 km/h)
        if speed_kmh > max_vehicle_speed_kmh:
            # Physically impossible
            return 0.0, 0.0, 0.0, False

        # Spatial plausibility based on distance
        # Nearby cameras have higher prior probability than distant ones
        spatial_plausibility = max(0.1, 1.0 - min(1.0, distance_meters / 15000.0))

        # Temporal plausibility:
        # Ideal walking: 3 - 5 km/h
        # Ideal driving: 20 - 60 km/h
        if speed_kmh <= max_walking_speed_kmh:
            temporal_plausibility = 0.95
        elif speed_kmh <= 40.0:
            temporal_plausibility = 0.85
        elif speed_kmh <= max_vehicle_speed_kmh:
            temporal_plausibility = 0.65
        else:
            temporal_plausibility = 0.0

        transition_score = (
            visual_similarity *
            temporal_plausibility *
            spatial_plausibility *
            source_reliability
        )

        return float(transition_score), float(spatial_plausibility), float(temporal_plausibility), True
