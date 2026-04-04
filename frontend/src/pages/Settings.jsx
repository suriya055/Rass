import { useEffect, useState } from 'react';
import Layout from '../components/layout/Layout';
import { toast } from '../components/ui/Toast';
import api from '../api/axios';

const TABS = [
  { id: 'college',   icon: '🏫', label: 'College Info' },
  { id: 'bot',       icon: '🤖', label: 'Bot Behaviour' },
  { id: 'smtp',      icon: '📧', label: 'Email / SMTP' },
  { id: 'whatsapp',  icon: '💬', label: 'WhatsApp API' },
  { id: 'campaigns', icon: '📢', label: 'Campaigns' },
  { id: 'ai',        icon: '🧠', label: 'AI Engine' },
  { id: 'chromadb',  icon: '🗄️', label: 'ChromaDB' },
];

const OFFICE_DAYS = [
  { code: 'MON', label: 'Mon' },
  { code: 'TUE', label: 'Tue' },
  { code: 'WED', label: 'Wed' },
  { code: 'THU', label: 'Thu' },
  { code: 'FRI', label: 'Fri' },
  { code: 'SAT', label: 'Sat' },
  { code: 'SUN', label: 'Sun' },
];

function Field({ label, help, children }) {
  return (
    <div className="form-group" style={{ marginBottom: 16 }}>
      <label className="form-label">{label}</label>
      {children}
      {help && <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>{help}</div>}
    </div>
  );
}

function Toggle({ label, desc, value, onChange, id }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 0', borderBottom: '1px solid var(--border)' }}>
      <div>
        <div style={{ fontSize: 13.5, fontWeight: 500, color: 'var(--text-primary)' }}>{label}</div>
        {desc && <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 2 }}>{desc}</div>}
      </div>
      <button
        id={id}
        onClick={() => onChange(!value)}
        style={{
          width: 44, height: 24, borderRadius: 12,
          background: value ? 'var(--primary)' : 'var(--bg-elevated)',
          border: `1px solid ${value ? 'var(--primary)' : 'var(--border)'}`,
          cursor: 'pointer', position: 'relative', transition: 'all 0.2s ease',
          flexShrink: 0,
        }}
      >
        <span style={{
          position: 'absolute', top: 3, left: value ? 22 : 3,
          width: 16, height: 16, borderRadius: '50%',
          background: 'white', transition: 'left 0.2s ease',
        }} />
      </button>
    </div>
  );
}

function TestButton({ label, endpoint, onResult, id }) {
  const [loading, setLoading] = useState(false);

  const run = async () => {
    setLoading(true);
    try {
      const { data } = await api.post(endpoint);
      toast.success('Connection OK', data.message);
      onResult?.({ ok: true, msg: data.message });
    } catch (err) {
      const msg = err.response?.data?.message || err.message;
      toast.error('Connection Failed', msg);
      onResult?.({ ok: false, msg });
    } finally {
      setLoading(false);
    }
  };

  return (
    <button className="btn btn-ghost btn-sm" onClick={run} disabled={loading} id={id} style={{ marginTop: 8 }}>
      {loading ? <><span className="spinner" style={{ width: 12, height: 12 }} /> Testing...</> : `🔌 Test ${label}`}
    </button>
  );
}

function SecretField({ label, help, currentMaskedValue, draftValue, onDraftChange, placeholder, id, canCopy = false, inputClassName = 'form-input' }) {
  const [show, setShow] = useState(false);
  const hasCurrent = !!String(currentMaskedValue || '').trim();
  const hasDraft = !!String(draftValue || '').trim();

  return (
    <div className="form-group" style={{ marginBottom: 16 }}>
      {label ? <label className="form-label">{label}</label> : null}
      <div style={{ display: 'flex', gap: 10, alignItems: 'stretch' }}>
        <input
          id={id}
          className={inputClassName}
          type={show ? 'text' : 'password'}
          value={draftValue || ''}
          onChange={(e) => onDraftChange(e.target.value)}
          placeholder={placeholder || (hasCurrent ? '(Leave blank to keep current)' : 'Enter value')}
          style={{ flex: 1 }}
        />
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setShow((v) => !v)} title={show ? 'Hide' : 'Show'}>
          {show ? '🙈' : '👁️'}
        </button>
        {canCopy && hasDraft && (
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => {
              navigator.clipboard.writeText(String(draftValue || ''));
              toast.success('Copied');
            }}
            title="Copy"
          >
            📋
          </button>
        )}
        {hasDraft && (
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => onDraftChange('')} title="Clear draft">
            ✕
          </button>
        )}
      </div>
      <div style={{ marginTop: 6, fontSize: 11, color: 'var(--text-muted)', lineHeight: 1.5 }}>
        {help || 'Leave blank to keep the current saved value.'}
        {hasCurrent && (
          <div style={{ marginTop: 4 }}>
            Current: <code>{String(currentMaskedValue)}</code>
          </div>
        )}
      </div>
    </div>
  );
}

