from app.controllers.auth_controller import register, login, get_current_user, handle_google_callback, oauth, init_oauth
from app.controllers.survey_controller import submit_survey
from app.controllers.dashboard_controller import get_latest_prediction, get_prediction_history
from app.controllers.admin_controller import get_platform_analytics, get_all_users

__all__ = [
    'register', 'login', 'get_current_user', 'handle_google_callback',
    'oauth', 'init_oauth',
    'submit_survey',
    'get_latest_prediction', 'get_prediction_history',
    'get_platform_analytics', 'get_all_users'
]
