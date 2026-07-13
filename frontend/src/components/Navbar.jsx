import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import './Navbar.css';

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <nav className="navbar">
      <Link to="/" className="navbar-brand">TraitTracker</Link>
      
      <div className="navbar-links">
        {user ? (
          <>
            <Link to="/dashboard" className="nav-link">Dashboard</Link>
            <Link to="/survey" className="nav-link">Take Survey</Link>
            <Link to="/history" className="nav-link">History</Link>
            {user.username === 'admin' && (
              <Link to="/admin" className="nav-link admin-link">Admin</Link>
            )}
            <div className="nav-user">
              {user.avatar_url && (
                <img src={user.avatar_url} alt="" className="nav-avatar" />
              )}
              <span className="nav-username">{user.username}</span>
              <button onClick={handleLogout} className="btn-logout">Logout</button>
            </div>
          </>
        ) : (
          <>
            <Link to="/login" className="nav-link">Login</Link>
            <Link to="/register" className="nav-link btn-primary">Register</Link>
          </>
        )}
      </div>
    </nav>
  );
}
