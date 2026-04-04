import { useState, useRef, useEffect, useCallback } from 'react';
import Layout from '../components/layout/Layout';
import api from '../api/axios';
import { toast } from '../components/ui/Toast';
import { SkeletonBotResponse } from '../components/ui/Skeleton';

const SAMPLE_QUERIES = [
  'What is the fee for B.Tech CSE?',
  'How to apply for admission?',
  'Is hostel available for girls?',
  'What is the placement percentage?',
  'What courses do you offer?',
  'What are the eligibility criteria?',
  'Do you offer scholarships?',
  'What is the last date for admission?',
];

export default function BotTest() {
  const [messages, setMessages] = useState([
    { 
      role: 'bot', 
      text: '👋 Hello! I\'m your college AI assistant. I will answer students using the documents you uploaded to the Knowledge Base. Ask me anything to test my responses.' 
    }
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [kbCount, setKbCount] = useState(null);
  const endRef = useRef(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const loadDocs = useCallback(async () => {
    try {
      const { data } = await api.get('/kb');
      const ready = (data.data || []).filter(d => d.status === 'ready').length;
      setKbCount(ready);
    } catch {
      setKbCount(0);
    }
  }, []);

  useEffect(() => { loadDocs(); }, [loadDocs]);

  const sendMessage = async (text) => {
    const q = (text || input).trim();
    if (!q) return;
    if (loading) return;

    setInput('');
    // Add user message
    setMessages(prev => [...prev, { role: 'student', text: q }]);
    
    // Add temporary thinking state
    setMessages(prev => [...prev, { role: 'bot', thinking: true }]);
    setLoading(true);

    try {
      const { data } = await api.post('/chats/test-bot', { message: q });
      
      // Replace thinking state with actual response
      setMessages(prev => [
        ...prev.slice(0, -1),
        { 
          role: 'bot', 
          text: data.data.response, 
          sources: data.data.sources,
          kbUsed: data.data.sources?.length > 0 
        }
      ]);
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to get AI response. Check your Gemini API key in Settings.';
      setMessages(prev => [
        ...prev.slice(0, -1), 
        { role: 'bot', text: `⚠️ ${msg}`, error: true }
      ]);
      toast.error('Bot Error', msg);
    } finally {
      setLoading(false);
    }
  };

  const clearChat = () => {
    setMessages([{ 
      role: 'bot', 
      text: '🤖 Chat history cleared. Go ahead and ask a new question!' 
    }]);
    toast.info('Chat Cleared');
  };

  return (
    <Layout
      title="Bot Test Panel"
      subtitle="Validate AI accuracy and Knowledge Base retrieval before going live"
      actions={
        <button className="btn btn-ghost btn-sm" onClick={clearChat} id="btn-clear-test-chat">
          🗑 Reset Chat
        </button>
      }
    >
      <div className="bot-test-wrapper" style={{ display: 'flex', gap: 24, height: 'calc(100vh - 180px)' }}>
        
        {/* Chat Console */}
        <div className="bot-test-chat" style={{ flex: 1, display: 'flex', flexDirection: 'column', background: 'var(--bg-surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius-lg)', overflow: 'hidden', boxShadow: 'var(--shadow-card)' }}>
          
          <div className="bot-test-header" style={{ padding: '14px 20px', borderBottom: '1px solid var(--border)', background: 'rgba(255,255,255,0.02)', display: 'flex', alignItems: 'center', gap: 12 }}>
            <div className="bot-status-dot" style={{ width: 10, height: 10, background: loading ? 'var(--warning)' : 'var(--success)', borderRadius: '50%', boxShadow: `0 0 10px ${loading ? 'rgba(200,146,58,0.4)' : 'rgba(74,158,110,0.4)'}` }} />
            <div>
              <div style={{ fontWeight: 700, fontSize: 13, color: 'var(--text-primary)' }}>College AI Assistant v2.0</div>
              <div style={{ fontSize: 11, color: loading ? 'var(--warning)' : 'var(--text-muted)' }}>
                {loading ? 'AI is thinking...' : kbCount === null ? 'Syncing KB...' : `${kbCount} active documents in Knowledge Base`}
              </div>
            </div>
            {kbCount === 0 && (
              <span style={{ marginLeft: 'auto', fontSize: 10, background: 'var(--danger-dim)', color: 'var(--danger)', padding: '2px 8px', borderRadius: 10, fontWeight: 700 }}>
                EMPTY KB
              </span>
            )}
          </div>

          <div className="bot-test-messages" style={{ flex: 1, overflowY: 'auto', padding: '24px', display: 'flex', flexDirection: 'column', gap: 20 }}>
            {messages.map((m, i) => (
              <div key={i} style={{ alignSelf: m.role === 'student' ? 'flex-end' : 'flex-start', maxWidth: '85%' }}>
                {m.thinking ? (
                  <div style={{ width: 300 }}><SkeletonBotResponse /></div>
                ) : (
                  <>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6, justifyContent: m.role === 'student' ? 'flex-end' : 'flex-start' }}>
                      <span style={{ fontSize: 10, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.5, color: 'var(--text-muted)' }}>
                        {m.role === 'student' ? 'You' : 'Bot Engine'}
                      </span>
                    </div>
                    <div className={`bot-test-bubble ${m.role === 'student' ? 'student' : 'bot'}`} style={{ 
                      padding: '12px 16px', 
                      borderRadius: '16px',
                      fontSize: '13.5px',
                      lineHeight: '1.5',
                      boxShadow: m.role === 'student' ? '0 4px 12px rgba(124, 130, 196, 0.15)' : 'none',
                      border: m.role === 'bot' ? '1px solid var(--border)' : 'none',
                      borderColor: m.error ? 'var(--danger)' : m.role === 'bot' ? 'var(--border)' : 'transparent',
                      background: m.role === 'student' ? 'var(--primary)' : 'var(--bg-elevated)',
                      color: m.role === 'student' ? 'white' : 'var(--text-primary)'
                    }}>
                      {m.text}
                      
                      {m.sources?.length > 0 && (
                        <div style={{ marginTop: 12, paddingTop: 10, borderTop: '1px solid rgba(255,255,255,0.05)', display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                          {m.sources.map((s, idx) => (
                            <span key={idx} style={{ fontSize: 10, background: 'var(--bg-base)', padding: '2px 8px', borderRadius: 4, color: 'var(--primary)', fontWeight: 600 }}>
                              📖 {s}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </>
                )}
              </div>
            ))}
            <div ref={endRef} />
          </div>

          {/* User Input Drawer */}
          <div style={{ padding: '16px 20px', background: 'rgba(0,0,0,0.1)', borderTop: '1px solid var(--border)', display: 'flex', gap: 12 }}>
            <div style={{ flex: 1, position: 'relative' }}>
              <input
                className="form-input"
                placeholder="Ask your college question..."
                value={input}
                onChange={e => setInput(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage(); } }}
                disabled={loading}
                id="bot-test-input-field"
                style={{ height: 44, paddingRight: 40, borderRadius: 22 }}
              />
            </div>
            <button
              className="btn btn-primary"
              onClick={() => sendMessage()}
              disabled={loading || !input.trim()}
              id="bot-test-send-btn"
              style={{ width: 44, height: 44, borderRadius: '50%', padding: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 18 }}
            >
              {loading ? <span className="spinner" style={{ width: 14, height: 14 }} /> : '➤'}
            </button>
          </div>
        </div>

        {/* Test Controls Sidebar */}
        <div className="bot-test-sidebar" style={{ width: 320, display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div className="card">
            <div className="card-title" style={{ marginBottom: 16, fontSize: 13 }}>💡 Test Bench: Common Queries</div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {SAMPLE_QUERIES.map((q, i) => (
                <button 
                  key={i} 
                  className="btn btn-ghost btn-sm" 
                  onClick={() => sendMessage(q)} 
                  disabled={loading}
                  style={{ fontSize: 11, background: 'var(--bg-elevated)', border: '1px solid var(--border)', textAlign: 'left', height: 'auto', padding: '6px 12px' }}
                >
                   {q}
                </button>
              ))}
            </div>
          </div>

          <div className="card" style={{ background: 'var(--bg-surface)' }}>
            <div className="card-title" style={{ marginBottom: 12, fontSize: 13 }}>🛠️ Diagnostic Monitor</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}>
                <span style={{ color: 'var(--text-muted)' }}>Status</span>
                <span style={{ color: 'var(--success)', fontWeight: 700 }}>LIVE</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}>
                <span style={{ color: 'var(--text-muted)' }}>Vector Store</span>
                <span style={{ color: 'var(--primary)', fontWeight: 700 }}>ChromaDB v2</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}>
                <span style={{ color: 'var(--text-muted)' }}>AI Model</span>
                <span style={{ color: 'var(--text-primary)', fontWeight: 700 }}>Gemini Flash</span>
              </div>
            </div>
            <div style={{ marginTop: 16, padding: 12, background: 'var(--primary-dim)', borderRadius: 8, fontSize: 11, color: 'var(--text-primary)', lineHeight: 1.5 }}>
              <strong>Notice:</strong> This panel tests the RAG pipeline. If the bot gives a generic answer, ensure you've uploaded relevant documents in the <strong>Knowledge Base</strong>.
            </div>
          </div>
        </div>
      </div>
    </Layout>
  );
}
