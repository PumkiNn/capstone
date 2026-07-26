import sqlite3
from datetime import datetime, timezone

DB_NAME = "trait_tracker.db"

def get_db_connection():
    conn = sqlite3.connect(DB_NAME)
    conn.row_factory = sqlite3.Row
    return conn

def init_db():
    conn = get_db_connection()
    cursor = conn.cursor()
    
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS survey_responses (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id TEXT NOT NULL,
            raw_responses TEXT NOT NULL, 
            submitted_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    ''')
    
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS prediction_results (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id TEXT NOT NULL,
            openness REAL NOT NULL,
            conscientiousness REAL NOT NULL,
            extraversion REAL NOT NULL,
            agreeableness REAL NOT NULL,
            neuroticism REAL NOT NULL,
            career_guidance TEXT NOT NULL,
            personal_development TEXT NOT NULL,
            calculated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    ''')

    cursor.execute('''
        CREATE TABLE IF NOT EXISTS consent_records (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id TEXT NOT NULL,
            policy_version TEXT NOT NULL,
            accepted_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    ''')

    cursor.execute('''
        CREATE TABLE IF NOT EXISTS activity_logs (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id TEXT,
            event_type TEXT NOT NULL,
            ip_address TEXT,
            details TEXT,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    ''')

    cursor.execute('''
        CREATE TABLE IF NOT EXISTS password_reset_tokens (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id TEXT NOT NULL,
            email TEXT NOT NULL,
            token_hash TEXT NOT NULL UNIQUE,
            expires_at TEXT NOT NULL,
            used_at TEXT,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    ''')
    
    conn.commit()
    conn.close()
    print("[INFO] Database initialized. Ready to process traits.")

def save_survey_response(user_id, raw_responses_str):
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute(
        "INSERT INTO survey_responses (user_id, raw_responses) VALUES (?, ?)",
        (user_id, raw_responses_str)
    )
    conn.commit()
    conn.close()

def save_prediction_results(user_id, o, c, e, a, n, career_txt, personal_txt):
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute(
        """INSERT INTO prediction_results 
           (user_id, openness, conscientiousness, extraversion, agreeableness, neuroticism, career_guidance, personal_development) 
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)""",
        (user_id, o, c, e, a, n, career_txt, personal_txt)
    )
    conn.commit()
    conn.close()

def save_consent_record(user_id, policy_version):
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute(
        "INSERT INTO consent_records (user_id, policy_version) VALUES (?, ?)",
        (str(user_id), policy_version)
    )
    conn.commit()
    conn.close()

def save_activity_log(user_id, event_type, ip_address="", details=""):
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute(
        "INSERT INTO activity_logs (user_id, event_type, ip_address, details) VALUES (?, ?, ?, ?)",
        (str(user_id) if user_id is not None else None, event_type, ip_address, details)
    )
    conn.commit()
    conn.close()

def get_latest_prediction(user_id):
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute(
        "SELECT * FROM prediction_results WHERE user_id = ? ORDER BY calculated_at DESC LIMIT 1",
        (user_id,)
    )
    row = cursor.fetchone()
    conn.close()
    return dict(row) if row else None

def get_all_user_results():
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT id, user_id, openness, conscientiousness, extraversion, agreeableness, neuroticism, calculated_at FROM prediction_results ORDER BY calculated_at DESC")
    rows = cursor.fetchall()
    conn.close()
    return [dict(row) for row in rows]

def get_platform_averages():
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("""
        SELECT 
            AVG(openness) as avg_o, 
            AVG(conscientiousness) as avg_c, 
            AVG(extraversion) as avg_e, 
            AVG(agreeableness) as avg_a, 
            AVG(neuroticism) as avg_n,
            COUNT(*) as total_users
        FROM prediction_results
    """)
    row = cursor.fetchone()
    conn.close()
    
    if row and row['total_users'] > 0:
        return {
            "total_submissions": row['total_users'],
            "averages": {
                "openness": round(row['avg_o'], 2),
                "conscientiousness": round(row['avg_c'], 2),
                "extraversion": round(row['avg_e'], 2),
                "agreeableness": round(row['avg_a'], 2),
                "neuroticism": round(row['avg_n'], 2)
            }
        }
    return {"total_submissions": 0, "averages": {"openness": 0, "conscientiousness": 0, "extraversion": 0, "agreeableness": 0, "neuroticism": 0}}

def get_activity_logs(limit=50):
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute(
        "SELECT user_id, event_type, ip_address, details, created_at FROM activity_logs ORDER BY created_at DESC LIMIT ?",
        (limit,)
    )
    rows = cursor.fetchall()
    conn.close()
    return [dict(row) for row in rows]

def save_password_reset_token(user_id, email, token_hash, expires_at):
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute(
        "INSERT INTO password_reset_tokens (user_id, email, token_hash, expires_at) VALUES (?, ?, ?, ?)",
        (str(user_id), email, token_hash, expires_at)
    )
    conn.commit()
    conn.close()

def get_valid_password_reset_token(token_hash):
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute(
        "SELECT * FROM password_reset_tokens WHERE token_hash = ? AND used_at IS NULL LIMIT 1",
        (token_hash,)
    )
    row = cursor.fetchone()
    conn.close()
    if not row:
        return None
    record = dict(row)
    expires_at = datetime.fromisoformat(record["expires_at"])
    if expires_at <= datetime.now(timezone.utc):
        return None
    return record

def mark_password_reset_token_used(token_hash):
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute(
        "UPDATE password_reset_tokens SET used_at = CURRENT_TIMESTAMP WHERE token_hash = ?",
        (token_hash,)
    )
    conn.commit()
    conn.close()
