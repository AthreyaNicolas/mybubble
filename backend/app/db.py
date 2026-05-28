"""
Mock MongoDB-style in-memory persistence layer.

The store mimics a Mongo client: it exposes a `.collection(name)` accessor that
returns a thin wrapper supporting insert_one / find / find_one / update_one /
delete_one with dict-shaped documents and ObjectId-like 24-hex string _ids.

Swap-in plan for real Mongo:
    1. pip install motor
    2. Replace `MockCollection` with `motor.motor_asyncio.AsyncIOMotorCollection`
    3. Make the methods async and await them at call sites (routes/*)
    4. Replace `_new_oid` with `bson.ObjectId`
"""
from __future__ import annotations

import os
import secrets
import threading
from typing import Any, Iterable


def _new_oid() -> str:
    """Generate a 24-hex string that looks like a Mongo ObjectId."""
    return secrets.token_hex(12)


class MockCollection:
    def __init__(self, name: str) -> None:
        self.name = name
        self._docs: list[dict[str, Any]] = []
        self._lock = threading.Lock()

    def insert_one(self, doc: dict[str, Any]) -> dict[str, Any]:
        with self._lock:
            if "_id" not in doc:
                doc["_id"] = _new_oid()
            self._docs.append(doc)
            return doc

    def insert_many(self, docs: Iterable[dict[str, Any]]) -> None:
        for d in docs:
            self.insert_one(d)

    def find(self, query: dict[str, Any] | None = None) -> list[dict[str, Any]]:
        query = query or {}
        return [d for d in self._docs if _matches(d, query)]

    def find_one(self, query: dict[str, Any]) -> dict[str, Any] | None:
        for d in self._docs:
            if _matches(d, query):
                return d
        return None

    def update_one(self, query: dict[str, Any], update: dict[str, Any]) -> bool:
        with self._lock:
            for d in self._docs:
                if _matches(d, query):
                    if "$set" in update:
                        d.update(update["$set"])
                    else:
                        d.update(update)
                    return True
            return False

    def delete_one(self, query: dict[str, Any]) -> bool:
        with self._lock:
            for i, d in enumerate(self._docs):
                if _matches(d, query):
                    self._docs.pop(i)
                    return True
            return False

    def count(self, query: dict[str, Any] | None = None) -> int:
        return len(self.find(query))


def _matches(doc: dict[str, Any], query: dict[str, Any]) -> bool:
    for k, v in query.items():
        if doc.get(k) != v:
            return False
    return True


class MockMongo:
    def __init__(self) -> None:
        self._collections: dict[str, MockCollection] = {}

    def collection(self, name: str) -> MockCollection:
        if name not in self._collections:
            self._collections[name] = MockCollection(name)
        return self._collections[name]


db = MockMongo()