export default function Settings() {
  const [tab, setTab] = useState('college');
  const [form, setForm] = useState({});
  const [original, setOriginal] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [diagnostics, setDiagnostics] = useState(null);
  const [diagLoading, setDiagLoading] = useState(false);
  const [testResults, setTestResults] = useState({});
  const [secretDrafts, setSecretDrafts] = useState({
    smtpPass: '',
    metaAccessToken: '',
    metaAppSecret: '',
    geminiApiKey: '',
  });
  const [quickFind, setQuickFind] = useState('');

  const loadDiagnostics = async () => {
    setDiagLoading(true);
    try {
      const { data } = await api.get('/diagnostics');
      setDiagnostics(data.data);
    } catch (err) {
      setDiagnostics(null);
    } finally {
      setDiagLoading(false);
    }
  };

  useEffect(() => {
    api.get('/settings').then(({ data }) => {
      setForm(data.data.settings);
      setOriginal(data.data.settings);
    }).catch(() => toast.error('Failed to load settings'))
    .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    loadDiagnostics();
  }, []);

  const set = (key, value) => setForm(f => ({ ...f, [key]: value }));
  const setSecretDraft = (key, value) => setSecretDrafts((s) => ({ ...s, [key]: value }));

  const save = async (section) => {
    setSaving(true);
    try {
      const payload = { ...form };
      // Only send secrets when user explicitly entered a new value (prevents accidental clearing)
      for (const key of Object.keys(secretDrafts)) {
        const v = String(secretDrafts[key] || '').trim();
        if (v) payload[key] = v;
      }

      const { data } = await api.put('/settings', payload);
      // Sync BOTH form and original to ensure metadata (like updatedAt) matches exactly
      const updatedSettings = data.data.settings;
      setForm(updatedSettings);
      setOriginal(updatedSettings);
      setSecretDrafts({ smtpPass: '', metaAccessToken: '', metaAppSecret: '', geminiApiKey: '' });
      toast.success('Settings saved!', `${section} configuration updated`);
    } catch (err) {
      toast.error('Save failed', err.response?.data?.message || err.message);
    } finally {
      setSaving(false);
    }
  };

  const disconnectBot = async () => {
    if (!window.confirm('Are you sure you want to disconnect the bot? This will clear your Meta credentials and stop the bot immediately.')) return;
    try {
      await api.post('/settings/disconnect-bot');
      toast.success('Bot Disconnected', 'All Meta credentials have been cleared.');
      const { data } = await api.get('/settings');
      setForm(data.data.settings);
      setOriginal(data.data.settings);
    } catch (err) {
      toast.error('Disconnect failed', err.response?.data?.message || err.message);
    }
  };

  const QUICK_LINKS = [
    { label: 'Gemini API Key', tab: 'ai', fieldId: 'f-geminiKey' },
    { label: 'Gemini Chat Model', tab: 'ai', fieldId: 'f-chatModel' },
    { label: 'Gemini Embed Model', tab: 'ai', fieldId: 'f-embedModel' },
    { label: 'ChromaDB URL', tab: 'chromadb', fieldId: 'f-chromaUrl' },
    { label: 'WhatsApp Phone Number ID', tab: 'whatsapp', fieldId: 'f-metaPhoneId' },
    { label: 'WhatsApp Access Token', tab: 'whatsapp', fieldId: 'f-metaToken' },
    { label: 'WhatsApp App Secret', tab: 'whatsapp', fieldId: 'f-metaAppSecret' },
    { label: 'Webhook Verify Token', tab: 'whatsapp', fieldId: 'f-metaVerifyToken' },
    { label: 'SMTP Host', tab: 'smtp', fieldId: 'f-smtpHost' },
    { label: 'SMTP Password', tab: 'smtp', fieldId: 'f-smtpPass' },
    { label: 'Campaign send delay', tab: 'campaigns', fieldId: 'f-campaignDelay' },
  ];

  const jumpTo = (query) => {
    const q = String(query || '').trim().toLowerCase();
    if (!q) return;
    const hit = QUICK_LINKS.find((x) => x.label.toLowerCase().includes(q));
    if (!hit) return toast.info('No match', 'Try: Gemini, Chroma, Token, SMTP, Campaign');
    setTab(hit.tab);
    setTimeout(() => {
      const el = document.getElementById(hit.fieldId);
      if (el && typeof el.focus === 'function') el.focus();
      if (el && typeof el.scrollIntoView === 'function') el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 120);
  };

  const hasSecretDrafts = Object.values(secretDrafts).some((v) => String(v || '').trim().length > 0);
  const hasChanges = JSON.stringify(form) !== JSON.stringify(original) || hasSecretDrafts;

  if (loading) return (
    <Layout title="Settings" subtitle="Configure your RASS system">
      <div style={{ display: 'flex', gap: 12, flexDirection: 'column' }}>
        {[1,2,3].map(i => <div key={i} className="skeleton" style={{ height: 48, borderRadius: 8 }} />)}
      </div>
    </Layout>
  );

  return (
    <Layout title="Settings" subtitle="Manage all RASS configuration from one place"
      actions={
        <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <input
              className="form-input"
              style={{ width: 220, fontSize: 12 }}
              placeholder="Quick find (Gemini, Chroma, Token...)"
              value={quickFind}
              onChange={(e) => setQuickFind(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') jumpTo(quickFind);
              }}
              list="settings-quickfind"
            />
            <datalist id="settings-quickfind">
              {QUICK_LINKS.map((x) => <option key={x.label} value={x.label} />)}
            </datalist>
            <button className="btn btn-ghost btn-sm" onClick={() => jumpTo(quickFind)} type="button">Go</button>
          </div>
          {hasChanges && (
            <button className="btn btn-primary btn-sm" onClick={() => save(TABS.find(t=>t.id===tab)?.label)} disabled={saving} id="btn-save-settings">
              {saving ? <><span className="spinner" style={{ width: 12, height: 12 }} /> Saving...</> : '💾 Save Changes'}
            </button>
          )}
        </div>
      }
    >
      <style>{`
        .whatsapp-container {
          padding: 24px;
          border-radius: 12px;
          min-height: 100%;
        }
        .step-number {
          width: 32px;
          height: 32px;
          background: var(--primary);
          color: white;
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          font-weight: 700;
          font-size: 15px;
          flex-shrink: 0;
        }
        .setup-step {
          background: var(--bg-elevated);
          border: 1px solid var(--border);
          border-radius: 16px;
          padding: 32px;
          margin-bottom: 24px;
          box-shadow: 0 4px 12px rgba(0,0,0,0.1);
        }
        .setup-step-title {
          font-size: 18px;
          font-weight: 700;
          color: var(--text-primary);
          display: flex;
          align-items: center;
          gap: 16px;
          margin-bottom: 24px;
        }
        .meta-input {
          background: var(--bg-base);
          border: 1px solid var(--border);
          color: var(--text-primary);
          padding: 12px 16px;
          border-radius: 10px;
          width: 100%;
          font-size: 14px;
          transition: all 0.2s;
        }
        .meta-input:focus {
          border-color: var(--primary);
          outline: none;
          box-shadow: 0 0 0 3px var(--primary-dim);
        }
        .meta-field-label {
          font-size: 14px;
          font-weight: 600;
          color: var(--text-primary);
          margin-bottom: 6px;
          display: block;
        }
        .meta-field-help {
          font-size: 12px;
          color: var(--text-muted);
          margin-bottom: 10px;
        }
        .copy-box {
          display: flex;
          gap: 12px;
          background: var(--bg-base);
          padding: 12px 16px;
          border-radius: 10px;
          border: 1px solid var(--border);
          font-family: inherit;
          font-size: 14px;
          color: var(--text-primary);
          word-break: break-all;
          align-items: center;
          justify-content: space-between;
        }
        .status-badge {
          padding: 6px 14px;
          border-radius: 24px;
          font-size: 12px;
          font-weight: 700;
          text-transform: uppercase;
          display: flex;
          align-items: center;
          gap: 8px;
          letter-spacing: 0.02em;
        }
        .status-live {
          background: #dcfce7;
          color: #15803d;
        }
        .status-offline {
          background: #fee2e2;
          color: #b91c1c;
        }
        .card-label-small {
          font-size: 12px;
          font-weight: 700;
          color: var(--text-muted);
          text-transform: uppercase;
          letter-spacing: 0.05em;
          margin-bottom: 6px;
        }
        .wa-card {
          background: var(--bg-elevated);
          border: 1px solid var(--border);
          border-radius: 16px;
          padding: 24px 32px;
          box-shadow: 0 4px 12px rgba(0,0,0,0.1);
        }
`}</style>

      <div className="card" style={{ marginBottom: 16 }}>
        <div className="card-header" style={{ marginBottom: 10 }}>
          <div>
            <div className="card-title">🧪 System Status</div>
            <div className="card-subtitle">Quick readiness check (Mongo / Chroma / Gemini / WhatsApp)</div>
          </div>
          <button className="btn btn-ghost btn-sm" type="button" onClick={loadDiagnostics} disabled={diagLoading}>
            {diagLoading ? <><span className="spinner" style={{ width: 12, height: 12 }} /> Refresh</> : 'Refresh'}
          </button>
        </div>

        {!diagnostics ? (
          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
            Status unavailable (requires ADMIN + backend running).
          </div>
        ) : (
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <span className={`badge ${diagnostics.mongo?.readyState === 1 ? 'badge-success' : 'badge-danger'}`}>
              Mongo {diagnostics.mongo?.readyState === 1 ? 'OK' : 'Down'}
            </span>
            <span className={`badge ${diagnostics.uploads?.writable ? 'badge-success' : 'badge-danger'}`}>
              Uploads {diagnostics.uploads?.writable ? 'Writable' : 'Read-only'}
            </span>
            <span className={`badge ${diagnostics.chroma?.ok ? 'badge-success' : 'badge-danger'}`} title={diagnostics.chroma?.error || ''}>
              Chroma {diagnostics.chroma?.ok ? 'OK' : 'Down'}
            </span>
            <span
              className={`badge ${diagnostics.gemini?.configured && diagnostics.gemini?.ok ? 'badge-success' : 'badge-warning'}`}
              title={diagnostics.gemini?.error || ''}
            >
              Gemini {diagnostics.gemini?.configured ? (diagnostics.gemini?.ok ? 'OK' : 'Check') : 'Not set'}
            </span>
            <span
              className={`badge ${diagnostics.whatsapp?.configured && diagnostics.whatsapp?.ok ? 'badge-success' : 'badge-warning'}`}
              title={diagnostics.whatsapp?.error || ''}
            >
              WhatsApp {diagnostics.whatsapp?.configured ? (diagnostics.whatsapp?.ok ? 'OK' : 'Check') : 'Not set'}
            </span>
          </div>
        )}

        {diagnostics?.whatsapp?.error && (
          <div className="alert alert-danger" style={{ marginTop: 12, whiteSpace: 'pre-wrap' }}>
            {diagnostics.whatsapp.error}
          </div>
        )}
      </div>

      <div className="settings-shell">
        {/* Tab Sidebar */}
        <div className="settings-tabs">
          <div className="card settings-tabs-card">
            {TABS.map(t => (
              <button
                key={t.id}
                id={`tab-${t.id}`}
                onClick={() => setTab(t.id)}
                className={`settings-tab-btn ${tab === t.id ? 'active' : ''}`}
              >
                <span className="settings-tab-icon">{t.icon}</span>
                <span className="settings-tab-label">{t.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Tab Content */}
        <div style={{ flex: 1 }}>

          {/* ── COLLEGE INFO ─────────── */}
          {tab === 'college' && (
            <div className="card">
              <div className="card-header">
                <div>
                  <div className="card-title">🏫 College Information</div>
                  <div className="card-subtitle">Identity shown to students on WhatsApp</div>
                </div>
              </div>
              <div className="grid grid-2" style={{ gap: 16 }}>
                <Field label="College Full Name *">
                  <input className="form-input" value={form.collegeName||''} onChange={e=>set('collegeName',e.target.value)} id="f-collegeName" placeholder="e.g. Sri Venkateswara College" />
                </Field>
                <Field label="Bot Name *" help="How the WhatsApp assistant introduces itself">
                  <input className="form-input" value={form.botName||''} onChange={e=>set('botName',e.target.value)} id="f-botName" placeholder="e.g. CollegeAssist" />
                </Field>
                <Field label="Official Phone Number">
                  <input className="form-input" value={form.contactNumber||''} onChange={e=>set('contactNumber',e.target.value)} id="f-contactNumber" placeholder="+91XXXXXXXXXX" />
                </Field>
                <Field label="Official Email">
                  <input className="form-input" value={form.emailAddress||''} onChange={e=>set('emailAddress',e.target.value)} id="f-emailAddress" placeholder="info@college.edu" />
                </Field>
                <Field label="Office Hours" help="Shown to students when they ask">
                  <input className="form-input" value={form.officeHours||''} onChange={e=>set('officeHours',e.target.value)} id="f-officeHours" placeholder="Mon-Sat, 9AM - 5PM" />
                </Field>
                <Field label="Primary Language" help="Default language for bot responses">
                  <select className="form-select" value={form.primaryLanguage||'English'} onChange={e=>set('primaryLanguage',e.target.value)} id="f-primaryLanguage">
                    {['English','Tamil','Telugu','Hindi','Kannada','Malayalam','Marathi'].map(l => <option key={l}>{l}</option>)}
                  </select>
                </Field>
                <Field label="Branding Tone">
                  <select className="form-select" value={form.brandingTone||'friendly'} onChange={e=>set('brandingTone',e.target.value)} id="f-brandingTone">
                    <option value="friendly">Friendly & Warm</option>
                    <option value="formal">Formal & Professional</option>
                  </select>
                </Field>
                <Field label="Website URL">
                  <input className="form-input" value={form.websiteUrl||''} onChange={e=>set('websiteUrl',e.target.value)} id="f-websiteUrl" placeholder="https://college.edu" />
                </Field>
                <Field label="Admissions URL">
                  <input className="form-input" value={form.admissionsUrl||''} onChange={e=>set('admissionsUrl',e.target.value)} id="f-admissionsUrl" placeholder="https://college.edu/admissions" />
                </Field>
                <Field label="Address" help="Physical address shared when asked">
                  <input className="form-input" value={form.address||''} onChange={e=>set('address',e.target.value)} id="f-address" placeholder="123 College Road, City - PIN" />
                </Field>
              </div>
              <button className="btn btn-primary" onClick={() => save('College Info')} disabled={saving} id="save-college-btn" style={{ marginTop: 8 }}>
                💾 Save College Info
              </button>
            </div>
          )}

          {/* ── BOT BEHAVIOUR ─────────── */}
          {tab === 'bot' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
              <div className="card">
                <div className="card-title" style={{ marginBottom: 16 }}>🤖 Bot Switches</div>
                <Toggle id="t-botEnabled" label="Bot Active" desc="Turn the WhatsApp bot on or off globally" value={form.botEnabled??true} onChange={v=>set('botEnabled',v)} />
                <Toggle id="t-leadCollection" label="Lead Collection" desc="Auto-capture student info as leads" value={form.leadCollectionEnabled??true} onChange={v=>set('leadCollectionEnabled',v)} />
                <Toggle id="t-feedback" label="Feedback Collection" desc="Ask students to rate responses" value={form.feedbackEnabled??false} onChange={v=>set('feedbackEnabled',v)} />
                <Toggle id="t-typingDelay" label="Typing Delay" desc="Add realistic typing delay before replies" value={form.enableTypingDelay??true} onChange={v=>set('enableTypingDelay',v)} />
              </div>

              <div className="card">
                <div className="card-title" style={{ marginBottom: 16 }}>⏰ Office Hours</div>
                <Toggle
                  id="t-enforceOfficeHours"
                  label="Enforce Office Hours"
                  desc="Outside office hours, the bot will only send the off-hours message and notify staff."
                  value={form.enforceOfficeHours ?? true}
                  onChange={(v) => set('enforceOfficeHours', v)}
                />
                <div className="grid grid-2" style={{ gap: 16, marginTop: 14 }}>
                  <Field label="Office Timezone" help="IANA timezone (e.g. Asia/Kolkata)">
                    <input
                      className="form-input"
                      value={form.officeTimezone || 'Asia/Kolkata'}
                      onChange={(e) => set('officeTimezone', e.target.value)}
                      id="f-officeTimezone"
                      placeholder="Asia/Kolkata"
                    />
                  </Field>
                  <Field label="Open Days" help="Select the days your office is open">
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, paddingTop: 6 }}>
                      {OFFICE_DAYS.map((d) => {
                        const selected = (form.officeOpenDays || ['MON','TUE','WED','THU','FRI','SAT']).includes(d.code);
                        return (
                          <label key={d.code} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: 'var(--text-secondary)' }}>
                            <input
                              type="checkbox"
                              checked={selected}
                              onChange={(e) => {
                                const current = new Set(form.officeOpenDays || ['MON','TUE','WED','THU','FRI','SAT']);
                                if (e.target.checked) current.add(d.code);
                                else current.delete(d.code);
                                set('officeOpenDays', Array.from(current));
                              }}
                            />
                            {d.label}
                          </label>
                        );
                      })}
                    </div>
                  </Field>
                  <Field label="Open Time" help="24-hour time (HH:mm)">
                    <input
                      type="time"
                      className="form-input"
                      value={form.officeOpenTime || '09:00'}
                      onChange={(e) => set('officeOpenTime', e.target.value)}
                      id="f-officeOpenTime"
                    />
                  </Field>
                  <Field label="Close Time" help="24-hour time (HH:mm)">
                    <input
                      type="time"
                      className="form-input"
                      value={form.officeCloseTime || '17:00'}
                      onChange={(e) => set('officeCloseTime', e.target.value)}
                      id="f-officeCloseTime"
                    />
                  </Field>
                </div>
              </div>

              <div className="card">
                <div className="card-title" style={{ marginBottom: 16 }}>💬 Messages</div>
                <Field label="Greeting Message" help="Sent when a new student contacts for the first time">
                  <textarea className="form-textarea" rows={3} value={form.greetingMessage||''} onChange={e=>set('greetingMessage',e.target.value)} id="f-greeting" />
                </Field>
                <Field label="Off-Hours Message" help="Sent when a student contacts outside office hours">
                  <textarea className="form-textarea" rows={3} value={form.offHoursMessage||''} onChange={e=>set('offHoursMessage',e.target.value)} id="f-offHours" />
                </Field>
                <Field label="Fallback Message" help="Sent when the bot cannot find an answer">
                  <textarea className="form-textarea" rows={3} value={form.fallbackMessage||''} onChange={e=>set('fallbackMessage',e.target.value)} id="f-fallback" />
                </Field>
              </div>

              <div className="card">
                <div className="card-title" style={{ marginBottom: 16 }}>⚙️ Response Settings</div>
                <Field label="Max Response Length (chars)" help="Keep low for WhatsApp readability. Recommended: 300–600">
                  <input type="number" className="form-input" value={form.maxResponseLength||500} onChange={e=>set('maxResponseLength',+e.target.value)} id="f-maxLen" min={100} max={2000} />
                </Field>
                <Field label="Response Language" help="'auto' detects student language automatically">
                  <select className="form-select" value={form.responseLanguage||'auto'} onChange={e=>set('responseLanguage',e.target.value)} id="f-respLang">
                    <option value="auto">Auto (match student's language)</option>
                    {['English','Tamil','Telugu','Hindi','Kannada','Malayalam','Marathi'].map(l => <option key={l} value={l}>{l}</option>)}
                  </select>
                </Field>
                <Field label="Custom System Prompt" help="Advanced: Override the entire AI instruction prompt. Leave blank to use default.">
                  <textarea className="form-textarea" rows={6} value={form.systemPromptOverride||''} onChange={e=>set('systemPromptOverride',e.target.value)} id="f-sysPrompt" placeholder="Leave blank to use RASS default prompt. Paste custom Gemini system prompt here..." />
                </Field>
              </div>
              <button className="btn btn-primary" onClick={() => save('Bot Behaviour')} disabled={saving} id="save-bot-btn">💾 Save Bot Config</button>
            </div>
          )}

          {/* ── SMTP ─────────────────── */}
          {tab === 'smtp' && (
            <div className="card">
              <div className="card-header">
                <div>
                  <div className="card-title">📧 Email / SMTP Configuration</div>
                  <div className="card-subtitle">Used to send OTP login emails to staff</div>
                </div>
              </div>
              <div className="grid grid-2" style={{ gap: 16 }}>
                <Field label="SMTP Host" help="e.g. smtp.gmail.com">
                  <input className="form-input" value={form.smtpHost||''} onChange={e=>set('smtpHost',e.target.value)} id="f-smtpHost" placeholder="smtp.gmail.com" />
                </Field>
                <Field label="SMTP Port" help="587 (TLS) or 465 (SSL)">
                  <input type="number" className="form-input" value={form.smtpPort||587} onChange={e=>set('smtpPort',+e.target.value)} id="f-smtpPort" />
                </Field>
                <Field label="SMTP Username (Email)">
                  <input className="form-input" value={form.smtpUser||''} onChange={e=>set('smtpUser',e.target.value)} id="f-smtpUser" placeholder="yourname@gmail.com" />
                </Field>
                <Field label="SMTP Password / App Password" help="For Gmail: Use a 16-char App Password (not your Gmail password)">
                  <SecretField
                    id="f-smtpPass"
                    label=""
                    help="Leave blank to keep current. For Gmail: use a 16‑char App Password (not your Gmail password)."
                    currentMaskedValue={form.smtpPass || ''}
                    draftValue={secretDrafts.smtpPass}
                    onDraftChange={(v) => setSecretDraft('smtpPass', v)}
                    placeholder="(Leave blank to keep current)"
                  />
                </Field>
                <Field label="From Address" help="Display name and email shown to recipients">
                  <input className="form-input" value={form.emailFrom||''} onChange={e=>set('emailFrom',e.target.value)} id="f-emailFrom" placeholder="RASS System <you@gmail.com>" />
                </Field>
                <Field label="Use SSL (port 465)">
                  <Toggle id="t-smtpSecure" label="SSL / Secure" desc="Enable for port 465, disable for 587 (STARTTLS)" value={form.smtpSecure??false} onChange={v=>set('smtpSecure',v)} />
                </Field>
              </div>

              {testResults.smtp && (
                <div className={`alert ${testResults.smtp.ok ? 'alert-success' : 'alert-danger'}`} style={{ marginTop: 12 }}>
                  {testResults.smtp.ok ? '✅ ' : '❌ '}{testResults.smtp.msg}
                </div>
              )}

              <div style={{ display: 'flex', gap: 10, marginTop: 16 }}>
                <button className="btn btn-primary" onClick={() => save('Email / SMTP')} disabled={saving} id="save-smtp-btn">💾 Save SMTP Config</button>
                <TestButton label="SMTP" endpoint="/settings/test/smtp" id="test-smtp-btn" onResult={r => setTestResults(p => ({...p, smtp: r}))} />
              </div>
              <div style={{ marginTop: 16, padding: 12, background: 'var(--bg-elevated)', borderRadius: 8, fontSize: 12, color: 'var(--text-muted)' }}>
                💡 <strong>Gmail Setup:</strong> Go to <a href="https://myaccount.google.com/apppasswords" target="_blank" rel="noreferrer" style={{ color: 'var(--primary)' }}>myaccount.google.com/apppasswords</a> → Create an App Password for "RASS" → Paste it above.
              </div>
            </div>
          )}

          {/* ── WHATSAPP ─────────────── */}
          {tab === 'whatsapp' && (
            <div className="whatsapp-container">
              <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
                
                {/* CONNECTION STATUS CARD */}
                <div className="wa-card">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div>
                      <div className="card-label-small">Connection Status</div>
                      {form.metaAccessToken ? (
                        <div className="status-badge status-live" style={{ width: 'fit-content' }}>
                          <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#22c55e', boxShadow: '0 0 10px #22c55e' }} />
                          LIVE
                        </div>
                      ) : (
                        <div className="status-badge status-offline" style={{ width: 'fit-content' }}>
                          <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#ef4444' }} />
                          OFFLINE
                        </div>
                      )}
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <div className="card-label-small">Bot Number</div>
                      <div style={{ fontSize: 28, fontWeight: 800, color: 'var(--primary)' }}>
                        {form.metaDisplayPhoneNumber ? `+${form.metaDisplayPhoneNumber.replace('+', '')}` : '(Not Set)'}
                      </div>
                    </div>
                  </div>
                </div>

                {/* DIAGNOSTICS CARD */}
                <div className="wa-card">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div>
                      <div style={{ fontSize: 18, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 6 }}>Diagnostics</div>
                      <div style={{ fontSize: 14, color: 'var(--text-muted)' }}>Use this when the bot says "connected" but does not reply to WhatsApp messages.</div>
                    </div>
                    <button 
                      className="btn" 
                      style={{ 
                        background: 'transparent', border: '1.5px solid var(--primary)', 
                        color: 'var(--primary)', fontWeight: 600, padding: '10px 24px', borderRadius: '10px' 
                      }}
                      onClick={() => {
                        api.post('/settings/test/whatsapp').then(({data}) => toast.success('API Status', data.message)).catch(e => toast.error('API Error', e.response?.data?.message || e.message));
                      }}
                    >
                      Run Diagnostics
                    </button>
                  </div>
                  <div style={{ marginTop: 24, borderTop: '1px solid var(--border)', paddingTop: 20, display: 'flex', justifyContent: 'space-between', fontSize: 14, color: 'var(--text-muted)' }}>
                    <span>Last webhook received</span>
                    <span style={{ fontWeight: 500, color: 'var(--text-primary)' }}>{form.lastWebhookAt ? new Date(form.lastWebhookAt).toLocaleString() : 'Never'}</span>
                  </div>
                </div>

                {/* STEP 1: UPDATE CREDENTIALS */}
                <div className="setup-step">
                  <div className="setup-step-title">
                    <div className="step-number">1</div>
                    Update API Credentials
                  </div>
                  {original.metaPhoneNumberId && (
                    <div style={{ marginBottom: 24, display: 'flex', alignItems: 'center', gap: 16, padding: '16px 20px', background: '#f0fdf4', borderRadius: 12, border: '1px solid #dcfce7' }}>
                      <span style={{ fontSize: 24 }}>✅</span>
                      <div>
                        <div style={{ fontWeight: 700, fontSize: 15, color: '#166534' }}>Credentials Already Saved</div>
                        <div style={{ fontSize: 13, color: '#15803d' }}>Your Phone Number ID is already configured. Only update if you need to change.</div>
                      </div>
                    </div>
                  )}
                  
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
                    <div>
                      <span className="meta-field-label">Phone Number ID</span>
                      <span className="meta-field-help">Found in Meta Developer Console → WhatsApp → API Setup</span>
                      <input id="f-metaPhoneId" className="meta-input" value={form.metaPhoneNumberId||''} onChange={e=>set('metaPhoneNumberId',e.target.value)} placeholder="1089098717609618" />
                    </div>
                    <div>
                      <span className="meta-field-label">Permanent Access Token</span>
                      <span className="meta-field-help">Leave blank to keep your existing token. Only enter a new token to replace it.</span>
                      <SecretField
                        id="f-metaToken"
                        label=""
                        inputClassName="meta-input"
                        help="Leave blank to keep your existing token. Paste a new token here to update."
                        currentMaskedValue={form.metaAccessToken || ''}
                        draftValue={secretDrafts.metaAccessToken}
                        onDraftChange={(v) => setSecretDraft('metaAccessToken', v)}
                        placeholder="(Leave blank to keep current)"
                        canCopy
                      />
                    </div>
                    <div>
                      <span className="meta-field-label">App Secret (Webhook Signature)</span>
                      <span className="meta-field-help">Required to verify webhook signatures. Meta Console → App Settings → Basic → App Secret</span>
                      <SecretField
                        id="f-metaAppSecret"
                        label=""
                        inputClassName="meta-input"
                        help="Leave blank to keep current. Required for production webhook verification."
                        currentMaskedValue={form.metaAppSecret || ''}
                        draftValue={secretDrafts.metaAppSecret}
                        onDraftChange={(v) => setSecretDraft('metaAppSecret', v)}
                        placeholder="(Leave blank to keep current)"
                      />
                    </div>
                    <div>
                      <span className="meta-field-label">Bot's WhatsApp Number (Display Only)</span>
                      <span className="meta-field-help">The number you registered with Meta, with country code (no +)</span>
                      <input className="meta-input" value={form.metaDisplayPhoneNumber||''} onChange={e=>set('metaDisplayPhoneNumber',e.target.value)} placeholder="918122135498" />
                    </div>
                    <button className="btn" style={{ width: 'fit-content', padding: '12px 32px', borderRadius: '10px', background: '#4f46e5', color: '#fff', fontWeight: 600, marginTop: 8 }} onClick={() => save('WhatsApp API')} disabled={saving}>
                      💾 Update Credentials
                    </button>
                  </div>
                </div>

                {/* STEP 2: WEBHOOK SETUP */}
                <div className="setup-step">
                  <div className="setup-step-title">
                    <div className="step-number">2</div>
                    Configure Webhook in Meta Console
                  </div>
                  <div style={{ fontSize: 14, color: '#475569', marginBottom: 24 }}>
                    In Meta Developer Console → WhatsApp → Configuration → Webhook, enter these values:
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
                    <div>
                      <div className="card-label-small" style={{ marginBottom: 8 }}>Callback URL</div>
                      <div className="copy-box">
                        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: 'var(--text-primary)', fontWeight: 600 }}>
                          {form.metaWebhookPublicUrl ? `${form.metaWebhookPublicUrl}/api/whatsapp/webhook` : '(Enter Public URL first)'}
                        </span>
                        <button 
                          className="btn btn-sm" 
                          style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border)', color: 'var(--text-muted)' }}
                          onClick={() => {
                            const url = `${form.metaWebhookPublicUrl}/api/whatsapp/webhook`;
                            navigator.clipboard.writeText(url);
                            toast.success('Copied URL');
                          }}
                          disabled={!form.metaWebhookPublicUrl}
                        >📋</button>
                      </div>
                    </div>
                    <div>
                      <div className="card-label-small" style={{ marginBottom: 8 }}>Verify Token</div>
                      <div className="copy-box">
                        <span style={{ color: 'var(--text-primary)', fontWeight: 600 }}>{form.metaWebhookVerifyToken || 'rass_v_token_2024'}</span>
                        <button className="btn btn-sm" style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border)', color: 'var(--text-muted)' }} onClick={() => {
                          navigator.clipboard.writeText(form.metaWebhookVerifyToken || 'rass_v_token_2024');
                          toast.success('Copied Token');
                        }}>📋</button>
                      </div>
                      <div style={{ marginTop: 10 }}>
                        <span className="meta-field-label">Verify Token (editable)</span>
                        <span className="meta-field-help">Use any secret string. Must match Meta webhook verification.</span>
                        <input
                          id="f-metaVerifyToken"
                          className="meta-input"
                          value={form.metaWebhookVerifyToken || ''}
                          onChange={(e) => set('metaWebhookVerifyToken', e.target.value)}
                          placeholder="rass_v_token_2024"
                        />
                      </div>
                    </div>
                    <div style={{ marginTop: 8 }}>
                      <span className="meta-field-label">Public URL (Tunnel)</span>
                      <span className="meta-field-help">Your tunnel address (e.g. <strong>https://xyz.lhr.life</strong>)</span>
                      <input id="f-metaPublicUrl" className="meta-input" value={form.metaWebhookPublicUrl||''} onChange={e=>set('metaWebhookPublicUrl',e.target.value)} placeholder="https://your-tunnel.lhr.life" />
                    </div>
                  </div>
                  <div style={{ marginTop: 24, fontSize: 13, color: 'var(--text-secondary)', background: 'var(--bg-base)', padding: 16, borderRadius: 12, border: '1px solid var(--primary-dim)', lineHeight: 1.5 }}>
                    💡 After entering these in Meta, click <strong>Verify and Save</strong>. Then click <strong>Manage</strong> and subscribe to the <strong>messages</strong> field.
                  </div>
                </div>

                {/* STEP 3: TEST */}
                <div className="setup-step">
                  <div className="setup-step-title">
                    <div className="step-number">3</div>
                    Test Your Bot
                  </div>
                  <div style={{ display: 'flex', gap: 16 }}>
                    <input 
                      className="meta-input" 
                      style={{ flex: 1 }}
                      placeholder="Your WhatsApp number (e.g. 919025980641)" 
                      value={form.testNumber || ''} 
                      onChange={e => set('testNumber', e.target.value)} 
                    />
                    <button 
                      className="btn" 
                      style={{ 
                        whiteSpace: 'nowrap', background: '#10b981', color: '#fff', border: 'none', 
                        borderRadius: '10px', padding: '0 24px', fontWeight: 600, display: 'flex', alignItems: 'center', gap: 8
                      }}
                      onClick={async () => {
                        if (!form.testNumber) return toast.error('Enter a number');
                        try {
                          await api.post('/settings/test/whatsapp', { testNumber: form.testNumber });
                          toast.success('Test Sent');
                        } catch (e) {
                          toast.error('Failed to send test message');
                        }
                      }}
                    >
                      🚀 Send Test Message
                    </button>
                  </div>
                </div>

                {/* DANGER ZONE: DISCONNECT */}
                <div style={{ 
                  marginTop: 24, border: '1px dashed #ef4444', borderRadius: 16, padding: 32, 
                  display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                  background: 'var(--bg-base)'
                }}>
                  <div>
                    <div style={{ fontSize: 16, fontWeight: 700, color: '#ef4444', marginBottom: 6 }}>Disconnect Bot</div>
                    <div style={{ fontSize: 14, color: 'var(--text-muted)' }}>Clears all credentials. Bot stops responding immediately.</div>
                  </div>
                  <button 
                    className="btn" 
                    style={{ 
                      border: '1.5px solid var(--primary)', color: 'var(--primary)', fontWeight: 600, 
                      background: 'transparent', padding: '10px 24px', borderRadius: '10px' 
                    }}
                    onClick={disconnectBot}
                  >
                    🗑️ Disconnect
                  </button>
                </div>

              </div>
            </div>
          )}

          {/* ── CAMPAIGNS ────────────── */}
          {tab === 'campaigns' && (
            <div className="card">
              <div className="card-header">
                <div>
                  <div className="card-title">📢 WhatsApp Campaigns</div>
                  <div className="card-subtitle">Safety throttling and fail-fast controls for template broadcasts</div>
                </div>
              </div>

              <div className="grid grid-2" style={{ gap: 16 }}>
                <Field label="Send delay (ms)" help="Delay between recipients to reduce rate-limit risk. Recommended: 500–1000ms.">
                  <input
                    id="f-campaignDelay"
                    type="number"
                    className="form-input"
                    value={form.campaignSendDelayMs ?? 750}
                    onChange={(e) => set('campaignSendDelayMs', Number(e.target.value))}
                    min={0}
                    step={50}
                    placeholder="750"
                  />
                </Field>
                <Field label="Fail-fast threshold" help="Stop campaign after N failures (0 disables). Recommended: 10–30.">
                  <input
                    type="number"
                    className="form-input"
                    value={form.campaignFailFastThreshold ?? 20}
                    onChange={(e) => set('campaignFailFastThreshold', Number(e.target.value))}
                    min={0}
                    step={1}
                    placeholder="20"
                  />
                </Field>
              </div>

              <div style={{ display: 'flex', gap: 10, marginTop: 16 }}>
                <button className="btn btn-primary" onClick={() => save('Campaigns')} disabled={saving} id="save-campaigns-btn">
                  💾 Save Campaign Settings
                </button>
              </div>

              <div style={{ marginTop: 14, padding: 12, background: 'var(--bg-elevated)', borderRadius: 8, fontSize: 12, color: 'var(--text-muted)' }}>
                Notes:
                <ul style={{ margin: '8px 0 0', paddingLeft: 18, lineHeight: 1.6 }}>
                  <li>Campaigns are template-only and send only to <strong>opted-in</strong> recipients.</li>
                  <li>Users can opt out anytime by sending <code>STOP</code>.</li>
                </ul>
              </div>
            </div>
          )}

          {/* ── AI ENGINE ────────────── */}
          {tab === 'ai' && (
            <div className="card">
              <div className="card-header">
                <div>
                  <div className="card-title">🧠 AI Engine — Google Gemini</div>
                  <div className="card-subtitle">Powers intelligent responses and document understanding</div>
                </div>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <SecretField
                  id="f-geminiKey"
                  label="Gemini API Key"
                  help="Get from aistudio.google.com/app/apikey — leave blank to keep current."
                  currentMaskedValue={form.geminiApiKey || ''}
                  draftValue={secretDrafts.geminiApiKey}
                  onDraftChange={(v) => setSecretDraft('geminiApiKey', v)}
                  placeholder="AIzaSy..."
                />
                <div className="grid grid-2" style={{ gap: 14 }}>
                  <Field label="Chat Model" help="Model used for WhatsApp responses">
                    <input
                      className="form-input"
                      list="gemini-chat-models"
                      value={form.geminiChatModel || 'gemini-2.5-flash'}
                      onChange={(e) => set('geminiChatModel', e.target.value)}
                      id="f-chatModel"
                      placeholder="e.g. gemini-2.5-flash"
                    />
                    <datalist id="gemini-chat-models">
                      {['gemini-2.5-flash','gemini-2.5-flash-lite','gemini-2.5-pro','gemini-flash-latest','gemini-pro-latest'].map(m => <option key={m} value={m} />)}
                    </datalist>
                  </Field>
                  <Field label="Embedding Model" help="Model used for Knowledge Base search">
                    <input
                      className="form-input"
                      list="gemini-embed-models"
                      value={form.geminiEmbedModel || 'gemini-embedding-001'}
                      onChange={(e) => set('geminiEmbedModel', e.target.value)}
                      id="f-embedModel"
                      placeholder="e.g. gemini-embedding-001"
                    />
                    <datalist id="gemini-embed-models">
                      {['gemini-embedding-001','gemini-embedding-2-preview'].map(m => <option key={m} value={m} />)}
                    </datalist>
                  </Field>
                </div>
                <Field label={`Response Temperature: ${form.geminiTemperature ?? 0.7}`} help="0 = strict/factual, 1 = creative. Recommended: 0.5–0.7 for college bots">
                  <input type="range" min={0} max={1} step={0.1} value={form.geminiTemperature??0.7} onChange={e=>set('geminiTemperature',+e.target.value)} id="f-temp" style={{ width: '100%', accentColor: 'var(--primary)' }} />
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: 'var(--text-muted)' }}>
                    <span>0 — Strict</span><span>0.5 — Balanced</span><span>1 — Creative</span>
                  </div>
                </Field>
              </div>

              {testResults.gemini && (
                <div className={`alert ${testResults.gemini.ok ? 'alert-success' : 'alert-danger'}`} style={{ marginTop: 12 }}>
                  {testResults.gemini.ok ? '✅ ' : '❌ '}{testResults.gemini.msg}
                </div>
              )}

              <div style={{ display: 'flex', gap: 10, marginTop: 16 }}>
                <button className="btn btn-primary" onClick={() => save('AI Engine')} disabled={saving} id="save-ai-btn">💾 Save AI Config</button>
                <TestButton label="Gemini" endpoint="/settings/test/gemini" id="test-gemini-btn" onResult={r => setTestResults(p => ({...p, gemini: r}))} />
              </div>
              <div style={{ marginTop: 14, padding: 12, background: 'var(--bg-elevated)', borderRadius: 8, fontSize: 12, color: 'var(--text-muted)' }}>
                💡 Get a free Gemini API key at <a href="https://aistudio.google.com/app/apikey" target="_blank" rel="noreferrer" style={{ color: 'var(--primary)' }}>aistudio.google.com</a>. The free tier is sufficient for most colleges.
              </div>
            </div>
          )}

          {/* ── CHROMADB ─────────────── */}
          {tab === 'chromadb' && (
            <div className="card">
              <div className="card-header">
                <div>
                  <div className="card-title">🗄️ ChromaDB — Vector Store</div>
                  <div className="card-subtitle">Where the Knowledge Base documents are stored for AI retrieval</div>
                </div>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <Field label="ChromaDB URL" help="Local: http://localhost:8000 | Remote: http://your-server:8000">
                  <input className="form-input" value={form.chromaUrl||'http://localhost:8000'} onChange={e=>set('chromaUrl',e.target.value)} id="f-chromaUrl" placeholder="http://localhost:8000" />
                </Field>
                <Field label="Collection Name" help="Name of the collection storing this college's KB. Change only if you're running multiple colleges on the same ChromaDB.">
                  <input className="form-input" value={form.chromaCollection||'college_kb'} onChange={e=>set('chromaCollection',e.target.value)} id="f-chromaCollection" placeholder="college_kb" />
                </Field>
              </div>

              {testResults.chromadb && (
                <div className={`alert ${testResults.chromadb.ok ? 'alert-success' : 'alert-danger'}`} style={{ marginTop: 12 }}>
                  {testResults.chromadb.ok ? '✅ ' : '❌ '}{testResults.chromadb.msg}
                </div>
              )}

              <div style={{ display: 'flex', gap: 10, marginTop: 16 }}>
                <button className="btn btn-primary" onClick={() => save('ChromaDB')} disabled={saving} id="save-chroma-btn">💾 Save ChromaDB Config</button>
                <TestButton label="ChromaDB" endpoint="/settings/test/chromadb" id="test-chroma-btn" onResult={r => setTestResults(p => ({...p, chromadb: r}))} />
              </div>

              <div style={{ marginTop: 14, padding: 12, background: 'var(--bg-elevated)', borderRadius: 8, fontSize: 12, color: 'var(--text-muted)' }}>
                <strong>Start ChromaDB locally:</strong>
                <code style={{ display: 'block', marginTop: 6, padding: '6px 10px', background: 'var(--bg-base)', borderRadius: 4, fontFamily: 'monospace' }}>
                  chroma run --path ./chroma_data --port 8000
                </code>
                <div style={{ marginTop: 8 }}>
                  Windows tip: run <code>scripts/start-chroma-docker.ps1</code> (recommended).
                </div>
              </div>
            </div>
          )}

        </div>
      </div>

      {/* Floating save bar */}
      {hasChanges && (
        <div style={{
          position: 'fixed', bottom: 24, left: '50%', transform: 'translateX(-50%)',
          background: 'var(--bg-elevated)', border: '1px solid var(--primary)',
          borderRadius: 12, padding: '10px 20px',
          display: 'flex', alignItems: 'center', gap: 14,
          boxShadow: '0 8px 32px rgba(0,0,0,0.5)',
          zIndex: 200, animation: 'toastIn 0.3s ease',
        }}>
          <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>⚠️ You have unsaved changes</span>
          <button className="btn btn-primary btn-sm" onClick={() => save(TABS.find(t=>t.id===tab)?.label)} disabled={saving} id="floating-save-btn">
            {saving ? 'Saving...' : '💾 Save Now'}
          </button>
          <button className="btn btn-ghost btn-sm" onClick={() => setForm(original)} id="discard-btn">Discard</button>
        </div>
      )}
    </Layout>
  );
}
