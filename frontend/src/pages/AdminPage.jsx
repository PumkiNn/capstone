import { useState, useEffect } from 'react';
import { Bar } from 'react-chartjs-2';
import { Chart as ChartJS, CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend } from 'chart.js';
import { adminAPI } from '../services/api';
import LoadingSpinner from '../components/LoadingSpinner';
import './Admin.css';

ChartJS.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend);

export default function AdminPage() {
  const [analytics, setAnalytics] = useState(null);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      adminAPI.getAnalytics(),
      adminAPI.getUsers()
    ])
      .then(([analyticsRes, usersRes]) => {
        setAnalytics(analyticsRes.data);
        setUsers(usersRes.data.data);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingSpinner text="Loading analytics..." />;

  const chartData = {
    labels: ['Openness', 'Conscientiousness', 'Extraversion', 'Agreeableness', 'Neuroticism'],
    datasets: [{
      label: 'Platform Average (%)',
      data: [
        Math.round(analytics?.chart_data_averages?.openness * 100 || 0),
        Math.round(analytics?.chart_data_averages?.conscientiousness * 100 || 0),
        Math.round(analytics?.chart_data_averages?.extraversion * 100 || 0),
        Math.round(analytics?.chart_data_averages?.agreeableness * 100 || 0),
        Math.round(analytics?.chart_data_averages?.neuroticism * 100 || 0)
      ],
      backgroundColor: [
        'rgba(99, 102, 241, 0.3)',
        'rgba(16, 185, 129, 0.3)',
        'rgba(245, 158, 11, 0.3)',
        'rgba(59, 130, 246, 0.3)',
        'rgba(239, 68, 68, 0.3)'
      ],
      borderColor: [
        '#6366f1',
        '#10b981',
        '#f59e0b',
        '#3b82f6',
        '#ef4444'
      ],
      borderWidth: 2,
      borderRadius: 8,
      barThickness: 48
    }]
  };

  const chartOptions = {
    indexAxis: 'y',
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      tooltip: { callbacks: { label: (ctx) => `${ctx.parsed.x}%` } }
    },
    scales: {
      x: { min: 0, max: 100, grid: { color: 'rgba(0,0,0,0.04)' }, border: { display: false } },
      y: { grid: { display: false }, border: { display: false } }
    }
  };

  return (
    <div className="admin-page">
      <div className="admin-container">
        <header className="admin-header">
          <h1>Admin Analytics</h1>
          <div className="stat-pill">{analytics?.total_respondents || 0} total assessments</div>
        </header>

        <div className="admin-grid">
          <div className="card">
            <h3>Platform Averages</h3>
            <div className="chart-container">
              <Bar data={chartData} options={chartOptions} />
            </div>
          </div>

          <div className="card">
            <h3>All User Records</h3>
            <div className="table-container">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>User</th>
                    <th>O</th>
                    <th>C</th>
                    <th>E</th>
                    <th>A</th>
                    <th>N</th>
                    <th>Date</th>
                  </tr>
                </thead>
                <tbody>
                  {analytics?.all_user_records?.map(record => (
                    <tr key={record.id}>
                      <td className="user-id">{record.user_id}</td>
                      <td>{Math.round(record.openness * 100)}%</td>
                      <td>{Math.round(record.conscientiousness * 100)}%</td>
                      <td>{Math.round(record.extraversion * 100)}%</td>
                      <td>{Math.round(record.agreeableness * 100)}%</td>
                      <td>{Math.round(record.neuroticism * 100)}%</td>
                      <td className="date-cell">{record.calculated_at?.slice(0, 10)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="card">
            <h3>Registered Users ({users.length})</h3>
            <div className="users-grid">
              {users.map(user => (
                <div key={user.id} className="user-card">
                  {user.avatar_url && (
                    <img src={user.avatar_url} alt="" className="user-avatar" />
                  )}
                  <div className="user-info">
                    <span className="user-name">{user.username}</span>
                    <span className="user-email">{user.email || 'No email'}</span>
                  </div>
                  <span className="user-date">
                    Joined {new Date(user.created_at).toLocaleDateString()}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
