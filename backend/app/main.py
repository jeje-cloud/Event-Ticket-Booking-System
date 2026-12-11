from fastapi import FastAPI

app = FastAPI(title="Event Booking API")


@app.get("/health")
def health() -> dict[str, str]:
	return {"status": "ok"}
