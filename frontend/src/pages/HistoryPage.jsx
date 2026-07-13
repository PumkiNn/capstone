import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { dashboardAPI } from '../services/api';
import LoadingSpinner from '../components/LoadingSpinner';
import './History.css';

export default function HistoryPage() {
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    dashboardAPI.getHistory()
      .then(res => setHistory(res.data.data))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingSpinner text="Loading history..." />;

  return (
    <div className="history-page">
      <div className="history-container">
        <header className="history-header">
          <h1>Assessment History</h1>
          <Link to="/survey" className="btn-primary">New Assessment</Link>
        </header>

        {history.length === 0 ? (
          <div className="empty-state">
            <h2>No Assessments Yet</h2>
            <p>Complete your first personality assessment to see your results here.</p>
            <Link to="/survey" className="btn-primary-lg">Take Assessment</Link>
          </div>
        ) : (
          <div className="history-list">
            {history.map((item, index) => (
              <div key={item.id} className="history-card">
                <div className="history-date">
                  {new Date(item.calculated_at).toLocaleDateString('en-US', {
                    year: 'numeric',
                    month: 'long',
                    day: 'numeric'
                  })}
                </div>
                
                <div className="history-scores">
                  <div className="mini-score">
                    <span className="mini-label">O</span>
                    <span className="mini-value">{Math.round(item.openness * 100)}%</span>
                  </div>
                  <div className="mini-score">
                    <span className="mini-label">C</span>
                    <span className="mini-value">{Math.round(item.conscientiousness * 100)}%</span>
                  </div>
                  <div className="mini-score">
                    <span className="mini-label">E</span>
                    <span className="mini-value">{Math.round(item.extraversion * 100)}%</span>
                  </div>
                  <div className="mini-score">
                    <span className="mini-label">A</span>
                    <span className="mini-value">{Math.round(item.agreeableness * 100)}%</span>
                  </div>
                  <div className="mini-score">
                    <span className="mini-label">N</span>
                    <span className="mini-value">{Math.round(item.neuroticism * 100)}%</span>
                  </div>
                </div>

                {index === 0 && <span className="latest-badge">Latest</span>}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
