import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AlertCircle, ArrowLeft, CheckCircle2, Leaf, Lock, ShieldCheck } from 'lucide-react';
import { apiPost } from '../../api/client';
import { usePageTitle } from '../../hooks/usePageTitle';
import heroFarmersImg from '../../assets/images/hero-farmers.png';
import './Auth.css';

function ResetPassword() {
  usePageTitle('reset-password', 'Reset Password');

  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') ?? '';
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setError('');
    setIsLoading(true);

    try {
      await apiPost('/api/auth/reset-password', { token, password });
      setIsSubmitted(true);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to reset your password. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-form-panel">
        <div className="auth-form-container">
          <Link to={isSubmitted ? '/login' : '/forgot-password'} className="auth-back-btn">
            <ArrowLeft size={16} /> {isSubmitted ? 'Back to Login' : 'Request a new link'}
          </Link>

          {isSubmitted ? (
            <>
              <div className="auth-header">
                <h1>Password updated</h1>
                <p>Your password has been reset. You can now sign in with your new password.</p>
              </div>
              <div className="auth-success-message" role="status">
                <CheckCircle2 size={20} />
                <span>For your security, other active sessions have been signed out.</span>
              </div>
              <Link to="/login" className="auth-submit-btn auth-submit-link">
                Sign In
              </Link>
            </>
          ) : !token ? (
            <>
              <div className="auth-header">
                <h1>Reset link unavailable</h1>
                <p>This password reset link is missing or invalid. Request a new link to continue.</p>
              </div>
              <Link to="/forgot-password" className="auth-submit-btn auth-submit-link">
                Request a new link
              </Link>
            </>
          ) : (
            <>
              <div className="auth-header">
                <h1>Choose a new password</h1>
                <p>Set a new password for your KainaFresh account. Use at least 8 characters.</p>
              </div>

              <form className="auth-form" onSubmit={handleSubmit} noValidate>
                {error && (
                  <div className="auth-error-banner" role="alert">
                    <AlertCircle size={16} className="auth-error-icon" />
                    {error}
                  </div>
                )}

                <div className="form-group">
                  <label htmlFor="reset-password">New password</label>
                  <div className="input-with-icon">
                    <Lock className="input-icon-left" size={18} />
                    <input
                      id="reset-password"
                      type="password"
                      name="password"
                      value={password}
                      onChange={(event) => {
                        setPassword(event.target.value);
                        setError('');
                      }}
                      placeholder="New password"
                      autoComplete="new-password"
                      aria-invalid={Boolean(error)}
                      required
                      minLength={8}
                    />
                  </div>
                </div>

                <div className="form-group">
                  <label htmlFor="reset-confirm-password">Confirm new password</label>
                  <div className="input-with-icon">
                    <Lock className="input-icon-left" size={18} />
                    <input
                      id="reset-confirm-password"
                      type="password"
                      name="confirmPassword"
                      value={confirmPassword}
                      onChange={(event) => {
                        setConfirmPassword(event.target.value);
                        setError('');
                      }}
                      placeholder="Confirm new password"
                      autoComplete="new-password"
                      aria-invalid={Boolean(error)}
                      required
                    />
                  </div>
                </div>

                <button type="submit" className="auth-submit-btn" disabled={isLoading}>
                  {isLoading ? <div className="spinner" /> : 'Reset Password'}
                </button>
              </form>
            </>
          )}
        </div>
      </div>

      <div className="auth-visual-panel">
        <div className="auth-visual-blob" />
        <div className="auth-badge badge-top-left">
          <Leaf size={20} className="auth-badge-icon" />
          100% Organic
        </div>
        <div className="auth-badge badge-bottom-right">
          <ShieldCheck size={20} className="auth-badge-icon" />
          Farm to Door
        </div>
        <img src={heroFarmersImg} alt="KainaFresh Farmers" className="auth-visual-image" />
      </div>
    </div>
  );
}

export default ResetPassword;
