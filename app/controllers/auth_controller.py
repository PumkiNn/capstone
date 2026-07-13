import os
from flask import request, jsonify, redirect, url_for, session
from authlib.integrations.flask_client import OAuth
from werkzeug.security import generate_password_hash, check_password_hash

from app.models import User
from app import db
from app.middleware.auth_middleware import generate_token


# ============================================================
# OAUTH SETUP
# ============================================================

oauth = OAuth()


def init_oauth(app):
    """Initialize OAuth providers with the Flask app."""
    oauth.register(
        name='google',
        client_id=app.config.get('GOOGLE_CLIENT_ID'),
        client_secret=app.config.get('GOOGLE_CLIENT_SECRET'),
        server_metadata_url='https://accounts.google.com/.well-known/openid-configuration',
        client_kwargs={'scope': 'openid email profile'}
    )
    oauth.init_app(app)


# ============================================================
# AUTH CONTROLLER
# ============================================================

def register(username: str, password: str, email: str = None) -> tuple:
    """Register a new user with local credentials."""
    if len(username) < 3:
        return {'status': 'error', 'message': 'Username must be at least 3 characters.'}, 400
    if len(password) < 8:
        return {'status': 'error', 'message': 'Password must be at least 8 characters.'}, 400

    if User.query.filter_by(username=username).first():
        return {'status': 'error', 'message': 'Username already exists.'}, 409

    user = User(
        username=username,
        email=email,
        password_hash=generate_password_hash(password)
    )
    db.session.add(user)
    db.session.commit()

    jwt_token = generate_token(user.id, user.username)
    return {
        'status': 'success',
        'message': 'User registered successfully.',
        'token': jwt_token,
        'user': user.to_dict()
    }, 201


def login(username: str, password: str) -> tuple:
    """Authenticate a user with local credentials."""
    user = User.query.filter_by(username=username).first()

    if user and user.password_hash and check_password_hash(user.password_hash, password):
        jwt_token = generate_token(user.id, user.username)
        return {
            'status': 'success',
            'message': 'Login successful!',
            'token': jwt_token,
            'user': user.to_dict()
        }, 200
    else:
        return {'status': 'error', 'message': 'Invalid username or password.'}, 401


def get_current_user(user_id: int) -> tuple:
    """Get current authenticated user info."""
    user = User.query.filter_by(id=user_id).first()
    if not user:
        return {'status': 'error', 'message': 'User not found.'}, 404
    return {'status': 'success', 'data': user.to_dict()}, 200


def handle_google_callback(token) -> tuple:
    """Handle Google OAuth callback."""
    try:
        # Get user info from Google's userinfo endpoint
        resp = oauth.google.get('https://www.googleapis.com/oauth2/v3/userinfo', token=token)
        user_info = resp.json()

        if not user_info or 'email' not in user_info:
            return {'status': 'error', 'message': 'Failed to get user info from Google.'}, 400

        email = user_info.get('email')
        name = user_info.get('name', email.split('@')[0])
        google_id = user_info.get('sub')
        avatar = user_info.get('picture')

        user = User.query.filter_by(oauth_provider='google', oauth_id=google_id).first()
        if not user:
            user = User.query.filter_by(email=email).first()
            if user:
                user.oauth_provider = 'google'
                user.oauth_id = google_id
                user.avatar_url = avatar
            else:
                user = User(
                    username=name,
                    email=email,
                    oauth_provider='google',
                    oauth_id=google_id,
                    avatar_url=avatar
                )
                db.session.add(user)

        db.session.commit()
        jwt_token = generate_token(user.id, user.username)
        return {'status': 'success', 'token': jwt_token, 'user': user.to_dict()}, 200

    except Exception as e:
        return {'status': 'error', 'message': f'Google authentication failed: {str(e)}'}, 500
