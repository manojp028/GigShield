import React, { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import { apiFetch } from '../utils/api.js';
import { 
  BarChart3, 
  DollarSign, 
  Activity, 
  TrendingUp, 
  Calendar, 
  Layers 
} from 'lucide-react';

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
      } catch (err) {
        setError('Connection to analytics service failed');
      } finally {
        setLoading(false);
      }
    };

    fetchAnalytics();
  }, [user]);

  if (loading) {
    return (
      <div className="dashboard-loading animate-fade-in">
        <div className="spinner"></div>
        <p>Loading analytics engine...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="dashboard-error animate-fade-in">
        <Activity size={48} className="text-red" />
        <h3>Analytics Load Interrupted</h3>
        <p>{error}</p>
      </div>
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
          <line x1={padding} y1={padding} x2={width - padding} y2={padding} stroke="rgba(255,255,255,0.05)" strokeWidth={1} />
          <line x1={padding} y1={padding + chartHeight/2} x2={width - padding} y2={padding + chartHeight/2} stroke="rgba(255,255,255,0.05)" strokeWidth={1} />
          <line x1={padding} y1={height - padding} x2={width - padding} y2={height - padding} stroke="rgba(255,255,255,0.15)" strokeWidth={1.5} />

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
                  rx={4}
                  fill="url(#barGradient)"
                  className="chart-bar"
                >
                  <title>{d.month}: ${d.amount}</title>
                </rect>
                {/* X labels */}
                <text
                  x={x + barWidth / 2}
                  y={height - 10}
                  fill="var(--text-dark)"
                  fontSize={10}
                  textAnchor="middle"
                >
                  {d.month.split('-')[1]}/{d.month.split('-')[0].substring(2)}
                </text>
                {/* Value above bar */}
                {d.amount > 0 && (
                  <text
                    x={x + barWidth / 2}
                    y={y - 6}
                    fill="var(--text-primary)"
                    fontSize={9}
                    fontWeight="bold"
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
              <stop offset="0%" stopColor="var(--primary-hover)" />
              <stop offset="100%" stopColor="var(--primary)" />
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
      <div className="dashboard-header">
        <div>
          <h1>Reputation & Performance Analytics</h1>
          <p className="text-muted">Dynamic cryptographic transaction aggregates</p>
        </div>
      </div>

      <div className="grid-3">
        {/* Metric 1 */}
        <div className="stat-card glass-panel">
          <DollarSign className="card-icon violet" size={24} />
          <div>
            <span>
              {isClient && 'Total Capital Escrowed'}
              {isFreelancer && 'Total Validated Earnings'}
              {isAdmin && 'Total Network Cash Flow'}
              {isJuror && 'Platform Escrow Pools'}
            </span>
            <h2>
              ${isClient && data.totalSpent}
              {isFreelancer && data.totalEarned}
              {isAdmin && data.totalVolume}
              {isJuror && '12,500'}
            </h2>
          </div>
        </div>

        {/* Metric 2 */}
        <div className="stat-card glass-panel">
          <Activity className="card-icon teal" size={24} />
          <div>
            <span>Disputes Integrity Win Rate</span>
            <h2>
              {isAdmin
                ? `${Math.round((data.disputes.resolved / (data.disputes.total || 1)) * 100)}%`
                : isJuror
                ? `${data.credibilityScore}%`
                : `${data.disputesStats.total > 0 ? Math.round((data.disputesStats.won / data.disputesStats.total) * 100) : 100}%`
              }
            </h2>
          </div>
        </div>

        {/* Metric 3 */}
        <div className="stat-card glass-panel">
          <TrendingUp className="card-icon purple" size={24} />
          <div>
            <span>Platform Trust Standing</span>
            <h2>{isJuror ? `${data.reputation} XP` : `${data.reputation || 100} XP`}</h2>
          </div>
        </div>
      </div>

      <div className="grid-2 mt-24">
        {/* CHART DISPLAY */}
        {!isJuror && (
          <div className="dashboard-panel glass-panel">
            <div className="panel-header">
              <Calendar size={18} className="text-gradient" />
              <h3>Monthly Transaction Trends</h3>
            </div>
            {renderSVGChart(
              isClient ? data.monthlySpending : isFreelancer ? data.monthlyEarnings : data.monthlyVolume
            )}
          </div>
        )}

        {/* DETAILED STATS ROW */}
        <div className="dashboard-panel glass-panel">
          <div className="panel-header">
            <Layers size={18} className="text-gradient" />
            <h3>Performance Breakdown</h3>
          </div>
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
                  <span>Decentralized Arbiters</span>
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
        </div>
      </div>
    </div>
  );
};

export default AnalyticsView;
