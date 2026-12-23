"""Pydantic schemas for FastAPI validation and response serialization."""
from typing import Dict, List, Literal, Optional, Tuple
from pydantic import BaseModel, Field

DamageClass = Literal["no-damage", "minor-damage", "major-damage", "destroyed"]


class Thresholds(BaseModel):
    detection_confidence: float = Field(0.45, ge=0.1, le=0.95)
    damage_confidence: float = Field(0.40, ge=0.1, le=0.95)
    min_building_area_px: int = Field(450, ge=100, le=5000)
    grid_cols: int = Field(4, ge=2, le=8)
    grid_rows: int = Field(3, ge=2, le=8)


class GeoBounds(BaseModel):
    south: float = Field(..., ge=-90, le=90)
    west: float = Field(..., ge=-180, le=180)
    north: float = Field(..., ge=-90, le=90)
    east: float = Field(..., ge=-180, le=180)


class BuildingPolygon(BaseModel):
    id: str
    polygon: List[Tuple[int, int]]
    damage_class: DamageClass
    confidence: float = Field(..., ge=0.0, le=1.0)
    localization_confidence: float = Field(..., ge=0.0, le=1.0)
    reliability: Literal["High", "Moderate", "Review Recommended"]
    area_px: int
    zone_id: str


class PredictionResponse(BaseModel):
    assessment_id: str
    mode: Literal["demo", "model"]
    width: int
    height: int
    georeferenced: bool
    bounds: Optional[GeoBounds] = None
    buildings: List[BuildingPolygon]
    summary: Dict[str, object]
    disclaimer: str = (
        "Decision-support only — does not replace ground verification."
    )


class ModelMetricsResponse(BaseModel):
    mode: Literal["demo", "model"]
    evaluated: bool
    status_label: str
    model_architecture: str
    dataset: str
    weights_loaded: bool
    overall: Dict[str, Optional[float]]
    per_class_f1: Dict[DamageClass, Optional[float]]
