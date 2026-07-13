from app.models import PredictionResult


def get_latest_prediction(user_id: int) -> tuple:
    """Get the latest prediction for a user."""
    prediction = PredictionResult.query.filter_by(user_id=user_id)\
        .order_by(PredictionResult.calculated_at.desc()).first()

    if not prediction:
        return {'status': 'error', 'message': 'No personality records found.'}, 404

    return {'status': 'success', 'data': prediction.to_dict()}, 200


def get_prediction_history(user_id: int) -> tuple:
    """Get all past predictions for a user."""
    predictions = PredictionResult.query.filter_by(user_id=user_id)\
        .order_by(PredictionResult.calculated_at.desc()).all()

    return {
        'status': 'success',
        'data': [p.to_dict() for p in predictions]
    }, 200
