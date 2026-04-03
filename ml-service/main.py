"""
FastAPI service: match outcome probabilities via trained RandomForest or demo fallback.
"""
from __future__ import annotations

import json
from pathlib import Path

import joblib
import numpy as np
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

ARTIFACT_DIR = Path(__file__).resolve().parent / "artifacts"
PRE_PATH = ARTIFACT_DIR / "preprocessor.joblib"
MODEL_PATH = ARTIFACT_DIR / "model.joblib"
META_PATH = ARTIFACT_DIR / "meta.json"

app = FastAPI(title="IPL Match ML Service", version="1.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

_pre = None
_clf = None
_meta: dict = {}


def load_artifacts():
    global _pre, _clf, _meta
    if PRE_PATH.exists() and MODEL_PATH.exists():
        _pre = joblib.load(PRE_PATH)
        _clf = joblib.load(MODEL_PATH)
        if META_PATH.exists():
            _meta = json.loads(META_PATH.read_text())
    else:
        _pre, _clf = None, None
        _meta = {"note": "No trained model — using deterministic demo estimator"}


@app.on_event("startup")
def startup():
    load_artifacts()


class MatchIn(BaseModel):
    team1: str = Field(..., min_length=1)
    team2: str = Field(..., min_length=1)
    venue: str = ""
    toss_winner: str = ""
    toss_decision: str = "field"


def demo_probabilities(team1: str, team2: str, venue: str, toss_winner: str, toss_decision: str):
    """Deterministic pseudo-probabilities when no model is trained (for UI dev)."""
    s = f"{team1}|{team2}|{venue}|{toss_winner}|{toss_decision}"
    h = hash(s) % 10000 / 10000.0
    # skew slightly by toss
    base = 0.5 + 0.08 * (1 if toss_winner.strip() == team1.strip() else -1)
    p1 = float(np.clip(base + (h - 0.5) * 0.35, 0.08, 0.92))
    return p1, 1.0 - p1


@app.get("/health")
def health():
    return {
        "ok": True,
        "model_loaded": _clf is not None,
        "meta": _meta,
    }


@app.post("/predict/match")
def predict_match(body: MatchIn):
    row = {
        "team1": body.team1.strip(),
        "team2": body.team2.strip(),
        "venue": body.venue.strip() or "unknown",
        "toss_winner": body.toss_winner.strip() or body.team1.strip(),
        "toss_decision": "bat" if "bat" in body.toss_decision.lower() else "field",
    }

    if _pre is not None and _clf is not None:
        import pandas as pd

        X = pd.DataFrame([row])
        Xt = _pre.transform(X)
        proba = _clf.predict_proba(Xt)[0]
        # class order: sklearn uses sorted classes — 0 = team1 loses? We trained y = team1 wins
        # Binary: classes [0, 1] — 1 means team1 wins
        if list(_clf.classes_) == [0, 1]:
            p_team1 = float(proba[1])
        else:
            p_team1 = float(np.max(proba))
        p_team2 = 1.0 - p_team1
        winner = row["team1"] if p_team1 >= p_team2 else row["team2"]
    else:
        p_team1, p_team2 = demo_probabilities(**row)
        winner = row["team1"] if p_team1 >= p_team2 else row["team2"]

    version = "rf_trained" if _clf is not None else "demo_fallback"
    return {
        "predicted_winner": winner,
        "win_probability_team1": round(p_team1, 4),
        "win_probability_team2": round(p_team2, 4),
        "model_version": version,
        "features_used": row,
    }


@app.post("/reload-model")
def reload_model():
    load_artifacts()
    return health()
