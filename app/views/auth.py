import os
from flask import Blueprint, request, jsonify, redirect, url_for

from app.controllers import register, login, get_current_user, handle_google_callback, oauth, init_oauth
from app.middleware import token_required, rate_limit_auth
from app.config import config

auth_bp = Blueprint('auth', __name__, url_prefix='/api/auth')


def setup_auth_routes(app):
    """Setup auth routes with OAuth."""
    init_oauth(app)


# ============================================================
# LOCAL AUTH ROUTES
# ============================================================

@auth_bp.route('/register', methods=['POST'])
@rate_limit_auth(max_requests=10, window_seconds=900)
def register_route():
    """Register a new user."""
    data = request.get_json()
    if not data or 'username' not in data or 'password' not in data:
        return jsonify({'status': 'error', 'message': 'Missing username or password.'}), 400

    response, status_code = register(
        username=data['username'],
        password=data['password'],
        email=data.get('email')
    )
    return jsonify(response), status_code


@auth_bp.route('/login', methods=['POST'])
@rate_limit_auth(max_requests=10, window_seconds=900)
def login_route():
    """Login with local credentials."""
    data = request.get_json()
    if not data or 'username' not in data or 'password' not in data:
        return jsonify({'status': 'error', 'message': 'Missing username or password.'}), 400

    response, status_code = login(
        username=data['username'],
        password=data['password']
    )
    return jsonify(response), status_code


@auth_bp.route('/me', methods=['GET'])
@token_required
def me_route():
    """Get current authenticated user info."""
    response, status_code = get_current_user(request.current_user['user_id'])
    return jsonify(response), status_code


@auth_bp.route('/logout', methods=['POST'])
def logout_route():
    """Logout (client should delete token)."""
    return jsonify({'status': 'success', 'message': 'Logged out successfully.'}), 200


# ============================================================
# GOOGLE OAUTH ROUTES
# ============================================================

@auth_bp.route('/google', methods=['GET'])
def google_login():
    """Redirect to Google for authentication."""
    from flask import current_app
    if not current_app.config.get('GOOGLE_CLIENT_ID'):
        return jsonify({'status': 'error', 'message': 'Google OAuth not configured. Add GOOGLE_CLIENT_ID to .env'}), 501

    redirect_uri = url_for('auth.google_callback', _external=True)
    return oauth.google.authorize_redirect(redirect_uri)


@auth_bp.route('/google/callback', methods=['GET'])
def google_callback():
    """Handle Google OAuth callback."""
    try:
        token = oauth.google.authorize_access_token()
        response, status_code = handle_google_callback(token)

        if status_code == 200:
            frontend_url = os.environ.get('FRONTEND_URL', 'http://localhost:3000')
            jwt_token = response.get('token')
            return redirect(f"{frontend_url}/auth/callback?token={jwt_token}")

        return jsonify(response), status_code

    except Exception as e:
        return jsonify({'status': 'error', 'message': f'Google authentication failed: {str(e)}'}), 500
