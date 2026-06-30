import React, { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import { useSocket } from '../context/SocketContext.jsx';
import { apiFetch } from '../utils/api.js';
import { 
  DollarSign, 
  Briefcase, 
  CheckCircle2, 
  ShieldAlert, 
  Award, 
  Percent, 
  Layers, 
  Clock, 
  TrendingUp 
} from 'lucide-react';

const DashboardView = () => {
  const { user } = useAuth();
  const { notifications, markAllAsRead, clearNotifications } = useSocket();
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const fetchStats = async () => {
      try {
        setLoading(true);
        const endpoint = user.role === 'admin' ? '/analytics/admin' : '/analytics/dashboard';
        const res = await apiFetch(endpoint);
        const data = await res.json();
        
        if (res.ok) {
          setStats(data.data);
        } else {
          setError(data.error || 'Failed to fetch dashboard data');
        }
      } catch (err) {
        setError('Failed to fetch dashboard data');
      } finally {
        setLoading(false);
      }
    };

    if (user) {
      fetchStats();
    }
  }, [user, notifications]); // Reload stats when notifications arrive (real-time updates!)

  if (loading) {
    return (
      <div className="dashboard-loading animate-fade-in">
        <div className="spinner"></div>
        <p>Analyzing vault metrics...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="dashboard-error animate-fade-in">
        <ShieldAlert size={48} className="text-red" />
        <h3>System Diagnostics Failure</h3>
        <p>{error}</p>
      </div>
    );
  }

  // --- CLIENT DASHBOARD ---
  if (user.role === 'client') {
    return (
      <div className="dashboard-container animate-fade-in">
        <div className="dashboard-header">
          <div>
            <h1>Client Security Vault</h1>
            <p className="text-muted">Protecting your milestone escrow releases</p>
          </div>
          <div className="reputation-badge glass-panel">
            <Award className="text-gradient" size={24} />
            <div>
              <span>Escrow Rep</span>
              <h4>{stats.reputation} XP</h4>
            </div>
          </div>
        </div>

        <div className="grid-4">
          <div className="stat-card glass-panel">
            <DollarSign className="card-icon violet" size={24} />
            <div>
              <span>Total Capital Released</span>
              <h2>${stats.totalSpent}</h2>
            </div>
          </div>
          <div className="stat-card glass-panel">
            <Briefcase className="card-icon teal" size={24} />
            <div>
              <span>Active Contracts</span>
              <h2>{stats.contractCounts.active}</h2>
            </div>
          </div>
          <div className="stat-card glass-panel">
            <CheckCircle2 className="card-icon purple" size={24} />
            <div>
              <span>Completed Contracts</span>
              <h2>{stats.contractCounts.completed}</h2>
            </div>
          </div>
          <div className="stat-card glass-panel">
            <ShieldAlert className="card-icon red" size={24} />
            <div>
              <span>Disputes Raised</span>
              <h2>{stats.disputesStats.total}</h2>
            </div>
          </div>
        </div>

        <div className="grid-2">
          {/* Recent Live System Alerts */}
          <div className="dashboard-panel glass-panel">
            <div className="panel-header">
              <h3>Live Security Logs</h3>
              <button onClick={clearNotifications} className="btn-text">Flush Log</button>
            </div>
            <div className="alerts-list">
              {notifications.length === 0 ? (
                <div className="empty-state">
                  <p>All nodes operational. No warnings logged.</p>
                </div>
              ) : (
                notifications.map((n) => (
                  <div key={n.id} className="alert-item">
                    <span className="alert-dot"></span>
                    <div className="alert-content">
                      <p>{n.message}</p>
                      <span>{new Date(n.timestamp).toLocaleTimeString()}</span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Spend Analytics Summary */}
          <div className="dashboard-panel glass-panel">
            <div className="panel-header">
              <h3>Dispute Resolution Statistics</h3>
            </div>
            <div className="disputes-pie">
              <div className="pie-row">
                <span>Disputes Won</span>
                <span className="badge badge-active">{stats.disputesStats.won}</span>
              </div>
              <div className="pie-row">
                <span>Disputes Lost</span>
                <span className="badge badge-rejected">{stats.disputesStats.lost}</span>
              </div>
              <div className="pie-row">
                <span>Under Voting</span>
                <span className="badge badge-pending">{stats.disputesStats.active}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // --- FREELANCER DASHBOARD ---
  if (user.role === 'freelancer') {
    return (
      <div className="dashboard-container animate-fade-in">
        <div className="dashboard-header">
          <div>
            <h1>Freelancer Ledger</h1>
            <p className="text-muted">Secure deposit validation and vault status</p>
          </div>
          <div className="reputation-badge glass-panel">
            <Award className="text-gradient-secondary" size={24} />
            <div>
              <span>Freelancer Score</span>
              <h4>{stats.reputation} XP</h4>
            </div>
          </div>
        </div>

        <div className="grid-4">
          <div className="stat-card glass-panel">
            <DollarSign className="card-icon teal" size={24} />
            <div>
              <span>Validated Earnings</span>
              <h2>${stats.totalEarned}</h2>
            </div>
          </div>
          <div className="stat-card glass-panel">
            <Briefcase className="card-icon violet" size={24} />
            <div>
              <span>Pending Proposals</span>
              <h2>{stats.contractCounts.proposed}</h2>
            </div>
          </div>
          <div className="stat-card glass-panel">
            <CheckCircle2 className="card-icon purple" size={24} />
            <div>
              <span>Active Contracts</span>
              <h2>{stats.contractCounts.active}</h2>
            </div>
          </div>
          <div className="stat-card glass-panel">
            <ShieldAlert className="card-icon red" size={24} />
            <div>
              <span>Dispute Win Rate</span>
              <h2>
                {stats.disputesStats.total > 0
                  ? Math.round((stats.disputesStats.won / stats.disputesStats.total) * 100)
                  : 100}%
              </h2>
            </div>
          </div>
        </div>

        <div className="grid-2">
          {/* Notifications feed */}
          <div className="dashboard-panel glass-panel">
            <div className="panel-header">
              <h3>Vault Live Activity</h3>
              <button onClick={clearNotifications} className="btn-text">Flush Log</button>
            </div>
            <div className="alerts-list">
              {notifications.length === 0 ? (
                <div className="empty-state">
                  <p>All nodes operational. No incoming milestones pending.</p>
                </div>
              ) : (
                notifications.map((n) => (
                  <div key={n.id} className="alert-item">
                    <span className="alert-dot alert-dot-freelancer"></span>
                    <div className="alert-content">
                      <p>{n.message}</p>
                      <span>{new Date(n.timestamp).toLocaleTimeString()}</span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Freelancer Dispute Stats */}
          <div className="dashboard-panel glass-panel">
            <div className="panel-header">
              <h3>Dispute Resolution Tracker</h3>
            </div>
            <div className="disputes-pie">
              <div className="pie-row">
                <span>Contracts Completed</span>
                <span className="badge badge-active">{stats.contractCounts.completed}</span>
              </div>
              <div className="pie-row">
                <span>Disputes Successfully Defended</span>
                <span className="badge badge-active">{stats.disputesStats.won}</span>
              </div>
              <div className="pie-row">
                <span>Disputes Lost</span>
                <span className="badge badge-rejected">{stats.disputesStats.lost}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // --- JUROR DASHBOARD ---
  if (user.role === 'juror') {
    return (
      <div className="dashboard-container animate-fade-in">
        <div className="dashboard-header">
          <div>
            <h1>Juror Arbitration Deck</h1>
            <p className="text-muted">Impartial decentralized dispute resolution console</p>
          </div>
          <div className="reputation-badge glass-panel">
            <Award className="text-gradient" size={24} />
            <div>
              <span>Juror Credibility</span>
              <h4>{stats.credibilityScore}%</h4>
            </div>
          </div>
        </div>

        <div className="grid-4">
          <div className="stat-card glass-panel">
            <Percent className="card-icon violet" size={24} />
            <div>
              <span>Credibility Score</span>
              <h2>{stats.credibilityScore}%</h2>
            </div>
          </div>
          <div className="stat-card glass-panel">
            <Layers className="card-icon teal" size={24} />
            <div>
              <span>Disputes Resolved</span>
              <h2>{stats.disputesResolved}</h2>
            </div>
          </div>
          <div className="stat-card glass-panel">
            <CheckCircle2 className="card-icon purple" size={24} />
            <div>
              <span>Correct Decisions</span>
              <h2>{stats.correctVotes}</h2>
            </div>
          </div>
          <div className="stat-card glass-panel">
            <ShieldAlert className="card-icon amber" size={24} />
            <div>
              <span>Assigned Ballots</span>
              <h2>{stats.activeAssignmentsCount}</h2>
            </div>
          </div>
        </div>

        <div className="grid-2">
          {/* Active Juror Alerts */}
          <div className="dashboard-panel glass-panel">
            <div className="panel-header">
              <h3>Live Arbitration Alerts</h3>
            </div>
            <div className="alerts-list">
              {notifications.filter(n => n.type === 'juror_assigned').length === 0 ? (
                <div className="empty-state">
                  <p>No new disputes require your signature at this time.</p>
                </div>
              ) : (
                notifications.filter(n => n.type === 'juror_assigned').map((n) => (
                  <div key={n.id} className="alert-item alert-active-jury">
                    <span className="alert-dot alert-dot-juror"></span>
                    <div className="alert-content">
                      <p>{n.message}</p>
                      <span>{new Date(n.timestamp).toLocaleTimeString()}</span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="dashboard-panel glass-panel">
            <div className="panel-header">
              <h3>Decentralized Peer Jury Protocol</h3>
            </div>
            <div className="juror-rules">
              <p>Your voting integrity directly impacts your reputation and eligibility for future disputes.</p>
              <ul>
                <li>Review submitted work files and notes objectively.</li>
                <li>Compare delivery against contract milestones.</li>
                <li>Vote honestly in favor of client or freelancer.</li>
                <li>Voting with the majority rewards <strong>+15 Reputation XP</strong>.</li>
                <li>Voting with the minority penalizes <strong>-10 Reputation XP</strong>.</li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // --- ADMIN DASHBOARD ---
  if (user.role === 'admin') {
    return (
      <div className="dashboard-container animate-fade-in">
        <div className="dashboard-header">
          <div>
            <h1>GigShield Command Center</h1>
            <p className="text-muted">Global system operations and transacted volume ledger</p>
          </div>
        </div>

        <div className="grid-4">
          <div className="stat-card glass-panel">
            <DollarSign className="card-icon violet" size={24} />
            <div>
              <span>Transacted Volume</span>
              <h2>${stats.totalVolume}</h2>
            </div>
          </div>
          <div className="stat-card glass-panel">
            <TrendingUp className="card-icon teal" size={24} />
            <div>
              <span>Avg Contract Size</span>
              <h2>${stats.averageContractValue}</h2>
            </div>
          </div>
          <div className="stat-card glass-panel">
            <Briefcase className="card-icon purple" size={24} />
            <div>
              <span>Active Disputes</span>
              <h2>{stats.disputes.active}</h2>
            </div>
          </div>
          <div className="stat-card glass-panel">
            <Award className="card-icon amber" size={24} />
            <div>
              <span>Resolved Disputes</span>
              <h2>{stats.disputes.resolved}</h2>
            </div>
          </div>
        </div>

        <div className="grid-2">
          {/* User breakdown panel */}
          <div className="dashboard-panel glass-panel">
            <div className="panel-header">
              <h3>Network Demographic Breakdown</h3>
            </div>
            <div className="disputes-pie">
              <div className="pie-row">
                <span>Clients</span>
                <span className="badge badge-active">{stats.users.client}</span>
              </div>
              <div className="pie-row">
                <span>Freelancers</span>
                <span className="badge badge-active">{stats.users.freelancer}</span>
              </div>
              <div className="pie-row">
                <span>Jury Panelists</span>
                <span className="badge badge-pending">{stats.users.juror}</span>
              </div>
              <div className="pie-row">
                <span>Administrators</span>
                <span className="badge badge-completed">{stats.users.admin}</span>
              </div>
            </div>
          </div>

          {/* Global System Stats */}
          <div className="dashboard-panel glass-panel">
            <div className="panel-header">
              <h3>Contracts Global Ledger</h3>
            </div>
            <div className="disputes-pie">
              <div className="pie-row">
                <span>Active Contracts</span>
                <span className="badge badge-active">{stats.contracts.active}</span>
              </div>
              <div className="pie-row">
                <span>Completed Contracts</span>
                <span className="badge badge-completed">{stats.contracts.completed}</span>
              </div>
              <div className="pie-row">
                <span>Cancelled Contracts</span>
                <span className="badge badge-rejected">{stats.contracts.cancelled}</span>
              </div>
              <div className="pie-row">
                <span>Disputed Contracts</span>
                <span className="badge badge-rejected">{stats.contracts.disputed}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return null;
};

export default DashboardView;
