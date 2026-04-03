"""
Train RandomForest on IPL data.

Supports:
  1) Ball-by-ball CSV (your IPL.csv): match_id, innings, batting_team, bowling_team,
     toss_winner, toss_decision, venue, match_won_by
  2) Match-level CSV: team1, team2, venue, toss_winner, toss_decision, winner

Default CSV path: ../data/IPL.csv
"""
from __future__ import annotations

import argparse
import json
from pathlib import Path

import joblib
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import accuracy_score
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import OneHotEncoder

ARTIFACT_DIR = Path(__file__).resolve().parent / "artifacts"
ARTIFACT_DIR.mkdir(exist_ok=True)
DEFAULT_CSV = Path(__file__).resolve().parent.parent / "data" / "IPL.csv"


def find_col(df: pd.DataFrame, *candidates: str):
    lower = {str(c).lower().strip(): c for c in df.columns}
    for name in candidates:
        if name in lower:
            return df[lower[name]]
    return None


def normalize_from_ball_by_ball(raw: pd.DataFrame) -> pd.DataFrame:
    """One row per match: team1 = innings-1 batting, team2 = innings-1 bowling."""
    need = {"match_id", "innings", "batting_team", "bowling_team", "match_won_by"}
    cols = set(raw.columns.str.lower())
    if not need.issubset(cols):
        raise ValueError("ball-by-ball format missing required columns")

    # normalize column access (CSV may have odd first column)
    c = {str(x).lower().strip(): x for x in raw.columns}
    mid = raw[c["match_id"]]
    inn = raw[c["innings"]]
    bt = raw[c["batting_team"]].astype(str).str.strip()
    bw = raw[c["bowling_team"]].astype(str).str.strip()
    tw = raw[c["toss_winner"]].astype(str).str.strip() if "toss_winner" in c else None
    td = raw[c["toss_decision"]].astype(str).str.strip() if "toss_decision" in c else None
    ven = raw[c["venue"]].astype(str).str.strip() if "venue" in c else None
    won = raw[c["match_won_by"]].astype(str).str.strip()

    df = pd.DataFrame(
        {
            "match_id": mid,
            "innings": inn,
            "batting_team": bt,
            "bowling_team": bw,
            "toss_winner": tw if tw is not None else bt,
            "toss_decision": td if td is not None else "field",
            "venue": ven if ven is not None else "unknown",
            "winner": won,
        }
    )
    df = df.sort_values(["match_id", "innings"])
    first = df.groupby("match_id", as_index=False).first()
    inn1 = df[df["innings"] == 1].drop_duplicates("match_id")
    base = inn1[
        ["match_id", "batting_team", "bowling_team", "toss_winner", "toss_decision", "venue"]
    ].rename(
        columns={
            "batting_team": "team1",
            "bowling_team": "team2",
        }
    )
    win = first[["match_id", "winner"]].rename(columns={"winner": "match_won_by"})
    out = base.merge(win, on="match_id", how="inner")
    out = out.rename(columns={"match_won_by": "winner"})
    out = out[out["winner"].notna() & (out["winner"] != "Unknown") & (out["winner"] != "nan")]
    out["toss_decision"] = out["toss_decision"].str.lower().map(
        lambda x: "bat" if x is not None and "bat" in str(x) else "field"
    )
    out = out[out["winner"].isin(out["team1"]) | out["winner"].isin(out["team2"])].copy()
    out["y"] = (out["winner"] == out["team1"]).astype(int)
    out = out.drop(columns=["match_id"])
    return out


