import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../api/axios';

function timeAgo(date) {
  if (!date) return '';
  const d = Math.floor((Date.now() - new Date(date)) / 1000);
  if (d < 60) return 'just now';
  if (d < 3600) return `${Math.floor(d / 60)}m ago`;
  if (d < 86400) return `${Math.floor(d / 3600)}h ago`;
  return new Date(date).toLocaleDateString();
}

export default function NotificationBell() {
  const [open, setOpen] = useState(false);
  const [notifs, setNotifs] = useState([]);
  const [unread, setUnread] = useState(0);
  const ref = useRef(null);
  const navigate = useNavigate();

  const load = () => {
    // Fetch recent leads + flagged chats as notifications
    Promise.all([
      api.get('/leads?limit=5&status=new'),
      api.get('/chats?flagged=true&limit=5'),
    ]).then(([leadsRes, chatsRes]) => {
      const leadItems = (leadsRes.data.data || []).map(l => ({
        id: `lead-${l._id}`,
        icon: '🎯',
        iconBg: 'rgba(34,197,94,0.15)',
        text: <>New lead: <strong>{l.name}</strong> interested in {l.courseInterest || 'a course'}</>,
        time: l.createdAt,
        path: '/leads',
        type: 'lead',
      }));
      const chatItems = (chatsRes.data.data || []).map(c => ({
        id: `chat-${c.phone}`,
        icon: '🚩',
        iconBg: 'rgba(239,68,68,0.15)',
        text: <>Flagged chat: <strong>{c.user?.displayName || c.phone}</strong></>,
        time: c.lastActivity,
        path: '/chats',
        type: 'chat',
      }));
      const all = [...leadItems, ...chatItems].sort((a, b) => new Date(b.time) - new Date(a.time)).slice(0, 10);
      setNotifs(all);
      setUnread(all.length);
    }).catch(() => {});
  };

  useEffect(() => {
    load();
    const interval = setInterval(load, 30000); // refresh every 30s
    return () => clearInterval(interval);
  }, []);

  // Close on outside click
  useEffect(() => {
    const handler = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const handleOpen = () => {
    setOpen(o => !o);
    if (!open) setUnread(0);
  };

  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <button className="notif-bell-btn" onClick={handleOpen} id="notif-bell-btn" title="Notifications">
        🔔
        {unread > 0 && <span className="notif-badge">{unread > 9 ? '9+' : unread}</span>}
      </button>

      {open && (
        <div className="notif-dropdown">
          <div className="notif-header">
            <span className="notif-header-title">🔔 Notifications</span>
            {notifs.length > 0 && (
              <button className="notif-mark-read" onClick={() => { setNotifs([]); setOpen(false); }}>
                Mark all read
              </button>
            )}
          </div>
          <div className="notif-list">
            {notifs.length === 0 ? (
              <div className="notif-empty">
                <div style={{ fontSize: 28, marginBottom: 8 }}>🎉</div>
                All caught up! No new alerts.
              </div>
            ) : notifs.map(n => (
              <div
                key={n.id}
                className="notif-item unread"
                onClick={() => { navigate(n.path); setOpen(false); }}
              >
                <div className="notif-item-icon" style={{ background: n.iconBg }}>{n.icon}</div>
                <div className="notif-item-body">
                  <div className="notif-item-text">{n.text}</div>
                  <div className="notif-item-time">{timeAgo(n.time)}</div>
                </div>
                <div className="notif-unread-dot" />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
