import { useEffect, useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import Layout from '../components/layout/Layout';
import StatCard from '../components/ui/StatCard';
import Badge from '../components/ui/Badge';
import { SkeletonStatCards } from '../components/ui/Skeleton';
import api from '../api/axios';

/* Animated number counter */
function AnimatedNumber({ value = 0 }) {
  const [display, setDisplay] = useState(0);
  const ref = useRef(null);

  useEffect(() => {
    if (!value) return;
    const duration = 900;
    const steps = 40;
    const step = value / steps;
    let current = 0;
    const interval = setInterval(() => {
      current = Math.min(current + step, value);
      setDisplay(Math.round(current));
      if (current >= value) clearInterval(interval);
    }, duration / steps);
    return () => clearInterval(interval);
  }, [value]);

  return <span>{display}</span>;
}

/* Quick action card */
function QuickAction({ icon, label, desc, color, onClick, id }) {
  return (
    <div className="stat-card" style={{ cursor: 'pointer', borderColor: `rgba(${color},0.3)` }} onClick={onClick} id={id}>
      <div className="stat-icon" style={{ background: `rgba(${color},0.12)`, fontSize: 22 }}>{icon}</div>
      <div className="stat-info">
        <div style={{ fontWeight: 600, fontSize: 13, color: 'var(--text-primary)' }}>{label}</div>
        <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 3 }}>{desc}</div>
      </div>
      <span style={{ color: `rgb(${color})`, fontSize: 16 }}>→</span>
    </div>
  );
}

export default function Dashboard() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    api.get('/analytics/dashboard')
      .then(({ data }) => setStats(data.data))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  const ov = stats?.overview || {};
  const now = new Date();
  const greeting = now.getHours() < 12 ? 'Good morning' : now.getHours() < 17 ? 'Good afternoon' : 'Good evening';

  return (
    <Layout
      title="Dashboard"
      subtitle={`${greeting} 👋 — Here's what's happening today`}
    >
      {/* KPI Cards */}
      {loading ? (
        <>
          <SkeletonStatCards count={4} />
          <SkeletonStatCards count={4} />
        </>
      ) : (
        <>
          <div className="grid grid-4" style={{ marginBottom: 16 }}>
            <StatCard
              icon="👥" label="Total Users" color="primary"
              value={<AnimatedNumber value={ov.totalUsers || 0} />}
            />
            <StatCard
              icon="💬" label="Conversations" color="info"
              value={<AnimatedNumber value={ov.totalChats || 0} />}
            />
            <StatCard
              icon="🎯" label="Total Leads" color="green"
              value={<AnimatedNumber value={ov.totalLeads || 0} />}
            />
            <StatCard
              icon="📚" label="KB Documents" color="warning"
              value={<AnimatedNumber value={ov.kbDocs || 0} />}
            />
          </div>

          <div className="grid grid-4" style={{ marginBottom: 24 }}>
            <StatCard
              icon="🆕" label="New Leads" color="green"
              value={<AnimatedNumber value={ov.newLeads || 0} />}
            />
            <StatCard
              icon="🚨" label="Flagged Chats" color="danger"
              value={<AnimatedNumber value={ov.flaggedChats || 0} />}
            />
            <StatCard
              icon="👤" label="Human Takeovers" color="warning"
              value={<AnimatedNumber value={ov.takeoverChats || 0} />}
            />
            <StatCard
              icon="✅" label="Active Chats" color="primary"
              value={<AnimatedNumber value={ov.totalChats || 0} />}
            />
          </div>
        </>
      )}

      <div className="grid grid-2" style={{ marginBottom: 24 }}>
        {/* Leads by Status */}
        <div className="card">
          <div className="card-header">
            <div>
              <div className="card-title">🎯 Leads Pipeline</div>
              <div className="card-subtitle">Current status breakdown</div>
            </div>
            <button className="btn btn-ghost btn-sm" onClick={() => navigate('/leads')} id="go-to-leads-btn">View all →</button>
          </div>
          {stats?.leadsByStatus?.length ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {stats.leadsByStatus.map((s) => {
                const pct = Math.max(4, Math.min(100, (s.count / (ov.totalLeads || 1)) * 100));
                return (
                  <div key={s._id}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 5 }}>
                      <Badge status={s._id} />
                      <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>{s.count} lead{s.count !== 1 ? 's' : ''}</span>
                    </div>
                    <div style={{ background: 'var(--bg-elevated)', borderRadius: 4, height: 6, overflow: 'hidden' }}>
                      <div style={{
                        height: '100%', borderRadius: 4,
                        background: 'linear-gradient(90deg, var(--primary), #a78bfa)',
                        width: `${pct}%`,
                        transition: 'width 0.8s ease',
                      }} />
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="empty-state" style={{ padding: '30px 0' }}>
              <div className="empty-state-icon" style={{ fontSize: 32 }}>🎯</div>
              <p>No leads yet. They appear when students chat on WhatsApp.</p>
            </div>
          )}
        </div>

        {/* Top Courses */}
        <div className="card">
          <div className="card-header">
            <div>
              <div className="card-title">🏆 Top Course Interests</div>
              <div className="card-subtitle">Most enquired programs</div>
            </div>
          </div>
          {stats?.leadsByCourse?.length ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {stats.leadsByCourse.slice(0, 6).map((c, i) => (
                <div key={c._id || i} style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <div style={{
                    width: 24, height: 24, borderRadius: '50%',
                    background: i < 3 ? 'var(--primary-dim)' : 'var(--bg-elevated)',
                    color: i < 3 ? 'var(--primary)' : 'var(--text-muted)',
                    fontSize: 11, fontWeight: 700,
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                  }}>
                    {i + 1}
                  </div>
                  <span style={{ flex: 1, fontSize: 13, color: 'var(--text-secondary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {c._id || 'Unspecified'}
                  </span>
                  <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--primary)' }}>{c.count}</span>
                </div>
              ))}
            </div>
          ) : (
            <div className="empty-state" style={{ padding: '30px 0' }}>
              <div className="empty-state-icon" style={{ fontSize: 32 }}>📚</div>
              <p>Course interests appear as students ask about programs.</p>
            </div>
          )}
        </div>
      </div>

      {/* Quick Actions */}
      <div className="card" style={{ marginBottom: 0 }}>
        <div className="card-title" style={{ marginBottom: 16 }}>⚡ Quick Actions</div>
        <div className="grid grid-4">
          <QuickAction icon="💬" label="Monitor Chats" desc="View live WhatsApp conversations" color="37,211,102" onClick={() => navigate('/chats')} id="qa-chats" />
          <QuickAction icon="📄" label="Upload Docs" desc="Add to Knowledge Base" color="124,106,255" onClick={() => navigate('/knowledge-base')} id="qa-kb" />
          <QuickAction icon="🤖" label="Test Bot" desc="Try AI responses" color="167,139,250" onClick={() => navigate('/bot-test')} id="qa-bot" />
          <QuickAction icon="⚙️" label="Settings" desc="Configure college info" color="245,158,11" onClick={() => navigate('/settings')} id="qa-settings" />
        </div>
      </div>
    </Layout>
  );
}
