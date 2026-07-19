import React, { useState, useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useSocket } from '../context/SocketContext.jsx';
import { 
  Bell, 
  Search, 
  Sun, 
  Moon, 
  ChevronRight, 
  Menu, 
  Trash2,
  Check
} from 'lucide-react';

export const Navbar = ({ toggleSidebar }) => {
  const location = useLocation();
  const { user } = useAuth();
  const { notifications, clearNotifications, markNotificationsAsRead } = useSocket();
  const [showNotifications, setShowNotifications] = useState(false);
  const [darkMode, setDarkMode] = useState(false);
  const dropdownRef = useRef(null);

  // Read dark mode state from local storage or system preference
  useEffect(() => {
    const savedTheme = localStorage.getItem('theme');
    const systemPrefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    
    if (savedTheme === 'dark' || (!savedTheme && systemPrefersDark)) {
      setDarkMode(true);
      document.body.classList.add('dark');
    } else {
      setDarkMode(false);
      document.body.classList.remove('dark');
    }
  }, []);

  const handleThemeToggle = () => {
    const nextMode = !darkMode;
    setDarkMode(nextMode);
    if (nextMode) {
      document.body.classList.add('dark');
      localStorage.setItem('theme', 'dark');
    } else {
      document.body.classList.remove('dark');
      localStorage.setItem('theme', 'light');
    }
  };

  // Close notifications dropdown on click outside
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setShowNotifications(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const unreadCount = notifications.filter(n => n.unread).length;

  const handleBellClick = () => {
    setShowNotifications(!showNotifications);
    if (unreadCount > 0) {
      markNotificationsAsRead();
    }
  };

  const getBreadcrumbTitle = () => {
    const path = location.pathname;
    switch (path) {
      case '/':
      case '/dashboard': return 'Dashboard Ledger';
      case '/contracts': return 'Milestone Vaults';
      case '/milestones': return 'Milestones Escrow Ledger';
      case '/vault': return 'Secure Submission Vault';
      case '/disputes': return 'Legal Dispute Ballots';
      case '/analytics': return 'Performance Engine';
      case '/profile': return 'Auditing Profile';
      case '/settings': return 'Auditor Control Center';
      default: return 'Workspace';
    }
  };

  return (
    <header className="navbar">
      <div className="navbar-left">
        <button onClick={toggleSidebar} className="menu-toggle" aria-label="Toggle Navigation Sidebar">
          <Menu size={20} />
        </button>
        <div className="breadcrumbs">
          <span style={{ fontSize: '13px', fontWeight: '500' }}>Workspace</span>
          <ChevronRight className="breadcrumbs-separator" size={14} />
          <span className="breadcrumbs-active">{getBreadcrumbTitle()}</span>
        </div>
      </div>

      <div className="navbar-right">
        <div className="search-bar">
          <Search className="search-icon" size={16} />
          <input 
            type="text" 
            placeholder="Search credentials, hashes..." 
            className="w-100"
            style={{ height: '38px', borderRadius: '8px' }}
          />
        </div>

        {/* Theme Toggle Button */}
        <button 
          onClick={handleThemeToggle} 
          className="nav-action-btn"
          title={darkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
        >
          {darkMode ? <Sun size={18} /> : <Moon size={18} />}
        </button>

        {/* Notification Bell Dropdown Container */}
        <div style={{ position: 'relative' }} ref={dropdownRef}>
          <button 
            onClick={handleBellClick} 
            className="nav-action-btn"
            title="Notifications Log"
          >
            <Bell size={18} />
            {unreadCount > 0 && <span className="badge-dot"></span>}
          </button>

          {showNotifications && (
            <div className="notifications-dropdown">
              <div className="notifications-dropdown-header">
                <h4>System Notifications</h4>
                <div style={{ display: 'flex', gap: '8px' }}>
                  {notifications.length > 0 && (
                    <button 
                      onClick={() => { clearNotifications(); setShowNotifications(false); }}
                      className="btn-text"
                      style={{ fontSize: '11px', display: 'flex', alignItems: 'center', gap: '4px' }}
                    >
                      <Trash2 size={12} /> Prune Log
                    </button>
                  )}
                </div>
              </div>

              <div className="notifications-dropdown-list">
                {notifications.length === 0 ? (
                  <p className="text-muted" style={{ padding: '16px 0', textAlign: 'center', fontSize: '12px' }}>
                    No incoming system alerts.
                  </p>
                ) : (
                  notifications.map((n) => (
                    <div key={n.id} className="notification-dropdown-item">
                      <p>{n.message}</p>
                      <span style={{ display: 'flex', justifyContent: 'space-between', marginTop: '4px' }}>
                        <span>{new Date(n.timestamp).toLocaleTimeString()}</span>
                        {n.unread && <span style={{ color: 'var(--primary)', fontWeight: '600', fontSize: '9px' }}>NEW</span>}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* User Identity Display */}
        {user && (
          <div className="navbar-user-menu">
            <div className="user-avatar" style={{ width: '32px', height: '32px', fontSize: '12px' }}>
              {user.username[0].toUpperCase()}
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1px' }}>
              <span className="navbar-username">{user.username}</span>
              <span className="navbar-user-role">{user.role}</span>
            </div>
          </div>
        )}
      </div>
    </header>
  );
};

export default Navbar;
