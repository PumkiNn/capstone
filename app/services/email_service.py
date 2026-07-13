import os
import smtplib
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
from flask import current_app


def send_results_email(to_email: str, username: str, prediction_data: dict) -> bool:
    """Send personality results to user's email."""
    try:
        smtp_host = os.environ.get('SMTP_HOST', 'smtp.gmail.com')
        smtp_port = int(os.environ.get('SMTP_PORT', 587))
        smtp_user = os.environ.get('SMTP_USER', '')
        smtp_pass = os.environ.get('SMTP_PASS', '')
        from_email = os.environ.get('FROM_EMAIL', smtp_user)

        if not smtp_user or not smtp_pass:
            print("[WARNING] Email not configured. Skipping email send.")
            return False

        o = round(prediction_data['openness'] * 100)
        c = round(prediction_data['conscientiousness'] * 100)
        e = round(prediction_data['extraversion'] * 100)
        a = round(prediction_data['agreeableness'] * 100)
        n = round(prediction_data['neuroticism'] * 100)

        career_html = prediction_data['career_guidance'].replace('\n\n', '<br><br>')
        personal_html = prediction_data['personal_development'].replace('\n\n', '<br><br>')

        html_body = f"""
        <!DOCTYPE html>
        <html>
        <head>
            <style>
                body {{ font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #f5f5f7; margin: 0; padding: 40px 20px; }}
                .container {{ max-width: 600px; margin: 0 auto; background: #ffffff; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 24px rgba(0,0,0,0.06); }}
                .header {{ background: linear-gradient(135deg, #0071e3, #40a9ff); padding: 40px 30px; text-align: center; }}
                .header h1 {{ color: white; margin: 0; font-size: 24px; font-weight: 600; }}
                .header p {{ color: rgba(255,255,255,0.8); margin: 8px 0 0; font-size: 14px; }}
                .content {{ padding: 30px; }}
                .scores {{ display: flex; justify-content: space-around; margin: 20px 0; }}
                .score {{ text-align: center; }}
                .score-value {{ font-size: 28px; font-weight: 700; color: #0071e3; }}
                .score-label {{ font-size: 12px; color: #86868b; text-transform: uppercase; letter-spacing: 0.5px; margin-top: 4px; }}
                .section {{ margin: 25px 0; }}
                .section h3 {{ font-size: 16px; font-weight: 600; color: #1d1d1f; margin-bottom: 12px; border-bottom: 2px solid #0071e3; padding-bottom: 8px; display: inline-block; }}
                .section p {{ font-size: 14px; line-height: 1.7; color: #444; margin: 10px 0; }}
                .footer {{ background: #f5f5f7; padding: 20px 30px; text-align: center; }}
                .footer p {{ color: #86868b; font-size: 12px; margin: 0; }}
                .btn {{ display: inline-block; background: #0071e3; color: white; padding: 12px 24px; border-radius: 8px; text-decoration: none; font-weight: 500; font-size: 14px; margin-top: 20px; }}
            </style>
        </head>
        <body>
            <div class="container">
                <div class="header">
                    <h1>Your Personality Results</h1>
                    <p>TraitTracker Big Five Assessment</p>
                </div>
                
                <div class="content">
                    <p style="font-size: 15px; color: #333;">Hi <strong>{username}</strong>,</p>
                    <p style="font-size: 14px; color: #666;">Here are your personality assessment results based on the Big Five (OCEAN) model:</p>
                    
                    <div class="scores">
                        <div class="score">
                            <div class="score-value" style="color: #6366f1;">{o}%</div>
                            <div class="score-label">Openness</div>
                        </div>
                        <div class="score">
                            <div class="score-value" style="color: #10b981;">{c}%</div>
                            <div class="score-label">Conscientiousness</div>
                        </div>
                        <div class="score">
                            <div class="score-value" style="color: #f59e0b;">{e}%</div>
                            <div class="score-label">Extraversion</div>
                        </div>
                        <div class="score">
                            <div class="score-value" style="color: #3b82f6;">{a}%</div>
                            <div class="score-label">Agreeableness</div>
                        </div>
                        <div class="score">
                            <div class="score-value" style="color: #ef4444;">{n}%</div>
                            <div class="score-label">Neuroticism</div>
                        </div>
                    </div>
                    
                    <div class="section">
                        <h3>Workplace Alignment</h3>
                        {career_html}
                    </div>
                    
                    <div class="section">
                        <h3>Optimization Blueprint</h3>
                        {personal_html}
                    </div>
                    
                    <div style="text-align: center; margin-top: 30px;">
                        <a href="http://localhost:3000/dashboard" class="btn">View Full Dashboard</a>
                    </div>
                </div>
                
                <div class="footer">
                    <p>This email was sent by TraitTracker | Big Five Personality Assessment</p>
                </div>
            </div>
        </body>
        </html>
        """

        msg = MIMEMultipart('alternative')
        msg['Subject'] = f"Your TraitTracker Personality Results - {username}"
        msg['From'] = f"TraitTracker <{from_email}>"
        msg['To'] = to_email

        msg.attach(MIMEText(html_body, 'html'))

        with smtplib.SMTP(smtp_host, smtp_port) as server:
            server.starttls()
            server.login(smtp_user, smtp_pass)
            server.send_message(msg)

        print(f"[INFO] Results email sent to {to_email}")
        return True

    except Exception as e:
        print(f"[ERROR] Failed to send email: {e}")
        return False
