import { useEffect, useState, useCallback } from 'react';
import Layout from '../components/layout/Layout';
import Badge from '../components/ui/Badge';
import { toast } from '../components/ui/Toast';
import { SkeletonTable } from '../components/ui/Skeleton';
import api from '../api/axios';
import useAuthStore from '../store/authStore';

export default function Users() {
  const [tab, setTab] = useState('whatsapp');
  const [users, setUsers] = useState([]);
  const [staff, setStaff] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [blockedFilter, setBlockedFilter] = useState('');
  const [showAdd, setShowAdd] = useState(false);
  const [newStaff, setNewStaff] = useState({ staffId: '', name: '', email: '', role: 'STAFF', password: '' });
  const { staff: me } = useAuthStore();
  const isAdmin = me?.role === 'ADMIN';

  const loadUsers = useCallback(async () => {
    const p = new URLSearchParams({ limit: 50 });
    if (search) p.set('search', search);
    if (blockedFilter) p.set('blocked', blockedFilter);
    setLoading(true);
    try {
      const { data } = await api.get(`/users/whatsapp?${p}`);
      setUsers(data.data || []);
    } catch {
      toast.error('Failed to load users');
    } finally {
      setLoading(false);
    }
  }, [search, blockedFilter]);

  const loadStaff = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/users/staff');
      setStaff(data.data.staff || []);
    } catch {
      toast.error('Failed to load staff');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (tab === 'whatsapp') loadUsers();
    else loadStaff();
  }, [tab, loadUsers, loadStaff]);

  const blockUser = async (phone) => {
    const reason = window.prompt('Reason for blocking this user:');
    if (reason === null) return;
    try {
      await api.post(`/users/whatsapp/${phone}/block`, { reason });
      toast.warning('User Blocked', `Phone: ${phone} has been restricted.`);
      loadUsers();
    } catch { toast.error('Action failed'); }
  };

  const unblockUser = async (phone) => {
    try {
      await api.post(`/users/whatsapp/${phone}/unblock`);
      toast.success('User Unblocked', `Access restored for ${phone}.`);
      loadUsers();
    } catch { toast.error('Action failed'); }
  };

  const resetSession = async (phone) => {
    try {
      await api.post(`/users/whatsapp/${phone}/reset`);
      toast.info('Session Reset', 'Bot conversation history cleared for this user.');
      loadUsers();
    } catch { toast.error('Action failed'); }
  };

  const setConsent = async (phone, consentStatus) => {
    try {
      await api.post(`/users/whatsapp/${phone}/consent`, { consentStatus });
      toast.success('Consent updated', `${phone} marked as ${consentStatus.replace('_', ' ')}`);
      loadUsers();
    } catch (err) {
      toast.error('Failed to update consent', err.response?.data?.message || err.message);
    }
  };

  const consentBadge = (status) => {
    if (status === 'opted_in') return { class: 'badge-success', label: 'Opted-in' };
    if (status === 'opted_out') return { class: 'badge-danger', label: 'Opted-out' };
    return { class: 'badge-muted', label: 'Unknown' };
  };

  const createStaff = async (e) => {
    e.preventDefault();
    try {
      await api.post('/users/staff', newStaff);
      toast.success('Staff Created', `${newStaff.name} can now log in.`);
      setShowAdd(false);
      setNewStaff({ staffId: '', name: '', email: '', role: 'STAFF', password: '' });
      loadStaff();
    } catch (err) {
      toast.error('Creation failed', err.response?.data?.message || 'Check ID or Email duplicates');
    }
  };

  return (
    <Layout title="User Management" subtitle="Overview of WhatsApp students and internal staff members">
      
      {/* Tab Navigation */}
      <div className="filters-bar" style={{ marginBottom: 20, gap: 4 }}>
        {[
          { id: 'whatsapp', label: '📱 WhatsApp Users', count: users.length },
          { id: 'staff', label: '👔 Internal Staff', count: staff.length, adminOnly: true }
        ].filter(t => !t.adminOnly || isAdmin).map((t) => (
          <button 
            key={t.id} 
            onClick={() => { setTab(t.id); setSearch(''); }} 
            className={`btn btn-sm ${tab === t.id ? 'btn-primary' : 'btn-ghost'}`}
            style={{ borderRadius: 20, padding: '6px 16px' }}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'whatsapp' ? (
        <>
          <div className="card" style={{ marginBottom: 16, padding: '12px 20px' }}>
            <div className="filters-bar" style={{ marginBottom: 0 }}>
              <div style={{ position: 'relative', flex: 1, maxWidth: 300 }}>
                <input 
                  className="form-input" 
                  placeholder="Search name or ID..." 
                  value={search} 
                  onChange={(e) => setSearch(e.target.value)} 
                  id="user-search"
                  style={{ paddingLeft: 34 }} 
                />
                <span style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', opacity: 0.5 }}>🔍</span>
              </div>
              <select 
                className="form-select" 
                style={{ maxWidth: 160 }} 
                value={blockedFilter} 
                onChange={(e) => setBlockedFilter(e.target.value)}
              >
                <option value="">Status: All</option>
                <option value="false">Status: Active</option>
                <option value="true">Status: Blocked</option>
              </select>
              <div style={{ marginLeft: 'auto', fontSize: 12, color: 'var(--text-muted)' }}>
                {users.length} active users found
              </div>
            </div>
          </div>

          <div className="card" style={{ padding: 0, overflow: 'hidden', border: '1px solid var(--border)' }}>
            <div className="table-wrapper">
              <table>
                <thead>
                  <tr>
                    <th style={{ paddingLeft: 24 }}>S.No</th>
                    <th>WhatsApp User</th>
                    <th>Status</th>
                    <th>Consent</th>
                    <th>Bot State</th>
                    <th>Messages</th>
                    <th>Last Active</th>
                    {isAdmin && <th style={{ textAlign: 'right', paddingRight: 24 }}>Actions</th>}
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <SkeletonTable rows={8} cols={isAdmin ? 8 : 7} />
                  ) : users.length === 0 ? (
                    <tr>
                      <td colSpan={isAdmin ? 8 : 7}>
                        <div className="empty-state" style={{ padding: '60px 0' }}>
                          <div className="empty-state-icon" style={{ opacity: 0.3 }}>👥</div>
                          <h3>No users found</h3>
                          <p>Users appear here automatically when they message the WhatsApp bot.</p>
                        </div>
                      </td>
                    </tr>
                  ) : users.map((u, i) => (
                    <tr key={u._id}>
                      <td style={{ paddingLeft: 24, color: 'var(--text-muted)', fontSize: 11 }}>{i + 1}</td>
                      <td>
                        <div style={{ display: 'flex', flexDirection: 'column' }}>
                          <span style={{ fontWeight: 600, color: 'var(--text-primary)', fontSize: 13.5 }}>{u.displayName || 'Anonymous Student'}</span>
                          <span style={{ fontSize: 11.5, color: 'var(--text-muted)', fontFamily: 'monospace' }}>{u.phone}</span>
                        </div>
                      </td>
                      <td>
                        <Badge custom={u.isBlocked ? { class: 'badge-danger', label: 'Blocked' } : { class: 'badge-success', label: 'Active' }} />
                      </td>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <Badge custom={consentBadge(u.consentStatus)} />
                          {isAdmin && (
                            <select
                              className="form-select"
                              style={{ maxWidth: 140, fontSize: 12, padding: '6px 10px' }}
                              value={u.consentStatus || 'unknown'}
                              onChange={(e) => setConsent(u.phone, e.target.value)}
                              title="Update consent"
                            >
                              <option value="unknown">Unknown</option>
                              <option value="opted_in">Opted-in</option>
                              <option value="opted_out">Opted-out</option>
                            </select>
                          )}
                        </div>
                      </td>
                      <td>
                        <span style={{ fontSize: 11, background: 'var(--bg-elevated)', padding: '2px 8px', borderRadius: 12, textTransform: 'capitalize', color: 'var(--text-secondary)' }}>
                          {u.sessionState || 'idle'}
                        </span>
                      </td>
                      <td style={{ fontWeight: 600, color: 'var(--primary)' }}>{u.totalMessages}</td>
                      <td style={{ fontSize: 12 }}>{new Date(u.lastSeen).toLocaleDateString()}</td>
                      {isAdmin && (
                        <td style={{ textAlign: 'right', paddingRight: 24 }}>
                          <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end' }}>
                            <button className="btn btn-sm btn-ghost" onClick={() => resetSession(u.phone)} title="Reset AI Session">↺</button>
                            {u.isBlocked ? (
                              <button className="btn btn-sm btn-success" onClick={() => unblockUser(u.phone)}>Unblock</button>
                            ) : (
                              <button className="btn btn-sm btn-danger" onClick={() => blockUser(u.phone)}>Block</button>
                            )}
                          </div>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : isAdmin && (
        <>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
             <h4 style={{ fontSize: 14, fontWeight: 600 }}>Active Staff Members</h4>
             <button className="btn btn-primary btn-sm" onClick={() => setShowAdd(!showAdd)} id="btn-add-staff">
               {showAdd ? '✕ Close Form' : '➕ Add New Staff'}
             </button>
          </div>

          {showAdd && (
            <div className="card" style={{ marginBottom: 24, border: '1px solid var(--primary-glow)', animation: 'bubbleIn 0.3s ease' }}>
              <div className="card-title" style={{ marginBottom: 16 }}>💼 Register New Staff Member</div>
              <form onSubmit={createStaff} style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 16 }}>
                <div className="form-group">
                  <label className="form-label">STAFF ID</label>
                  <input className="form-input" placeholder="e.g. STF001" value={newStaff.staffId} onChange={(e)=>setNewStaff({...newStaff, staffId: e.target.value.toUpperCase()})} required />
                </div>
                <div className="form-group">
                  <label className="form-label">FULL NAME</label>
                  <input className="form-input" placeholder="e.g. John Doe" value={newStaff.name} onChange={(e)=>setNewStaff({...newStaff, name: e.target.value})} required />
                </div>
                <div className="form-group">
                  <label className="form-label">EMAIL ADDRESS</label>
                  <input className="form-input" type="email" placeholder="john@college.edu" value={newStaff.email} onChange={(e)=>setNewStaff({...newStaff, email: e.target.value})} required />
                </div>
                <div className="form-group">
                  <label className="form-label">PASSWORD</label>
                  <input className="form-input" type="password" placeholder="••••••••" value={newStaff.password} onChange={(e)=>setNewStaff({...newStaff, password: e.target.value})} required />
                </div>
                <div className="form-group">
                  <label className="form-label">ROLE</label>
                  <select className="form-select" value={newStaff.role} onChange={(e)=>setNewStaff({...newStaff, role: e.target.value})}>
                    <option value="STAFF">Staff (Standard)</option>
                    <option value="ADMIN">Administrator (Full Access)</option>
                  </select>
                </div>
                <div style={{ display: 'flex', gap: 8, alignItems: 'flex-end' }}>
                  <button className="btn btn-primary" type="submit" style={{ flex: 1 }}>Create Account</button>
                  <button className="btn btn-ghost" type="button" onClick={()=>setShowAdd(false)}>Cancel</button>
                </div>
              </form>
            </div>
          )}

          <div className="card" style={{ padding: 0, overflow: 'hidden', border: '1px solid var(--border)' }}>
            <div className="table-wrapper">
              <table>
                <thead>
                  <tr>
                    <th style={{ paddingLeft: 24 }}>ID</th>
                    <th>Staff Name</th>
                    <th>Email Address</th>
                    <th>Role</th>
                    <th>Status</th>
                    <th style={{ paddingRight: 24 }}>Last Login</th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <SkeletonTable rows={4} cols={6} />
                  ) : staff.map((s) => (
                    <tr key={s._id}>
                      <td style={{ paddingLeft: 24, fontFamily: 'monospace', fontWeight: 600, color: 'var(--primary)' }}>{s.staffId}</td>
                      <td style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{s.name} {s._id === me?._id && <span style={{ color: 'var(--text-muted)', fontWeight: 400, fontSize: 11 }}>(You)</span>}</td>
                      <td style={{ fontSize: 12.5 }}>{s.email}</td>
                      <td><Badge status={s.role}/></td>
                      <td>
                        <Badge custom={s.isActive ? { class: 'badge-success', label: 'Authorized' } : { class: 'badge-danger', label: 'Suspended' }} />
                      </td>
                      <td style={{ fontSize: 12, paddingRight: 24 }}>{s.lastLogin ? new Date(s.lastLogin).toLocaleString() : 'Never logged in'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </Layout>
  );
}
