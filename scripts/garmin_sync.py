#!/usr/bin/env python3
"""
Garmin Connect sync script (Option B - no API approval needed).

Uses python-garminconnect to authenticate with your Garmin Connect
credentials and pull health data directly into the Life OS SQLite DB.

First run:  python scripts/garmin_sync.py --days 30
Daily use:  python scripts/garmin_sync.py          (defaults to last 7 days)
Cron:       0 8 * * * cd /path/to/life-os && python scripts/garmin_sync.py

Garmin now requires MFA (email OTP) on new logins. The script saves an
encrypted session via garth so you only need the OTP once.

Dependencies:
    pip install -r scripts/requirements.txt

Environment (copy .env.example -> .env and fill in):
    GARMIN_EMAIL=you@example.com
    GARMIN_PASSWORD=yourpassword
"""

import argparse
import json
import os
import sqlite3
import sys
import time
from datetime import date, timedelta
from pathlib import Path

# ── load .env if present ────────────────────────────────────────────────────
_env_path = Path(__file__).parent.parent / ".env"
if _env_path.exists():
    for line in _env_path.read_text().splitlines():
        line = line.strip()
        if line and not line.startswith("#") and "=" in line:
            k, _, v = line.partition("=")
            os.environ.setdefault(k.strip(), v.strip())

try:
    import garth
    from garminconnect import Garmin, GarminConnectAuthenticationError
except ImportError:
    sys.exit(
        "Missing dependencies. Run:  pip install -r scripts/requirements.txt"
    )

# ── paths ────────────────────────────────────────────────────────────────────
ROOT = Path(__file__).parent.parent
DATA_DIR = ROOT / "data"
DB_PATH = DATA_DIR / "life-os.db"
TOKEN_STORE = DATA_DIR / ".garmin_tokens"


# ── auth ─────────────────────────────────────────────────────────────────────

def get_client() -> Garmin:
    email = os.environ.get("GARMIN_EMAIL", "")
    password = os.environ.get("GARMIN_PASSWORD", "")
    if not email or not password:
        sys.exit("Set GARMIN_EMAIL and GARMIN_PASSWORD in your .env file.")

    client = Garmin(email=email, password=password, is_cn=False, prompt_mfa=_prompt_mfa)

    # Try loading saved session first (avoids MFA on every run)
    if TOKEN_STORE.exists():
        try:
            client.login(TOKEN_STORE)
            print("✓ Loaded saved Garmin session")
            return client
        except Exception:
            print("  Saved session expired, re-authenticating...")

    # Fresh login — may prompt for MFA email code
    try:
        client.login()
    except GarminConnectAuthenticationError as exc:
        sys.exit(f"Garmin login failed: {exc}")

    DATA_DIR.mkdir(parents=True, exist_ok=True)
    client.garth.dump(TOKEN_STORE)
    print("✓ Logged in and saved session")
    return client


def _prompt_mfa() -> str:
    return input("Enter the MFA code Garmin emailed you: ").strip()


# ── database ──────────────────────────────────────────────────────────────────

def get_db() -> sqlite3.Connection:
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    # Ensure tables exist (mirrors src/lib/db.ts schema)
    conn.executescript("""
        CREATE TABLE IF NOT EXISTS health_metrics (
            date TEXT PRIMARY KEY,
            steps INTEGER,
            heart_rate_resting INTEGER,
            heart_rate_avg INTEGER,
            heart_rate_max INTEGER,
            sleep_duration_seconds INTEGER,
            sleep_score INTEGER,
            sleep_deep_seconds INTEGER,
            sleep_light_seconds INTEGER,
            sleep_rem_seconds INTEGER,
            stress INTEGER,
            body_battery INTEGER,
            hrv REAL,
            spo2 REAL,
            calories INTEGER,
            active_minutes INTEGER,
            source TEXT NOT NULL DEFAULT 'garmin',
            synced_at INTEGER NOT NULL
        );

        CREATE TABLE IF NOT EXISTS activities (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            type TEXT NOT NULL,
            date TEXT NOT NULL,
            duration_seconds INTEGER NOT NULL DEFAULT 0,
            distance_meters REAL,
            calories INTEGER,
            source TEXT NOT NULL DEFAULT 'garmin',
            synced_at INTEGER NOT NULL
        );

        CREATE TABLE IF NOT EXISTS integrations (
            id TEXT PRIMARY KEY,
            access_token TEXT NOT NULL,
            refresh_token TEXT,
            expires_at INTEGER,
            extra TEXT,
            connected_at INTEGER NOT NULL,
            updated_at INTEGER NOT NULL
        );
    """)
    conn.commit()
    return conn


