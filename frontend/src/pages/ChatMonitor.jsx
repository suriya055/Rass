import { useEffect, useState, useRef, useCallback } from 'react';
import { io } from 'socket.io-client';
import Layout from '../components/layout/Layout';
import Badge from '../components/ui/Badge';
import { toast } from '../components/ui/Toast';
import api from '../api/axios';

const QUICK_REPLIES = [
  'Thank you for your enquiry! 😊',
  'Please hold on, connecting you to the admissions team.',
  'Our office hours are Mon-Sat, 9AM to 5PM.',
  'Please visit our website for more details.',
  'Would you like to schedule a campus visit?',
  'I will get back to you shortly.',
];

const LABELS = [
  { key: 'urgent', label: 'Urgent', cls: 'label-urgent' },
  { key: 'vip', label: 'VIP', cls: 'label-vip' },
  { key: 'follow', label: 'Follow Up', cls: 'label-follow' },
  { key: 'resolved', label: 'Resolved', cls: 'label-resolved' },
];

function timeAgo(date) {
  const d = new Date(date);
  const now = new Date();
  const diff = Math.floor((now - d) / 1000);
  if (diff < 60) return 'just now';
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return d.toLocaleDateString();
}

export default function ChatMonitor() {
  const [chats, setChats] = useState([]);
  const [selected, setSelected] = useState(null);
  const [messages, setMessages] = useState([]);
  const [replyText, setReplyText] = useState('');
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');
  const [sending, setSending] = useState(false);
  const [loadingChat, setLoadingChat] = useState(false);
  const [showQuickReplies, setShowQuickReplies] = useState(false);
  const [chatLabels, setChatLabels] = useState({});
  const messagesEndRef = useRef(null);
  const socketRef = useRef(null);

  const loadChats = useCallback(() => {
    api.get('/chats?limit=50').then(({ data }) => setChats(data.data || [])).catch(() => {});
  }, []);

  useEffect(() => {
    loadChats();
    const socketUrl = import.meta.env.VITE_SOCKET_URL || undefined; // undefined => same-origin
    const socket = io(socketUrl, { path: '/socket.io' });
    socketRef.current = socket;
    socket.on('chat_update', () => loadChats());
    socket.on('new_message', (data) => {
      toast.info('New message', `From ${data.phone}`);
      loadChats();
    });
    return () => socket.disconnect();
  }, [loadChats]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const openChat = async (chat) => {
    setSelected(chat);
    setLoadingChat(true);
    try {
      const { data } = await api.get(`/chats/${chat.phone}`);
      setMessages(data.data.chat.messages || []);
    } catch {
      setMessages([]);
    } finally {
      setLoadingChat(false);
    }
  };

  const sendReply = async () => {
    if (!replyText.trim() || !selected) return;
    setSending(true);
    const text = replyText;
    setReplyText('');
    try {
      await api.post(`/chats/${selected.phone}/reply`, { message: text });
      setMessages(prev => [...prev, { role: 'admin', content: text, timestamp: new Date() }]);
      setShowQuickReplies(false);
      toast.success('Message sent');
    } catch {
      toast.error('Failed to send', 'Check WhatsApp API connection');
      setReplyText(text);
    } finally {
      setSending(false);
    }
  };

  const doTakeover = async () => {
    try {
      await api.post(`/chats/${selected.phone}/takeover`);
      setSelected(prev => ({ ...prev, humanTakeover: true }));
      toast.success('Takeover active', 'You are now handling this chat');
      loadChats();
    } catch { toast.error('Takeover failed'); }
  };

  const doRelease = async () => {
    try {
      await api.post(`/chats/${selected.phone}/release`);
      setSelected(prev => ({ ...prev, humanTakeover: false }));
      toast.info('Released to bot', 'AI bot is handling this chat again');
      loadChats();
    } catch { toast.error('Release failed'); }
  };

  const doFlag = async () => {
    const reason = window.prompt('Flag reason (optional):');
    if (reason === null) return;
    try {
      await api.post(`/chats/${selected.phone}/flag`, { reason });
      setSelected(prev => ({ ...prev, isFlagged: true }));
      toast.warning('Chat flagged', reason || 'Marked for review');
      loadChats();
    } catch { toast.error('Flag failed'); }
  };

  const doUnflag = async () => {
    try {
      await api.post(`/chats/${selected.phone}/unflag`);
      setSelected(prev => ({ ...prev, isFlagged: false }));
      toast.success('Flag removed');
      loadChats();
    } catch { toast.error('Unflag failed'); }
  };

  const toggleLabel = (phone, key) => {
    setChatLabels(prev => {
      const cur = prev[phone] || [];
      return { ...prev, [phone]: cur.includes(key) ? cur.filter(k => k !== key) : [...cur, key] };
    });
  };

  const filtered = chats.filter((c) => {
    const name = (c.user?.displayName || c.phone).toLowerCase();
    const matchSearch = name.includes(search.toLowerCase()) || c.phone.includes(search);
    if (filter === 'flagged') return matchSearch && c.isFlagged;
    if (filter === 'takeover') return matchSearch && c.humanTakeover;
    return matchSearch;
  });

  const initials = (name) => (name || '?')[0].toUpperCase();

  return (
    <Layout
      title="Chat Monitor"
      subtitle={`${chats.length} conversations • ${chats.filter(c => c.humanTakeover).length} in takeover`}
    >
      <div className="chat-shell" style={{ margin: '-28px' }}>
        {/* Left: Chat list */}
        <div className="chat-list-panel">
          <div className="chat-list-header">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-primary)' }}>
                Chats <span style={{ color: 'var(--text-muted)', fontWeight: 400 }}>({filtered.length})</span>
              </h3>
            </div>
            <input
              className="form-input"
              placeholder="🔍 Search..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              id="chat-search"
            />
            {/* Filter tabs */}
            <div style={{ display: 'flex', gap: 4 }}>
              {[['all','All'],['flagged','🚩 Flagged'],['takeover','👤 Takeover']].map(([k,l]) => (
                <button
                  key={k}
                  onClick={() => setFilter(k)}
                  className="btn btn-sm"
                  style={{ flex: 1, fontSize: 11, padding: '4px 6px',
                    background: filter === k ? 'var(--primary-dim)' : 'transparent',
                    color: filter === k ? 'var(--primary)' : 'var(--text-muted)',
                    border: filter === k ? '1px solid var(--primary)' : '1px solid var(--border)',
                  }}
                >
                  {l}
                </button>
              ))}
            </div>
          </div>

          <div className="chat-list-items">
            {filtered.length === 0 && (
              <div className="empty-state" style={{ padding: '40px 20px' }}>
                <div className="empty-state-icon">💬</div>
                <p>No conversations</p>
              </div>
            )}
            {filtered.map((chat) => {
              const labels = chatLabels[chat.phone] || [];
              return (
                <div
                  key={chat.phone}
                  className={`chat-row ${selected?.phone === chat.phone ? 'active' : ''}`}
                  onClick={() => openChat(chat)}
                  id={`chat-row-${chat.phone}`}
                >
                  <div className="chat-avatar">
                    {initials(chat.user?.displayName || chat.phone)}
                    {chat.humanTakeover && <div className="takeover-dot" />}
                  </div>
                  <div className="chat-row-info">
                    <div className="chat-row-name">
                      {chat.user?.displayName || chat.phone}
                      {labels.map(k => {
                        const lb = LABELS.find(l => l.key === k);
                        return lb ? <span key={k} className={`chat-label ${lb.cls}`} style={{ marginLeft: 5 }}>{lb.label}</span> : null;
                      })}
                    </div>
                    <div className="chat-row-preview">{chat.lastMessage?.content || 'No messages'}</div>
                  </div>
                  <div className="chat-row-meta">
                    <div className="chat-row-time">{timeAgo(chat.lastActivity)}</div>
                    {chat.isFlagged && <span style={{ fontSize: 10 }}>🚩</span>}
                    {chat.unreadCount > 0 && <div className="unread-dot" />}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right: Chat window */}
        <div className="chat-window-panel">
          {!selected ? (
            <div className="empty-state" style={{ margin: 'auto' }}>
              <div className="empty-state-icon" style={{ fontSize: 60 }}>💬</div>
              <h3>Select a conversation</h3>
              <p>Click on any chat to view messages and take action</p>
            </div>
          ) : (
            <>
              {/* Header */}
              <div className="chat-window-header">
                <div className="chat-avatar" style={{ width: 36, height: 36, fontSize: 13 }}>
                  {initials(selected.user?.displayName || selected.phone)}
                </div>
                <div>
                  <div style={{ fontWeight: 600, fontSize: 14 }}>{selected.user?.displayName || selected.phone}</div>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{selected.phone}</div>
                </div>

                {/* Chat Labels */}
                <div style={{ display: 'flex', gap: 4, marginLeft: 8 }}>
                  {LABELS.map(lb => {
                    const active = (chatLabels[selected.phone] || []).includes(lb.key);
                    return (
                      <button
                        key={lb.key}
                        className={`chat-label ${lb.cls}`}
                        onClick={() => toggleLabel(selected.phone, lb.key)}
                        style={{ opacity: active ? 1 : 0.35, cursor: 'pointer', background: 'none', border: 'none', padding: '2px 7px' }}
                        title={`Toggle ${lb.label} label`}
                      >
                        {lb.label}
                      </button>
                    );
                  })}
                </div>

                {selected.humanTakeover && <span className="badge badge-warning" style={{ marginLeft: 6 }}>👤 Live</span>}
                {selected.isFlagged && <span className="badge badge-danger">🚩 Flagged</span>}

                <div className="chat-window-actions">
                  {!selected.humanTakeover ? (
                    <button className="btn btn-sm" onClick={doTakeover} id="btn-takeover"
                      style={{ background: 'var(--warning-dim)', color: 'var(--warning)', border: '1px solid var(--warning)' }}>
                      👤 Takeover
                    </button>
                  ) : (
                    <button className="btn btn-sm btn-ghost" onClick={doRelease} id="btn-release">🤖 Release</button>
                  )}
                  {!selected.isFlagged
                    ? <button className="btn btn-sm btn-danger" onClick={doFlag} id="btn-flag">🚩 Flag</button>
                    : <button className="btn btn-sm btn-ghost" onClick={doUnflag} id="btn-unflag">✅ Unflag</button>
                  }
                </div>
              </div>

              {/* Messages */}
              <div className="messages-area">
                {loadingChat ? (
                  <div style={{ display: 'flex', gap: 10, flexDirection: 'column', padding: 20 }}>
                    {[1,2,3].map(i => <div key={i} className="skeleton skeleton-text" style={{ width: i%2===0?'60%':'40%', height: 40, alignSelf: i%2===0 ? 'flex-start':'flex-end' }} />)}
                  </div>
                ) : messages.length === 0 ? (
                  <div className="empty-state"><p>No messages yet</p></div>
                ) : messages.map((msg, i) => (
                  <div key={i}>
                    {msg.role !== 'user' && (
                      <div className="message-role-label" style={{ textAlign: 'right', paddingRight: 4, color: 'var(--text-muted)' }}>
                        {msg.role === 'admin' ? '👤 Admin' : '🤖 Bot'}
                      </div>
                    )}
                    <div className={`message-bubble ${msg.role}`}>
                      {msg.content}
                      <div className="message-time">{new Date(msg.timestamp).toLocaleTimeString()}</div>
                    </div>
                  </div>
                ))}
                <div ref={messagesEndRef} />
              </div>

              {/* Reply area */}
              {selected.humanTakeover ? (
                <div style={{ borderTop: '1px solid var(--border)', background: 'var(--bg-surface)' }}>
                  {/* Quick replies */}
                  {showQuickReplies && (
                    <div className="quick-reply-panel">
                      {QUICK_REPLIES.map((q, i) => (
                        <button
                          key={i}
                          className="quick-reply-chip"
                          onClick={() => { setReplyText(q); setShowQuickReplies(false); }}
                          id={`qr-${i}`}
                        >
                          {q}
                        </button>
                      ))}
                    </div>
                  )}
                  <div className="reply-box">
                    <button
                      className="btn btn-ghost btn-sm"
                      style={{ padding: '8px 10px', fontSize: 16, flexShrink: 0 }}
                      onClick={() => setShowQuickReplies(p => !p)}
                      title="Quick replies"
                      id="btn-quick-replies"
                    >
                      ⚡
                    </button>
                    <textarea
                      className="reply-input"
                      placeholder="Type your reply... (Enter to send)"
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendReply(); } }}
                      rows={2}
                      id="reply-input"
                    />
                    <button
                      className="reply-send-btn"
                      onClick={sendReply}
                      disabled={sending || !replyText.trim()}
                      id="reply-send-btn"
                    >
                      {sending ? <span className="spinner" /> : '➤'}
                    </button>
                  </div>
                </div>
              ) : (
                <div style={{ padding: '12px 16px', background: 'var(--bg-surface)', borderTop: '1px solid var(--border)', textAlign: 'center' }}>
                  <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                    🤖 Bot is handling this chat. Click <strong>Takeover</strong> to reply manually.
                  </span>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </Layout>
  );
}
