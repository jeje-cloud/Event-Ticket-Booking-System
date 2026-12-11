from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

from app.auth import router as auth_router
from app.events import router as events_router

app = FastAPI(title="Event Booking API")
app.include_router(auth_router)
app.include_router(events_router)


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
