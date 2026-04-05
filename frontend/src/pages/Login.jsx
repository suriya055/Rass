import { useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api/axios';
import useAuthStore from '../store/authStore';

export default function Login() {
  const [step, setStep] = useState(1); // 1: credentials, 2: OTP
  const [staffId, setStaffId] = useState('');
  const [password, setPassword] = useState('');
  const [otp, setOtp] = useState(['', '', '', '', '', '']);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [maskedEmail, setMaskedEmail] = useState('');
  const otpRefs = useRef([]);
  const navigate = useNavigate();
  const { setAuth } = useAuthStore();

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const { data } = await api.post('/auth/login', { staffId, password });

      // If OTP is disabled (pilot mode), backend returns token immediately.
      if (data?.data?.token) {
        setAuth(data.data.staff, data.data.token);
        navigate('/');
        return;
      }

      setMaskedEmail(data.data.email);
      setStep(2);
    } catch (err) {
      setError(err.response?.data?.message || 'Login failed. Please check your credentials.');
    } finally {
      setLoading(false);
    }
  };

  const handleOtpChange = (index, value) => {
    if (!/^[0-9]?$/.test(value)) return;
    const newOtp = [...otp];
    newOtp[index] = value;
    setOtp(newOtp);
    if (value && index < 5) otpRefs.current[index + 1]?.focus();
  };

  const handleOtpKeyDown = (index, e) => {
    if (e.key === 'Backspace' && !otp[index] && index > 0) {
      otpRefs.current[index - 1]?.focus();
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    const otpString = otp.join('');
    if (otpString.length < 6) return setError('Please enter the complete 6-digit OTP.');
    setError('');
    setLoading(true);
    try {
      const { data } = await api.post('/auth/verify-otp', { staffId, otp: otpString });
      setAuth(data.data.staff, data.data.token);
      navigate('/');
    } catch (err) {
      setError(err.response?.data?.message || 'Invalid OTP. Please try again.');
      setOtp(['', '', '', '', '', '']);
      otpRefs.current[0]?.focus();
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-page" style={{ 
      background: 'var(--bg-base)', 
      height: '100vh', 
      display: 'flex', 
      alignItems: 'center', 
      justifyContent: 'center',
      padding: 20
    }}>
      {/* Background desaturated glow */}
      <div className="login-bg-glow" style={{ 
        background: 'radial-gradient(circle at center, var(--primary-glow) 0%, transparent 70%)',
        opacity: 0.15 
      }} />

      <div className="login-card" style={{ 
        width: '100%', 
        maxWidth: 400, 
        padding: '40px 32px',
        animation: 'bubbleIn 0.4s ease-out forwards'
      }}>
        {/* Brand */}
        <div className="login-brand" style={{ textAlign: 'center', marginBottom: 32 }}>
          <div className="brand-icon" style={{ 
            fontSize: 40, 
            background: 'var(--bg-elevated)', 
            width: 80, 
            height: 80, 
            lineHeight: '80px', 
            borderRadius: 20, 
            margin: '0 auto 16px auto',
            border: '1px solid var(--border)'
          }}>🏫</div>
          <h1 style={{ fontSize: 24, fontWeight: 800, color: 'var(--text-primary)', letterSpacing: '-0.5px' }}>RASS Admin</h1>
          <p style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 4 }}>College Administration Support System</p>
        </div>

        {/* Step indicator */}
        <div className="login-step-indicator" style={{ 
          display: 'flex', 
          alignItems: 'center', 
          justifyContent: 'center', 
          gap: 12, 
          marginBottom: 32 
        }}>
          <div style={{ width: 32, height: 4, background: step >= 1 ? 'var(--primary)' : 'var(--bg-elevated)', borderRadius: 2 }} />
          <div style={{ width: 32, height: 4, background: step >= 2 ? 'var(--primary)' : 'var(--bg-elevated)', borderRadius: 2 }} />
        </div>

        {error && (
          <div className="alert alert-error" style={{ marginBottom: 20, fontSize: 12.5, padding: '10px 14px' }}>
            ⚠️ {error}
          </div>
        )}

        {step === 1 ? (
          <form className="login-form" onSubmit={handleLogin} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div className="form-group">
              <label className="form-label" style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-secondary)' }}>STAFF IDENTIFIER</label>
              <input
                id="staffId"
                className="form-input"
                type="text"
                placeholder="e.g. STF001"
                value={staffId}
                onChange={(e) => setStaffId(e.target.value.toUpperCase())}
                required
                style={{ height: 44 }}
              />
            </div>
            <div className="form-group">
              <label className="form-label" style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-secondary)' }}>SECRET PASSWORD</label>
              <input
                id="password"
                className="form-input"
                type="password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                style={{ height: 44 }}
              />
            </div>
            <button className="btn btn-primary btn-lg" type="submit" disabled={loading} style={{ height: 44, marginTop: 8 }}>
              {loading ? (
                <>
                  <span className="spinner" style={{ width: 14, height: 14, marginRight: 8 }} />
                  Processing...
                </>
              ) : 'Access System →'}
            </button>
          </form>
        ) : (
          <form className="login-form" onSubmit={handleVerifyOtp} style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            <div style={{ textAlign: 'center' }}>
              <p style={{ color: 'var(--text-muted)', fontSize: 12.5 }}>
                Enter the 6-digit security code <br/> sent to your registered email:
              </p>
              <p style={{ color: 'var(--text-primary)', fontWeight: 700, fontSize: 13, marginTop: 4 }}>
                {maskedEmail}
              </p>
            </div>
            <div className="otp-boxes" style={{ display: 'flex', gap: 8, justifyContent: 'center' }}>
              {otp.map((digit, i) => (
                <input
                  key={i}
                  ref={(el) => (otpRefs.current[i] = el)}
                  className="otp-box"
                  type="text"
                  inputMode="numeric"
                  maxLength={1}
                  value={digit}
                  onChange={(e) => handleOtpChange(i, e.target.value)}
                  onKeyDown={(e) => handleOtpKeyDown(i, e)}
                  style={{ 
                    width: 44, 
                    height: 54, 
                    textAlign: 'center', 
                    fontSize: 24, 
                    fontWeight: 700, 
                    background: 'var(--bg-elevated)',
                    border: digit ? '1.5px solid var(--primary)' : '1px solid var(--border)',
                    borderRadius: 12,
                    color: 'var(--primary)'
                  }}
                  autoFocus={i === 0}
                />
              ))}
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <button className="btn btn-primary btn-lg" type="submit" disabled={loading} style={{ height: 44 }}>
                {loading ? 'Verifying Account...' : '✓ Complete Login'}
              </button>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => { setStep(1); setOtp(['', '', '', '', '', '']); setError(''); }}
                style={{ fontSize: 12 }}
              >
                ← Back to Login
              </button>
            </div>
          </form>
        )}

        <div style={{ marginTop: 40, textAlign: 'center', borderTop: '1px solid var(--border)', paddingTop: 16 }}>
           <p style={{ fontSize: 10, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: 1.5 }}>
             RASS v1.2 Premium Edition
           </p>
        </div>
      </div>
    </div>
  );
}