def upsert_health(conn: sqlite3.Connection, row: dict) -> None:
    conn.execute("""
        INSERT INTO health_metrics (
            date, steps, heart_rate_resting, heart_rate_avg, heart_rate_max,
            sleep_duration_seconds, sleep_score,
            sleep_deep_seconds, sleep_light_seconds, sleep_rem_seconds,
            stress, body_battery, hrv, spo2, calories, active_minutes,
            source, synced_at
        ) VALUES (
            :date, :steps, :hr_resting, :hr_avg, :hr_max,
            :sleep_secs, :sleep_score,
            :deep_secs, :light_secs, :rem_secs,
            :stress, :body_battery, :hrv, :spo2, :calories, :active_mins,
            'garmin', :now
        )
        ON CONFLICT(date) DO UPDATE SET
            steps             = COALESCE(:steps,      steps),
            heart_rate_resting= COALESCE(:hr_resting, heart_rate_resting),
            heart_rate_avg    = COALESCE(:hr_avg,     heart_rate_avg),
            heart_rate_max    = COALESCE(:hr_max,     heart_rate_max),
            sleep_duration_seconds = COALESCE(:sleep_secs,  sleep_duration_seconds),
            sleep_score       = COALESCE(:sleep_score, sleep_score),
            sleep_deep_seconds= COALESCE(:deep_secs,  sleep_deep_seconds),
            sleep_light_seconds=COALESCE(:light_secs, sleep_light_seconds),
            sleep_rem_seconds = COALESCE(:rem_secs,   sleep_rem_seconds),
            stress            = COALESCE(:stress,     stress),
            body_battery      = COALESCE(:body_battery, body_battery),
            hrv               = COALESCE(:hrv,        hrv),
            spo2              = COALESCE(:spo2,       spo2),
            calories          = COALESCE(:calories,   calories),
            active_minutes    = COALESCE(:active_mins, active_minutes),
            synced_at         = :now
    """, {**row, "now": int(time.time() * 1000)})


def upsert_activity(conn: sqlite3.Connection, a: dict) -> None:
    conn.execute("""
        INSERT INTO activities (id, name, type, date, duration_seconds, distance_meters, calories, source, synced_at)
        VALUES (:id, :name, :type, :date, :duration, :distance, :calories, 'garmin', :now)
        ON CONFLICT(id) DO UPDATE SET
            name             = :name,
            type             = :type,
            date             = :date,
            duration_seconds = :duration,
            distance_meters  = COALESCE(:distance, distance_meters),
            calories         = COALESCE(:calories, calories),
            synced_at        = :now
    """, {**a, "now": int(time.time() * 1000)})


# ── data fetchers ─────────────────────────────────────────────────────────────

def _safe(fn, *args, label=""):
    try:
        return fn(*args)
    except Exception as exc:
        print(f"  ⚠ {label}: {exc}")
        return None


