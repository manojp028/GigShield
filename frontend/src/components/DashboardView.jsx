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
  Bell, 
  TrendingUp, 
  Users, 
  Activity, 
  History,
  FolderOpen
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from './ui/Card.jsx';
import { Button } from './ui/Button.jsx';
import { Badge } from './ui/Badge.jsx';
import { EmptyState } from './ui/EmptyState.jsx';
import { Loader } from './ui/Loader.jsx';

const DashboardView = () => {
  const { user } = useAuth();
  const { notifications, clearNotifications } = useSocket();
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
      } catch {
        setError('Failed to fetch dashboard data');
      } finally {
        setLoading(false);
      }
    };

    if (user) {
      fetchStats();
    }
  }, [user, notifications]); // Reload stats when notifications arrive

  if (loading) {
    return <Loader message="Analyzing secure ledger vault records..." />;
  }

  if (error) {
    return (
      <EmptyState
        icon={ShieldAlert}
        title="Ledger Diagnostics Failure"
        description={error}
      />
    );
  }

  // --- CLIENT DASHBOARD ---
  if (user.role === 'client') {
    return (
      <div className="dashboard-container animate-fade-in">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
          <div>
            <h1 style={{ fontSize: '32px', fontWeight: '700', letterSpacing: '-0.03em', color: 'var(--text-primary)' }}>
              Client Workspace
            </h1>
            <p className="text-muted">Manage your decentralized milestone escrow accounts</p>
          </div>
          <div className="reputation-score-badge">
            <Award size={18} style={{ color: 'var(--primary)' }} />
            <span>Escrow Rep: <strong>{stats.reputation} XP</strong></span>
          </div>
        </div>

        <div className="grid-4">
          <Card hoverLift>
            <CardContent>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="stats-label">Capital Transacted</span>
                <DollarSign size={20} style={{ color: 'var(--primary)' }} />
              </div>
              <h2 className="stats-number">${stats.totalSpent}</h2>
              <p className="text-muted" style={{ fontSize: '12px' }}>Total funds processed</p>
            </CardContent>
          </Card>

          <Card hoverLift>
            <CardContent>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="stats-label">Active Vaults</span>
                <Briefcase size={20} style={{ color: 'var(--color-info)' }} />
              </div>
              <h2 className="stats-number">{stats.contractCounts.active}</h2>
              <p className="text-muted" style={{ fontSize: '12px' }}>In progress escrows</p>
            </CardContent>
          </Card>

          <Card hoverLift>
            <CardContent>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="stats-label">Completed Escrows</span>
                <CheckCircle2 size={20} style={{ color: 'var(--color-success)' }} />
              </div>
              <h2 className="stats-number">{stats.contractCounts.completed}</h2>
              <p className="text-muted" style={{ fontSize: '12px' }}>Successfully finalized</p>
            </CardContent>
          </Card>

          <Card hoverLift>
            <CardContent>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="stats-label">Disputes Raised</span>
                <ShieldAlert size={20} style={{ color: 'var(--color-danger)' }} />
              </div>
              <h2 className="stats-number">{stats.disputesStats.total}</h2>
              <p className="text-muted" style={{ fontSize: '12px' }}>Requires arbitration</p>
            </CardContent>
          </Card>
        </div>

        <div className="grid-2">
          {/* Live activity log */}
          <Card style={{ padding: '0px' }}>
            <CardHeader style={{ margin: '0', display: 'flex', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <CardTitle>Vault Event Stream</CardTitle>
                <CardDescription>Real-time node messages</CardDescription>
              </div>
              <Button variant="outline" size="sm" onClick={clearNotifications} icon={<History size={14} />}>
                Clear Events
              </Button>
            </CardHeader>
            <div style={{ padding: '24px' }} className="alerts-list">
              {notifications.length === 0 ? (
                <EmptyState
                  icon={Bell}
                  title="No incoming alerts"
                  description="All nodes are fully synchronized. No warning logs."
                />
              ) : (
                notifications.map((n) => (
                  <div key={n.id} className="alert-item animate-fade-in">
                    <span className="alert-dot"></span>
                    <div className="alert-content">
                      <p>{n.message}</p>
                      <span>{new Date(n.timestamp).toLocaleTimeString()}</span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </Card>

          {/* Dispute breakdown */}
          <Card>
            <CardHeader style={{ padding: '0px', paddingBottom: '16px', borderBottom: '1px solid var(--border-color)', margin: '0' }}>
              <CardTitle>Resolution Tracker</CardTitle>
              <CardDescription>Arbitration historical results</CardDescription>
            </CardHeader>
            <CardContent style={{ padding: '12px 0px' }}>
              <div className="disputes-pie">
                <div className="pie-row">
                  <span>Disputes Defended (Won)</span>
                  <Badge status="completed">{stats.disputesStats.won}</Badge>
                </div>
                <div className="pie-row">
                  <span>Disputes Lost</span>
                  <Badge status="rejected">{stats.disputesStats.lost}</Badge>
                </div>
                <div className="pie-row">
                  <span>Currently Under Audit (Active)</span>
                  <Badge status="submitted">{stats.disputesStats.active}</Badge>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  // --- FREELANCER DASHBOARD ---
  if (user.role === 'freelancer') {
    return (
      <div className="dashboard-container animate-fade-in">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
          <div>
            <h1 style={{ fontSize: '32px', fontWeight: '700', letterSpacing: '-0.03em', color: 'var(--text-primary)' }}>
              Freelancer Ledger
            </h1>
            <p className="text-muted">Track completed milestones, submission history, and reputation scores</p>
          </div>
          <div className="reputation-score-badge">
            <Award size={18} style={{ color: 'var(--color-success)' }} />
            <span>Reputation Score: <strong>{stats.reputation} XP</strong></span>
          </div>
        </div>

        <div className="grid-4">
          <Card hoverLift>
            <CardContent>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="stats-label">Validated Earnings</span>
                <DollarSign size={20} style={{ color: 'var(--color-success)' }} />
              </div>
              <h2 className="stats-number">${stats.totalEarned}</h2>
              <p className="text-muted" style={{ fontSize: '12px' }}>Released into wallet</p>
            </CardContent>
          </Card>

          <Card hoverLift>
            <CardContent>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="stats-label">Pending Proposals</span>
                <Briefcase size={20} style={{ color: 'var(--color-warning)' }} />
              </div>
              <h2 className="stats-number">{stats.contractCounts.proposed}</h2>
              <p className="text-muted" style={{ fontSize: '12px' }}>Awaiting signature</p>
            </CardContent>
          </Card>

          <Card hoverLift>
            <CardContent>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="stats-label">Active Contracts</span>
                <FolderOpen size={20} style={{ color: 'var(--primary)' }} />
              </div>
              <h2 className="stats-number">{stats.contractCounts.active}</h2>
              <p className="text-muted" style={{ fontSize: '12px' }}>Milestones in progress</p>
            </CardContent>
          </Card>

          <Card hoverLift>
            <CardContent>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="stats-label">Dispute Win Rate</span>
                <ShieldAlert size={20} style={{ color: 'var(--color-danger)' }} />
              </div>
              <h2 className="stats-number">
                {stats.disputesStats.total > 0
                  ? `${Math.round((stats.disputesStats.won / stats.disputesStats.total) * 100)}%`
                  : '100%'}
              </h2>
              <p className="text-muted" style={{ fontSize: '12px' }}>From resolved disputes</p>
            </CardContent>
          </Card>
        </div>

        <div className="grid-2">
          {/* Notifications feed */}
          <Card style={{ padding: '0px' }}>
            <CardHeader style={{ margin: '0', display: 'flex', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <CardTitle>Security Notifications</CardTitle>
                <CardDescription>Escrow event details</CardDescription>
              </div>
              <Button variant="outline" size="sm" onClick={clearNotifications} icon={<History size={14} />}>
                Clear logs
              </Button>
            </CardHeader>
            <div style={{ padding: '24px' }} className="alerts-list">
              {notifications.length === 0 ? (
                <EmptyState
                  icon={Bell}
                  title="No new alerts"
                  description="All milestone nodes are synchronized."
                />
              ) : (
                notifications.map((n) => (
                  <div key={n.id} className="alert-item animate-fade-in">
                    <span className="alert-dot alert-dot-freelancer"></span>
                    <div className="alert-content">
                      <p>{n.message}</p>
                      <span>{new Date(n.timestamp).toLocaleTimeString()}</span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </Card>

          {/* Dispute breakdown */}
          <Card>
            <CardHeader style={{ padding: '0px', paddingBottom: '16px', borderBottom: '1px solid var(--border-color)', margin: '0' }}>
              <CardTitle>Disputes Standing</CardTitle>
              <CardDescription>Peer jury review metrics</CardDescription>
            </CardHeader>
            <CardContent style={{ padding: '12px 0px' }}>
              <div className="disputes-pie">
                <div className="pie-row">
                  <span>Disputes Won (Released)</span>
                  <Badge status="completed">{stats.disputesStats.won}</Badge>
                </div>
                <div className="pie-row">
                  <span>Disputes Lost (Refunded)</span>
                  <Badge status="rejected">{stats.disputesStats.lost}</Badge>
                </div>
                <div className="pie-row">
                  <span>Disputes Pending Vote</span>
                  <Badge status="submitted">{stats.disputesStats.active}</Badge>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  // --- JUROR DASHBOARD ---
  if (user.role === 'juror') {
    return (
      <div className="dashboard-container animate-fade-in">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
          <div>
            <h1 style={{ fontSize: '32px', fontWeight: '700', letterSpacing: '-0.03em', color: 'var(--text-primary)' }}>
              Juror Ballot Court
            </h1>
            <p className="text-muted">Vote on milestone disputes based on cryptographically mapped evidence</p>
          </div>
          <div className="reputation-score-badge">
            <Award size={18} style={{ color: 'var(--color-warning)' }} />
            <span>Juror Rep: <strong>{stats.reputation} XP</strong></span>
          </div>
        </div>

        <div className="grid-3">
          <Card hoverLift>
            <CardContent>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="stats-label">Credibility Standing</span>
                <TrendingUp size={20} style={{ color: 'var(--color-success)' }} />
              </div>
              <h2 className="stats-number">{stats.credibilityScore}%</h2>
              <p className="text-muted" style={{ fontSize: '12px' }}>Aligned with consensus decisions</p>
            </CardContent>
          </Card>

          <Card hoverLift>
            <CardContent>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="stats-label">Arbitrated Ballots</span>
                <CheckCircle2 size={20} style={{ color: 'var(--primary)' }} />
              </div>
              <h2 className="stats-number">{stats.disputesResolved}</h2>
              <p className="text-muted" style={{ fontSize: '12px' }}>Total closed votes</p>
            </CardContent>
          </Card>

          <Card hoverLift>
            <CardContent>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="stats-label">Active Assignments</span>
                <ShieldAlert size={20} style={{ color: 'var(--color-warning)' }} />
              </div>
              <h2 className="stats-number">{stats.activeAssignmentsCount}</h2>
              <p className="text-muted" style={{ fontSize: '12px' }}>Pending ballot inputs</p>
            </CardContent>
          </Card>
        </div>

        <div className="grid-2">
          {/* Notifications feed */}
          <Card style={{ padding: '0px' }}>
            <CardHeader style={{ margin: '0', display: 'flex', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <CardTitle>Court Activity Log</CardTitle>
                <CardDescription>Recent court assignments</CardDescription>
              </div>
              <Button variant="outline" size="sm" onClick={clearNotifications} icon={<History size={14} />}>
                Clear
              </Button>
            </CardHeader>
            <div style={{ padding: '24px' }} className="alerts-list">
              {notifications.length === 0 ? (
                <EmptyState
                  icon={Bell}
                  title="No new summons"
                  description="You are not summoned for any pending disputes."
                />
              ) : (
                notifications.map((n) => (
                  <div key={n.id} className="alert-item animate-fade-in">
                    <span className="alert-dot" style={{ backgroundColor: 'var(--color-warning)' }}></span>
                    <div className="alert-content">
                      <p>{n.message}</p>
                      <span>{new Date(n.timestamp).toLocaleTimeString()}</span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </Card>

          {/* Guidelines */}
          <Card>
            <CardHeader style={{ padding: '0px', paddingBottom: '16px', borderBottom: '1px solid var(--border-color)', margin: '0' }}>
              <CardTitle>Arbitration Guidelines</CardTitle>
              <CardDescription>Best practices for decentralized peer jurors</CardDescription>
            </CardHeader>
            <CardContent style={{ padding: '16px 0px', fontSize: '14px', lineHeight: '1.6', color: 'var(--text-secondary)' }}>
              <ul style={{ paddingLeft: '20px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <li>Inspect all uploaded version logs in the milestone history before voting.</li>
                <li>Evaluate evidence against the initial Contract Scope of Work specifications.</li>
                <li>Write clear reasoning comments—they are stored cryptographically for transparency.</li>
                <li>Consensus votes award +15 XP. Dissenting votes deduct -10 XP from reputation standings.</li>
              </ul>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  // --- ADMIN DASHBOARD ---
  if (user.role === 'admin') {
    return (
      <div className="dashboard-container animate-fade-in">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
          <div>
            <h1 style={{ fontSize: '32px', fontWeight: '700', letterSpacing: '-0.03em', color: 'var(--text-primary)' }}>
              Network Control Console
            </h1>
            <p className="text-muted">Global analytics metrics for GigShield systems</p>
          </div>
          <div className="reputation-score-badge" style={{ borderColor: 'var(--color-success)' }}>
            <Activity size={18} style={{ color: 'var(--color-success)' }} />
            <span>Network Health: <strong>100% OPERATIONAL</strong></span>
          </div>
        </div>

        <div className="grid-4">
          <Card hoverLift>
            <CardContent>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="stats-label">Network Capital Flow</span>
                <DollarSign size={20} style={{ color: 'var(--primary)' }} />
              </div>
              <h2 className="stats-number">${stats.totalVolume}</h2>
              <p className="text-muted" style={{ fontSize: '12px' }}>Accumulated budget volume</p>
            </CardContent>
          </Card>

          <Card hoverLift>
            <CardContent>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="stats-label">Registered Node IDs</span>
                <Users size={20} style={{ color: 'var(--color-info)' }} />
              </div>
              <h2 className="stats-number">
                {stats.users.client + stats.users.freelancer + stats.users.juror + stats.users.admin}
              </h2>
              <p className="text-muted" style={{ fontSize: '12px' }}>Active identities in DB</p>
            </CardContent>
          </Card>

          <Card hoverLift>
            <CardContent>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="stats-label">Active Dispute Claims</span>
                <ShieldAlert size={20} style={{ color: 'var(--color-danger)' }} />
              </div>
              <h2 className="stats-number">{stats.disputes.active}</h2>
              <p className="text-muted" style={{ fontSize: '12px' }}>In progress trials</p>
            </CardContent>
          </Card>

          <Card hoverLift>
            <CardContent>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="stats-label">Resolved Disputes</span>
                <CheckCircle2 size={20} style={{ color: 'var(--color-success)' }} />
              </div>
              <h2 className="stats-number">{stats.disputes.resolved}</h2>
              <p className="text-muted" style={{ fontSize: '12px' }}>Verdict decisions finalized</p>
            </CardContent>
          </Card>
        </div>

        <div className="grid-2">
          {/* Live system logs */}
          <Card style={{ padding: '0px' }}>
            <CardHeader style={{ margin: '0', display: 'flex', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <CardTitle>System Activity Logs</CardTitle>
                <CardDescription>Global daemon notifications</CardDescription>
              </div>
              <Button variant="outline" size="sm" onClick={clearNotifications} icon={<History size={14} />}>
                Clear
              </Button>
            </CardHeader>
            <div style={{ padding: '24px' }} className="alerts-list">
              {notifications.length === 0 ? (
                <EmptyState
                  icon={Bell}
                  title="No warnings logged"
                  description="All server processes and network connections normal."
                />
              ) : (
                notifications.map((n) => (
                  <div key={n.id} className="alert-item animate-fade-in">
                    <span className="alert-dot" style={{ backgroundColor: 'var(--primary)' }}></span>
                    <div className="alert-content">
                      <p>{n.message}</p>
                      <span>{new Date(n.timestamp).toLocaleTimeString()}</span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </Card>

          {/* User registration breakdown */}
          <Card>
            <CardHeader style={{ padding: '0px', paddingBottom: '16px', borderBottom: '1px solid var(--border-color)', margin: '0' }}>
              <CardTitle>Identity Nodes Census</CardTitle>
              <CardDescription>User role distributions</CardDescription>
            </CardHeader>
            <CardContent style={{ padding: '12px 0px' }}>
              <div className="disputes-pie">
                <div className="pie-row">
                  <span>Client Nodes</span>
                  <strong>{stats.users.client}</strong>
                </div>
                <div className="pie-row">
                  <span>Freelancer Nodes</span>
                  <strong>{stats.users.freelancer}</strong>
                </div>
                <div className="pie-row">
                  <span>Decentralized Arbiters (Jurors)</span>
                  <strong>{stats.users.juror}</strong>
                </div>
                <div className="pie-row">
                  <span>Administrators</span>
                  <strong>{stats.users.admin}</strong>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  return null;
};

export default DashboardView;
