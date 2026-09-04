import React, { useState, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext.jsx';
import { SocketProvider, useSocket } from './context/SocketContext.jsx';
import Sidebar from './components/Sidebar.jsx';
import Navbar from './components/Navbar.jsx';
import DashboardView from './components/DashboardView.jsx';
import ContractsView from './components/ContractsView.jsx';
import DisputesView from './components/DisputesView.jsx';
import AnalyticsView from './components/AnalyticsView.jsx';
import ProfileView from './components/ProfileView.jsx';
import SettingsView from './components/SettingsView.jsx';
import MilestonesPage from './components/MilestonesPage.jsx';
import SubmissionVaultPage from './components/SubmissionVaultPage.jsx';
import { ShieldAlert, LogIn, UserPlus, Mail, Lock, User as UserIcon } from 'lucide-react';
import { Button } from './components/ui/Button.jsx';
import { Card, CardContent } from './components/ui/Card.jsx';
import { Input } from './components/ui/Input.jsx';
import { Toast } from './components/ui/Toast.jsx';
import './App.css';

// Toast Notifications Container
const ToastContainer = () => {
  const { notifications } = useSocket();
  const [visibleToasts, setVisibleToasts] = useState([]);

  useEffect(() => {
    if (notifications.length > 0) {
      const latest = notifications[0];
      setVisibleToasts((prev) => [latest, ...prev.slice(0, 2)]);
      
      // Auto-hide toast after 5s
      const timer = setTimeout(() => {
        setVisibleToasts((prev) => prev.filter((t) => t.id !== latest.id));
      }, 5000);
      
      return () => clearTimeout(timer);
    }
  }, [notifications]);

  return (
    <div className="toast-container">
      {visibleToasts.map((toast) => (
        <Toast
          key={toast.id}
          message={toast.message}
          timestamp={toast.timestamp}
        />
      ))}
    </div>
  );
};

// Authentication Shell (Login / Register Card)
const AuthScreen = () => {
  const { login, register, error, setError } = useAuth();
  const [isLogin, setIsLogin] = useState(true);
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('freelancer');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      if (isLogin) {
        await login(email, password);
      } else {
        await register(username, email, password, role);
      }
    } catch {
      // Errors are handled by the context and state
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-wrapper animate-fade-in" style={{
      background: 'radial-gradient(ellipse 60% 40% at 50% -10%, rgba(37, 99, 235, 0.08), transparent)'
    }}>
      <Card style={{ width: '450px', padding: '40px 32px' }}>
        <CardContent>
          <div className="auth-brand">
            <div style={{
              backgroundColor: 'rgba(37, 99, 235, 0.08)',
              border: '1px solid rgba(37, 99, 235, 0.15)',
              padding: '12px',
              borderRadius: '14px',
              display: 'inline-flex',
              marginBottom: '8px'
            }}>
              <ShieldAlert className="brand-icon" size={32} style={{ color: 'var(--primary)' }} />
            </div>
            <h1 style={{ fontSize: '24px', fontWeight: '800', letterSpacing: '-0.04em' }}>
              Gig<span style={{ color: 'var(--primary)' }}>Shield</span>
            </h1>
            <p className="text-muted" style={{ fontSize: '13px' }}>
              Milestone Escrow Vault & Decentralized Arbitration
            </p>
          </div>

          {error && <div className="error-banner">{error}</div>}

          <form onSubmit={handleSubmit} className="auth-form" style={{ gap: '20px' }}>
            {!isLogin && (
              <Input
                label="Username"
                required
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="e.g. Satoshi"
                icon={<UserIcon size={18} />}
              />
            )}

            <Input
              label="Email Address"
              required
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@provider.com"
              icon={<Mail size={18} />}
            />

            <Input
              label="Password"
              required
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              icon={<Lock size={18} />}
            />

            {!isLogin && (
              <Input
                label="Select Account Role"
                type="select"
                value={role}
                onChange={(e) => setRole(e.target.value)}
              >
                <option value="freelancer">Freelancer Node (Submit Deliverables)</option>
                <option value="client">Client Node (Escrow Depositor)</option>
                <option value="juror">Decentralized Juror (Dispute Arbiter)</option>
              </Input>
            )}

            <Button
              type="submit"
              loading={submitting}
              className="w-100"
              icon={isLogin ? <LogIn size={18} /> : <UserPlus size={18} />}
              style={{ marginTop: '8px' }}
            >
              {isLogin ? 'Sign In Node' : 'Register New Node'}
            </Button>
          </form>

          <div className="auth-footer" style={{ marginTop: '16px' }}>
            <button 
              type="button"
              onClick={() => { setIsLogin(!isLogin); setError(null); }} 
              className="btn-text"
              style={{ fontSize: '13px', width: '100%', textAlign: 'center' }}
            >
              {isLogin ? 'Need to register a new identity node?' : 'Already have a node key? Sign in'}
            </button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

// Main App Controller
const DashboardShell = () => {
  const { user, loading } = useAuth();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  const toggleSidebar = () => {
    setSidebarCollapsed(!sidebarCollapsed);
  };

  if (loading) {
    return (
      <div className="app-loader">
        <div className="spinner"></div>
        <p style={{ fontSize: '14px', fontWeight: '500' }}>Connecting to GigShield secure grid...</p>
      </div>
    );
  }

  if (!user) {
    return <AuthScreen />;
  }

  return (
    <div className="app-shell animate-fade-in">
      <Sidebar 
        collapsed={sidebarCollapsed}
        setCollapsed={setSidebarCollapsed}
      />
      <div className="app-main-layout">
        <Navbar toggleSidebar={toggleSidebar} />
        <main className="app-main-content">
          <Routes>
            <Route path="/" element={<DashboardView />} />
            <Route path="/dashboard" element={<Navigate to="/" replace />} />
            <Route path="/contracts" element={<ContractsView />} />
            <Route path="/milestones" element={<MilestonesPage />} />
            <Route path="/vault" element={<SubmissionVaultPage />} />
            <Route path="/disputes" element={<DisputesView />} />
            <Route path="/analytics" element={<AnalyticsView />} />
            <Route path="/profile" element={<ProfileView />} />
            {import.meta.env.MODE === 'development' && user?.role === 'admin' && (
              <Route path="/settings" element={<SettingsView />} />
            )}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
      </div>
      <ToastContainer />
    </div>
  );
};

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <SocketProvider>
          <DashboardShell />
        </SocketProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
