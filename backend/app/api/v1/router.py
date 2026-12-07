from fastapi import APIRouter

from app.api.v1 import admin, auth, health, me, tts

api_router = APIRouter()

api_router.include_router(health.router)
api_router.include_router(auth.router, prefix="/auth")
api_router.include_router(tts.router, prefix="/tts")
api_router.include_router(me.router)
api_router.include_router(admin.router, prefix="/admin")
