import { useEffect, useState } from 'react';
import { BarChart, Bar, LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, AreaChart, Area } from 'recharts';
import Layout from '../components/layout/Layout';
import StatCard from '../components/ui/StatCard';
import { SkeletonStatCards, SkeletonChart } from '../components/ui/Skeleton';
import api from '../api/axios';

const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div style={{ 
      background: 'var(--bg-elevated)', 
      border: '1px solid var(--border-light)', 
      borderRadius: 'var(--radius-md)', 
      padding: '10px 14px', 
      fontSize: 12,
      boxShadow: 'var(--shadow-card)',
      backdropFilter: 'blur(8px)'
    }}>
      <div style={{ color: 'var(--text-muted)', marginBottom: 6, fontWeight: 500, borderBottom: '1px solid var(--border)', paddingBottom: 4 }}>
        {label}
      </div>
      {payload.map((p) => (
        <div key={p.name} style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 4 }}>
          <div style={{ width: 8, height: 8, borderRadius: '50%', background: p.color }} />
          <div style={{ color: 'var(--text-primary)', fontWeight: 600 }}>{p.value}</div>
          <div style={{ color: 'var(--text-secondary)', fontSize: 11 }}>{p.name}</div>
        </div>
      ))}
    </div>
  );
};

export default function Analytics() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/analytics/dashboard')
      .then(({ data: d }) => setData(d.data))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const ov = data?.overview || {};
  
  // Calculate some derived metrics
  const conversionRate = ov.totalUsers ? ((ov.totalLeads / ov.totalUsers) * 100).toFixed(1) : 0;
  const handoverRate = ov.totalChats ? ((ov.takeoverChats / ov.totalChats) * 100).toFixed(1) : 0;

  return (
    <Layout title="Analytics" subtitle="Deep dive into student engagement and bot performance">
      
      {loading ? (
        <>
          <SkeletonStatCards count={4} />
          <div className="grid grid-2" style={{ marginTop: 24 }}>
            <SkeletonChart />
            <SkeletonChart />
          </div>
        </>
      ) : (
        <>
          {/* Top Level Metrics */}
          <div className="grid grid-4" style={{ marginBottom: 24 }}>
            <StatCard icon="👥" label="Total Reach" value={ov.totalUsers} color="primary" />
            <StatCard icon="💬" label="Active Chats" value={ov.totalChats} color="info" />
            <StatCard icon="🎯" label="Total Leads" value={ov.totalLeads} color="success" />
            <div className="stat-card" style={{ border: '1px solid var(--primary-glow)', background: 'var(--primary-dim)' }}>
               <div className="stat-icon" style={{ background: 'var(--primary)', color: 'white' }}>📈</div>
               <div className="stat-info">
                 <div className="stat-value" style={{ color: 'var(--primary)' }}>{conversionRate}%</div>
                 <div className="stat-label">Conversion Rate</div>
               </div>
            </div>
          </div>

          <div className="grid grid-2" style={{ marginBottom: 24 }}>
            {/* Engagement Trend */}
            <div className="card">
              <div className="card-header">
                <div>
                  <div className="card-title">Engagement Trend</div>
                  <div className="card-subtitle">Conversations vs Leads (Last 7 Days)</div>
                </div>
              </div>
              <div style={{ width: '100%', height: 260, marginTop: 10 }}>
                {data?.dailyChats?.length ? (
                  <ResponsiveContainer>
                    <AreaChart data={data.dailyChats} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                      <defs>
                        <linearGradient id="colorChats" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="var(--primary)" stopOpacity={0.3}/>
                          <stop offset="95%" stopColor="var(--primary)" stopOpacity={0}/>
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                      <XAxis dataKey="_id" tick={{ fill: 'var(--text-muted)', fontSize: 10 }} axisLine={false} tickLine={false} tickFormatter={(v) => v.split('-').slice(1).join('/')} />
                      <YAxis tick={{ fill: 'var(--text-muted)', fontSize: 10 }} axisLine={false} tickLine={false} />
                      <Tooltip content={<CustomTooltip />} />
                      <Area type="monotone" dataKey="count" name="Chats" stroke="var(--primary)" strokeWidth={3} fillOpacity={1} fill="url(#colorChats)" />
                    </AreaChart>
                  </ResponsiveContainer>
                ) : <div className="empty-state" style={{ padding: 40 }}>No trend data yet</div>}
              </div>
            </div>

            {/* Response Distribution */}
            <div className="card">
              <div className="card-header">
                <div>
                  <div className="card-title">Response Distribution</div>
                  <div className="card-subtitle">AI Bot vs Human Takeover</div>
                </div>
                <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--warning)', padding: '2px 8px', background: 'var(--warning-dim)', borderRadius: 12 }}>
                  {handoverRate}% Handover
                </div>
              </div>
              <div style={{ width: '100%', height: 260, marginTop: 10 }}>
                {data?.dailyLeads?.length ? (
                  <ResponsiveContainer>
                    <BarChart data={data.dailyLeads} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                      <XAxis dataKey="_id" tick={{ fill: 'var(--text-muted)', fontSize: 10 }} axisLine={false} tickLine={false} tickFormatter={(v) => v.split('-').slice(1).join('/')} />
                      <YAxis tick={{ fill: 'var(--text-muted)', fontSize: 10 }} axisLine={false} tickLine={false} />
                      <Tooltip content={<CustomTooltip />} />
                      <Bar dataKey="count" name="New Leads" fill="var(--whatsapp)" radius={[4, 4, 0, 0]} barSize={20} />
                    </BarChart>
                  </ResponsiveContainer>
                ) : <div className="empty-state" style={{ padding: 40 }}>No distribution data</div>}
              </div>
            </div>
          </div>

          <div className="grid grid-3">
             {/* Lead Pipeline */}
             <div className="card" style={{ gridColumn: 'span 2' }}>
                <div className="card-header">
                  <div>
                    <div className="card-title">Lead Pipeline Funnel</div>
                    <div className="card-subtitle">Volume distribution across engagement stages</div>
                  </div>
                </div>
                <div style={{ width: '100%', height: 220, marginTop: 20 }}>
                  {data?.leadsByStatus?.length ? (
                    <ResponsiveContainer>
                      <BarChart data={data.leadsByStatus} layout="vertical" margin={{ top: 0, right: 30, left: 40, bottom: 0 }}>
                        <XAxis type="number" hide />
                        <YAxis type="category" dataKey="_id" tick={{ fill: 'var(--text-secondary)', fontSize: 11 }} axisLine={false} tickLine={false} width={80} />
                        <Tooltip content={<CustomTooltip />} cursor={{ fill: 'var(--bg-hover)' }} />
                        <Bar 
                          dataKey="count" 
                          name="Leads" 
                          fill="var(--primary)" 
                          radius={[0, 4, 4, 0]} 
                          barSize={24}
                          /* Background bar */
                          background={{ fill: 'var(--bg-elevated)', radius: [0, 4, 4, 0] }}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  ) : <div className="empty-state" style={{ padding: 40 }}>No pipeline data</div>}
                </div>
             </div>

             {/* Top Course Interests */}
             <div className="card">
               <div className="card-header">
                 <div>
                    <div className="card-title">Course Interest Ranking</div>
                    <div className="card-subtitle">Most enquired programs</div>
                 </div>
               </div>
               <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginTop: 10 }}>
                  {data?.leadsByCourse?.length ? (
                    data.leadsByCourse.slice(0, 5).map((c, i) => (
                      <div key={i}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                          <span style={{ fontSize: 12.5, fontWeight: 500, color: 'var(--text-secondary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {c._id || 'Unspecified'}
                          </span>
                          <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--primary)' }}>{c.count}</span>
                        </div>
                        <div style={{ height: 6, background: 'var(--bg-elevated)', borderRadius: 3, overflow: 'hidden' }}>
                          <div 
                            style={{ 
                              width: `${(c.count / data.leadsByCourse[0].count) * 100}%`, 
                              height: '100%', 
                              background: 'var(--primary)', 
                              borderRadius: 3,
                              opacity: 1 - (i * 0.15) 
                            }} 
                          />
                        </div>
                      </div>
                    ))
                  ) : <div className="empty-state" style={{ padding: 20 }}>No course data</div>}
               </div>
             </div>
          </div>
        </>
      )}
    </Layout>
  );
}
