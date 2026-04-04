import { NavLink, useNavigate } from 'react-router-dom';
import useAuthStore from '../../store/authStore';

const NAV_ITEMS = [
  { path: '/', icon: '📊', label: 'Dashboard' },
  { path: '/chats', icon: '💬', label: 'Chat Monitor' },
  { path: '/knowledge-base', icon: '📚', label: 'Knowledge Base' },
  { path: '/leads', icon: '🎯', label: 'Leads' },
  { path: '/bot-test', icon: '🤖', label: 'Bot Test' },
  { path: '/users', icon: '👥', label: 'Users' },
  { path: '/analytics', icon: '📈', label: 'Analytics' },
];

const ADMIN_ITEMS = [
  { path: '/campaigns', icon: '📢', label: 'Campaigns' },
  { path: '/settings', icon: '⚙️', label: 'Settings' },
];

export default function Sidebar({ collapsed, setCollapsed, mobileOpen, setMobileOpen }) {
  const { staff, logout } = useAuthStore();
  const navigate = useNavigate();

  const handleLogout = () => { logout(); navigate('/login'); };
  const closeMobile = () => { if (mobileOpen) setMobileOpen?.(false); };

  const initials = (staff?.name || 'A')
    .split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);

  return (
    <aside className={`sidebar${collapsed ? ' collapsed' : ''}${mobileOpen ? ' mobile-open' : ' mobile-hidden'}`}>
      <div className="sidebar-logo">
        <div className="logo-mark">
          <div className="logo-icon">🏫</div>
          <div className="logo-text">
            <h2>RASS</h2>
            <span>Admin Dashboard</span>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <button
            className="sidebar-collapse-btn"
            onClick={() => setCollapsed?.(!collapsed)}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            type="button"
          >
            {collapsed ? '»' : '«'}
          </button>
          <button
            className="sidebar-close-btn"
            onClick={closeMobile}
            title="Close menu"
            aria-label="Close menu"
            type="button"
          >
            ✕
          </button>
        </div>
      </div>

      <nav className="sidebar-nav">
        <div className="nav-section-label">Main</div>
        {NAV_ITEMS.map(item => (
          <NavLink
            key={item.path}
            to={item.path}
            end={item.path === '/'}
            title={collapsed ? item.label : ''}
            className={({ isActive }) => `nav-item${isActive ? ' active' : ''}`}
            onClick={closeMobile}
          >
            <span className="nav-icon">{item.icon}</span>
            <span className="nav-label">{item.label}</span>
          </NavLink>
        ))}

        {staff?.role === 'ADMIN' && (
          <>
            <div className="nav-section-label">Admin</div>
            {ADMIN_ITEMS.map(item => (
              <NavLink
                key={item.path}
                to={item.path}
                title={collapsed ? item.label : ''}
                className={({ isActive }) => `nav-item${isActive ? ' active' : ''}`}
                onClick={closeMobile}
              >
                <span className="nav-icon">{item.icon}</span>
                <span className="nav-label">{item.label}</span>
              </NavLink>
            ))}
          </>
        )}
      </nav>

      <div className="sidebar-footer">
        <div className="staff-chip">
          <div className="staff-avatar">{initials}</div>
          <div className="staff-info">
            <div className="staff-name">{staff?.name || 'Staff'}</div>
            <div className="staff-role">{staff?.role}</div>
          </div>
          <button className="logout-btn" onClick={() => { closeMobile(); handleLogout(); }} title="Logout">⏻</button>
        </div>
      </div>
    </aside>
  );
}
