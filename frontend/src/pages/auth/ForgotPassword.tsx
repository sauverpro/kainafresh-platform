import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, ArrowLeft, CheckCircle2, Leaf, Mail, ShieldCheck } from 'lucide-react';
import { apiPost } from '../../api/client';
import { usePageTitle } from '../../hooks/usePageTitle';
import heroFarmersImg from '../../assets/images/hero-farmers.png';
import './Auth.css';

function ForgotPassword() {
  usePageTitle('forgot-password', 'Forgot Password');

  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setError('Email is required.');
      return;
    }
    if (!/\S+@\S+\.\S+/.test(trimmedEmail)) {
      setError('Enter a valid email address.');
      return;
    }

    setError('');
    setIsLoading(true);

    try {
      await apiPost('/api/auth/forgot-password', { email: trimmedEmail });
      setIsSubmitted(true);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to send reset instructions. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-form-panel">
        <div className="auth-form-container">
          <Link to="/login" className="auth-back-btn">
            <ArrowLeft size={16} /> Back to Login
          </Link>

          {isSubmitted ? (
            <>
              <div className="auth-header">
                <h1>Check your email</h1>
                <p>
                  If an account exists for <strong>{email.trim()}</strong>, we’ll send
                  instructions to reset its password.
                </p>
              </div>
              <div className="auth-success-message" role="status">
                <CheckCircle2 size={20} />
                <span>Reset instructions requested. Check your inbox and spam folder.</span>
              </div>
              <Link to="/login" className="auth-submit-btn auth-submit-link">
                Return to Login
              </Link>
            </>
          ) : (
            <>
              <div className="auth-header">
                <h1>Forgot your password?</h1>
                <p>Enter the email address linked to your account and we’ll send password reset instructions.</p>
              </div>

              <form className="auth-form" onSubmit={handleSubmit} noValidate>
                {error && (
                  <div className="auth-error-banner" role="alert">
                    <AlertCircle size={16} className="auth-error-icon" />
                    {error}
                  </div>
                )}

                <div className="form-group">
                  <label htmlFor="forgot-password-email">Email address</label>
                  <div className="input-with-icon">
                    <Mail className="input-icon-left" size={18} />
                    <input
                      id="forgot-password-email"
                      type="email"
                      name="email"
                      value={email}
                      onChange={(event) => {
                        setEmail(event.target.value);
                        setError('');
                      }}
                      placeholder="Email address"
                      autoComplete="email"
                      aria-invalid={Boolean(error)}
                      required
                    />
                  </div>
                </div>

                <button type="submit" className="auth-submit-btn" disabled={isLoading}>
                  {isLoading ? <div className="spinner" /> : 'Send Reset Instructions'}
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

export default ForgotPassword;
