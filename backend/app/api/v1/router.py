from fastapi import APIRouter

from app.api.v1 import auth, customers, health, pricing, products, sales, settings, users

api_router = APIRouter()
api_router.include_router(health.router)
api_router.include_router(auth.router)
api_router.include_router(users.router)
api_router.include_router(products.router)
api_router.include_router(customers.router)
api_router.include_router(sales.router)
api_router.include_router(pricing.router)
api_router.include_router(settings.router)
