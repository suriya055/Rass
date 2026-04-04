import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import Sidebar from './Sidebar';
import NotificationBell from '../ui/NotificationBell';
import '../ui/extras.css';
import api from '../../api/axios';

function GlobalSearch() {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState(null);
  const [loading, setLoading] = useState(false);
  const ref = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    const handler = (e) => { if (ref.current && !ref.current.contains(e.target)) setResults(null); };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  useEffect(() => {
    if (!query.trim() || query.length < 2) { setResults(null); return; }
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const [leads, users] = await Promise.all([
          api.get(`/leads?search=${query}&limit=3`),
          api.get(`/users/whatsapp?search=${query}&limit=3`),
        ]);
        setResults({
          leads: leads.data.data || [],
          users: users.data.data || [],
        });
      } catch { setResults(null); }
      finally { setLoading(false); }
    }, 350);
    return () => clearTimeout(timer);
  }, [query]);

  const go = (path) => { navigate(path); setQuery(''); setResults(null); };

  return (
    <div className="global-search" ref={ref}>
      <span className="global-search-icon">🔍</span>
      <input
        id="global-search-input"
        placeholder="Quick search..."
        value={query}
        onChange={e => setQuery(e.target.value)}
        autoComplete="off"
      />
      {(results || loading) && (
        <div className="global-search-results">
          {loading && <div style={{ padding: '12px 16px', fontSize: 11, color: 'var(--text-muted)' }}>Searching...</div>}
          {results && (
            <>
              {results.leads.length > 0 && (
                <>
                  <div className="search-result-section">Leads</div>
                  {results.leads.map(l => (
                    <div key={l._id} className="search-result-item" onClick={() => go('/leads')}>
                      <span style={{ fontSize: 14 }}>👤</span>
                      <div style={{ display: 'flex', flexDirection: 'column' }}>
                        <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-primary)' }}>{l.name}</span>
                        <span style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>{l.phone}</span>
                      </div>
                    </div>
                  ))}
                </>
              )}
              {results.users.length > 0 && (
                <>
                  <div className="search-result-section" style={{ borderTop: '1px solid var(--border)' }}>Students</div>
                  {results.users.map(u => (
                    <div key={u._id} className="search-result-item" onClick={() => go('/chats')}>
                      <span style={{ fontSize: 14 }}>💬</span>
                      <div style={{ display: 'flex', flexDirection: 'column' }}>
                        <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-primary)' }}>{u.displayName || u.phone}</span>
                        <span style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>{u.phone}</span>
                      </div>
                    </div>
                  ))}
                </>
              )}
              {results.leads.length === 0 && results.users.length === 0 && !loading && (
                <div style={{ padding: '20px', textAlign: 'center', fontSize: 12, color: 'var(--text-muted)' }}>
                  No matches for "<strong>{query}</strong>"
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}

export default function Layout({ children, title, subtitle, actions }) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const onResize = () => {
      if (window.innerWidth > 820) setMobileOpen(false);
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  return (
    <div className="app-shell">
      <Sidebar collapsed={collapsed} setCollapsed={setCollapsed} mobileOpen={mobileOpen} setMobileOpen={setMobileOpen} />
      {mobileOpen && <div className="sidebar-backdrop" onClick={() => setMobileOpen(false)} />}
      
      <div className={`main-content${collapsed ? ' sidebar-collapsed' : ''}`}>
        <header className="topbar topbar-modern">
          <div className="topbar-left">
            <button
              className="topbar-menu-btn"
              type="button"
              aria-label="Open menu"
              onClick={() => setMobileOpen(true)}
            >
              ☰
            </button>
            <div className="topbar-titles">
              <h1 className="topbar-title">{title}</h1>
              {subtitle && <p className="topbar-subtitle">{subtitle}</p>}
            </div>
          </div>

          <div className="topbar-right">
            <GlobalSearch />
            <div className="topbar-divider" />
            {actions}
            <NotificationBell />
          </div>
        </header>

        <div className="page-body page-enter">
          {children}
        </div>
      </div>
    </div>
  );
}
