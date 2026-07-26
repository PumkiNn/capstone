import time
import hashlib
import os
import secrets
import smtplib
from datetime import datetime, timedelta, timezone
from email.message import EmailMessage

from flask import Blueprint, jsonify, request, session
from flask_bcrypt import Bcrypt
from flask_sqlalchemy import SQLAlchemy
import database
from security import CSRF_SESSION_KEY, get_client_ip, password_message, rate_limit, sanitize_text, valid_email, validate_password


db = SQLAlchemy()
bcrypt = Bcrypt()

auth_bp = Blueprint("auth", __name__, url_prefix="/api/auth")
FAILED_LOGINS = {}
LOCK_SECONDS = 10 * 60
RESET_TOKEN_MINUTES = 30


class User(db.Model):
    __tablename__ = "users"

    id = db.Column(db.Integer, primary_key=True)
    email = db.Column(db.String(255), unique=True, nullable=False, index=True)
    password = db.Column(db.String(255), nullable=False)
    role = db.Column(db.String(20), nullable=False, default="Candidate")


def hash_token(token):
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def send_reset_email(email, reset_url):
    host = os.environ.get("SMTP_HOST", "").strip()
    port = int(os.environ.get("SMTP_PORT", "587"))
    username = os.environ.get("SMTP_USERNAME", "").strip()
    password = os.environ.get("SMTP_PASSWORD", "")
    sender = os.environ.get("SMTP_FROM", username or "privacy@traittracker.local").strip()
    if not host or not username or not password:
        return False

    message = EmailMessage()
    message["Subject"] = "Reset your TraitTracker password"
    message["From"] = sender
    message["To"] = email
    message.set_content(
        f"Use this secure link to reset your TraitTracker password. The link expires in {RESET_TOKEN_MINUTES} minutes.\n\n{reset_url}\n\nIf you did not request this, you can ignore this email."
    )

    with smtplib.SMTP(host, port, timeout=15) as server:
        server.starttls()
        server.login(username, password)
        server.send_message(message)
    return True


@auth_bp.route("/register", methods=["POST"])
def register():
    data = request.get_json(silent=True) or {}
    email = sanitize_text(data.get("email", ""), 255).lower()
    password = data.get("password", "")
    role = "Candidate"

    if not email or not password:
        return jsonify({"status": "error", "message": "Email and password are required."}), 400

    if not valid_email(email):
        return jsonify({"status": "error", "message": "Enter a valid email address."}), 400

    if not validate_password(password):
        return jsonify({"status": "error", "message": password_message()}), 400

    existing_user = User.query.filter_by(email=email).first()
    if existing_user:
        return jsonify({"status": "error", "message": "Email is already registered."}), 409

    hashed_password = bcrypt.generate_password_hash(password).decode("utf-8")
    user = User(email=email, password=hashed_password, role=role)

    db.session.add(user)
    db.session.commit()
    database.save_activity_log(user.id, "REGISTER_SUCCESS", get_client_ip(), "candidate account")

    return jsonify({
        "status": "success",
        "message": "User registered successfully.",
        "user": {
            "id": user.id,
            "email": user.email,
            "role": user.role,
        },
    }), 201


