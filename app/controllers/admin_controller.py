from app.models import User, PredictionResult
from app import db


def get_platform_analytics() -> tuple:
    """Get platform-wide analytics."""
    total = PredictionResult.query.count()
    predictions = PredictionResult.query.all()

    if total == 0:
        averages = {
            'openness': 0,
            'conscientiousness': 0,
            'extraversion': 0,
            'agreeableness': 0,
            'neuroticism': 0
        }
    else:
        averages = {
            'openness': round(sum(p.openness for p in predictions) / total, 2),
            'conscientiousness': round(sum(p.conscientiousness for p in predictions) / total, 2),
            'extraversion': round(sum(p.extraversion for p in predictions) / total, 2),
            'agreeableness': round(sum(p.agreeableness for p in predictions) / total, 2),
            'neuroticism': round(sum(p.neuroticism for p in predictions) / total, 2)
        }

    all_users = PredictionResult.query.order_by(PredictionResult.calculated_at.desc()).all()

    return {
        'status': 'success',
        'total_respondents': total,
        'chart_data_averages': averages,
        'all_user_records': [p.to_dict() for p in all_users]
    }, 200


def get_all_users() -> tuple:
    """Get all registered users."""
    users = User.query.order_by(User.created_at.desc()).all()
    return {
        'status': 'success',
        'data': [u.to_dict() for u in users]
    }, 200