def normalize_match_level(df: pd.DataFrame) -> pd.DataFrame:
    t1 = find_col(df, "team1", "team_1")
    t2 = find_col(df, "team2", "team_2")
    if t1 is None or t2 is None:
        raise ValueError("Need team1 and team2 (or ball-by-ball columns).")

    out = pd.DataFrame()
    out["team1"] = t1.astype(str).str.strip()
    out["team2"] = t2.astype(str).str.strip()

    v = find_col(df, "venue", "city", "stadium")
    out["venue"] = v.astype(str).str.strip() if v is not None else "unknown"

    tw = find_col(df, "toss_winner", "tosswinner")
    out["toss_winner"] = tw.astype(str).str.strip() if tw is not None else out["team1"]

    td = find_col(df, "toss_decision", "decision")
    if td is not None:
        out["toss_decision"] = td.astype(str).str.lower().map(
            lambda x: "bat" if "bat" in str(x) else "field"
        )
    else:
        out["toss_decision"] = "field"

    w = find_col(df, "winner", "match_winner", "result", "match_won_by")
    if w is None:
        raise ValueError("Need winner / match_won_by column.")
    out["winner"] = w.astype(str).str.strip()

    out = out[out["winner"].isin(out["team1"]) | out["winner"].isin(out["team2"])].copy()
    out["y"] = (out["winner"] == out["team1"]).astype(int)
    return out


def load_and_normalize(path: Path) -> pd.DataFrame:
    lower_cols = None

    def read():
        nonlocal lower_cols
        raw = pd.read_csv(path, low_memory=False)
        lower_cols = {str(c).lower().strip() for c in raw.columns}
        return raw

    raw = read()
    bb = {"match_id", "innings", "batting_team", "bowling_team", "match_won_by"}
    if bb.issubset(lower_cols):
        # faster second read with only needed columns if possible
        usecols = [
            c
            for c in raw.columns
            if str(c).lower().strip()
            in {
                "match_id",
                "innings",
                "batting_team",
                "bowling_team",
                "toss_winner",
                "toss_decision",
                "venue",
                "match_won_by",
            }
        ]
        if len(usecols) >= len(bb):
            raw = pd.read_csv(path, usecols=usecols, low_memory=False)
        return normalize_from_ball_by_ball(raw)

    return normalize_match_level(raw)


def main():
    p = argparse.ArgumentParser()
    p.add_argument(
        "--csv",
        default=str(DEFAULT_CSV),
        help=f"Path to CSV (default: {DEFAULT_CSV})",
    )
    args = p.parse_args()
    path = Path(args.csv).expanduser().resolve()
    if not path.is_file():
        raise SystemExit(f"CSV not found: {path}")

    print(f"Loading: {path}")
    data = load_and_normalize(path)
    print(f"Match rows for training: {len(data)}")

    if len(data) < 30:
        print(f"Warning: only {len(data)} valid rows. More matches improve accuracy.")

    X = data[["team1", "team2", "venue", "toss_winner", "toss_decision"]]
    y = data["y"]

    ohe = OneHotEncoder(handle_unknown="ignore", sparse_output=False)
    pre = ColumnTransformer(
        [("cat", ohe, ["team1", "team2", "venue", "toss_winner", "toss_decision"])],
        remainder="drop",
    )
    X_t = pre.fit_transform(X)

    strat = y if y.nunique() > 1 else None
    X_train, X_test, y_train, y_test = train_test_split(
        X_t, y, test_size=0.2, random_state=42, stratify=strat
    )
    clf = RandomForestClassifier(
        n_estimators=200,
        max_depth=12,
        min_samples_leaf=2,
        random_state=42,
        n_jobs=-1,
    )
    clf.fit(X_train, y_train)
    pred = clf.predict(X_test)
    acc = accuracy_score(y_test, pred)
    print(f"Hold-out accuracy: {acc:.4f}")

    joblib.dump(pre, ARTIFACT_DIR / "preprocessor.joblib")
    joblib.dump(clf, ARTIFACT_DIR / "model.joblib")
    meta = {"accuracy_estimate": float(acc), "n_samples": int(len(data)), "source_csv": str(path)}
    (ARTIFACT_DIR / "meta.json").write_text(json.dumps(meta, indent=2))
    print(f"Artifacts saved under {ARTIFACT_DIR}")


if __name__ == "__main__":
    main()
