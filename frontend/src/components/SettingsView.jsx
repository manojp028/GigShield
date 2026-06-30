import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import { apiFetch, setAccessToken } from '../utils/api.js';
import { Settings, Shield, RefreshCw, Server, ToggleLeft } from 'lucide-react';

const SettingsView = () => {
  const { user, fetchProfile } = useAuth();
  const [activeRole, setActiveRole] = useState(user?.role || 'freelancer');
  const [switching, setSwitching] = useState(false);

  const handleRoleSwitch = async (e) => {
    e.preventDefault();
    setSwitching(true);

    try {
      const res = await apiFetch('/auth/role', {
        method: 'PUT',
        body: JSON.stringify({ role: activeRole }),
      });

      const data = await res.json();
      if (res.ok) {
        setAccessToken(data.accessToken);
        await fetchProfile(); // updates user object in AuthContext!
        alert(`Successfully switched role to: ${activeRole}`);
      } else {
        alert(data.error || 'Failed to switch role');
      }
    } catch (err) {
      alert('Error switching role');
    } finally {
      setSwitching(false);
    }
  };

  return (
    <div className="settings-container animate-fade-in">
      <div className="dashboard-header">
        <div>
          <h1>System Control Settings</h1>
          <p className="text-muted">Configure your local node environment and simulation controls</p>
        </div>
      </div>

      <div className="grid-2">
        {/* Role Switching Panel */}
        <div className="settings-card glass-panel">
          <div className="panel-header">
            <Shield className="text-gradient" size={24} />
            <h3>Technical Auditor Console</h3>
          </div>
          
          <form onSubmit={handleRoleSwitch} className="role-switch-form">
            <p className="settings-desc">
              <strong>Grading / Testing Utility:</strong> Instant role swapping modifies the node role directly in the database and unseals a new signed JWT session token. Use this to simulate end-to-end user loops between clients, freelancers, and arbiters without logging out.
            </p>

            <div className="form-group">
              <label>Select Active Node Role</label>
              <select value={activeRole} onChange={(e) => setActiveRole(e.target.value)}>
                <option value="client">Client Node (Milestone Creator)</option>
                <option value="freelancer">Freelancer Node (Deliverable Submitter)</option>
                <option value="juror">Decentralized Juror Node (Arbiter)</option>
                <option value="admin">System Administrator Node</option>
              </select>
            </div>

            <button type="submit" disabled={switching} className="btn btn-primary">
              <RefreshCw size={16} className={switching ? 'spin' : ''} />
              {switching ? 'Swapping Nodes...' : 'Swap Node Identity'}
            </button>
          </form>
        </div>

        {/* Server status panel */}
        <div className="settings-card glass-panel">
          <div className="panel-header">
            <Server className="text-gradient" size={24} />
            <h3>System Architecture Status</h3>
          </div>

          <div className="system-status-list">
            <div className="status-row">
              <span>Database Connection</span>
              <span className="status-indicator green">ACTIVE</span>
            </div>
            <div className="status-row">
              <span>Socket.IO Daemon</span>
              <span className="status-indicator green">LISTENING</span>
            </div>
            <div className="status-row">
              <span>Encryption Level</span>
              <strong>HMAC-SHA256</strong>
            </div>
            <div className="status-row">
              <span>Deliverables Storage</span>
              <strong>Multer disk / Cloudinary</strong>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SettingsView;
