import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { KeyRound, Mail, AlertTriangle, BookMarked } from 'lucide-react';

const Login = () => {
  const { login, demoMode } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email || !password) {
      return setError('Please enter both email and password.');
    }
    try {
      setError('');
      setLoading(true);
      await login(email, password);
    } catch (err) {
      setError(err.message || 'Authentication failed. Please check credentials.');
    } finally {
      setLoading(false);
    }
  };

  const handleQuickLogin = (demoEmail, demoPassword) => {
    setEmail(demoEmail);
    setPassword(demoPassword);
    // Submit auto
    setTimeout(async () => {
      try {
        setError('');
        setLoading(true);
        await login(demoEmail, demoPassword);
      } catch (err) {
        setError(err.message || 'Quick login failed.');
      } finally {
        setLoading(false);
      }
    }, 100);
  };

  return (
    <div style={{
      minHeight: '100vh',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      background: 'radial-gradient(circle at center, var(--bg-secondary) 0%, var(--bg-primary) 100%)',
      padding: '20px'
    }}>
      <div className="card" style={{ width: '100%', maxWidth: '420px', padding: '36px' }}>
        <div style={{ textAlign: 'center', marginBottom: '32px' }}>
          <div style={{
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: '60px',
            height: '60px',
            borderRadius: 'var(--radius-md)',
            backgroundColor: 'var(--accent-light)',
            color: 'var(--accent)',
            marginBottom: '16px'
          }}>
            <BookMarked size={32} />
          </div>
          <h1 style={{ fontSize: '1.6rem', fontWeight: 800 }}>BOOKSHOP POS</h1>
          <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginTop: '4px' }}>
            Point of Sale & Inventory Control Panel
          </p>
        </div>

        {error && (
          <div className="banner banner-warning" style={{ marginBottom: '20px', fontSize: '0.85rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <AlertTriangle size={18} />
              <span>{error}</span>
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label>Email Address</label>
            <div style={{ position: 'relative' }}>
              <Mail size={18} style={{
                position: 'absolute',
                left: '12px',
                top: '50%',
                transform: 'translateY(-50%)',
                color: 'var(--text-muted)'
              }} />
              <input
                type="email"
                className="form-control"
                style={{ paddingLeft: '40px' }}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="form-group" style={{ marginBottom: 0 }}>
            <label>Password</label>
            <div style={{ position: 'relative' }}>
              <KeyRound size={18} style={{
                position: 'absolute',
                left: '12px',
                top: '50%',
                transform: 'translateY(-50%)',
                color: 'var(--text-muted)'
              }} />
              <input
                type="password"
                className="form-control"
                style={{ paddingLeft: '40px' }}
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>
          </div>

          <button
            type="submit"
            className="btn btn-primary"
            style={{ width: '100%', marginTop: '8px', height: '46px' }}
            disabled={loading}
          >
            {loading ? 'Authenticating...' : 'Sign In'}
          </button>
        </form>

        {demoMode && (
          <div style={{
            marginTop: '32px',
            paddingTop: '24px',
            borderTop: '1px solid var(--border-color)',
            textAlign: 'center'
          }}>
            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 600, letterSpacing: '0.02em', textTransform: 'uppercase' }}>
              Demo Login Shortcuts
            </span>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '12px' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                <button
                  onClick={() => handleQuickLogin('sahilkhan536ah@gmail.com', 'sahilkhan536ah@gmail.com')}
                  className="btn btn-secondary"
                  style={{ fontSize: '0.75rem', padding: '8px 4px', display: 'flex', flexDirection: 'column', gap: '2px' }}
                >
                  <span style={{ fontWeight: 700, color: 'var(--text-primary)' }}>Super Admin</span>
                  <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)', width: '100%', overflow: 'hidden', textOverflow: 'ellipsis' }}>sahilkhan...</span>
                </button>
                <button
                  onClick={() => handleQuickLogin('sk1784083@gmail.com', 'sk1784083@gmail.com')}
                  className="btn btn-secondary"
                  style={{ fontSize: '0.75rem', padding: '8px 4px', display: 'flex', flexDirection: 'column', gap: '2px' }}
                >
                  <span style={{ fontWeight: 700, color: 'var(--text-primary)' }}>Admin sk</span>
                  <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)', width: '100%', overflow: 'hidden', textOverflow: 'ellipsis' }}>sk1784083...</span>
                </button>
              </div>
              <button
                onClick={() => handleQuickLogin('cashier@pos.com', 'cashier@pos.com')}
                className="btn btn-secondary"
                style={{ fontSize: '0.75rem', padding: '8px 4px', display: 'flex', flexDirection: 'column', gap: '2px', width: '100%' }}
              >
                <span style={{ fontWeight: 700, color: 'var(--text-primary)' }}>Cashier Staff</span>
                <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)' }}>cashier@pos.com</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default Login;