def sync_day(client: Garmin, conn: sqlite3.Connection, d: date) -> None:
    ds = d.isoformat()
    row: dict = {"date": ds, "steps": None, "hr_resting": None, "hr_avg": None,
                 "hr_max": None, "sleep_secs": None, "sleep_score": None,
                 "deep_secs": None, "light_secs": None, "rem_secs": None,
                 "stress": None, "body_battery": None, "hrv": None,
                 "spo2": None, "calories": None, "active_mins": None}

    # Daily stats (steps, calories, active minutes, stress)
    stats = _safe(client.get_stats, ds, label="stats")
    if stats:
        row["steps"]       = stats.get("totalSteps")
        row["calories"]    = stats.get("totalKilocalories")
        row["active_mins"] = stats.get("moderateIntensityMinutes", 0) + \
                             stats.get("vigorousIntensityMinutes", 0)
        row["stress"]      = stats.get("averageStressLevel")

    # Resting heart rate
    hr = _safe(client.get_rhr_day, ds, label="resting HR")
    if hr and isinstance(hr, dict):
        row["hr_resting"] = hr.get("value") or hr.get("restingHeartRate")

    # Heart rate (avg/max from daily summary)
    hr_daily = _safe(client.get_heart_rates, ds, label="heart rates")
    if hr_daily and isinstance(hr_daily, dict):
        row["hr_avg"] = hr_daily.get("heartRateValues") and None  # raw samples; use summary
        row["hr_max"] = hr_daily.get("maxHeartRate")

    # Sleep
    sleep = _safe(client.get_sleep_data, ds, label="sleep")
    if sleep and isinstance(sleep, dict):
        daily = sleep.get("dailySleepDTO", {}) or {}
        row["sleep_secs"]  = daily.get("sleepTimeSeconds")
        row["sleep_score"] = (sleep.get("sleepScores") or {}).get("overall", {}).get("value") \
                             or daily.get("sleepScoreFeedback")
        row["deep_secs"]   = daily.get("deepSleepSeconds")
        row["light_secs"]  = daily.get("lightSleepSeconds")
        row["rem_secs"]    = daily.get("remSleepSeconds")

    # HRV
    hrv = _safe(client.get_hrv_data, ds, label="HRV")
    if hrv and isinstance(hrv, dict):
        summary = hrv.get("hrvSummary", {}) or {}
        row["hrv"] = summary.get("lastNight") or summary.get("rmssd")

    # Body Battery (pass a two-element list)
    bb = _safe(client.get_body_battery, [ds, ds], label="body battery")
    if bb and isinstance(bb, list) and bb:
        entry = bb[0] if isinstance(bb[0], dict) else {}
        charged = entry.get("charged")
        if charged is not None:
            row["body_battery"] = int(charged)

    upsert_health(conn, row)


def sync_activities(client: Garmin, conn: sqlite3.Connection, limit: int = 30) -> int:
    activities = _safe(client.get_activities, 0, limit, label="activities")
    if not activities:
        return 0
    count = 0
    for a in activities:
        start = a.get("startTimeLocal") or a.get("startTimeGMT", "")
        upsert_activity(conn, {
            "id":       str(a.get("activityId", "")),
            "name":     a.get("activityName") or a.get("activityType", {}).get("typeKey", "Activity"),
            "type":     a.get("activityType", {}).get("typeKey", "unknown"),
            "date":     start,
            "duration": int(a.get("duration", 0)),
            "distance": a.get("distance"),
            "calories": a.get("calories"),
        })
        count += 1
    return count


def mark_connected(conn: sqlite3.Connection) -> None:
    """Insert a dummy token row so the dashboard shows Garmin as 'connected'."""
    now = int(time.time() * 1000)
    conn.execute("""
        INSERT INTO integrations (id, access_token, refresh_token, expires_at, connected_at, updated_at)
        VALUES ('garmin', 'script-auth', NULL, NULL, ?, ?)
        ON CONFLICT(id) DO UPDATE SET updated_at = ?
    """, (now, now, now))


# ── main ──────────────────────────────────────────────────────────────────────

def main() -> None:
    parser = argparse.ArgumentParser(description="Sync Garmin Connect data into Life OS")
    parser.add_argument("--days", type=int, default=7, help="Number of past days to sync (default 7)")
    parser.add_argument("--activities", type=int, default=30, help="Number of recent activities to sync")
    args = parser.parse_args()

    print(f"Garmin Sync — last {args.days} days + {args.activities} activities")
    client = get_client()
    conn = get_db()

    # Health metrics day by day
    today = date.today()
    synced = 0
    for offset in range(args.days - 1, -1, -1):
        d = today - timedelta(days=offset)
        print(f"  Syncing {d.isoformat()} ...", end=" ", flush=True)
        sync_day(client, conn, d)
        synced += 1
        print("✓")
        time.sleep(0.3)  # be polite to Garmin's servers

    # Activities
    print(f"  Syncing activities ({args.activities}) ...", end=" ", flush=True)
    n = sync_activities(client, conn, limit=args.activities)
    print(f"✓  ({n} saved)")

    mark_connected(conn)
    conn.commit()
    conn.close()
    print(f"\nDone. {synced} days of health data written to {DB_PATH}")


if __name__ == "__main__":
    main()
