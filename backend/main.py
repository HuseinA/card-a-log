from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import APIRouter, Depends, FastAPI, HTTPException, Request
from fastapi.responses import FileResponse, JSONResponse
from sqlalchemy import text

from app import auth
from app.config import settings
from app.database import SessionLocal, engine, one_change_at_a_time
from app.routers import collections, items, login
from app.routers import settings as choices


@asynccontextmanager
async def start(app: FastAPI):
    with SessionLocal() as db:
        auth.first_code(db)
        if settings.demo:
            from app import demo
            demo.fill(db)
    yield


app = FastAPI(title="card-a-log", lifespan=start, docs_url=None, redoc_url=None, openapi_url=None)

# No login needed
public = APIRouter(prefix="/api")
public.include_router(login.public)


@public.get("/health")
def health():
    with engine.connect() as db:
        db.execute(text("select 1"))
    return {"status": "ok"}


# Everything added here needs a login
private = APIRouter(prefix="/api", dependencies=[Depends(auth.require_login), Depends(one_change_at_a_time)])
LOCKED = (login.router, collections.router, items.router, choices.router)
for router in LOCKED:
    private.include_router(router)

app.include_router(public)
app.include_router(private)

SMALL_BODY, UPLOAD_BODY = 1024 * 1024, 10 * settings.max_image_mb * 1024 * 1024 + 1024 * 1024
POLICY = ("default-src 'self'; img-src 'self' blob: data:; style-src 'self' 'unsafe-inline'; "
          "object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'")


@app.middleware("http")
async def limits_and_headers(request: Request, call_next):
    """Refuse huge requests before reading them, and send the usual safety headers."""
    if request.method in ("POST", "PUT", "PATCH"):
        upload = request.url.path.endswith("/images") and auth.COOKIE in request.cookies
        size = request.headers.get("content-length", "")
        if "transfer-encoding" in request.headers or (size and not size.isdigit()):
            return JSONResponse({"detail": "Send the size of the request"}, 411)
        if int(size or 0) > (UPLOAD_BODY if upload else SMALL_BODY):
            return JSONResponse({"detail": "That is too big"}, 413)
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["Referrer-Policy"] = "same-origin"
    response.headers["Content-Security-Policy"] = POLICY
    if request.url.path.startswith("/api") and "cache-control" not in response.headers:
        response.headers["Cache-Control"] = "no-store"
    return response


# --- the built React files ---

@app.api_route("/api/{rest:path}", methods=["GET", "POST", "PUT", "PATCH", "DELETE"], include_in_schema=False)
def unknown_api(rest: str):
    raise HTTPException(404, "Not found")


@app.get("/{path:path}", include_in_schema=False)
def page(path: str):
    """Send the file if there is one. Any other address is a page that React draws."""
    folder = Path(settings.frontend_dir).resolve()
    file = (folder / path).resolve()
    if path and file.is_relative_to(folder) and file.is_file():
        forever = path.startswith("assets/")   # these file names change with their contents
        return FileResponse(file, headers={"Cache-Control": "public, max-age=31536000, immutable" if forever else "no-cache"})
    if path.startswith("assets/") or not (folder / "index.html").is_file():
        raise HTTPException(404, "Not found")
    return FileResponse(folder / "index.html", headers={"Cache-Control": "no-cache"})
