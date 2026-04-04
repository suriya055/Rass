import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import useAuthStore from './store/authStore';
import { ToastContainer } from './components/ui/Toast';

import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import ChatMonitor from './pages/ChatMonitor';
import KnowledgeBase from './pages/KnowledgeBase';
import Leads from './pages/Leads';
import Users from './pages/Users';
import Analytics from './pages/Analytics';
import Settings from './pages/Settings';
import BotTest from './pages/BotTest';
import Campaigns from './pages/Campaigns';

function ProtectedRoute({ children }) {
  const { token } = useAuthStore();
  if (!token) return <Navigate to="/login" replace />;
  return children;
}

function AdminRoute({ children }) {
  const { staff } = useAuthStore();
  if (staff?.role !== 'ADMIN') return <Navigate to="/" replace />;
  return children;
}

export default function App() {
  return (
    <BrowserRouter>
      <ToastContainer />
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
        <Route path="/chats" element={<ProtectedRoute><ChatMonitor /></ProtectedRoute>} />
        <Route path="/knowledge-base" element={<ProtectedRoute><KnowledgeBase /></ProtectedRoute>} />
        <Route path="/leads" element={<ProtectedRoute><Leads /></ProtectedRoute>} />
        <Route path="/users" element={<ProtectedRoute><Users /></ProtectedRoute>} />
        <Route path="/analytics" element={<ProtectedRoute><Analytics /></ProtectedRoute>} />
        <Route path="/bot-test" element={<ProtectedRoute><BotTest /></ProtectedRoute>} />
        <Route path="/campaigns" element={<ProtectedRoute><AdminRoute><Campaigns /></AdminRoute></ProtectedRoute>} />
        <Route path="/settings" element={<ProtectedRoute><AdminRoute><Settings /></AdminRoute></ProtectedRoute>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
