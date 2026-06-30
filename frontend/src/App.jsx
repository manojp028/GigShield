import React, { useState, useEffect } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext.jsx';
import { SocketProvider, useSocket } from './context/SocketContext.jsx';
import Sidebar from './components/Sidebar.jsx';
import DashboardView from './components/DashboardView.jsx';
import ContractsView from './components/ContractsView.jsx';
import DisputesView from './components/DisputesView.jsx';
import AnalyticsView from './components/AnalyticsView.jsx';
import ProfileView from './components/ProfileView.jsx';
import SettingsView from './components/SettingsView.jsx';
import { ShieldAlert, LogIn, UserPlus } from 'lucide-react';
import './App.css';

// Toast Notifications Component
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
        <div key={toast.id} className="toast-message glass-panel animate-fade-in">
          <ShieldAlert className="toast-icon text-gradient" size={20} />
          <div className="toast-body">
            <p>{toast.message}</p>
            <span>Just now</span>
          </div>
        </div>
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
    } catch (err) {
      // Errors are handled by the context and state
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-wrapper animate-fade-in">
      <div className="auth-card glass-panel">
        <div className="auth-brand">
          <ShieldAlert className="brand-icon text-gradient" size={40} />
          <h1>Gig<span>Shield</span></h1>
          <p className="text-muted">Freelancer Milestone Vault & Dispute Resolution</p>
        </div>

        {error && <div className="error-banner">{error}</div>}

        <form onSubmit={handleSubmit} className="auth-form">
          {!isLogin && (
            <div className="form-group">
              <label>Username</label>
              <input
                required
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="e.g. Satoshi"
              />
            </div>
          )}

          <div className="form-group">
            <label>Email Address</label>
            <input
              required
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@provider.com"
            />
          </div>

          <div className="form-group">
            <label>Password</label>
            <input
              required
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
            />
          </div>

          {!isLogin && (
            <div className="form-group">
              <label>Select Account Role</label>
              <select value={role} onChange={(e) => setRole(e.target.value)}>
                <option value="freelancer">Freelancer Node (Deliverable Submitter)</option>
                <option value="client">Client Node (Milestone Creator)</option>
                <option value="juror">Decentralized Juror (Dispute Arbiter)</option>
              </select>
            </div>
          )}

          <button type="submit" disabled={submitting} className="btn btn-primary w-100">
            {isLogin ? <LogIn size={18} /> : <UserPlus size={18} />}
            {submitting ? 'Authenticating Secures...' : isLogin ? 'Sign In Node' : 'Register New Node'}
          </button>
        </form>

        <div className="auth-footer">
          <button onClick={() => { setIsLogin(!isLogin); setError(null); }} className="btn-text">
            {isLogin ? 'Need to register a new identity node?' : 'Already have a node key? Sign in'}
          </button>
        </div>
      </div>
    </div>
  );
};

// Main App Controller
const DashboardShell = () => {
  const { user, loading } = useAuth();
  const [activeTab, setActiveTab] = useState('dashboard');

  if (loading) {
    return (
      <div className="app-loader">
        <div className="spinner"></div>
        <p>Connecting to GigShield decentralized grid...</p>
      </div>
    );
  }

  if (!user) {
    return <AuthScreen />;
  }

  return (
    <div className="app-shell animate-fade-in">
      <Sidebar activeTab={activeTab} setActiveTab={setActiveTab} />
      <main className="app-main-content">
        {activeTab === 'dashboard' && <DashboardView />}
        {activeTab === 'contracts' && <ContractsView />}
        {activeTab === 'disputes' && <DisputesView />}
        {activeTab === 'analytics' && <AnalyticsView />}
        {activeTab === 'profile' && <ProfileView />}
        {activeTab === 'settings' && <SettingsView />}
      </main>
      <ToastContainer />
    </div>
  );
};

function App() {
  return (
    <AuthProvider>
      <SocketProvider>
        <DashboardShell />
      </SocketProvider>
    </AuthProvider>
  );
}

export default App;
