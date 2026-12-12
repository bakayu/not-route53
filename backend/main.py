from fastapi import FastAPI

app = FastAPI(title="Route 53 Environment API")


@app.get("/health")
async def health():
    return {"status": "ok"}
