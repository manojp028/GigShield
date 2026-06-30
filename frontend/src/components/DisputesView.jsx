import React, { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import { apiFetch } from '../utils/api.js';
import { 
  ShieldAlert, 
  Scale, 
  CheckSquare, 
  Lock, 
  Unlock, 
  MessageSquare,
  Award
} from 'lucide-react';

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
        setDisputes(data.data);
        if (selectedDisputeData) {
          const fresh = data.data.find(d => d._id === selectedDisputeData.dispute._id);
          if (fresh) {
            await fetchDisputeDetails(fresh._id);
          }
        }
      }
    } catch (err) {
      console.error(err);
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
        // Reload details & dispute list
        await fetchDisputes();
      } else {
        alert(data.error || 'Failed to submit vote');
      }
    } catch (err) {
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
        <div className="disputes-sidebar glass-panel">
          <div className="sidebar-header">
            <h3>Dispute Ballots</h3>
          </div>
          <div className="disputes-list">
            {disputes.length === 0 ? (
              <p className="empty-msg">No active disputes requiring arbitration.</p>
            ) : (
              disputes.map((d) => (
                <div
                  key={d._id}
                  onClick={() => selectDispute(d)}
                  className={`dispute-item-row ${selectedDisputeData?.dispute?._id === d._id ? 'active' : ''}`}
                >
                  <ShieldAlert size={18} />
                  <div className="item-details">
                    <h4>{d.reason}</h4>
                    <div className="row-tags">
                      <span className={`badge badge-${d.status}`}>{d.status}</span>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* DISPUTE DETAIL PANEL */}
        <div className="dispute-detail-panel glass-panel">
          {selectedDisputeData ? (
            <div className="detail-scroll">
              <div className="detail-header">
                <div>
                  <span className={`badge badge-${selectedDisputeData.dispute.status}`}>{selectedDisputeData.dispute.status}</span>
                  <h2>{selectedDisputeData.dispute.reason}</h2>
                  <p className="text-muted">Dispute ID: {selectedDisputeData.dispute._id}</p>
                </div>
                {selectedDisputeData.dispute.status === 'resolved' && (
                  <div className="final-decision-alert glass-panel">
                    <Scale className="text-gradient" size={24} />
                    <div>
                      <span>Majority Verdict</span>
                      <h4 className="text-gradient">FAVOR: {selectedDisputeData.dispute.finalDecision.toUpperCase()}</h4>
                    </div>
                  </div>
                )}
              </div>

              <div className="detail-body">
                {/* Arguments section */}
                <div className="description-section">
                  <h3>Evidence / Statement of Case</h3>
                  <p className="evidence-text">{selectedDisputeData.dispute.description}</p>
                  {selectedDisputeData.dispute.evidenceUrl && (
                    <a href={selectedDisputeData.dispute.evidenceUrl} target="_blank" rel="noopener noreferrer" className="btn btn-outline btn-sm">
                      View Linked Exhibit File
                    </a>
                  )}
                </div>

                <div className="metadata-grid">
                  <div className="meta-box">
                    <span>Filed By</span>
                    <p>{selectedDisputeData.dispute.raisedBy.username}</p>
                  </div>
                  <div className="meta-box">
                    <span>Target Contract</span>
                    <p>{selectedDisputeData.dispute.contractId.title}</p>
                  </div>
                  <div className="meta-box">
                    <span>Active Panelists</span>
                    <p>{selectedDisputeData.dispute.assignedJurors.length} assigned</p>
                  </div>
                </div>

                {/* VOTES AND TRANSPARENCY PROTOCOL */}
                <div className="votes-protocol-section">
                  <h3>Decentralized Vote Protocol</h3>
                  
                  {selectedDisputeData.dispute.status === 'voting' ? (
                    <div className="sealed-vault glass-panel">
                      <Lock className="card-icon amber" size={32} />
                      <div>
                        <h4>Sealed Ballot Mode</h4>
                        <p className="text-muted">Individual juror ballots are locked and encrypted to prevent collusion. Votes will unseal automatically when a 3-juror majority is met.</p>
                      </div>
                    </div>
                  ) : (
                    <div className="votes-unsealed-list">
                      <div className="unsealed-header">
                        <Unlock className="card-icon teal" size={20} />
                        <h4>Unsealed Ballots</h4>
                      </div>
                      
                      {Array.isArray(selectedDisputeData.votes) ? (
                        selectedDisputeData.votes.map((v) => (
                          <div key={v._id} className="vote-card glass-panel">
                            <div className="vote-card-header">
                              <div>
                                <h5>Juror: {v.jurorId.username}</h5>
                                <span className="text-muted">{v.jurorId.email}</span>
                              </div>
                              <span className={`badge ${v.vote === 'client' ? 'badge-pending' : 'badge-active'}`}>
                                Voted: {v.vote}
                              </span>
                            </div>
                            {v.comments && (
                              <p className="vote-comments">
                                <MessageSquare size={14} /> "{v.comments}"
                              </p>
                            )}
                          </div>
                        ))
                      ) : (
                        <p>{selectedDisputeData.votes}</p>
                      )}
                    </div>
                  )}
                </div>

                {/* JUROR BALLOT INPUT FOR VOTING STATUS */}
                {selectedDisputeData.dispute.status === 'voting' && user.role === 'juror' && (
                  <form onSubmit={handleVoteSubmit} className="juror-ballot-form glass-panel animate-fade-in">
                    <div className="ballot-header">
                      <Scale className="text-gradient" size={24} />
                      <h4>Cast Arbitration Ballot</h4>
                    </div>
                    
                    <p className="ballot-info">You are an assigned peer juror. Submit your evaluation based on the evidence above. Warning: Your vote is immutable once cast.</p>
                    
                    <div className="vote-options-row">
                      <label className={`option-card glass-panel ${jurorVote === 'client' ? 'selected' : ''}`}>
                        <input
                          type="radio"
                          name="vote"
                          value="client"
                          checked={jurorVote === 'client'}
                          onChange={(e) => setJurorVote(e.target.value)}
                        />
                        <span>Support Client Case</span>
                        <p className="text-muted">Return escrowed funds to client wallet.</p>
                      </label>

                      <label className={`option-card glass-panel ${jurorVote === 'freelancer' ? 'selected' : ''}`}>
                        <input
                          type="radio"
                          name="vote"
                          value="freelancer"
                          checked={jurorVote === 'freelancer'}
                          onChange={(e) => setJurorVote(e.target.value)}
                        />
                        <span>Support Freelancer Case</span>
                        <p className="text-muted">Release escrowed funds to freelancer wallet.</p>
                      </label>
                    </div>

                    <div className="form-group">
                      <label>Arbitration Verdict Comments / Notes</label>
                      <textarea
                        required
                        rows="3"
                        value={jurorComments}
                        onChange={(e) => setJurorComments(e.target.value)}
                        placeholder="Detail your analysis of files, specifications, and evidence to back up your decision..."
                      ></textarea>
                    </div>

                    <div className="modal-footer">
                      <button type="submit" disabled={votingLoading} className="btn btn-primary">
                        {votingLoading ? 'Submitting Ballot...' : 'Submit Secure Ballot'}
                      </button>
                    </div>
                  </form>
                )}
              </div>
            </div>
          ) : (
            <div className="empty-panel animate-fade-in">
              <Scale className="empty-icon" size={64} />
              <h3>Arbiter Panel</h3>
              <p>Review disputes raised on project milestones. Check assigned ballots, inspect deliverable history, and vote on resolutions.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default DisputesView;
