export default function StatCard({ icon, value, label, color = 'primary', change }) {
  const colorMap = {
    primary: { bg: 'rgba(124,106,255,0.12)', color: '#7c6aff' },
    green: { bg: 'rgba(37,211,102,0.12)', color: '#25d366' },
    warning: { bg: 'rgba(245,158,11,0.12)', color: '#f59e0b' },
    danger: { bg: 'rgba(239,68,68,0.12)', color: '#ef4444' },
    info: { bg: 'rgba(59,130,246,0.12)', color: '#3b82f6' },
  };

  const c = colorMap[color] || colorMap.primary;

  return (
    <div className="stat-card">
      <div className="stat-icon" style={{ background: c.bg, color: c.color }}>
        {icon}
      </div>
      <div className="stat-info">
        <div className="stat-value">{value ?? '—'}</div>
        <div className="stat-label">{label}</div>
        {change !== undefined && (
          <div className={`stat-change ${change >= 0 ? 'up' : 'down'}`}>
            {change >= 0 ? '▲' : '▼'} {Math.abs(change)} this week
          </div>
        )}
      </div>
    </div>
  );
}
