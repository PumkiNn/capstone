import { useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import LoadingSpinner from '../components/LoadingSpinner';

export default function AuthCallbackPage() {
  const [searchParams] = useSearchParams();
  const { user } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    const token = searchParams.get('token');

    if (token) {
      localStorage.setItem('token', token);
      // Reload to pick up the new token
      window.location.href = '/dashboard';
    } else {
      // No token, go to login
      navigate('/login');
    }
  }, [searchParams, navigate, user]);

  return <LoadingSpinner text="Completing sign in..." />;
}
