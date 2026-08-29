"""Computer vision person detector with privacy blurring."""
import cv2
import numpy as np
import torch
from typing import List, Dict, Any, Tuple, Optional
from pathlib import Path

from backend.core.config import settings


class PersonDetector:
    def __init__(self, confidence_threshold: float = 0.40):
        self.confidence_threshold = confidence_threshold
        self.device = "cuda" if torch.cuda.is_available() else "cpu"
        self.model_name = "torchvision_fasterrcnn_resnet50_fpn"
        self.model_version = "1.0.0"
        self.model = None
        self._load_model()

    def _load_model(self):
        try:
            import torchvision.models.detection as detection
            # Initialize pretrained Faster R-CNN or fallback to HOG detector if network is isolated
            weights = detection.FasterRCNN_ResNet50_FPN_Weights.DEFAULT
            self.model = detection.fasterrcnn_resnet50_fpn(weights=weights)
            self.model.to(self.device)
            self.model.eval()
        except Exception as e:
            # Fallback to OpenCV HOG Person Detector if torchvision weights unavailable
            self.model = cv2.HOGDescriptor()
            self.model.setSVMDetector(cv2.HOGDescriptor_getDefaultPeopleDetector())
            self.model_name = "opencv_hog_people_detector"

    def detect_persons(
        self,
        frame: np.ndarray,
        blur_bystanders: bool = True,
        target_reference_bbox: Tuple[int, int, int, int] = None
    ) -> List[Dict[str, Any]]:
        """
        Detect persons in a video frame. Returns list of bounding boxes and cropped images.
        """
        h, w, _ = frame.shape
        detections = []

        if isinstance(self.model, cv2.HOGDescriptor):
            # OpenCV HOG detector fallback
            boxes, weights = self.model.detectMultiScale(frame, winStride=(8, 8), padding=(8, 8), scale=1.05)
            for i, (x, y, bw, bh) in enumerate(boxes):
                conf = float(weights[i]) if i < len(weights) else 0.5
                if conf < self.confidence_threshold:
                    continue
                x1, y1, x2, y2 = max(0, int(x)), max(0, int(y)), min(w, int(x + bw)), min(h, int(y + bh))
                crop = frame[y1:y2, x1:x2]
                detections.append({
                    "bbox": [x1, y1, x2, y2],
                    "confidence": float(conf),
                    "crop": crop,
                    "area": (x2 - x1) * (y2 - y1)
                })
        else:
            # PyTorch Torchvision Detection
            img_tensor = torch.from_numpy(frame).permute(2, 0, 1).float() / 255.0
            img_tensor = img_tensor.unsqueeze(0).to(self.device)
            with torch.no_grad():
                predictions = self.model(img_tensor)[0]

            boxes = predictions["boxes"].cpu().numpy()
            labels = predictions["labels"].cpu().numpy()
            scores = predictions["scores"].cpu().numpy()

            # Label 1 is 'person' in COCO dataset
            for i in range(len(boxes)):
                if labels[i] == 1 and scores[i] >= self.confidence_threshold:
                    x1, y1, x2, y2 = boxes[i].astype(int)
                    x1, y1, x2, y2 = max(0, x1), max(0, y1), min(w, x2), min(h, y2)
                    if (x2 - x1) < 10 or (y2 - y1) < 20:
                        continue
                    crop = frame[y1:y2, x1:x2]
                    detections.append({
                        "bbox": [int(x1), int(y1), int(x2), int(y2)],
                        "confidence": float(scores[i]),
                        "crop": crop,
                        "area": int((x2 - x1) * (y2 - y1))
                    })

        return detections

    @staticmethod
    def apply_privacy_blur(frame: np.ndarray, keep_bbox: Optional[List[int]] = None, blur_boxes: List[List[int]] = None) -> np.ndarray:
        """
        Privacy-by-design: Blurs unconfirmed bystanders and background subjects.
        """
        output = frame.copy()
        if not blur_boxes:
            return output

        for bbox in blur_boxes:
            x1, y1, x2, y2 = bbox
            if keep_bbox and keep_bbox == bbox:
                continue
            # Blur face / body region
            sub_img = output[y1:y2, x1:x2]
            if sub_img.size > 0:
                blurred = cv2.GaussianBlur(sub_img, (51, 51), 30)
                output[y1:y2, x1:x2] = blurred
        return output
