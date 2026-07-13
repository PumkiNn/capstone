from flask import Blueprint, request, jsonify, render_template_string

from app.controllers import get_latest_prediction, get_prediction_history
from app.middleware import token_required

dashboard_bp = Blueprint('dashboard', __name__, url_prefix='/api')


@dashboard_bp.route('/dashboard', methods=['GET'])
@token_required
def get_dashboard_route():
    """Get current user's latest prediction and reports."""
    response, status_code = get_latest_prediction(request.current_user['user_id'])
    return jsonify(response), status_code


@dashboard_bp.route('/history', methods=['GET'])
@token_required
def get_history_route():
    """Get all past predictions for the current user."""
    response, status_code = get_prediction_history(request.current_user['user_id'])
    return jsonify(response), status_code


@dashboard_bp.route('/view-dashboard/<user_id>', methods=['GET'])
def view_dashboard_graph(user_id):
    """Public server-rendered dashboard with Chart.js visualization."""
    from app.models import User, PredictionResult

    user = User.query.filter_by(id=user_id).first()
    if not user:
        return f"<h1 style='font-family:sans-serif; text-align:center; padding:50px;'>Error: No records found for user ID '{user_id}'.</h1>", 404

    prediction = PredictionResult.query.filter_by(user_id=user_id)\
        .order_by(PredictionResult.calculated_at.desc()).first()

    if not prediction:
        return f"<h1 style='font-family:sans-serif; text-align:center; padding:50px;'>Error: No predictions found for '{user.username}'.</h1>", 404

    career_html = prediction.career_guidance.replace('\n\n', '<br><br>')
    personal_html = prediction.personal_development.replace('\n\n', '<br><br>')

    html_template = """
    <!DOCTYPE html>
    <html lang="en">
    <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>TraitTracker - Behavioral Analytics</title>
        <script src="https://cdn.jsdelivr.net/npm/chart.js"></script>
        <style>
            :root {
                --bg-color: #f5f5f7;
                --card-bg: #ffffff;
                --text-main: #1d1d1f;
                --text-muted: #86868b;
                --accent: #0071e3;
            }
            body { 
                font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI", Roboto, Helvetica, Arial, sans-serif; 
                background-color: var(--bg-color); 
                color: var(--text-main); 
                margin: 0; 
                padding: 50px 20px; 
                -webkit-font-smoothing: antialiased;
            }
            .container { max-width: 1000px; margin: 0 auto; }
            header { text-align: center; margin-bottom: 50px; }
            h1 { font-size: 34px; font-weight: 600; letter-spacing: -0.02em; margin-bottom: 8px; }
            .subtitle { color: var(--text-muted); font-size: 15px; }
            .card {
                background: var(--card-bg);
                border-radius: 18px;
                padding: 35px;
                box-shadow: 0 4px 24px rgba(0,0,0,0.03);
                margin-bottom: 30px;
            }
            .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 30px; align-items: start; }
            .score-row {
                display: flex; justify-content: space-between;
                margin-top: 30px; padding-top: 25px; border-top: 1px solid #e5e5ea;
            }
            .score-item { text-align: center; }
            .score-label { font-size: 11px; color: var(--text-muted); text-transform: uppercase; letter-spacing: 0.05em; }
            .score-value { font-size: 22px; font-weight: 600; margin-top: 4px; }
            h3 { font-size: 18px; font-weight: 600; margin-top: 0; margin-bottom: 12px; }
            p { line-height: 1.6; font-size: 15px; color: #333336; margin-bottom: 25px; }
            .glossary {
                display: grid; grid-template-columns: repeat(5, 1fr); gap: 15px;
                font-size: 13px; color: var(--text-muted); line-height: 1.4;
            }
            .glossary strong { color: var(--text-main); display: block; margin-bottom: 4px; font-size: 14px;}
            @media (max-width: 768px) {
                .grid { grid-template-columns: 1fr; }
                .glossary { grid-template-columns: 1fr 1fr; }
            }
        </style>
    </head>
    <body>
        <div class="container">
            <header>
                <h1>Behavioral Architecture</h1>
                <div class="subtitle">Profile Registry: {{ username }} &nbsp;|&nbsp; Analyzed on: {{ calculated_at[:10] }}</div>
            </header>
            
            <div class="grid">
                <div class="card">
                    <canvas id="bigFiveChart" height="250"></canvas>
                    
                    <div class="score-row">
                        <div class="score-item"><div class="score-label">O</div><div class="score-value">{{ int_o }}%</div></div>
                        <div class="score-item"><div class="score-label">C</div><div class="score-value">{{ int_c }}%</div></div>
                        <div class="score-item"><div class="score-label">E</div><div class="score-value">{{ int_e }}%</div></div>
                        <div class="score-item"><div class="score-label">A</div><div class="score-value">{{ int_a }}%</div></div>
                        <div class="score-item"><div class="score-label">N</div><div class="score-value">{{ int_n }}%</div></div>
                    </div>
                </div>
                
                <div class="card" style="background: transparent; box-shadow: none; padding: 0;">
                    <div class="card" style="padding: 25px; margin-bottom: 20px;">
                        <h3>Workplace Alignment</h3>
                        <p style="margin:0;">{{ career_report|safe }}</p>
                    </div>
                    <div class="card" style="padding: 25px; margin-bottom: 0;">
                        <h3>Optimization Blueprint</h3>
                        <p style="margin:0;">{{ personal_report|safe }}</p>
                    </div>
                </div>
            </div>

            <div class="card">
                <h3 style="margin-bottom: 20px;">Trait Glossary</h3>
                <div class="glossary">
                    <div><strong>Openness (O)</strong> Imagination, creativity, and willingness to embrace new experiences and ideas.</div>
                    <div><strong>Conscientiousness (C)</strong> Discipline, organization, and a strong sense of goal-directed behavior.</div>
                    <div><strong>Extraversion (E)</strong> Sociability, assertiveness, and the tendency to seek stimulation from others.</div>
                    <div><strong>Agreeableness (A)</strong> Compassion, cooperativeness, and a baseline trust in human nature.</div>
                    <div><strong>Neuroticism (N)</strong> Emotional sensitivity, vulnerability to stress, and baseline volatility.</div>
                </div>
            </div>
        </div>

        <script>
            const ctx = document.getElementById('bigFiveChart').getContext('2d');
            new Chart(ctx, {
                type: 'bar',
                data: {
                    labels: ['Openness', 'Conscientiousness', 'Extraversion', 'Agreeableness', 'Neuroticism'],
                    datasets: [{
                        label: 'Intensity (%)',
                        data: [{{ int_o }}, {{ int_c }}, {{ int_e }}, {{ int_a }}, {{ int_n }}],
                        backgroundColor: 'rgba(0, 113, 227, 0.15)',
                        borderColor: 'rgba(0, 113, 227, 0.8)',
                        borderWidth: 1.5,
                        borderRadius: 6,
                        barThickness: 28
                    }]
                },
                options: {
                    indexAxis: 'y',
                    responsive: true,
                    plugins: {
                        legend: { display: false }
                    },
                    scales: {
                        x: {
                            min: 0,
                            max: 100,
                            grid: { color: '#f0f0f0' },
                            border: { display: false }
                        },
                        y: {
                            grid: { display: false },
                            border: { display: false }
                        }
                    }
                }
            });
        </script>
    </body>
    </html>
    """

    return render_template_string(
        html_template,
        username=user.username,
        int_o=int(prediction.openness * 100),
        int_c=int(prediction.conscientiousness * 100),
        int_e=int(prediction.extraversion * 100),
        int_a=int(prediction.agreeableness * 100),
        int_n=int(prediction.neuroticism * 100),
        career_report=career_html,
        personal_report=personal_html,
        calculated_at=prediction.calculated_at.isoformat()
    )
