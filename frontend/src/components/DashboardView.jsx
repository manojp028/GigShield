import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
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
  FolderOpen,
  FileText,
  Check,
  X,
  ChevronRight
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from './ui/Card.jsx';
import { Button } from './ui/Button.jsx';
import { Badge } from './ui/Badge.jsx';
import { EmptyState } from './ui/EmptyState.jsx';
import { Loader } from './ui/Loader.jsx';
import { Toast } from './ui/Toast.jsx';

const DashboardView = () => {
  const { user } = useAuth();
  const { notifications, clearNotifications } = useSocket();
  const navigate = useNavigate();
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [pendingContracts, setPendingContracts] = useState([]);
  const [activeContracts, setActiveContracts] = useState([]);
  const [contractActionLoading, setContractActionLoading] = useState(null);
  const [actionToast, setActionToast] = useState(null);
  const [jurorDisputes, setJurorDisputes] = useState([]);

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

    const fetchContracts = async () => {
      try {
        const res = await apiFetch('/contracts');
        const data = await res.json();
        if (res.ok) {
          const all = data.data || [];
          setPendingContracts(all.filter(c => ['PROPOSED', 'proposed'].includes(c.status)));
          setActiveContracts(all.filter(c => c.status?.toLowerCase() === 'active'));
        }
      } catch (err) {
        console.error('Failed to fetch contracts:', err);
      }
    };

    const fetchJurorDisputes = async () => {
      try {
        const res = await apiFetch('/disputes/juror/assigned');
        const data = await res.json();
        if (res.ok) {
          setJurorDisputes(data.data || []);
        }
      } catch (err) {
        console.error('Failed to fetch assigned juror disputes:', err);
      }
    };

    if (user) {
      fetchStats();
      if (user.role === 'freelancer') {
        fetchContracts();
      }
      if (user.role === 'juror') {
        fetchJurorDisputes();
      }
    }
  }, [user, notifications]);

  // Accept contract proposal
  const handleAcceptContract = async (contractId) => {
    try {
      setContractActionLoading(contractId);
      const res = await apiFetch(`/vaults/${contractId}/accept`, { method: 'PATCH' });
      const data = await res.json();
      if (res.ok) {
        setActionToast('Proposal accepted! Waiting for client to deposit escrow funds.');
        setPendingContracts(prev => prev.filter(c => c._id !== contractId));
        setTimeout(() => setActionToast(null), 5000);
      } else {
        setActionToast(data.error || 'Failed to accept proposal.');
        setTimeout(() => setActionToast(null), 5000);
      }
    } catch (err) {
      console.error(err);
      setActionToast('Network error while accepting proposal.');
      setTimeout(() => setActionToast(null), 5000);
    } finally {
      setContractActionLoading(null);
    }
  };

  // Reject contract proposal
  const handleRejectContract = async (contractId) => {
    if (!window.confirm('Are you sure you want to reject this proposal? This action cannot be undone.')) return;
    try {
      setContractActionLoading(contractId);
      const res = await apiFetch(`/vaults/${contractId}/reject`, { method: 'PATCH' });
      const data = await res.json();
      if (res.ok) {
        setActionToast('Proposal rejected.');
        setPendingContracts(prev => prev.filter(c => c._id !== contractId));
        setTimeout(() => setActionToast(null), 5000);
      } else {
        setActionToast(data.error || 'Failed to reject proposal.');
        setTimeout(() => setActionToast(null), 5000);
      }
    } catch (err) {
      console.error(err);
      setActionToast('Network error while rejecting proposal.');
      setTimeout(() => setActionToast(null), 5000);
    } finally {
      setContractActionLoading(null);
    }
  };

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

        {/* Pending Contracts — Accept/Reject directly from dashboard */}
        {pendingContracts.length > 0 && (
          <Card style={{ padding: '0px', marginBottom: '24px' }}>
            <CardHeader style={{ margin: '0', display: 'flex', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <CardTitle>Pending Contract Proposals ({pendingContracts.length})</CardTitle>
                <CardDescription>Contracts awaiting your acceptance or rejection</CardDescription>
              </div>
              <Button variant="outline" size="sm" onClick={() => navigate('/contracts')} icon={<ChevronRight size={14} />}>
                View All
              </Button>
            </CardHeader>
            <div style={{ padding: '0 24px 24px' }}>
              {pendingContracts.map(c => (
                <div key={c._id} className="animate-fade-in" style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  padding: '16px',
                  borderRadius: '10px',
                  border: '1px solid var(--border-color)',
                  backgroundColor: 'var(--bg-color)',
                  marginBottom: '8px',
                  gap: '12px',
                  flexWrap: 'wrap',
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flex: 1, minWidth: '200px' }}>
                    <div style={{
                      backgroundColor: 'rgba(37, 99, 235, 0.08)',
                      padding: '10px',
                      borderRadius: '10px',
                      display: 'flex'
                    }}>
                      <FileText size={18} style={{ color: 'var(--primary)' }} />
                    </div>
                    <div>
                      <h4 style={{ fontWeight: '600', fontSize: '14px', color: 'var(--text-primary)' }}>{c.title}</h4>
                      <p className="text-muted" style={{ fontSize: '12px' }}>
                        From: {c.client?.username || 'Client'} • ${c.totalAmount} • {c.milestones?.length || 0} milestone(s)
                      </p>
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <Button
                      size="sm"
                      onClick={() => handleAcceptContract(c._id)}
                      loading={contractActionLoading === c._id}
                      icon={<Check size={14} />}
                    >
                      Accept
                    </Button>
                    <Button
                      size="sm"
                      variant="danger"
                      onClick={() => handleRejectContract(c._id)}
                      loading={contractActionLoading === c._id}
                      icon={<X size={14} />}
                    >
                      Reject
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        )}

        {/* Active Contracts Quick List */}
        {activeContracts.length > 0 && (
          <Card style={{ padding: '0px', marginBottom: '24px' }}>
            <CardHeader style={{ margin: '0', display: 'flex', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <CardTitle>Active Contracts ({activeContracts.length})</CardTitle>
                <CardDescription>Contracts ready for deliverable submissions</CardDescription>
              </div>
              <Button variant="outline" size="sm" onClick={() => navigate('/vault')} icon={<ChevronRight size={14} />}>
                Go to Vault
              </Button>
            </CardHeader>
            <div style={{ padding: '0 24px 24px' }}>
              {activeContracts.slice(0, 5).map(c => (
                <div key={c._id} style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  padding: '12px 16px',
                  borderRadius: '8px',
                  border: '1px solid var(--border-color)',
                  backgroundColor: 'var(--bg-color)',
                  marginBottom: '6px',
                  cursor: 'pointer',
                }} onClick={() => navigate('/contracts')}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <FolderOpen size={16} style={{ color: 'var(--primary)' }} />
                    <span style={{ fontSize: '13px', fontWeight: '600' }}>{c.title}</span>
                  </div>
                  <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                    ${c.totalAmount} • {c.milestones?.filter(m => m.status === 'pending').length || 0} pending
                  </span>
                </div>
              ))}
            </div>
          </Card>
        )}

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

        {/* Toast for contract actions */}
        {actionToast && (
          <div className="toast-container" style={{ position: 'fixed', bottom: '24px', right: '24px', zIndex: 1000 }}>
            <Toast message={actionToast} timestamp={new Date()} />
          </div>
        )}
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

        {/* ACTIVE COURT ASSIGNMENTS PANEL */}
        <div style={{ marginBottom: '24px', marginTop: '24px' }}>
          <Card style={{ padding: '0px' }}>
            <CardHeader style={{ margin: '0', display: 'flex', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <CardTitle style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <ShieldAlert size={20} style={{ color: 'var(--color-warning)' }} />
                  Active Court Assignments
                </CardTitle>
                <CardDescription>Dispute claims assigned to your juror address for arbitration</CardDescription>
              </div>
              <Button variant="outline" size="sm" onClick={() => navigate('/disputes')}>
                Open Court Room
              </Button>
            </CardHeader>
            <div style={{ padding: '24px' }}>
              {jurorDisputes.length === 0 ? (
                <EmptyState
                  icon={ShieldAlert}
                  title="No Pending Court Assignments"
                  description="You have no active disputes requiring your verdict at this time."
                />
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                  {jurorDisputes.map((d) => (
                    <div 
                      key={d._id} 
                      style={{ 
                        display: 'flex', 
                        justifyContent: 'space-between', 
                        alignItems: 'center',
                        padding: '16px',
                        borderRadius: '12px',
                        border: '1px solid var(--border-color)',
                        backgroundColor: 'var(--bg-secondary)',
                        flexWrap: 'wrap',
                        gap: '12px'
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'flex-start', gap: '12px' }}>
                        <div style={{ 
                          width: '40px', 
                          height: '40px', 
                          borderRadius: '10px', 
                          backgroundColor: 'rgba(234, 179, 8, 0.1)', 
                          display: 'flex', 
                          alignItems: 'center', 
                          justifyContent: 'center',
                          flexShrink: 0 
                        }}>
                          <ShieldAlert size={20} style={{ color: 'var(--color-warning)' }} />
                        </div>
                        <div>
                          <h4 style={{ fontSize: '15px', fontWeight: '600', color: 'var(--text-primary)', marginBottom: '4px' }}>
                            {d.reason}
                          </h4>
                          <p style={{ fontSize: '13px', color: 'var(--text-secondary)', marginBottom: '6px' }}>
                            Contract: <strong>{d.contractId?.title || 'Unknown Contract'}</strong> | Filed by: <strong>{d.raisedBy?.username || 'Unknown'}</strong>
                          </p>
                          <p style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                            {d.description?.length > 100 ? d.description.substring(0, 100) + '...' : d.description}
                          </p>
                        </div>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                        <Badge status={d.status} />
                        <Button 
                          size="sm" 
                          onClick={() => navigate('/disputes')} 
                          iconRight={<ChevronRight size={14} />}
                        >
                          Review & Vote
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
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
