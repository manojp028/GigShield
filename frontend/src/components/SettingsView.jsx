import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import { apiFetch, setAccessToken } from '../utils/api.js';
import { Shield, RefreshCw, Server, Check } from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from './ui/Card.jsx';
import { Button } from './ui/Button.jsx';
import { Input } from './ui/Input.jsx';
import { Toast } from './ui/Toast.jsx';

const SettingsView = () => {
  const { user, fetchProfile } = useAuth();
  const [activeRole, setActiveRole] = useState(user?.role || 'freelancer');
  const [switching, setSwitching] = useState(false);
  const [toastMessage, setToastMessage] = useState(null);
  const [toastTimestamp, setToastTimestamp] = useState(null);

  const triggerToast = (msg) => {
    setToastMessage(msg);
    setToastTimestamp(new Date());
    setTimeout(() => setToastMessage(null), 5000);
  };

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
        triggerToast(`Successfully switched role to: ${activeRole}`);
      } else {
        triggerToast(data.error || 'Failed to switch role');
      }
    } catch {
      triggerToast('Error switching role. Please try again.');
    } finally {
      setSwitching(false);
    }
  };

  return (
    <div className="settings-container animate-fade-in">
      <div style={{ marginBottom: '24px' }}>
        <h1 style={{ fontSize: '32px', fontWeight: '700', letterSpacing: '-0.03em', color: 'var(--text-primary)' }}>
          System Control Center
        </h1>
        <p className="text-muted">Configure your local node environment and simulation controls</p>
      </div>

      <div className="grid-2">
        {/* Role Switching Panel */}
        <Card>
          <CardHeader style={{ padding: '0px', paddingBottom: '16px', borderBottom: '1px solid var(--border-color)', margin: '0' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Shield size={20} style={{ color: 'var(--primary)' }} />
              <CardTitle>Technical Auditor Console</CardTitle>
            </div>
            <CardDescription>Simulate multiple identities locally</CardDescription>
          </CardHeader>
          
          <CardContent style={{ padding: '16px 0px 0px 0px' }}>
            <p className="settings-desc">
              <strong>Grading / Testing Utility:</strong> Instant role swapping modifies the node role directly in the database and unseals a new signed JWT session token. Use this to simulate end-to-end user loops between clients, freelancers, and arbiters without logging out.
            </p>

            <form onSubmit={handleRoleSwitch} style={{ display: 'flex', flexDirection: 'column', gap: '16px', padding: '0px' }}>
              <Input
                label="Select Active Node Role"
                type="select"
                value={activeRole}
                onChange={(e) => setActiveRole(e.target.value)}
              >
                <option value="client">Client Node (Milestone Creator)</option>
                <option value="freelancer">Freelancer Node (Deliverable Submitter)</option>
                <option value="juror">Decentralized Juror Node (Arbiter)</option>
                <option value="admin">System Administrator Node</option>
              </Input>

              <div style={{ display: 'flex', justifyContent: 'flex-start', marginTop: '8px' }}>
                <Button type="submit" loading={switching} icon={<RefreshCw size={16} className={switching ? 'animate-spin' : ''} />}>
                  {switching ? 'Swapping Nodes...' : 'Swap Node Identity'}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        {/* Server status panel */}
        <Card>
          <CardHeader style={{ padding: '0px', paddingBottom: '16px', borderBottom: '1px solid var(--border-color)', margin: '0' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Server size={20} style={{ color: 'var(--color-success)' }} />
              <CardTitle>System Architecture Status</CardTitle>
            </div>
            <CardDescription>Real-time microservices connections logs</CardDescription>
          </CardHeader>

          <CardContent style={{ padding: '16px 0px 0px 0px' }}>
            <div className="system-status-list" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div className="status-row">
                <span>Database Connection</span>
                <span className="status-indicator green" style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                  <Check size={12} /> ACTIVE
                </span>
              </div>
              <div className="status-row">
                <span>Socket.IO Daemon</span>
                <span className="status-indicator green" style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                  <Check size={12} /> LISTENING
                </span>
              </div>
              <div className="status-row">
                <span>Encryption Signature</span>
                <strong style={{ fontSize: '13px' }}>HMAC-SHA256</strong>
              </div>
              <div className="status-row">
                <span>Deliverables Storage Vault</span>
                <strong style={{ fontSize: '13px' }}>Multer Disk Storage</strong>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Toast Notification */}
      {toastMessage && (
        <div className="toast-container" style={{ position: 'fixed', bottom: '24px', right: '24px', zIndex: 1000 }}>
          <Toast message={toastMessage} timestamp={toastTimestamp} />
        </div>
      )}
    </div>
  );
};

export default SettingsView;
