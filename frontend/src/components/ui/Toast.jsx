import { useState, useEffect, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';

// ─── Toast Store ──────────────────────────────────
const listeners = new Set();
let toastId = 0;
const toasts = [];

export const toast = {
  _emit: (t) => {
    toasts.push(t);
    listeners.forEach(fn => fn([...toasts]));
    setTimeout(() => toast._remove(t.id), t.duration);
  },
  _remove: (id) => {
    const idx = toasts.findIndex(t => t.id === id);
    if (idx !== -1) {
      toasts[idx].removing = true;
      listeners.forEach(fn => fn([...toasts]));
      setTimeout(() => {
        toasts.splice(toasts.findIndex(t => t.id === id), 1);
        listeners.forEach(fn => fn([...toasts]));
      }, 300);
    }
  },
  success: (title, msg, duration = 4000) =>
    toast._emit({ id: ++toastId, type: 'success', title, msg, duration, removing: false }),
  error: (title, msg, duration = 5000) =>
    toast._emit({ id: ++toastId, type: 'error', title, msg, duration, removing: false }),
  warning: (title, msg, duration = 4500) =>
    toast._emit({ id: ++toastId, type: 'warning', title, msg, duration, removing: false }),
  info: (title, msg, duration = 4000) =>
    toast._emit({ id: ++toastId, type: 'info', title, msg, duration, removing: false }),
};

const ICONS = { success: '✅', error: '❌', warning: '⚠️', info: '💡' };

function ToastItem({ t }) {
  return (
    <div className={`toast toast-${t.type} ${t.removing ? 'removing' : ''}`}>
      <span className="toast-icon">{ICONS[t.type]}</span>
      <div className="toast-body">
        <div className="toast-title">{t.title}</div>
        {t.msg && <div className="toast-msg">{t.msg}</div>}
      </div>
      <button className="toast-close" onClick={() => toast._remove(t.id)}>✕</button>
      <div className="toast-progress" style={{ animationDuration: `${t.duration}ms` }} />
    </div>
  );
}

export function ToastContainer() {
  const [items, setItems] = useState([]);
  useEffect(() => {
    listeners.add(setItems);
    return () => listeners.delete(setItems);
  }, []);
  return createPortal(
    <div className="toast-container">
      {items.map(t => <ToastItem key={t.id} t={t} />)}
    </div>,
    document.body
  );
}
