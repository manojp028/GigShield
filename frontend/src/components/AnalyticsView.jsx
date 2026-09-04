import React, { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import { apiFetch } from '../utils/api.js';
import { 
  DollarSign, 
  Activity, 
  TrendingUp, 
  Calendar, 
  Layers 
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from './ui/Card.jsx';
import { EmptyState } from './ui/EmptyState.jsx';
import { Loader } from './ui/Loader.jsx';

const AnalyticsView = () => {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const fetchAnalytics = async () => {
      try {
        setLoading(true);
        const endpoint = user.role === 'admin' ? '/analytics/admin' : '/analytics/dashboard';
        const res = await apiFetch(endpoint);
        const json = await res.json();
        if (res.ok) {
          setData(json.data);
        } else {
          setError(json.error || 'Failed to load analytics engine');
        }
      } catch {
        setError('Connection to analytics service failed');
      } finally {
        setLoading(false);
      }
    };

    fetchAnalytics();
  }, [user]);

  if (loading) {
    return <Loader message="Compiling performance analytics aggregates..." />;
  }

  if (error) {
    return (
      <EmptyState
        icon={Activity}
        title="Analytics Load Interrupted"
        description={error}
      />
    );
  }

  // Helper to draw standard SVG bar charts
  const renderSVGChart = (trendData) => {
    if (!trendData || trendData.length === 0) {
      return (
        <div className="empty-chart">
          <p>No transacted volume logged over past cycles.</p>
        </div>
      );
    }

    const maxVal = Math.max(...trendData.map(d => d.amount), 100);
    const height = 180;
    const width = 500;
    const padding = 30;
    const chartHeight = height - padding * 2;
    const barWidth = (width - padding * 2) / trendData.length - 10;

    return (
      <div className="chart-wrapper">
        <svg viewBox={`0 0 ${width} ${height}`} width="100%" height="100%">
          {/* Y Axis reference lines */}
          <line x1={padding} y1={padding} x2={width - padding} y2={padding} stroke="var(--border-color)" opacity="0.6" strokeWidth={1} />
          <line x1={padding} y1={padding + chartHeight/2} x2={width - padding} y2={padding + chartHeight/2} stroke="var(--border-color)" opacity="0.6" strokeWidth={1} />
          <line x1={padding} y1={height - padding} x2={width - padding} y2={height - padding} stroke="var(--text-secondary)" opacity="0.3" strokeWidth={1.5} />

          {trendData.map((d, idx) => {
            const barHeight = (d.amount / maxVal) * chartHeight;
            const x = padding + idx * (barWidth + 10) + 5;
            const y = height - padding - barHeight;

            return (
              <g key={idx}>
                {/* Glowing bar */}
                <rect
                  x={x}
                  y={y}
                  width={barWidth}
                  height={barHeight}
                  rx={6}
                  fill="url(#barGradient)"
                  className="chart-bar"
                >
                  <title>{d.month}: ${d.amount}</title>
                </rect>
                {/* X labels */}
                <text
                  x={x + barWidth / 2}
                  y={height - 10}
                  fill="var(--text-secondary)"
                  fontSize={10}
                  textAnchor="middle"
                  fontWeight="500"
                >
                  {d.month.split('-')[1]}/{d.month.split('-')[0].substring(2)}
                </text>
                {/* Value above bar */}
                {d.amount > 0 && (
                  <text
                    x={x + barWidth / 2}
                    y={y - 6}
                    fill="var(--text-primary)"
                    fontSize={10}
                    fontWeight="600"
                    textAnchor="middle"
                  >
                    ${d.amount}
                  </text>
                )}
              </g>
            );
          })}

          <defs>
            <linearGradient id="barGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--primary)" />
              <stop offset="100%" stopColor="rgba(37, 99, 235, 0.4)" />
            </linearGradient>
          </defs>
        </svg>
      </div>
    );
  };

  const isClient = user.role === 'client';
  const isFreelancer = user.role === 'freelancer';
  const isAdmin = user.role === 'admin';
  const isJuror = user.role === 'juror';

  return (
    <div className="analytics-view-container animate-fade-in">
      <div style={{ marginBottom: '24px' }}>
        <h1 style={{ fontSize: '32px', fontWeight: '700', letterSpacing: '-0.03em', color: 'var(--text-primary)' }}>
          Reputation & Performance Engine
        </h1>
        <p className="text-muted">Dynamic aggregates computed for active vaults and arbitration nodes</p>
      </div>

      <div className="grid-3">
        {/* Metric 1 */}
        <Card hoverLift>
          <CardContent>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span className="stats-label">
                {isClient && 'Total Capital Escrowed'}
                {isFreelancer && 'Total Validated Earnings'}
                {isAdmin && 'Total Network Cash Flow'}
                {isJuror && 'Platform Escrow Pools'}
              </span>
              <DollarSign size={20} style={{ color: 'var(--primary)' }} />
            </div>
            <h2 className="stats-number">
              ${isClient && data.totalSpent}
              {isFreelancer && data.totalEarned}
              {isAdmin && data.totalVolume}
              {isJuror && (data.totalVolume || 0)}
            </h2>
            <p className="text-muted" style={{ fontSize: '12px' }}>Accumulated ledger sum</p>
          </CardContent>
        </Card>

        {/* Metric 2 */}
        <Card hoverLift>
          <CardContent>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span className="stats-label">Disputes Integrity Rate</span>
              <Activity size={20} style={{ color: 'var(--color-success)' }} />
            </div>
            <h2 className="stats-number">
              {isAdmin
                ? `${Math.round((data.disputes.resolved / (data.disputes.total || 1)) * 100)}%`
                : isJuror
                ? `${data.credibilityScore}%`
                : `${data.disputesStats.total > 0 ? Math.round((data.disputesStats.won / data.disputesStats.total) * 100) : 100}%`
              }
            </h2>
            <p className="text-muted" style={{ fontSize: '12px' }}>Based on consensus verdicts</p>
          </CardContent>
        </Card>

        {/* Metric 3 */}
        <Card hoverLift>
          <CardContent>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span className="stats-label">Platform Trust Standing</span>
              <TrendingUp size={20} style={{ color: 'var(--color-warning)' }} />
            </div>
            <h2 className="stats-number">
              {isJuror ? `${data.reputation} XP` : `${data.reputation || 100} XP`}
            </h2>
            <p className="text-muted" style={{ fontSize: '12px' }}>Total accumulated reputational XP</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid-2 mt-24">
        {/* CHART DISPLAY */}
        {!isJuror && (
          <Card>
            <CardHeader style={{ padding: '0px', paddingBottom: '16px', borderBottom: '1px solid var(--border-color)', margin: '0' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Calendar size={18} style={{ color: 'var(--primary)' }} />
                <CardTitle>Monthly Transaction Trends</CardTitle>
              </div>
              <CardDescription>Escrow activity breakdown over past cycles</CardDescription>
            </CardHeader>
            <CardContent style={{ padding: '16px 0px 0px 0px' }}>
              {renderSVGChart(
                isClient ? data.monthlySpending : isFreelancer ? data.monthlyEarnings : data.monthlyVolume
              )}
            </CardContent>
          </Card>
        )}

        {/* DETAILED STATS ROW */}
        <Card>
          <CardHeader style={{ padding: '0px', paddingBottom: '16px', borderBottom: '1px solid var(--border-color)', margin: '0' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Layers size={18} style={{ color: 'var(--primary)' }} />
              <CardTitle>Performance Breakdown</CardTitle>
            </div>
            <CardDescription>System auditing metrics</CardDescription>
          </CardHeader>
          <CardContent style={{ padding: '16px 0px 0px 0px' }}>
            <div className="analytics-details-list">
              {isAdmin ? (
                <>
                  <div className="stat-row">
                    <span>Registered Freelancer Nodes</span>
                    <strong>{data.users.freelancer}</strong>
                  </div>
                  <div className="stat-row">
                    <span>Registered Client Nodes</span>
                    <strong>{data.users.client}</strong>
                  </div>
                  <div className="stat-row">
                    <span>Decentralized Arbiters (Jurors)</span>
                    <strong>{data.users.juror}</strong>
                  </div>
                  <div className="stat-row">
                    <span>System Administrators</span>
                    <strong>{data.users.admin}</strong>
                  </div>
                </>
              ) : isJuror ? (
                <>
                  <div className="stat-row">
                    <span>Arbitrated Disputes</span>
                    <strong>{data.disputesResolved}</strong>
                  </div>
                  <div className="stat-row">
                    <span>Consensus-Aligned Decisions</span>
                    <strong>{data.correctVotes}</strong>
                  </div>
                  <div className="stat-row">
                    <span>Active Ballots Pending</span>
                    <strong>{data.activeAssignmentsCount}</strong>
                  </div>
                  <div className="stat-row">
                    <span>Juror Credibility standing</span>
                    <strong>{data.credibilityScore}%</strong>
                  </div>
                </>
              ) : (
                <>
                  <div className="stat-row">
                    <span>Total Contracts Created</span>
                    <strong>{data.contractCounts.total}</strong>
                  </div>
                  <div className="stat-row">
                    <span>Active Contracts Pending Delivery</span>
                    <strong>{data.contractCounts.active}</strong>
                  </div>
                  <div className="stat-row">
                    <span>Successfully Concluded Contracts</span>
                    <strong>{data.contractCounts.completed}</strong>
                  </div>
                  <div className="stat-row">
                    <span>Total Arbitration Disputes Handled</span>
                    <strong>{data.disputesStats.total}</strong>
                  </div>
                </>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default AnalyticsView;
