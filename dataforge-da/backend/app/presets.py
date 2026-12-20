import json
from pathlib import Path
from typing import Any, Dict, List

PRESETS_FILE = Path(__file__).resolve().parents[1] / "presets.json"


def _load_all() -> Dict[str, List[Dict[str, Any]]]:
    if not PRESETS_FILE.exists():
        return {}
    try:
        return json.loads(PRESETS_FILE.read_text(encoding="utf-8"))
    except Exception:
        return {}


def _save_all(data: Dict[str, List[Dict[str, Any]]]) -> None:
    PRESETS_FILE.write_text(json.dumps(data, indent=2), encoding="utf-8")


def list_presets() -> List[Dict[str, Any]]:
    data = _load_all()
    return [
        {"name": name, "step_count": len(steps), "steps": steps}
        for name, steps in sorted(data.items())
    ]


def save_preset(name: str, steps: List[Dict[str, Any]]) -> Dict[str, Any]:
    clean_name = name.strip()
    if not clean_name:
        raise ValueError("Preset name cannot be empty.")
    if not steps:
        raise ValueError("Apply at least one cleaning step before saving a preset.")
    data = _load_all()
    data[clean_name] = steps
    _save_all(data)
    return {"name": clean_name, "step_count": len(steps), "steps": steps}


def get_preset_steps(name: str) -> List[Dict[str, Any]]:
    data = _load_all()
    if name not in data:
        raise KeyError(f"Preset '{name}' not found.")
    return data[name]
