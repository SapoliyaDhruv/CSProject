from dataclasses import dataclass, field
from typing import Any, Dict, List
import uuid

import pandas as pd


@dataclass
class StepRecord:
    action: str
    params: Dict[str, Any]
    summary: str


@dataclass
class DatasetSession:
    session_id: str
    original_df: pd.DataFrame
    current_df: pd.DataFrame
    meta: Dict[str, Any]
    history: List[pd.DataFrame] = field(default_factory=list)
    steps: List[StepRecord] = field(default_factory=list)

    def push_state(self, new_df: pd.DataFrame, action: str, params: Dict[str, Any], summary: str) -> None:
        self.history.append(self.current_df.copy())
        self.current_df = new_df
        self.steps.append(StepRecord(action=action, params=params, summary=summary))

    def undo(self) -> bool:
        if not self.history:
            return False
        self.current_df = self.history.pop()
        self.steps.pop()
        return True

    def reset(self) -> None:
        self.current_df = self.original_df.copy()
        self.history.clear()
        self.steps.clear()


class SessionStore:
    def __init__(self) -> None:
        self._sessions: Dict[str, DatasetSession] = {}

    def create(self, df: pd.DataFrame, meta: Dict[str, Any]) -> DatasetSession:
        sid = str(uuid.uuid4())[:8]
        session = DatasetSession(
            session_id=sid,
            original_df=df.copy(),
            current_df=df.copy(),
            meta=meta,
        )
        self._sessions[sid] = session
        return session

    def get(self, session_id: str) -> DatasetSession:
        if session_id not in self._sessions:
            raise KeyError(f"Session '{session_id}' not found.")
        return self._sessions[session_id]


store = SessionStore()
