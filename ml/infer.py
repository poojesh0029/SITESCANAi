"""Inference utilities converting Siamese U-Net masks to building polygons."""
from typing import Any, Dict, List
import cv2
import numpy as np
from PIL import Image
import torch

from .model import SiameseResNet34UNet

DAMAGE_LABELS = ["no-damage", "minor-damage", "major-damage", "destroyed"]
IMAGENET_MEAN = np.array([0.485, 0.456, 0.406], dtype=np.float32)
IMAGENET_STD = np.array([0.229, 0.224, 0.225], dtype=np.float32)


def _preprocess(img: Image.Image) -> torch.Tensor:
    arr = np.asarray(img.convert("RGB"), dtype=np.float32) / 255.0
    arr = (arr - IMAGENET_MEAN) / IMAGENET_STD
    return torch.from_numpy(arr.transpose(2, 0, 1)).unsqueeze(0)


def _reliability(conf: float) -> str:
    if conf >= 0.78:
        return "High"
    if conf >= 0.60:
        return "Moderate"
    return "Review Recommended"


def run_pair_inference(
    pre_image: Image.Image,
    post_image: Image.Image,
    weights_path: str,
    det_threshold: float = 0.45,
    dmg_threshold: float = 0.40,
    min_area_px: int = 300,
) -> Dict[str, Any]:
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    model = SiameseResNet34UNet(pretrained=False).to(device)
    model.load_state_dict(torch.load(weights_path, map_location=device))
    model.eval()

    width, height = pre_image.size
    with torch.no_grad():
        loc_logits, dmg_logits = model(_preprocess(pre_image).to(device), _preprocess(post_image).to(device))
        loc_prob = torch.sigmoid(loc_logits)[0, 0].cpu().numpy()
        dmg_probs = torch.softmax(dmg_logits, dim=1)[0].cpu().numpy()

    binary = (loc_prob >= det_threshold).astype(np.uint8)
    contours, _ = cv2.findContours(binary, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    buildings: List[Dict[str, Any]] = []

    for idx, cnt in enumerate(contours, start=1):
        area = int(cv2.contourArea(cnt))
        if area < min_area_px:
            continue
        mask = np.zeros_like(binary)
        cv2.drawContours(mask, [cnt], -1, 1, thickness=-1)
        fg = mask == 1
        mean_probs = dmg_probs[1:, fg].mean(axis=1)
        cls_idx = int(np.argmax(mean_probs))
        conf = float(mean_probs[cls_idx])
        if conf < dmg_threshold:
            continue
        approx = cv2.approxPolyDP(cnt, 2.0, True)
        poly = [[int(pt[0][0]), int(pt[0][1])] for pt in approx]
        buildings.append(
            {
                "id": f"BLD-{idx:03d}",
                "polygon": poly,
                "damage_class": DAMAGE_LABELS[cls_idx],
                "confidence": round(conf, 3),
                "localization_confidence": round(float(loc_prob[fg].mean()), 3),
                "reliability": _reliability(conf),
                "area_px": area,
            }
        )

    return {
        "mode": "model",
        "width": width,
        "height": height,
        "georeferenced": False,
        "buildings": buildings,
        "disclaimer": "Decision-support only — does not replace ground verification.",
    }
