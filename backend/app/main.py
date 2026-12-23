"""SiteScan FastAPI entry point for standalone Python / GPU deployments."""
import io
import json
import os
from pathlib import Path
from typing import Optional

from fastapi import Depends, FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from PIL import Image
from sqlalchemy.orm import Session

from .database import Base, engine, get_db
from .schemas import ModelMetricsResponse

Base.metadata.create_all(bind=engine)

WEIGHTS_PATH = os.getenv("MODEL_WEIGHTS_PATH", "").strip()
WEIGHTS_LOADED = bool(WEIGHTS_PATH and Path(WEIGHTS_PATH).is_file())
EVAL_METRICS_PATH = Path(os.getenv("EVAL_METRICS_PATH", "data/eval_metrics.json"))
MAX_BYTES = 10 * 1024 * 1024
ALLOWED_FORMATS = {"PNG", "JPEG", "WEBP"}

app = FastAPI(
    title="SiteScan Humanitarian Damage Assessment API",
    version="1.0.0",
    description="Decision-support API for pre/post satellite damage assessment. Does not replace ground verification.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=os.getenv("ALLOWED_ORIGINS", "http://localhost:3000").split(","),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def _validate_image(upload: UploadFile, content: bytes) -> Image.Image:
    if len(content) > MAX_BYTES:
        raise HTTPException(status_code=400, detail=f"{upload.filename} exceeds 10 MB limit.")
    try:
        img = Image.open(io.BytesIO(content))
        img.verify()
        if img.format not in ALLOWED_FORMATS:
            raise HTTPException(status_code=400, detail=f"Unsupported format: {img.format}. Use PNG, JPEG, or WebP.")
        return Image.open(io.BytesIO(content)).convert("RGB")
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Invalid image file: {exc}") from exc


@app.get("/api/health")
def health(db: Session = Depends(get_db)):
    _ = db
    return {
        "status": "ok",
        "service": "SiteScan FastAPI",
        "mode": "model" if WEIGHTS_LOADED else "demo",
        "weights_loaded": WEIGHTS_LOADED,
    }


@app.get("/api/model/metrics", response_model=ModelMetricsResponse)
def model_metrics():
    if EVAL_METRICS_PATH.is_file():
        data = json.loads(EVAL_METRICS_PATH.read_text(encoding="utf-8"))
        return ModelMetricsResponse(
            mode="model" if WEIGHTS_LOADED else "demo",
            evaluated=True,
            status_label="Evaluated on xBD test split",
            model_architecture="Siamese ResNet34 U-Net (xView2 dual-head)",
            dataset="xBD (xView2)",
            weights_loaded=WEIGHTS_LOADED,
            overall=data.get("overall", {}),
            per_class_f1=data.get("per_class_f1", {}),
        )
    return ModelMetricsResponse(
        mode="demo",
        evaluated=False,
        status_label="Not yet evaluated",
        model_architecture="Siamese ResNet34 U-Net (xView2 dual-head)",
        dataset="xBD (xView2)",
        weights_loaded=WEIGHTS_LOADED,
        overall={
            "xview2_score": None,
            "localization_f1": None,
            "damage_macro_f1": None,
            "mean_iou": None,
        },
        per_class_f1={
            "no-damage": None,
            "minor-damage": None,
            "major-damage": None,
            "destroyed": None,
        },
    )


@app.post("/api/assessments/predict")
async def predict_damage(
    pre_image: UploadFile = File(...),
    post_image: UploadFile = File(...),
    detection_confidence: float = Form(0.45),
    damage_confidence: float = Form(0.40),
    weights_path: Optional[str] = Form(None),
):
    pre_bytes = await pre_image.read()
    post_bytes = await post_image.read()
    pre = _validate_image(pre_image, pre_bytes)
    post = _validate_image(post_image, post_bytes)

    if pre.size != post.size:
        raise HTTPException(
            status_code=400,
            detail=f"Pre ({pre.size[0]}x{pre.size[1]}) and post ({post.size[0]}x{post.size[1]}) dimensions must match.",
        )

    effective_weights = weights_path or WEIGHTS_PATH
    if not effective_weights or not Path(effective_weights).is_file():
        return {
            "mode": "demo",
            "width": pre.size[0],
            "height": pre.size[1],
            "georeferenced": False,
            "message": "Trained weights not found; configure MODEL_WEIGHTS_PATH to run Siamese ResNet34 U-Net inference.",
            "thresholds": {
                "detection_confidence": detection_confidence,
                "damage_confidence": damage_confidence,
            },
            "disclaimer": "Decision-support only — does not replace ground verification.",
        }

    from ml.infer import run_pair_inference  # type: ignore

    return run_pair_inference(
        pre_image=pre,
        post_image=post,
        weights_path=effective_weights,
        det_threshold=detection_confidence,
        dmg_threshold=damage_confidence,
    )
