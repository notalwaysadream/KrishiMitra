"""Download open crop recommendation training data for KrishiMitra."""

from pathlib import Path
import sys
import pandas as pd
import requests

DATA_URL = (
    "https://raw.githubusercontent.com/Gladiator07/Harvestify/"
    "master/Data-processed/crop_recommendation.csv"
)
REQUIRED_COLUMNS = [
    "N",
    "P",
    "K",
    "temperature",
    "humidity",
    "ph",
    "rainfall",
    "label",
]


def fetch_dataset(dest_path: Path, force: bool = False) -> Path:
    dest_path.parent.mkdir(parents=True, exist_ok=True)
    if dest_path.exists() and not force:
        print(f"[fetch_data] Using cached dataset at {dest_path}")
        return dest_path

    print(f"[fetch_data] Downloading dataset from {DATA_URL}...")
    resp = requests.get(DATA_URL, timeout=30)
    resp.raise_for_status()
    dest_path.write_bytes(resp.content)

    df = pd.read_csv(dest_path)
    missing = [col for col in REQUIRED_COLUMNS if col not in df.columns]
    if missing:
        raise ValueError(f"Downloaded CSV missing columns: {missing}")
    if len(df) < 1000:
        raise ValueError(f"Unexpectedly small dataset ({len(df)} rows)")

    print(
        f"[fetch_data] Saved {len(df)} rows across "
        f"{df['label'].nunique()} crops -> {dest_path}"
    )
    return dest_path


if __name__ == "__main__":
    force_flag = "--force" in sys.argv
    out_file = Path(__file__).resolve().parent / "data" / "Crop_recommendation.csv"
    fetch_dataset(out_file, force=force_flag)
