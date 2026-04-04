/* Skeleton shapes - use inside a .card or table row */
export function SkeletonCard() {
  return (
    <div className="skeleton-card">
      <div className="skeleton skeleton-circle" style={{ width: 44, height: 44, flexShrink: 0 }} />
      <div className="skeleton-row">
        <div className="skeleton skeleton-text" style={{ width: '60%' }} />
        <div className="skeleton skeleton-text sm" style={{ width: '40%' }} />
        <div className="skeleton skeleton-text sm" style={{ width: '30%' }} />
      </div>
    </div>
  );
}

export function SkeletonTable({ rows = 5, cols = 5 }) {
  return (
    <div style={{ padding: '0 0 8px' }}>
      {Array.from({ length: rows }).map((_, r) => (
        <div key={r} style={{ display: 'flex', gap: 16, padding: '14px 20px', borderBottom: '1px solid var(--border)' }}>
          {Array.from({ length: cols }).map((_, c) => (
            <div key={c} className="skeleton skeleton-text" style={{ flex: c === 0 ? '0 0 24px' : 1, height: 13 }} />
          ))}
        </div>
      ))}
    </div>
  );
}

export function SkeletonStatCards({ count = 4 }) {
  return (
    <div className="grid grid-4" style={{ marginBottom: 24 }}>
      {Array.from({ length: count }).map((_, i) => <SkeletonCard key={i} />)}
    </div>
  );
}

export function SkeletonText({ lines = 3, width = '100%' }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8, width }}>
      {Array.from({ length: lines }).map((_, i) => (
        <div key={i} className="skeleton skeleton-text" style={{ width: i === lines - 1 ? '60%' : '100%' }} />
      ))}
    </div>
  );
}

export function SkeletonList({ count = 5 }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="card" style={{ padding: 16, display: 'flex', gap: 16, alignItems: 'center' }}>
          <div className="skeleton skeleton-circle" style={{ width: 40, height: 40, flexShrink: 0 }} />
          <div style={{ flex: 1 }}>
            <div className="skeleton skeleton-text" style={{ width: '40%', marginBottom: 8 }} />
            <div className="skeleton skeleton-text sm" style={{ width: '70%' }} />
          </div>
        </div>
      ))}
    </div>
  );
}

export function SkeletonChart() {
  return (
    <div className="card" style={{ height: 300, display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
        <div className="skeleton skeleton-text" style={{ width: 120 }} />
        <div className="skeleton skeleton-text" style={{ width: 60 }} />
      </div>
      <div style={{ flex: 1, display: 'flex', alignItems: 'flex-end', gap: 12, paddingBottom: 20 }}>
        {[60, 80, 40, 90, 50, 70].map((h, i) => (
          <div key={i} className="skeleton" style={{ flex: 1, height: `${h}%`, borderRadius: '4px 4px 0 0' }} />
        ))}
      </div>
    </div>
  );
}

export function SkeletonBotResponse() {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div style={{ display: 'flex', gap: 8 }}>
        <div className="skeleton skeleton-circle" style={{ width: 24, height: 24 }} />
        <div className="skeleton skeleton-text" style={{ width: 60, marginTop: 6 }} />
      </div>
      <div className="card" style={{ padding: 16, background: 'var(--bg-elevated)', borderRadius: 16, border: 'none' }}>
        <SkeletonText lines={3} />
      </div>
    </div>
  );
}
