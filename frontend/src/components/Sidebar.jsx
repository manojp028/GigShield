import React from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useSocket } from '../context/SocketContext.jsx';
import { 
  LayoutDashboard, 
  FileText, 
  ShieldAlert, 
  BarChart3, 
  User, 
  Settings, 
  LogOut,
  FolderLock,
  Layers,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';

const Sidebar = ({ collapsed, setCollapsed }) => {
  const { user, logout } = useAuth();
  const { notifications } = useSocket();
  const navigate = useNavigate();
  const location = useLocation();

  const unreadCount = notifications.filter(n => n.unread).length;

  const menuItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'contracts', label: 'Contracts', icon: FileText },
    { id: 'milestones', label: 'Milestones', icon: Layers, isSubTab: true },
    { id: 'vault', label: 'Submission Vault', icon: FolderLock, isSubTab: true },
    { id: 'disputes', label: 'Disputes', icon: ShieldAlert },
    { id: 'analytics', label: 'Analytics', icon: BarChart3 },
    { id: 'profile', label: 'My Profile', icon: User },
    // Show settings (Technical Auditor Console) only in development for admin role
    ...(import.meta.env.MODE === 'development' && user?.role === 'admin'
      ? [{ id: 'settings', label: 'Settings', icon: Settings }]
      : []
    ),
  ];

  const handleNavClick = (id) => {
    if (id === 'dashboard') {
      navigate('/');
    } else {
      navigate(`/${id}`);
    }
  };

  const getIsActive = (item) => {
    if (item.id === 'dashboard') {
      return location.pathname === '/' || location.pathname === '/dashboard';
    }
    return location.pathname === `/${item.id}`;
  };

  return (
    <aside className={`sidebar ${collapsed ? 'collapsed' : ''}`}>
      <div className="sidebar-brand">
        <ShieldAlert className="brand-icon" size={28} style={{ color: 'var(--primary)' }} />
        <h2>Gig<span style={{ color: 'var(--primary)' }}>Shield</span></h2>
      </div>

      {user && (
        <div className="sidebar-user">
          <div className="user-avatar">{user.username[0].toUpperCase()}</div>
          <div className="user-info">
            <h4>{user.username}</h4>
            <span className="role-tag">{user.role}</span>
          </div>
        </div>
      )}

      <nav className="sidebar-nav">
        {menuItems.map((item) => {
          const Icon = item.icon;
          const isActive = getIsActive(item);
          
          return (
            <button
              key={item.id}
              onClick={() => handleNavClick(item.id, item.isSubTab)}
              className={`nav-item ${isActive ? 'active' : ''}`}
              title={item.label}
              style={{
                paddingLeft: item.isSubTab && !collapsed ? '28px' : '14px',
                opacity: item.isSubTab ? 0.75 : 1
              }}
            >
              <Icon size={18} />
              <span>{item.label}</span>
              {item.id === 'dashboard' && unreadCount > 0 && (
                <span className="nav-badge">{unreadCount}</span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="sidebar-footer">
        <button onClick={logout} className="nav-item logout-btn" title="Sign Out">
          <LogOut size={18} />
          <span>Sign Out</span>
        </button>
      </div>
    </aside>
  );
};

export default Sidebar;
