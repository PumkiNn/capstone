from flask import Blueprint, request, jsonify

from app.controllers import get_platform_analytics, get_all_users
from app.middleware import admin_required, rate_limit

admin_bp = Blueprint('admin', __name__, url_prefix='/api/admin')


@admin_bp.route('/analytics', methods=['GET'])
@admin_required
@rate_limit(max_requests=50, window_seconds=60)
def get_analytics_route():
    """Get platform-wide analytics (admin only)."""
    response, status_code = get_platform_analytics()
    return jsonify(response), status_code


@admin_bp.route('/users', methods=['GET'])
@admin_required
@rate_limit(max_requests=50, window_seconds=60)
def get_users_route():
    """Get all registered users (admin only)."""
    response, status_code = get_all_users()
    return jsonify(response), status_code
