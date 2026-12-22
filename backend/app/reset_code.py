"""Forgot the code? Run: python -m app.reset_code"""
import getpass

from sqlalchemy import delete

from app import auth
from app.database import SessionLocal
from app.models import LoginSession

if __name__ == "__main__":
    with SessionLocal() as db:
        try:
            auth.save_code(db, getpass.getpass("New code: "))
        except ValueError as error:
            raise SystemExit(str(error))
        db.execute(delete(LoginSession))
        db.commit()
    print("Saved. Every device has to log in again.")
