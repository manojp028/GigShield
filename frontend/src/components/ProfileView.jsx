import React from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import { Award, Mail, UserCheck, Shield, ChevronRight } from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from './ui/Card.jsx';
import { Badge } from './ui/Badge.jsx';

const ProfileView = () => {
  const { user } = useAuth();

  if (!user) return null;

  return (
    <div className="profile-container animate-fade-in">
      <div style={{ marginBottom: '24px' }}>
        <h1 style={{ fontSize: '32px', fontWeight: '700', letterSpacing: '-0.03em', color: 'var(--text-primary)' }}>
          My Auditing Profile
        </h1>
        <p className="text-muted">Manage your cryptographic profile and platform standing</p>
      </div>

      <div className="profile-grid">
        {/* Profile Details */}
        <Card style={{ padding: '32px 24px', alignItems: 'center', textAlign: 'center' }}>
          <div className="avatar-large">{user.username[0].toUpperCase()}</div>
          <h2 style={{ fontSize: '20px', fontWeight: '700', color: 'var(--text-primary)' }}>{user.username}</h2>
          <span className="role-tag-large">{user.role}</span>

          <div className="profile-meta-list" style={{ width: '100%' }}>
            <div className="meta-item" style={{ display: 'flex', alignItems: 'center', gap: '10px', justifyContent: 'center', fontSize: '13px' }}>
              <Mail size={16} />
              <span>{user.email}</span>
            </div>
            <div className="meta-item" style={{ display: 'flex', alignItems: 'center', gap: '10px', justifyContent: 'center', fontSize: '13px', color: 'var(--color-success)', marginTop: '8px' }}>
              <UserCheck size={16} />
              <span>Ident-Verified Node</span>
            </div>
          </div>
        </Card>

        {/* Reputation Info */}
        <Card style={{ flex: 1 }}>
          <CardHeader style={{ padding: '0px', paddingBottom: '16px', borderBottom: '1px solid var(--border-color)', margin: '0' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Award size={20} style={{ color: 'var(--primary)' }} />
              <CardTitle>Reputation Standing Ledger</CardTitle>
            </div>
            <CardDescription>Cryptographic trust points calculations</CardDescription>
          </CardHeader>
          
          <CardContent style={{ padding: '24px 0px 0px 0px' }}>
            <div className="rep-score-hero" style={{ margin: '0px 0px 24px 0px' }}>
              <h1>{user.reputation || 0}</h1>
              <span>Reputation Score (XP)</span>
            </div>

            <div className="rep-breakdown-info">
              <p>Your reputation score dictates your platform trust score. High trust standing gives client priority matching, low dispute rates, and allows you to participate as a peer juror for dispute resolution fees.</p>
              
              <div className="rep-rules-grid">
                <div className="rep-rule" style={{ borderLeft: '3px solid var(--color-success)' }}>
                  <strong style={{ color: 'var(--color-success)' }}>+10 XP</strong>
                  <span>Milestone Approved / Dispute Defended</span>
                </div>
                <div className="rep-rule" style={{ borderLeft: '3px solid var(--primary)' }}>
                  <strong style={{ color: 'var(--primary)' }}>+15 XP</strong>
                  <span>Consensus Juror vote in dispute resolution</span>
                </div>
                <div className="rep-rule" style={{ borderLeft: '3px solid var(--color-danger)' }}>
                  <strong style={{ color: 'var(--color-danger)' }}>-15 XP</strong>
                  <span>Losing a contract dispute</span>
                </div>
                <div className="rep-rule" style={{ borderLeft: '3px solid var(--color-warning)' }}>
                  <strong style={{ color: 'var(--color-warning)' }}>-10 XP</strong>
                  <span>Dissenting Juror vote (minority)</span>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default ProfileView;
