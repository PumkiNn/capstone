#!/usr/bin/env python3
"""Entry point for TraitTracker API."""

import os
from dotenv import load_dotenv
load_dotenv()

from app import create_app
from app.views.auth import setup_auth_routes

app = create_app(os.environ.get('FLASK_ENV', 'development'))

# Setup OAuth routes
setup_auth_routes(app)


@app.route('/api/health', methods=['GET'])
def health_check():
    """Health check endpoint for monitoring."""
    return {
        'status': 'healthy',
        'service': 'TraitTracker API',
        'version': '2.0.0'
    }, 200


if __name__ == '__main__':
    app.run(debug=True, port=5000)
