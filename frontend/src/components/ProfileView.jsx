import React from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import { Award, Mail, ShieldAlert, Key, UserCheck } from 'lucide-react';

const ProfileView = () => {
  const { user } = useAuth();

  if (!user) return null;

  return (
    <div className="profile-container animate-fade-in">
      <div className="dashboard-header">
        <div>
          <h1>My Security Profile</h1>
          <p className="text-muted">Manage your cryptographic profile and platform standing</p>
        </div>
      </div>

      <div className="profile-grid">
        {/* Profile Details */}
        <div className="profile-card glass-panel">
          <div className="avatar-large">{user.username[0].toUpperCase()}</div>
          <h2>{user.username}</h2>
          <span className="role-tag-large">{user.role}</span>

          <div className="profile-meta-list">
            <div className="meta-item">
              <Mail size={16} />
              <span>{user.email}</span>
            </div>
            <div className="meta-item">
              <UserCheck size={16} />
              <span>Identity Verified</span>
            </div>
          </div>
        </div>

        {/* Reputation Info */}
        <div className="reputation-details-card glass-panel">
          <div className="panel-header">
            <Award className="text-gradient" size={24} />
            <h3>Reputation Standing</h3>
          </div>

          <div className="rep-score-hero">
            <h1 className="text-gradient">{user.reputation || 0}</h1>
            <span>Reputation Score (XP)</span>
          </div>

          <div className="rep-breakdown-info">
            <p>Your reputation score dictates your platform trust score. High trust standing gives client priority matching, low dispute rates, and allows you to participate as a peer juror for dispute resolution fees.</p>
            
            <div className="rep-rules-grid">
              <div className="rep-rule">
                <strong>+10 XP</strong>
                <span>Milestone Approved / Dispute Defended</span>
              </div>
              <div className="rep-rule">
                <strong>+15 XP</strong>
                <span>Consensus Juror vote in dispute resolution</span>
              </div>
              <div className="rep-rule">
                <strong>-15 XP</strong>
                <span>Losing a contract dispute</span>
              </div>
              <div className="rep-rule">
                <strong>-10 XP</strong>
                <span>Dissenting Juror vote (minority)</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ProfileView;
