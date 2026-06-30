import React, { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import { apiFetch } from '../utils/api.js';
import { 
  FileText, 
  Plus, 
  FileCode, 
  Send, 
  X, 
  Upload, 
  Download, 
  CheckCircle, 
  AlertOctagon,
  History,
  FileSpreadsheet
} from 'lucide-react';

const ContractsView = () => {
  const { user } = useAuth();
  const [contracts, setContracts] = useState([]);
  const [freelancers, setFreelancers] = useState([]);
  const [selectedContract, setSelectedContract] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showDisputeModal, setShowDisputeModal] = useState(false);
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [showHistoryModal, setShowHistoryModal] = useState(false);
  const [historyList, setHistoryList] = useState([]);
  
  // Create Contract Form State
  const [newTitle, setNewTitle] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newTotal, setNewTotal] = useState('');
  const [newFreelancerId, setNewFreelancerId] = useState('');
  const [newMilestones, setNewMilestones] = useState([
    { title: 'Milestone 1', description: 'Phase 1 Deliverables', amount: '', dueDate: '' }
  ]);

  // Deliverable Upload Form State
  const [selectedMilestoneId, setSelectedMilestoneId] = useState(null);
  const [uploadFile, setUploadFile] = useState(null);
  const [uploadNotes, setUploadNotes] = useState('');
  const [uploadLoading, setUploadLoading] = useState(false);

  // Dispute Form State
  const [disputeReason, setDisputeReason] = useState('');
  const [disputeDesc, setDisputeDesc] = useState('');
  const [disputeLoading, setDisputeLoading] = useState(false);

  // Reject Milestone Feedback State
  const [rejectFeedback, setRejectFeedback] = useState('');
  const [showRejectFormFor, setShowRejectFormFor] = useState(null);

  // Fetch contracts
  const fetchContracts = async () => {
    try {
      setLoading(true);
      const res = await apiFetch('/contracts');
      const data = await res.json();
      if (res.ok) {
        setContracts(data.data);
        // Refresh selected contract details if one is selected
        if (selectedContract) {
          const fresh = data.data.find(c => c._id === selectedContract._id);
          if (fresh) setSelectedContract(fresh);
        }
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  // Fetch freelancers for dropdown
  const fetchFreelancers = async () => {
    try {
      const res = await apiFetch('/auth/users');
      const data = await res.json();
      if (res.ok) {
        setFreelancers(data.data.filter(u => u.role === 'freelancer'));
      }
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchContracts();
    if (user.role === 'client') {
      fetchFreelancers();
    }
  }, []);

  // Handle new milestone row in create form
  const addMilestoneRow = () => {
    setNewMilestones([...newMilestones, { title: `Milestone ${newMilestones.length + 1}`, description: '', amount: '', dueDate: '' }]);
  };

  const removeMilestoneRow = (idx) => {
    setNewMilestones(newMilestones.filter((_, i) => i !== idx));
  };

  const updateMilestoneField = (idx, field, val) => {
    const updated = newMilestones.map((m, i) => {
      if (i === idx) {
        return { ...m, [field]: val };
      }
      return m;
    });
    setNewMilestones(updated);
  };

  // Create Contract Submit (Draft)
  const handleCreateContract = async (e) => {
    e.preventDefault();
    const sum = newMilestones.reduce((acc, m) => acc + Number(m.amount), 0);
    if (Math.abs(sum - Number(newTotal)) > 0.01) {
      alert(`The sum of milestones ($${sum}) must equal the contract total ($${newTotal}).`);
      return;
    }

    try {
      const res = await apiFetch('/contracts', {
        method: 'POST',
        body: JSON.stringify({
          freelancer: newFreelancerId,
          title: newTitle,
          description: newDesc,
          totalAmount: Number(newTotal),
          milestones: newMilestones.map(m => ({
            ...m,
            amount: Number(m.amount)
          }))
        })
      });

      const data = await res.json();
      if (res.ok) {
        setShowCreateModal(false);
        fetchContracts();
        // Reset state
        setNewTitle('');
        setNewDesc('');
        setNewTotal('');
        setNewFreelancerId('');
        setNewMilestones([{ title: 'Milestone 1', description: '', amount: '', dueDate: '' }]);
      } else {
        alert(data.error || 'Failed to create contract');
      }
    } catch (err) {
      alert('Error creating contract');
    }
  };

  // Propose Contract
  const handleProposeContract = async (id) => {
    try {
      const res = await apiFetch(`/contracts/${id}/propose`, { method: 'PUT' });
      const data = await res.json();
      if (res.ok) {
        fetchContracts();
      } else {
        alert(data.error);
      }
    } catch (err) {
      console.error(err);
    }
  };

  // Accept Contract
  const handleAcceptContract = async (id) => {
    try {
      const res = await apiFetch(`/contracts/${id}/accept`, { method: 'PUT' });
      const data = await res.json();
      if (res.ok) {
        fetchContracts();
      } else {
        alert(data.error);
      }
    } catch (err) {
      console.error(err);
    }
  };

  // Reject Contract
  const handleRejectContract = async (id) => {
    try {
      const res = await apiFetch(`/contracts/${id}/reject`, { method: 'PUT' });
      const data = await res.json();
      if (res.ok) {
        fetchContracts();
      } else {
        alert(data.error);
      }
    } catch (err) {
      console.error(err);
    }
  };

  // Cancel Contract
  const handleCancelContract = async (id) => {
    try {
      const res = await apiFetch(`/contracts/${id}/cancel`, { method: 'PUT' });
      const data = await res.json();
      if (res.ok) {
        fetchContracts();
      } else {
        alert(data.error);
      }
    } catch (err) {
      console.error(err);
    }
  };

  // Deliverable Upload Form Submit
  const handleUploadDeliverable = async (e) => {
    e.preventDefault();
    if (!uploadFile) {
      alert('Please select a file to upload.');
      return;
    }
    setUploadLoading(true);

    try {
      const formData = new FormData();
      formData.append('contractId', selectedContract._id);
      formData.append('milestoneId', selectedMilestoneId);
      formData.append('notes', uploadNotes);
      formData.append('deliverable', uploadFile);

      const res = await apiFetch('/deliverables', {
        method: 'POST',
        body: formData,
      });

      const data = await res.json();
      if (res.ok) {
        setShowUploadModal(false);
        setUploadFile(null);
        setUploadNotes('');
        fetchContracts();
      } else {
        alert(data.error || 'Failed to upload file');
      }
    } catch (err) {
      alert('Error during upload');
    } finally {
      setUploadLoading(false);
    }
  };

  // Approve Milestone
  const handleApproveMilestone = async (mId) => {
    try {
      // Find latest deliverable ID to approve
      const historyRes = await apiFetch(`/deliverables/history/${selectedContract._id}/${mId}`);
      const historyData = await historyRes.json();
      if (historyRes.ok && historyData.count > 0) {
        const latestDeliverableId = historyData.data[0]._id;
        const res = await apiFetch(`/deliverables/${latestDeliverableId}/approve`, { method: 'PUT' });
        const data = await res.json();
        if (res.ok) {
          fetchContracts();
        } else {
          alert(data.error);
        }
      } else {
        // Fallback approve directly on milestone if no files uploaded (e.g. for legacy milestones)
        const res = await apiFetch(`/contracts/${selectedContract._id}/milestones/${mId}/approve`, { method: 'PUT' });
        const data = await res.json();
        if (res.ok) fetchContracts();
        else alert(data.error);
      }
    } catch (err) {
      console.error(err);
    }
  };

  // Reject Milestone with feedback
  const handleRejectMilestone = async (e, mId) => {
    e.preventDefault();
    if (!rejectFeedback.trim()) {
      alert('Please enter rejection feedback.');
      return;
    }

    try {
      const historyRes = await apiFetch(`/deliverables/history/${selectedContract._id}/${mId}`);
      const historyData = await historyRes.json();
      if (historyRes.ok && historyData.count > 0) {
        const latestDeliverableId = historyData.data[0]._id;
        const res = await apiFetch(`/deliverables/${latestDeliverableId}/reject`, {
          method: 'PUT',
          body: JSON.stringify({ feedback: rejectFeedback }),
        });
        const data = await res.json();
        if (res.ok) {
          setShowRejectFormFor(null);
          setRejectFeedback('');
          fetchContracts();
        } else {
          alert(data.error);
        }
      } else {
        const res = await apiFetch(`/contracts/${selectedContract._id}/milestones/${mId}/reject`, {
          method: 'PUT',
          body: JSON.stringify({ submissionNotes: `Rejected: ${rejectFeedback}` }),
        });
        if (res.ok) {
          setShowRejectFormFor(null);
          setRejectFeedback('');
          fetchContracts();
        } else {
          const data = await res.json();
          alert(data.error);
        }
      }
    } catch (err) {
      console.error(err);
    }
  };

  // Fetch deliverable history
  const viewSubmissionHistory = async (mId) => {
    try {
      setSelectedMilestoneId(mId);
      const res = await apiFetch(`/deliverables/history/${selectedContract._id}/${mId}`);
      const data = await res.json();
      if (res.ok) {
        setHistoryList(data.data);
        setShowHistoryModal(true);
      }
    } catch (err) {
      console.error(err);
    }
  };

  // Initiate Dispute
  const handleRaiseDispute = async (e) => {
    e.preventDefault();
    if (!disputeReason.trim() || !disputeDesc.trim()) {
      alert('Please provide all details.');
      return;
    }
    setDisputeLoading(true);

    try {
      const res = await apiFetch('/disputes', {
        method: 'POST',
        body: JSON.stringify({
          contractId: selectedContract._id,
          milestoneId: selectedMilestoneId,
          reason: disputeReason,
          description: disputeDesc,
        }),
      });

      const data = await res.json();
      if (res.ok) {
        setShowDisputeModal(false);
        setDisputeReason('');
        setDisputeDesc('');
        fetchContracts();
      } else {
        alert(data.error || 'Failed to raise dispute');
      }
    } catch (err) {
      alert('Error raising dispute');
    } finally {
      setDisputeLoading(false);
    }
  };

  return (
    <div className="contracts-container animate-fade-in">
      <div className="contracts-layout">
        {/* CONTRACTS SIDE LIST */}
        <div className="contracts-sidebar glass-panel">
          <div className="sidebar-header">
            <h3>Milestone Vaults</h3>
            {user.role === 'client' && (
              <button onClick={() => setShowCreateModal(true)} className="btn-icon">
                <Plus size={18} />
              </button>
            )}
          </div>

          <div className="contracts-list">
            {contracts.length === 0 ? (
              <p className="empty-msg">No active security escrows.</p>
            ) : (
              contracts.map((c) => (
                <div
                  key={c._id}
                  onClick={() => setSelectedContract(c)}
                  className={`contract-item-row ${selectedContract?._id === c._id ? 'active' : ''}`}
                >
                  <FileText size={18} />
                  <div className="item-details">
                    <h4>{c.title}</h4>
                    <div className="row-tags">
                      <span className="amount-label">${c.totalAmount}</span>
                      <span className={`badge badge-${c.status}`}>{c.status}</span>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* CONTRACT DETAIL VIEW */}
        <div className="contract-detail-panel glass-panel">
          {selectedContract ? (
            <div className="detail-scroll">
              <div className="detail-header">
                <div>
                  <span className={`badge badge-${selectedContract.status}`}>{selectedContract.status}</span>
                  <h2>{selectedContract.title}</h2>
                  <p className="text-muted">Contract ID: {selectedContract._id}</p>
                </div>
                <div className="detail-actions">
                  {selectedContract.status === 'draft' && user.role === 'client' && (
                    <button onClick={() => handleProposeContract(selectedContract._id)} className="btn btn-primary">
                      Propose Contract
                    </button>
                  )}
                  {selectedContract.status === 'proposed' && user.role === 'freelancer' && (
                    <>
                      <button onClick={() => handleAcceptContract(selectedContract._id)} className="btn btn-secondary">
                        Accept Proposal
                      </button>
                      <button onClick={() => handleRejectContract(selectedContract._id)} className="btn btn-danger">
                        Reject
                      </button>
                    </>
                  )}
                  {(selectedContract.status === 'draft' || selectedContract.status === 'proposed') && user.role === 'client' && (
                    <button onClick={() => handleCancelContract(selectedContract._id)} className="btn btn-outline">
                      Withdraw
                    </button>
                  )}
                </div>
              </div>

              <div className="detail-body">
                <div className="metadata-grid">
                  <div className="meta-box">
                    <span>Client Nodes</span>
                    <p>{selectedContract.client.username || 'Client Node'}</p>
                  </div>
                  <div className="meta-box">
                    <span>Freelancer Nodes</span>
                    <p>{selectedContract.freelancer.username || 'Freelancer Node'}</p>
                  </div>
                  <div className="meta-box">
                    <span>Escrow Hold Value</span>
                    <p className="text-gradient">${selectedContract.totalAmount}</p>
                  </div>
                </div>

                <div className="description-section">
                  <h3>Scope of Work</h3>
                  <p>{selectedContract.description}</p>
                </div>

                {/* MILESTONES LIST */}
                <div className="milestones-section">
                  <h3>Escrow Milestones ({selectedContract.milestones.length})</h3>
                  <div className="milestones-list">
                    {selectedContract.milestones.map((m) => (
                      <div key={m._id} className="milestone-card glass-panel">
                        <div className="milestone-card-header">
                          <div>
                            <h4>{m.title}</h4>
                            <p className="text-muted">{m.description}</p>
                          </div>
                          <div className="milestone-status-badge">
                            <span className="milestone-amount">${m.amount}</span>
                            <span className={`badge badge-${m.status}`}>{m.status}</span>
                          </div>
                        </div>

                        <div className="milestone-footer">
                          <span>Due: {new Date(m.dueDate).toLocaleDateString()}</span>
                          
                          <div className="milestone-actions">
                            {/* Vault submission history download */}
                            {(m.status === 'submitted' || m.status === 'approved' || m.status === 'rejected' || m.status === 'disputed') && (
                              <button onClick={() => viewSubmissionHistory(m._id)} className="btn-text">
                                <History size={14} /> Vault History
                              </button>
                            )}

                            {/* Freelancer submits work */}
                            {selectedContract.status === 'active' && m.status !== 'approved' && m.status !== 'disputed' && user.role === 'freelancer' && (
                              <button
                                onClick={() => {
                                  setSelectedMilestoneId(m._id);
                                  setShowUploadModal(true);
                                }}
                                className="btn btn-secondary btn-sm"
                              >
                                <Upload size={14} /> Upload Deliverable
                              </button>
                            )}

                            {/* Client approves/rejects work */}
                            {selectedContract.status === 'active' && m.status === 'submitted' && user.role === 'client' && (
                              <>
                                <button onClick={() => handleApproveMilestone(m._id)} className="btn btn-secondary btn-sm">
                                  Approve Release
                                </button>
                                <button onClick={() => setShowRejectFormFor(m._id)} className="btn btn-danger btn-sm">
                                  Request Revisions
                                </button>
                              </>
                            )}

                            {/* Dispute raise triggers */}
                            {selectedContract.status === 'active' && m.status !== 'approved' && m.status !== 'disputed' && (
                              <button
                                onClick={() => {
                                  setSelectedMilestoneId(m._id);
                                  setShowDisputeModal(true);
                                }}
                                className="btn btn-danger btn-sm"
                              >
                                Dispute
                              </button>
                            )}
                          </div>
                        </div>

                        {/* Revision Reject Form */}
                        {showRejectFormFor === m._id && (
                          <form onSubmit={(e) => handleRejectMilestone(e, m._id)} className="reject-revision-form animate-fade-in">
                            <label>Revision Requirements</label>
                            <textarea
                              rows="2"
                              value={rejectFeedback}
                              onChange={(e) => setRejectFeedback(e.target.value)}
                              placeholder="Describe what adjustments the freelancer needs to make..."
                            ></textarea>
                            <div className="form-actions">
                              <button type="submit" className="btn btn-danger btn-sm">Submit Revision Request</button>
                              <button type="button" onClick={() => setShowRejectFormFor(null)} className="btn btn-outline btn-sm">Cancel</button>
                            </div>
                          </form>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="empty-panel animate-fade-in">
              <FileCode className="empty-icon" size={64} />
              <h3>Select a Contract</h3>
              <p>Explore milestone release logs, submit deliverables, or review active disputes.</p>
            </div>
          )}
        </div>
      </div>

      {/* CREATE CONTRACT DRAFT MODAL */}
      {showCreateModal && (
        <div className="modal-backdrop">
          <div className="modal-content glass-panel animate-fade-in">
            <div className="modal-header">
              <h3>Initiate Escrow Contract</h3>
              <button onClick={() => setShowCreateModal(false)} className="btn-icon">
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleCreateContract}>
              <div className="form-group">
                <label>Contract Title</label>
                <input required type="text" value={newTitle} onChange={(e) => setNewTitle(e.target.value)} placeholder="e.g. Production Web Design Integration" />
              </div>
              <div className="form-group">
                <label>Freelancer Node Selection</label>
                <select required value={newFreelancerId} onChange={(e) => setNewFreelancerId(e.target.value)}>
                  <option value="">-- Choose Freelancer --</option>
                  {freelancers.map(f => (
                    <option key={f._id} value={f._id}>{f.username} ({f.email})</option>
                  ))}
                </select>
              </div>
              <div className="grid-2">
                <div className="form-group">
                  <label>Total Contract Budget ($)</label>
                  <input required type="number" min="0" value={newTotal} onChange={(e) => setNewTotal(e.target.value)} placeholder="500" />
                </div>
              </div>
              <div className="form-group">
                <label>Scope / Specifications</label>
                <textarea required rows="3" value={newDesc} onChange={(e) => setNewDesc(e.target.value)} placeholder="Describe the delivery expectations and project guidelines..."></textarea>
              </div>

              {/* Add/Remove Milestones */}
              <div className="form-milestones-list">
                <div className="milestones-form-header">
                  <label>Vault Milestone Allocations</label>
                  <button type="button" onClick={addMilestoneRow} className="btn-text">+ Add Milestone</button>
                </div>
                {newMilestones.map((m, idx) => (
                  <div key={idx} className="milestone-form-row">
                    <div className="form-group">
                      <input required type="text" value={m.title} onChange={(e) => updateMilestoneField(idx, 'title', e.target.value)} placeholder="Milestone Title" />
                    </div>
                    <div className="form-group">
                      <input required type="number" min="0" value={m.amount} onChange={(e) => updateMilestoneField(idx, 'amount', e.target.value)} placeholder="Amount ($)" />
                    </div>
                    <div className="form-group">
                      <input required type="date" value={m.dueDate} onChange={(e) => updateMilestoneField(idx, 'dueDate', e.target.value)} />
                    </div>
                    {newMilestones.length > 1 && (
                      <button type="button" onClick={() => removeMilestoneRow(idx)} className="btn-icon text-red">
                        <X size={16} />
                      </button>
                    )}
                  </div>
                ))}
              </div>

              <div className="modal-footer">
                <button type="submit" className="btn btn-primary">Create Draft Contract</button>
                <button type="button" onClick={() => setShowCreateModal(false)} className="btn btn-outline">Cancel</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DELIVERABLE UPLOAD MODAL */}
      {showUploadModal && (
        <div className="modal-backdrop">
          <div className="modal-content glass-panel animate-fade-in">
            <div className="modal-header">
              <h3>Secure Upload Vault</h3>
              <button onClick={() => setShowUploadModal(false)} className="btn-icon">
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleUploadDeliverable}>
              <p className="modal-info">Files uploaded here are encrypted, indexed for version history, and can only be accessed by you and the client node.</p>
              <div className="form-group">
                <label>Select Work File (PDF, PNG, JPEG, ZIP, TXT - Max 10MB)</label>
                <input required type="file" onChange={(e) => setUploadFile(e.target.files[0])} />
              </div>
              <div className="form-group">
                <label>Submission Comments / Notes</label>
                <textarea rows="3" value={uploadNotes} onChange={(e) => setUploadNotes(e.target.value)} placeholder="Specify deliverable links, documentation details, or changes made..."></textarea>
              </div>
              <div className="modal-footer">
                <button type="submit" disabled={uploadLoading} className="btn btn-secondary">
                  {uploadLoading ? 'Uploading Deliverable...' : 'Submit Deliverable'}
                </button>
                <button type="button" onClick={() => setShowUploadModal(false)} className="btn btn-outline">Cancel</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* SUBMISSION HISTORY VAULT MODAL */}
      {showHistoryModal && (
        <div className="modal-backdrop">
          <div className="modal-content glass-panel animate-fade-in history-modal">
            <div className="modal-header">
              <h3>Submission Vault History</h3>
              <button onClick={() => setShowHistoryModal(false)} className="btn-icon">
                <X size={18} />
              </button>
            </div>
            <div className="history-timeline">
              {historyList.length === 0 ? (
                <p>No historical versions uploaded.</p>
              ) : (
                historyList.map((hist) => (
                  <div key={hist._id} className="history-item glass-panel">
                    <div className="history-header">
                      <div>
                        <h4>Version {hist.version}</h4>
                        <span className={`badge badge-${hist.status}`}>{hist.status}</span>
                      </div>
                      <a href={`/api/deliverables/${hist._id}/download`} className="btn btn-outline btn-sm">
                        <Download size={14} /> Download ({Math.round(hist.fileSize / 1024)} KB)
                      </a>
                    </div>
                    <p className="file-name-label">File: {hist.fileName}</p>
                    {hist.notes && <p className="history-notes">Notes: {hist.notes}</p>}
                    {hist.feedback && <p className="history-feedback">Revision Feedback: {hist.feedback}</p>}
                    <span className="history-date">Uploaded: {new Date(hist.createdAt).toLocaleString()}</span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* DISPUTE RAISING MODAL */}
      {showDisputeModal && (
        <div className="modal-backdrop">
          <div className="modal-content glass-panel animate-fade-in">
            <div className="modal-header">
              <h3>File Peer Jury Dispute</h3>
              <button onClick={() => setShowDisputeModal(false)} className="btn-icon">
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleRaiseDispute}>
              <p className="modal-danger-info">Warning: Disputes freeze the escrow account. A peer jury of 3 independent jurors will be assigned to review notes, deliverables, and vote on a majority resolution.</p>
              <div className="form-group">
                <label>Dispute Reason / Title</label>
                <input required type="text" value={disputeReason} onChange={(e) => setDisputeReason(e.target.value)} placeholder="e.g. Unfinished scope requirements or placeholder upload" />
              </div>
              <div className="form-group">
                <label>Detailed Evidence Description</label>
                <textarea required rows="4" value={disputeDesc} onChange={(e) => setDisputeDesc(e.target.value)} placeholder="Describe specifications that were unmet, deliverables that failed, or arguments in favor of your case..."></textarea>
              </div>
              <div className="modal-footer">
                <button type="submit" disabled={disputeLoading} className="btn btn-danger">
                  {disputeLoading ? 'Filing Dispute...' : 'File Dispute'}
                </button>
                <button type="button" onClick={() => setShowDisputeModal(false)} className="btn btn-outline">Cancel</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default ContractsView;
