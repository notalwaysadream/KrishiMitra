"""Load or download training CSV data for KrishiMitra."""

import os
from pathlib import Path
import sys
import pandas as pd
import requests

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


def fetch_dataset(dest_path: Path, source_url: str | None = None, force: bool = False) -> Path:
    dest_path.parent.mkdir(parents=True, exist_ok=True)
    if dest_path.exists() and not force:
        print(f"[fetch_data] Using cached dataset at {dest_path}")
        return dest_path

    url = source_url or os.environ.get("KRISHIMITRA_DATA_URL")
    if not url:
        raise FileNotFoundError(
            f"No dataset found at {dest_path}. Place your training CSV there or pass --url <csv_url>."
        )

    print("[fetch_data] Downloading training dataset...")
    resp = requests.get(url, timeout=30)
    resp.raise_for_status()
    dest_path.write_bytes(resp.content)

    df = pd.read_csv(dest_path)
    missing = [col for col in REQUIRED_COLUMNS if col not in df.columns]
    if missing:
        raise ValueError(f"CSV missing required columns: {missing}")

    print(
        f"[fetch_data] Saved {len(df)} rows across "
        f"{df['label'].nunique()} crops -> {dest_path}"
    )
    return dest_path


if __name__ == "__main__":
    force_flag = "--force" in sys.argv
    url_arg = next((a.split("=", 1)[1] for a in sys.argv if a.startswith("--url=")), None)
    out_file = Path(__file__).resolve().parent / "data" / "Crop_recommendation.csv"
    fetch_dataset(out_file, source_url=url_arg, force=force_flag)
