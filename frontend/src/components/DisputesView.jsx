import React, { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import { apiFetch } from '../utils/api.js';
import { 
  ShieldAlert, 
  Scale, 
  Lock, 
  Unlock, 
  MessageSquare,
  FileText,
  User,
  Activity,
  Briefcase
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from './ui/Card.jsx';
import { Button } from './ui/Button.jsx';
import { Badge } from './ui/Badge.jsx';
import { Input } from './ui/Input.jsx';
import { EmptyState } from './ui/EmptyState.jsx';
import { Loader } from './ui/Loader.jsx';

const DisputesView = () => {
  const { user } = useAuth();
  const [disputes, setDisputes] = useState([]);
  const [selectedDisputeData, setSelectedDisputeData] = useState(null);
  const [loading, setLoading] = useState(true);

  // Voting form state
  const [jurorVote, setJurorVote] = useState('');
  const [jurorComments, setJurorComments] = useState('');
  const [votingLoading, setVotingLoading] = useState(false);

  const fetchDisputes = async () => {
    try {
      setLoading(true);
      const endpoint = user.role === 'juror' ? '/disputes/juror/assigned' : '/disputes';
      const res = await apiFetch(endpoint);
      const data = await res.json();
      if (res.ok) {
        setDisputes(data.data || []);
        if (data.data && data.data.length > 0) {
          if (selectedDisputeData) {
            const fresh = data.data.find(d => d._id === selectedDisputeData.dispute._id);
            if (fresh) {
              await fetchDisputeDetails(fresh._id);
            } else {
              await fetchDisputeDetails(data.data[0]._id);
            }
          } else {
            await fetchDisputeDetails(data.data[0]._id);
          }
        }
      }
    } catch (err) {
      console.error('Error fetching disputes:', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchDisputeDetails = async (id) => {
    try {
      const res = await apiFetch(`/disputes/${id}`);
      const data = await res.json();
      if (res.ok) {
        setSelectedDisputeData(data.data);
      }
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchDisputes();
  }, [user]);

  const handleVoteSubmit = async (e) => {
    e.preventDefault();
    if (!jurorVote) {
      alert('Please select a vote option.');
      return;
    }
    setVotingLoading(true);

    try {
      const res = await apiFetch(`/disputes/${selectedDisputeData.dispute._id}/vote`, {
        method: 'POST',
        body: JSON.stringify({
          vote: jurorVote,
          comments: jurorComments
        })
      });

      const data = await res.json();
      if (res.ok) {
        alert(data.message || 'Vote recorded successfully!');
        setJurorVote('');
        setJurorComments('');
        await fetchDisputes();
      } else {
        alert(data.error || 'Failed to submit vote');
      }
    } catch {
      alert('Error voting');
    } finally {
      setVotingLoading(false);
    }
  };

  const selectDispute = (dispute) => {
    fetchDisputeDetails(dispute._id);
  };

  return (
    <div className="disputes-container animate-fade-in">
      <div className="disputes-layout">
        {/* DISPUTES SIDEBAR LIST */}
        <div className="disputes-sidebar glass-panel" style={{ backgroundColor: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: '16px' }}>
          <div className="sidebar-header">
            <h3>Dispute Ballots</h3>
          </div>
          <div className="disputes-list">
            {loading ? (
              <Loader message="" />
            ) : disputes.length === 0 ? (
              <p className="empty-msg">No active disputes requiring arbitration.</p>
            ) : (
              disputes.map((d) => (
                <div
                  key={d._id}
                  onClick={() => selectDispute(d)}
                  className={`dispute-item-row ${selectedDisputeData?.dispute?._id === d._id ? 'active' : ''}`}
                >
                  <ShieldAlert size={18} style={{ color: selectedDisputeData?.dispute?._id === d._id ? 'var(--primary)' : 'var(--text-secondary)' }} />
                  <div className="item-details">
                    <h4>{d.reason}</h4>
                    <div className="row-tags">
                      <Badge status={d.status} />
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* DISPUTE DETAIL PANEL */}
        <div className="dispute-detail-panel glass-panel" style={{ backgroundColor: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: '16px' }}>
          {selectedDisputeData ? (
            <div className="detail-scroll">
              <div className="detail-header">
                <div>
                  <Badge status={selectedDisputeData.dispute.status} />
                  <h2>{selectedDisputeData.dispute.reason}</h2>
                  <p className="text-muted" style={{ fontSize: '12px', marginTop: '4px' }}>Dispute ID: {selectedDisputeData.dispute._id}</p>
                </div>
                {selectedDisputeData.dispute.status === 'resolved' && (
                  <div className="final-decision-alert" style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '12px',
                    backgroundColor: 'rgba(22, 163, 74, 0.08)',
                    border: '1px solid rgba(22, 163, 74, 0.15)',
                    padding: '10px 16px',
                    borderRadius: '12px'
                  }}>
                    <Scale size={24} style={{ color: 'var(--color-success)' }} />
                    <div>
                      <span style={{ fontSize: '11px', textTransform: 'uppercase', color: 'var(--color-success)', fontWeight: '600', letterSpacing: '0.05em' }}>Verdict Reached</span>
                      <h4 style={{ fontSize: '14px', fontWeight: '700', color: 'var(--color-success)' }}>FAVOR: {selectedDisputeData.dispute.finalDecision.toUpperCase()}</h4>
                    </div>
                  </div>
                )}
              </div>

              <div className="detail-body">
                {/* Arguments section */}
                <div className="description-section">
                  <h3>Evidence & Claim Specifications Statement</h3>
                  <p className="evidence-text">{selectedDisputeData.dispute.description}</p>
                  {selectedDisputeData.dispute.evidenceUrl && (
                    <div style={{ marginTop: '16px' }}>
                      <a href={selectedDisputeData.dispute.evidenceUrl} target="_blank" rel="noopener noreferrer" className="btn btn-outline" style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                        <FileText size={16} /> View Exhibit File Attachment
                      </a>
                    </div>
                  )}
                </div>

                <div className="metadata-grid">
                  <div className="meta-box">
                    <span>Filed By Node</span>
                    <p style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '14px' }}>
                      <User size={14} style={{ color: 'var(--text-secondary)' }} />
                      {selectedDisputeData.dispute.raisedBy.username}
                    </p>
                  </div>
                  <div className="meta-box">
                    <span>Target Contract</span>
                    <p style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '14px' }}>
                      <Briefcase size={14} style={{ color: 'var(--text-secondary)' }} />
                      {selectedDisputeData.dispute.contractId.title}
                    </p>
                  </div>
                  <div className="meta-box">
                    <span>Panelists Standing</span>
                    <p style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '14px' }}>
                      <Activity size={14} style={{ color: 'var(--text-secondary)' }} />
                      {selectedDisputeData.dispute.assignedJurors.length} assigned panelists
                    </p>
                  </div>
                </div>

                {/* VOTES AND TRANSPARENCY PROTOCOL */}
                <div className="votes-protocol-section">
                  <h3>Jury Vote Records</h3>
                  
                  {selectedDisputeData.dispute.status === 'voting' ? (
                    <div className="sealed-vault">
                      <Lock size={32} style={{ color: 'var(--color-warning)', flexShrink: 0 }} />
                      <div>
                        <h4>Sealed Ballot Mode Enabled</h4>
                        <p className="text-muted" style={{ fontSize: '13px', marginTop: '2px' }}>Individual juror votes are kept locked and hidden to prevent collusion. They will automatically unseal and resolve when all 3 panelists cast their secure votes.</p>
                      </div>
                    </div>
                  ) : (
                    <div className="votes-unsealed-list">
                      <div className="unsealed-header">
                        <Unlock size={20} style={{ color: 'var(--color-success)' }} />
                        <h4 style={{ fontSize: '14px', fontWeight: '600' }}>Unsealed Jury Ballots</h4>
                      </div>
                      
                      {Array.isArray(selectedDisputeData.votes) ? (
                        selectedDisputeData.votes.map((v) => (
                          <div key={v._id} className="vote-card glass-panel" style={{ backgroundColor: 'var(--bg-secondary)', padding: '16px', borderRadius: '12px' }}>
                            <div className="vote-card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                              <div>
                                <h5 style={{ fontSize: '13px', fontWeight: '600' }}>Juror: {v.jurorId.username}</h5>
                                <span className="text-muted" style={{ fontSize: '11px' }}>{v.jurorId.email}</span>
                              </div>
                              <Badge status={v.vote === 'client' ? 'proposed' : 'active'}>
                                Voted: {v.vote}
                              </Badge>
                            </div>
                            {v.comments && (
                              <p className="vote-comments" style={{ fontSize: '13px', marginTop: '8px' }}>
                                <MessageSquare size={14} style={{ color: 'var(--text-secondary)' }} /> "{v.comments}"
                              </p>
                            )}
                          </div>
                        ))
                      ) : (
                        <p style={{ fontStyle: 'italic', fontSize: '13px', color: 'var(--text-secondary)' }}>{selectedDisputeData.votes}</p>
                      )}
                    </div>
                  )}
                </div>

                {/* JUROR BALLOT INPUT FOR VOTING STATUS */}
                {selectedDisputeData.dispute.status === 'voting' && user.role === 'juror' && (
                  <form onSubmit={handleVoteSubmit} className="juror-ballot-form animate-fade-in">
                    <div className="ballot-header">
                      <Scale size={20} style={{ color: 'var(--primary)' }} />
                      <h4>Cast Arbitration Ballot</h4>
                    </div>
                    
                    <p className="ballot-info">You are an assigned peer juror. Submit your verdict based on the contract guidelines and exhibit files above. Warning: your ballot is immutable.</p>
                    
                    <div className="vote-options-row">
                      <label className={`option-card ${jurorVote === 'client' ? 'selected' : ''}`}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <input
                            type="radio"
                            name="vote"
                            value="client"
                            checked={jurorVote === 'client'}
                            onChange={(e) => setJurorVote(e.target.value)}
                          />
                          <span>Support Client Case</span>
                        </div>
                        <p className="text-muted" style={{ fontSize: '12px', marginTop: '4px' }}>Release funds back to the Client Wallet.</p>
                      </label>

                      <label className={`option-card ${jurorVote === 'freelancer' ? 'selected' : ''}`}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <input
                            type="radio"
                            name="vote"
                            value="freelancer"
                            checked={jurorVote === 'freelancer'}
                            onChange={(e) => setJurorVote(e.target.value)}
                          />
                          <span>Support Freelancer Case</span>
                        </div>
                        <p className="text-muted" style={{ fontSize: '12px', marginTop: '4px' }}>Release funds to the Freelancer Wallet.</p>
                      </label>
                    </div>

                    <div style={{ marginTop: '12px' }}>
                      <Input
                        label="Arbitration Reason / Comments"
                        type="textarea"
                        value={jurorComments}
                        onChange={(e) => setJurorComments(e.target.value)}
                        placeholder="Detail your evaluation of deliverables and evidence to justify your decision..."
                      />
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '16px' }}>
                      <Button type="submit" loading={votingLoading} icon={<Scale size={16} />}>
                        Cast Verdict Ballot
                      </Button>
                    </div>
                  </form>
                )}
              </div>
            </div>
          ) : (
            <EmptyState
              icon={Scale}
              title="Select a Dispute Ballot"
              description="Review dispute files raised on contract milestones, inspect version histories, and cast your consensus votes."
            />
          )}
        </div>
      </div>
    </div>
  );
};

export default DisputesView;
