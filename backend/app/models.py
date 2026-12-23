"""ORM models for SiteScan assessments, users, and batch jobs."""
from datetime import datetime, timezone
from sqlalchemy import Boolean, Column, DateTime, Float, ForeignKey, Integer, JSON, String, Text
from sqlalchemy.orm import relationship
from .database import Base


def utcnow():
    return datetime.now(timezone.utc)


class User(Base):
    __tablename__ = "users"

    id = Column(String(64), primary_key=True, index=True)
    email = Column(String(255), unique=True, index=True, nullable=False)
    name = Column(String(120), nullable=False)
    role = Column(String(32), nullable=False, default="coordinator")
    password_hash = Column(String(255), nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow)

    assessments = relationship("Assessment", back_populates="owner")


class Assessment(Base):
    __tablename__ = "assessments"

    id = Column(String(64), primary_key=True, index=True)
    title = Column(String(160), nullable=False)
    disaster_type = Column(String(32), nullable=False)
    mode = Column(String(16), nullable=False, default="demo")
    width = Column(Integer, nullable=False)
    height = Column(Integer, nullable=False)
    georeferenced = Column(Boolean, default=False, nullable=False)
    bounds_json = Column(JSON, nullable=True)
    thresholds_json = Column(JSON, nullable=False)
    buildings_json = Column(JSON, nullable=False)
    summary_json = Column(JSON, nullable=False)
    disclaimer = Column(Text, nullable=False)
    owner_id = Column(String(64), ForeignKey("users.id"), nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow)

    owner = relationship("User", back_populates="assessments")


class BatchJob(Base):
    __tablename__ = "batch_jobs"

    id = Column(String(64), primary_key=True, index=True)
    name = Column(String(160), nullable=False)
    status = Column(String(32), nullable=False, default="queued")
    progress = Column(Float, nullable=False, default=0.0)
    items_json = Column(JSON, nullable=False)
    created_by = Column(String(64), ForeignKey("users.id"), nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)