@auth_bp.route("/login", methods=["POST"])
def login():
    data = request.get_json(silent=True) or {}
    identifier = sanitize_text(data.get("identifier", data.get("email", "")), 255).lower()
    password = data.get("password", "")
    attempt_key = f"{identifier}:{get_client_ip()}"
    now = time.time()

    if not identifier or not password:
        return jsonify({"status": "error", "message": "Username and password are required."}), 400

    limited = rate_limit(f"login:{get_client_ip()}", 10, 60)
    if limited:
        return limited

    record = FAILED_LOGINS.get(attempt_key, {"count": 0, "locked_until": 0})
    if record["locked_until"] > now:
        minutes = max(1, int((record["locked_until"] - now) // 60) + 1)
        return jsonify({"status": "error", "message": f"Too many failed attempts. Try again in {minutes} minute(s)."}), 429

    if identifier == "test" and password == "test123":
        csrf_token = session.get(CSRF_SESSION_KEY)
        session.clear()
        if csrf_token:
            session[CSRF_SESSION_KEY] = csrf_token
        session["user_id"] = "demo-test"
        session["email"] = "test@traittracker.local"
        session["username"] = "test"
        session["role"] = "Candidate"
        session.permanent = True
        FAILED_LOGINS.pop(attempt_key, None)
        database.save_activity_log("demo-test", "LOGIN_SUCCESS", get_client_ip(), "demo account")
        return jsonify({
            "status": "success",
            "message": "Demonstration login successful.",
            "user": {
                "id": "demo-test",
                "username": "test",
                "name": "Test Candidate",
                "email": "test@traittracker.local",
                "role": "Candidate",
            },
        }), 200

    if identifier == "company" and password == "company123":
        csrf_token = session.get(CSRF_SESSION_KEY)
        session.clear()
        if csrf_token:
            session[CSRF_SESSION_KEY] = csrf_token
        session["user_id"] = "demo-company"
        session["email"] = "company@traittracker.local"
        session["username"] = "company"
        session["role"] = "Company"
        session.permanent = True
        FAILED_LOGINS.pop(attempt_key, None)
        database.save_activity_log("demo-company", "LOGIN_SUCCESS", get_client_ip(), "company demo account")
        return jsonify({
            "status": "success",
            "message": "Company login successful.",
            "user": {
                "id": "demo-company",
                "username": "company",
                "name": "Company Reviewer",
                "email": "company@traittracker.local",
                "role": "Company",
            },
        }), 200

    if identifier == "admin" and password == "admin123":
        csrf_token = session.get(CSRF_SESSION_KEY)
        session.clear()
        if csrf_token:
            session[CSRF_SESSION_KEY] = csrf_token
        session["user_id"] = "demo-admin"
        session["email"] = "admin@traittracker.local"
        session["username"] = "admin"
        session["role"] = "Admin"
        session.permanent = True
        FAILED_LOGINS.pop(attempt_key, None)
        database.save_activity_log("demo-admin", "LOGIN_SUCCESS", get_client_ip(), "admin demo account")
        return jsonify({
            "status": "success",
            "message": "Admin login successful.",
            "user": {
                "id": "demo-admin",
                "username": "admin",
                "name": "Admin Reviewer",
                "email": "admin@traittracker.local",
                "role": "Admin",
            },
        }), 200

    user = User.query.filter_by(email=identifier).first()
    if not user or not bcrypt.check_password_hash(user.password, password):
        record["count"] += 1
        record["locked_until"] = now + LOCK_SECONDS if record["count"] >= 5 else 0
        FAILED_LOGINS[attempt_key] = record
        database.save_activity_log(identifier, "LOGIN_FAILED", get_client_ip(), "invalid credentials")
        return jsonify({"status": "error", "message": "Invalid email or password."}), 401

    csrf_token = session.get(CSRF_SESSION_KEY)
    session.clear()
    if csrf_token:
        session[CSRF_SESSION_KEY] = csrf_token
    session["user_id"] = user.id
    session["email"] = user.email
    session["role"] = user.role
    session.permanent = True
    FAILED_LOGINS.pop(attempt_key, None)
    database.save_activity_log(user.id, "LOGIN_SUCCESS", get_client_ip(), "database account")

    return jsonify({
        "status": "success",
        "message": "Login successful.",
        "user": {
            "id": user.id,
            "email": user.email,
            "role": user.role,
        },
    }), 200


@auth_bp.route("/forgot-password", methods=["POST"])
def forgot_password():
    data = request.get_json(silent=True) or {}
    email = sanitize_text(data.get("email", ""), 255).lower()

    if not valid_email(email):
        return jsonify({"status": "error", "message": "Enter a valid email address."}), 400

    limited = rate_limit(f"forgot:{get_client_ip()}:{email}", 5, 15 * 60)
    if limited:
        return limited

    user = User.query.filter_by(email=email).first()
    generic_message = "If this email is registered, a password reset link has been prepared."
    if not user:
        database.save_activity_log(email, "PASSWORD_RESET_REQUEST_UNKNOWN", get_client_ip(), "")
        return jsonify({"status": "success", "message": generic_message}), 200

    token = secrets.token_urlsafe(40)
    token_hash = hash_token(token)
    expires_at = datetime.now(timezone.utc) + timedelta(minutes=RESET_TOKEN_MINUTES)
    database.save_password_reset_token(user.id, user.email, token_hash, expires_at.isoformat())
    reset_url = f"{request.host_url.rstrip('/')}/reset-password.html?token={token}"

    email_sent = False
    try:
        email_sent = send_reset_email(user.email, reset_url)
    except Exception as error:
        database.save_activity_log(user.id, "PASSWORD_RESET_EMAIL_FAILED", get_client_ip(), str(error)[:255])

    database.save_activity_log(user.id, "PASSWORD_RESET_REQUESTED", get_client_ip(), "email_sent" if email_sent else "local_link")
    payload = {
        "status": "success",
        "message": "Password reset link sent." if email_sent else "Email is not configured yet. Use the local reset link below.",
        "email_sent": email_sent
    }
    if not email_sent:
        payload["reset_url"] = reset_url
    return jsonify(payload), 200


@auth_bp.route("/reset-password", methods=["POST"])
def reset_password():
    data = request.get_json(silent=True) or {}
    token = data.get("token", "")
    password = data.get("password", "")

    if not token:
        return jsonify({"status": "error", "message": "Reset token is required."}), 400

    if not validate_password(password):
        return jsonify({"status": "error", "message": password_message()}), 400

    token_hash = hash_token(token)
    reset_record = database.get_valid_password_reset_token(token_hash)
    if not reset_record:
        return jsonify({"status": "error", "message": "This reset link is invalid or expired."}), 400

    user = User.query.get(reset_record["user_id"])
    if not user:
        return jsonify({"status": "error", "message": "Account could not be found."}), 404

    user.password = bcrypt.generate_password_hash(password).decode("utf-8")
    db.session.commit()
    database.mark_password_reset_token_used(token_hash)
    database.save_activity_log(user.id, "PASSWORD_RESET_COMPLETED", get_client_ip(), "")

    return jsonify({
        "status": "success",
        "message": "Password has been reset. You can now log in with the new password."
    }), 200


@auth_bp.route("/session", methods=["GET"])
def session_status():
    if "user_id" not in session:
        return jsonify({"status": "error", "authenticated": False}), 401

    return jsonify({
        "status": "success",
        "authenticated": True,
        "user": {
            "id": session["user_id"],
            "email": session.get("email", ""),
            "username": session.get("username", ""),
            "role": session.get("role", "Candidate"),
        },
    }), 200


@auth_bp.route("/logout", methods=["POST"])
def logout():
    session.clear()

    return jsonify({
        "status": "success",
        "message": "Logout successful.",
    }), 200
