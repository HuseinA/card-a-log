from fastapi import APIRouter, Depends, HTTPException, Request, Response
from sqlalchemy.orm import Session

from app import auth
from app.database import get_db
from app.models import LoginSession
from app.schemas import CodeIn, LoginIn

public = APIRouter(prefix="/auth", tags=["login"])
router = APIRouter(prefix="/auth", tags=["login"])


@public.post("/login", status_code=204)
def login(data: LoginIn, request: Request, response: Response, db: Session = Depends(get_db)):
    who = auth.visitor(request)
    auth.check_not_blocked(who)
    if not auth.code_is_right(db, data.code):
        auth.add_wrong(who)
        raise HTTPException(401, "That code isn't right")
    auth.forget_wrong(who)
    auth.start_session(db, response, request.headers.get("user-agent"))


@public.post("/logout", status_code=204)
def logout(request: Request, response: Response, db: Session = Depends(get_db)):
    auth.end_session(db, request)
    auth.clear_cookie(response)


@router.post("/code", status_code=204)
def change_code(data: CodeIn, request: Request, session: LoginSession = Depends(auth.require_login),
                db: Session = Depends(get_db)):
    """Also logs out every other device."""
    who = auth.visitor(request)
    auth.check_not_blocked(who)
    if not auth.code_is_right(db, data.current):
        auth.add_wrong(who)
        raise HTTPException(422, "The current code isn't right")
    try:
        auth.save_code(db, data.new)
    except ValueError as error:
        raise HTTPException(422, str(error))
    auth.end_other_sessions(db, session.id)
    db.commit()
