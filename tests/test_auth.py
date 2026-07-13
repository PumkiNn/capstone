import pytest
import json
from app import create_app, db


@pytest.fixture
def client():
    """Create a test client."""
    app = create_app('testing')
    client = app.test_client()

    with app.app_context():
        db.create_all()
        yield client
        db.drop_all()


@pytest.fixture
def auth_token(client):
    """Register a user and return their JWT token."""
    response = client.post('/api/auth/register',
        data=json.dumps({'username': 'testuser', 'password': 'testpass123'}),
        content_type='application/json'
    )
    data = json.loads(response.data)
    return data.get('token')


def test_health_check(client):
    """Test health check endpoint."""
    response = client.get('/api/health')
    assert response.status_code == 200
    data = json.loads(response.data)
    assert data['status'] == 'healthy'


def test_register(client):
    """Test user registration."""
    response = client.post('/api/auth/register',
        data=json.dumps({'username': 'newuser', 'password': 'password123'}),
        content_type='application/json'
    )
    assert response.status_code == 201
    data = json.loads(response.data)
    assert data['status'] == 'success'
    assert 'token' in data


def test_register_duplicate(client):
    """Test duplicate username registration."""
    client.post('/api/auth/register',
        data=json.dumps({'username': 'testuser', 'password': 'password123'}),
        content_type='application/json'
    )
    response = client.post('/api/auth/register',
        data=json.dumps({'username': 'testuser', 'password': 'password456'}),
        content_type='application/json'
    )
    assert response.status_code == 409


def test_login(client):
    """Test user login."""
    client.post('/api/auth/register',
        data=json.dumps({'username': 'logintest', 'password': 'password123'}),
        content_type='application/json'
    )
    response = client.post('/api/auth/login',
        data=json.dumps({'username': 'logintest', 'password': 'password123'}),
        content_type='application/json'
    )
    assert response.status_code == 200
    data = json.loads(response.data)
    assert data['status'] == 'success'
    assert 'token' in data


def test_login_invalid(client):
    """Test login with invalid credentials."""
    response = client.post('/api/auth/login',
        data=json.dumps({'username': 'nonexistent', 'password': 'wrongpass'}),
        content_type='application/json'
    )
    assert response.status_code == 401


def test_submit_survey(client, auth_token):
    """Test survey submission."""
    answers = [3, 4, 2, 5, 1, 4, 3, 2, 5, 3, 4, 2, 1, 5, 4]
    response = client.post('/api/submit-survey',
        data=json.dumps({'answers': answers}),
        content_type='application/json',
        headers={'Authorization': f'Bearer {auth_token}'}
    )
    assert response.status_code == 200
    data = json.loads(response.data)
    assert data['status'] == 'success'
    assert 'results' in data
    assert all(trait in data['results'] for trait in ['openness', 'conscientiousness', 'extraversion', 'agreeableness', 'neuroticism'])


def test_submit_survey_no_auth(client):
    """Test survey submission without authentication."""
    response = client.post('/api/submit-survey',
        data=json.dumps({'answers': [3] * 15}),
        content_type='application/json'
    )
    assert response.status_code == 401


def test_submit_survey_invalid_answers(client, auth_token):
    """Test survey with invalid answers."""
    response = client.post('/api/submit-survey',
        data=json.dumps({'answers': [1, 2, 3]}),
        content_type='application/json',
        headers={'Authorization': f'Bearer {auth_token}'}
    )
    assert response.status_code == 400


def test_dashboard(client, auth_token):
    """Test dashboard retrieval."""
    answers = [3, 4, 2, 5, 1, 4, 3, 2, 5, 3, 4, 2, 1, 5, 4]
    client.post('/api/submit-survey',
        data=json.dumps({'answers': answers}),
        content_type='application/json',
        headers={'Authorization': f'Bearer {auth_token}'}
    )

    response = client.get('/api/dashboard',
        headers={'Authorization': f'Bearer {auth_token}'}
    )
    assert response.status_code == 200
    data = json.loads(response.data)
    assert data['status'] == 'success'
    assert 'openness' in data['data']


def test_dashboard_no_data(client, auth_token):
    """Test dashboard with no predictions."""
    response = client.get('/api/dashboard',
        headers={'Authorization': f'Bearer {auth_token}'}
    )
    assert response.status_code == 404


def test_history(client, auth_token):
    """Test history retrieval."""
    answers = [3, 4, 2, 5, 1, 4, 3, 2, 5, 3, 4, 2, 1, 5, 4]
    client.post('/api/submit-survey',
        data=json.dumps({'answers': answers}),
        content_type='application/json',
        headers={'Authorization': f'Bearer {auth_token}'}
    )

    response = client.get('/api/history',
        headers={'Authorization': f'Bearer {auth_token}'}
    )
    assert response.status_code == 200
    data = json.loads(response.data)
    assert data['status'] == 'success'
    assert len(data['data']) > 0


def test_google_oauth_not_configured(client):
    """Test Google OAuth when not configured."""
    response = client.get('/api/auth/google')
    assert response.status_code == 501
