from flask import Flask
from flask_cors import CORS
from flask_sqlalchemy import SQLAlchemy

from app.config import config

db = SQLAlchemy()


def create_app(config_name='default'):
    """Application factory pattern."""
    app = Flask(__name__)
    app.config.from_object(config[config_name])

    # Initialize extensions
    db.init_app(app)
    CORS(app, origins=app.config['CORS_ORIGINS'], supports_credentials=True)

    # Register blueprints (views)
    from app.views.auth import auth_bp
    from app.views.survey import survey_bp
    from app.views.dashboard import dashboard_bp
    from app.views.admin import admin_bp

    app.register_blueprint(auth_bp)
    app.register_blueprint(survey_bp)
    app.register_blueprint(dashboard_bp)
    app.register_blueprint(admin_bp)

    # Setup middleware
    from app.middleware.rate_limiter import setup_rate_limiter
    from app.middleware.auth_middleware import setup_security_headers

    setup_rate_limiter(app)
    setup_security_headers(app)

    # Create database tables
    with app.app_context():
        db.create_all()

    return app
