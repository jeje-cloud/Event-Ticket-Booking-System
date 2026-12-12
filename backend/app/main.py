from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException
import os

from dotenv import load_dotenv

from app.auth import router as auth_router
from app.events import router as events_router
from app.bookings import router as bookings_router
from fastapi.middleware.cors import CORSMiddleware

load_dotenv()

app = FastAPI(title="Event Booking API")
app.include_router(auth_router)
app.include_router(events_router)
app.include_router(bookings_router)

# Configurable CORS origins
allowed_origins = [
	origin.strip()
	for origin in os.getenv(
		"CORS_ORIGINS",
		"http://localhost:5173,http://127.0.0.1:5173,http://localhost:5174,http://127.0.0.1:5174",
	).split(",")
	if origin.strip()
]

app.add_middleware(
	CORSMiddleware,
	allow_origins=allowed_origins,
	allow_credentials=True,
	allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
	allow_headers=["Authorization", "Content-Type"],
)


@app.exception_handler(StarletteHTTPException)
async def http_error_handler(request: Request, exc: StarletteHTTPException) -> JSONResponse:
	del request
	if isinstance(exc.detail, dict) and {"code", "message"} <= exc.detail.keys():
		error = exc.detail
	else:
		error = {"code": "http_error", "message": str(exc.detail)}
	return JSONResponse(
		status_code=exc.status_code,
		content={"error": error},
		headers=exc.headers,
	)


@app.exception_handler(RequestValidationError)
async def validation_error_handler(
	request: Request, exc: RequestValidationError
) -> JSONResponse:
	del request
	return JSONResponse(
		status_code=422,
		content={"error": {"code": "validation_error", "message": "Request data is invalid."}},
	)


@app.get("/health")
def health() -> dict[str, str]:
	return {"status": "ok"}
