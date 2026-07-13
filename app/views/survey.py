from flask import Blueprint, request, jsonify

from app.controllers import submit_survey
from app.middleware import token_required, rate_limit

survey_bp = Blueprint('survey', __name__, url_prefix='/api')


@survey_bp.route('/submit-survey', methods=['POST'])
@token_required
@rate_limit(max_requests=20, window_seconds=60)
def submit_survey_route():
    """Submit a personality survey and get predictions."""
    data = request.get_json()
    user_id = request.current_user['user_id']

    if not data or 'answers' not in data:
        return jsonify({'status': 'error', 'message': 'Missing survey answers.'}), 400

    response, status_code = submit_survey(user_id=user_id, answers=data['answers'])
    return jsonify(response), status_code
