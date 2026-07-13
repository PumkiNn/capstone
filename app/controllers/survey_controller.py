from app.models import SurveyResponse, PredictionResult, User
from app import db
from app.services import predict_personality_traits, generate_career_guidance, generate_personal_development
from app.services.email_service import send_results_email


def submit_survey(user_id: int, answers: list) -> tuple:
    """Submit a personality survey and get predictions."""
    try:
        o, c, e, a, n = predict_personality_traits(answers)
    except ValueError as val_error:
        return {'status': 'error', 'message': str(val_error)}, 400

    # Save survey response
    answers_str = ','.join(map(str, answers))
    survey = SurveyResponse(user_id=user_id, raw_responses=answers_str)
    db.session.add(survey)

    # Generate reports
    career_report = generate_career_guidance(o, c, e, a, n)
    personal_report = generate_personal_development(o, c, e, a, n)

    # Save prediction
    prediction = PredictionResult(
        user_id=user_id,
        openness=o,
        conscientiousness=c,
        extraversion=e,
        agreeableness=a,
        neuroticism=n,
        career_guidance=career_report,
        personal_development=personal_report
    )
    db.session.add(prediction)
    db.session.commit()

    # Send results email if user has email
    user = User.query.filter_by(id=user_id).first()
    email_sent = False
    if user and user.email:
        prediction_data = {
            'openness': o,
            'conscientiousness': c,
            'extraversion': e,
            'agreeableness': a,
            'neuroticism': n,
            'career_guidance': career_report,
            'personal_development': personal_report
        }
        email_sent = send_results_email(user.email, user.username, prediction_data)

    message = 'Survey processed and results archived.'
    if email_sent:
        message += ' Results have been sent to your email.'
    elif user and not user.email:
        message += ' Add an email to your profile to receive results via email.'

    return {
        'status': 'success',
        'message': message,
        'email_sent': email_sent,
        'results': {
            'openness': o,
            'conscientiousness': c,
            'extraversion': e,
            'agreeableness': a,
            'neuroticism': n
        }
    }, 200
