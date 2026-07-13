import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Bar } from 'react-chartjs-2';
import { Chart as ChartJS, CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend } from 'chart.js';
import { dashboardAPI } from '../services/api';
import LoadingSpinner from '../components/LoadingSpinner';
import './Dashboard.css';

ChartJS.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend);

const TRAITS = [
  { key: 'openness', label: 'Openness', abbr: 'O', color: '#6366f1' },
  { key: 'conscientiousness', label: 'Conscientiousness', abbr: 'C', color: '#10b981' },
  { key: 'extraversion', label: 'Extraversion', abbr: 'E', color: '#f59e0b' },
  { key: 'agreeableness', label: 'Agreeableness', abbr: 'A', color: '#3b82f6' },
  { key: 'neuroticism', label: 'Neuroticism', abbr: 'N', color: '#ef4444' }
];

export default function DashboardPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    dashboardAPI.getLatest()
      .then(res => setData(res.data.data))
      .catch(err => setError(err.response?.data?.message || 'No data found'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingSpinner text="Loading your profile..." />;

  if (error) {
    return (
      <div className="dashboard-page">
        <div className="empty-state">
          <h2>No Personality Data Yet</h2>
          <p>Take the personality assessment to see your Big Five profile.</p>
          <Link to="/survey" className="btn-primary-lg">Take Assessment</Link>
        </div>
      </div>
    );
  }

  const chartData = {
    labels: TRAITS.map(t => t.label),
    datasets: [{
      label: 'Score (%)',
      data: TRAITS.map(t => Math.round(data[t.key] * 100)),
      backgroundColor: TRAITS.map(t => t.color + '33'),
      borderColor: TRAITS.map(t => t.color),
      borderWidth: 2,
      borderRadius: 8,
      barThickness: 40
    }]
  };

  const chartOptions = {
    indexAxis: 'y',
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      tooltip: {
        callbacks: {
          label: (ctx) => `${ctx.parsed.x}%`
        }
      }
    },
    scales: {
      x: {
        min: 0,
        max: 100,
        grid: { color: 'rgba(0,0,0,0.04)' },
        border: { display: false },
        ticks: { callback: (v) => v + '%' }
      },
      y: {
        grid: { display: false },
        border: { display: false }
      }
    }
  };

  const careerParagraphs = data.career_guidance.split('\n\n');
  const personalParagraphs = data.personal_development.split('\n\n');

  return (
    <div className="dashboard-page">
      <div className="dashboard-container">
        <header className="dashboard-header">
          <h1>Your Behavioral Profile</h1>
          <p className="subtitle">Analyzed on {data.calculated_at?.slice(0, 10)}</p>
        </header>

        <div className="dashboard-grid">
          <div className="card chart-card">
            <h3>Personality Scores</h3>
            <div className="chart-container">
              <Bar data={chartData} options={chartOptions} />
            </div>
            
            <div className="score-row">
              {TRAITS.map(t => (
                <div key={t.key} className="score-item">
                  <div className="score-label">{t.abbr}</div>
                  <div className="score-value" style={{ color: t.color }}>
                    {Math.round(data[t.key] * 100)}%
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="reports-column">
            <div className="card report-card">
              <h3>Workplace Alignment</h3>
              {careerParagraphs.map((p, i) => (
                <p key={i}>{p}</p>
              ))}
            </div>

            <div className="card report-card">
              <h3>Optimization Blueprint</h3>
              {personalParagraphs.map((p, i) => (
                <p key={i}>{p}</p>
              ))}
            </div>
          </div>
        </div>

        <div className="card glossary-card">
          <h3>Trait Glossary</h3>
          <div className="glossary-grid">
            <div>
              <strong>Openness (O)</strong>
              <span>Imagination, creativity, and willingness to embrace new experiences and ideas.</span>
            </div>
            <div>
              <strong>Conscientiousness (C)</strong>
              <span>Discipline, organization, and a strong sense of goal-directed behavior.</span>
            </div>
            <div>
              <strong>Extraversion (E)</strong>
              <span>Sociability, assertiveness, and the tendency to seek stimulation from others.</span>
            </div>
            <div>
              <strong>Agreeableness (A)</strong>
              <span>Compassion, cooperativeness, and a baseline trust in human nature.</span>
            </div>
            <div>
              <strong>Neuroticism (N)</strong>
              <span>Emotional sensitivity, vulnerability to stress, and baseline volatility.</span>
            </div>
          </div>
        </div>

        <div className="dashboard-actions">
          <Link to="/survey" className="btn-outline">Retake Assessment</Link>
          <Link to="/history" className="btn-outline">View History</Link>
          <a href={`/view-dashboard/${data.user_id}`} target="_blank" rel="noopener noreferrer" className="btn-outline">
            Shareable Report
          </a>
        </div>
      </div>
    </div>
  );
}
