from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .routes import (
    auth, billing, insights, invites, modules,
    notifications, planets, review, sun, visit,
)
from .seed import seed


@asynccontextmanager
async def lifespan(app: FastAPI):
    seed()
    yield


app = FastAPI(
    title="MyBubble API",
    version="0.2.0",
    description="A private solar-system OS for one human (or four).",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

for r in (auth.router, sun.router, planets.router, modules.router,
          invites.router, visit.router, review.router,
          notifications.router, billing.router, insights.router):
    app.include_router(r)


@app.get("/api/health")
def health():
    return {"ok": True, "app": "mybubble"}
