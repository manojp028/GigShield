import React, { useEffect, useState, useRef } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import { apiFetch } from '../utils/api.js';
import { 
  Layers, 
  Calendar, 
  DollarSign, 
  FileText, 
  AlertTriangle,
  CheckCircle,
  Clock,
  History,
  FolderOpen,
  Upload,
  Download,
  XCircle
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from './ui/Card.jsx';
import { Badge } from './ui/Badge.jsx';
import { Table, TableHeader, TableBody, TableRow, TableCell, TableHeaderCell } from './ui/Table.jsx';
import { Button } from './ui/Button.jsx';
import { Loader } from './ui/Loader.jsx';
import { EmptyState } from './ui/EmptyState.jsx';
import { Toast } from './ui/Toast.jsx';
import { Modal } from './ui/Modal.jsx';
import { Input } from './ui/Input.jsx';

const MilestonesPage = () => {
  const { user } = useAuth();
  const [contracts, setContracts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [toastMessage, setToastMessage] = useState(null);
  const [toastTimestamp, setToastTimestamp] = useState(null);
  
  // Selection/action state
  const [selectedMilestone, setSelectedMilestone] = useState(null);
  const [showHistoryModal, setShowHistoryModal] = useState(false);
  const [historyList, setHistoryList] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  // Upload modal state
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [uploadMilestone, setUploadMilestone] = useState(null);
  const [uploadFile, setUploadFile] = useState(null);
  const [uploadNotes, setUploadNotes] = useState('');
  const [uploadLoading, setUploadLoading] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const fileInputRef = useRef(null);

  // Review state
  const [reviewLoading, setReviewLoading] = useState(false);
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [rejectTargetDeliverable, setRejectTargetDeliverable] = useState(null);
  const [rejectFeedback, setRejectFeedback] = useState('');

  const triggerToast = (msg) => {
    setToastMessage(msg);
    setToastTimestamp(new Date());
    setTimeout(() => {
      setToastMessage(null);
    }, 5000);
  };

  const fetchContracts = async () => {
    try {
      setLoading(true);
      const res = await apiFetch('/contracts');
      const data = await res.json();
      if (res.ok) {
        setContracts(data.data);
      } else {
        triggerToast(data.error || 'Failed to fetch milestone records.');
      }
    } catch (err) {
      console.error(err);
      triggerToast('Error loading ledger records.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchContracts();
  }, []);

  // Extract and flatten milestones from all contracts
  const milestones = [];
  contracts.forEach((contract) => {
    if (contract.milestones && Array.isArray(contract.milestones)) {
      contract.milestones.forEach((m) => {
        milestones.push({
          ...m,
          contractId: contract._id,
          contractTitle: contract.title,
          client: contract.client,
          freelancer: contract.freelancer,
          contractStatus: contract.status,
        });
      });
    }
  });

  // Calculate aggregates
  const totalAmount = milestones.reduce((sum, m) => sum + m.amount, 0);
  const pendingCount = milestones.filter(m => m.status === 'pending').length;
  const submittedCount = milestones.filter(m => m.status === 'submitted').length;
  const approvedCount = milestones.filter(m => m.status === 'approved').length;
  const disputedCount = milestones.filter(m => m.status === 'disputed').length;

  const viewSubmissionHistory = async (contractId, milestoneId, milestoneTitle) => {
    try {
      setSelectedMilestone({ id: milestoneId, title: milestoneTitle });
      setHistoryLoading(true);
      setShowHistoryModal(true);
      const res = await apiFetch(`/deliverables/history/${contractId}/${milestoneId}`);
      const data = await res.json();
      if (res.ok) {
        setHistoryList(data.data);
      } else {
        triggerToast(data.error || 'Failed to retrieve submission history.');
      }
    } catch (err) {
      console.error(err);
      triggerToast('Network error while retrieving logs.');
    } finally {
      setHistoryLoading(false);
    }
  };

  // Upload deliverable for a milestone
  const handleUploadDeliverable = async (e) => {
    e.preventDefault();
    if (!uploadFile || !uploadMilestone) return;

    setUploadLoading(true);
    try {
      const formData = new FormData();
      formData.append('contractId', uploadMilestone.contractId);
      formData.append('milestoneId', uploadMilestone._id);
      formData.append('notes', uploadNotes);
      formData.append('file', uploadFile);

      const res = await apiFetch('/deliverables', { method: 'POST', body: formData });
      const data = await res.json();
      if (res.ok) {
        triggerToast(`Deliverable V${data.data.version} uploaded successfully!`);
        setShowUploadModal(false);
        setUploadFile(null);
        setUploadNotes('');
        setUploadMilestone(null);
        fetchContracts();
      } else {
        triggerToast(data.error || 'Failed to upload deliverable.');
      }
    } catch (err) {
      console.error(err);
      triggerToast('Network error during upload.');
    } finally {
      setUploadLoading(false);
    }
  };

  // Format bytes helper
  const formatBytes = (bytes) => {
    if (!bytes || bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  // Approve a milestone (find latest deliverable and approve it)
  const handleApproveMilestone = async (milestone) => {
    try {
      setReviewLoading(true);
      // Get the latest deliverable for this milestone
      const histRes = await apiFetch(`/deliverables/history/${milestone.contractId}/${milestone._id}`);
      const histData = await histRes.json();
      if (!histRes.ok || !histData.data || histData.data.length === 0) {
        triggerToast('No deliverable found to approve for this milestone.');
        return;
      }
      const latestDeliverable = histData.data[0]; // Sorted by version desc
      if (latestDeliverable.status !== 'uploaded') {
        triggerToast(`Cannot approve: deliverable is in '${latestDeliverable.status}' status.`);
        return;
      }
      const res = await apiFetch(`/deliverables/${latestDeliverable._id}/approve`, { method: 'PUT' });
      const data = await res.json();
      if (res.ok) {
        triggerToast('Milestone deliverable approved! Escrow released.');
        fetchContracts();
      } else {
        triggerToast(data.error || 'Failed to approve deliverable.');
      }
    } catch (err) {
      console.error(err);
      triggerToast('Network error during approval.');
    } finally {
      setReviewLoading(false);
    }
  };

  // Open reject modal for a milestone
  const openRejectModal = async (milestone) => {
    try {
      const histRes = await apiFetch(`/deliverables/history/${milestone.contractId}/${milestone._id}`);
      const histData = await histRes.json();
      if (!histRes.ok || !histData.data || histData.data.length === 0) {
        triggerToast('No deliverable found to reject for this milestone.');
        return;
      }
      const latestDeliverable = histData.data[0];
      if (latestDeliverable.status !== 'uploaded') {
        triggerToast(`Cannot reject: deliverable is in '${latestDeliverable.status}' status.`);
        return;
      }
      setRejectTargetDeliverable(latestDeliverable);
      setRejectFeedback('');
      setShowRejectModal(true);
    } catch (err) {
      console.error(err);
      triggerToast('Failed to load deliverable for rejection.');
    }
  };

  // Submit reject with feedback
  const handleRejectSubmit = async () => {
    if (!rejectFeedback.trim()) { alert('Please provide rejection feedback.'); return; }
    try {
      setReviewLoading(true);
      const res = await apiFetch(`/deliverables/${rejectTargetDeliverable._id}/reject`, {
        method: 'PUT',
        body: JSON.stringify({ feedback: rejectFeedback }),
      });
      const data = await res.json();
      if (res.ok) {
        triggerToast('Deliverable rejected. Freelancer notified with feedback.');
        setShowRejectModal(false);
        setRejectTargetDeliverable(null);
        fetchContracts();
      } else {
        triggerToast(data.error || 'Failed to reject deliverable.');
      }
    } catch (err) {
      console.error(err);
      triggerToast('Network error during rejection.');
    } finally {
      setReviewLoading(false);
    }
  };

  if (loading) {
    return <Loader message="Decrypting milestone ledger state..." />;
  }

  return (
    <div className="dashboard-container animate-fade-in" style={{ padding: '30px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
        <div>
          <h1 style={{ fontSize: '32px', fontWeight: '700', letterSpacing: '-0.03em', color: 'var(--text-primary)' }}>
            Milestones Escrow Ledger
          </h1>
          <p className="text-muted">Track and verify milestone payments and progress in active contracts</p>
        </div>
      </div>

      {/* Aggregate Cards */}
      <div className="grid-4" style={{ marginBottom: '32px' }}>
        <Card hoverLift>
          <CardContent>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span className="stats-label">Total Escrow Budget</span>
              <DollarSign size={20} style={{ color: 'var(--primary)' }} />
            </div>
            <h2 className="stats-number">${totalAmount}</h2>
            <p className="text-muted" style={{ fontSize: '12px' }}>Value of all tracked milestones</p>
          </CardContent>
        </Card>

        <Card hoverLift>
          <CardContent>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span className="stats-label">Awaiting Work</span>
              <Clock size={20} style={{ color: 'var(--color-warning)' }} />
            </div>
            <h2 className="stats-number">{pendingCount}</h2>
            <p className="text-muted" style={{ fontSize: '12px' }}>Milestones in pending status</p>
          </CardContent>
        </Card>

        <Card hoverLift>
          <CardContent>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span className="stats-label">Submitted for Review</span>
              <History size={20} style={{ color: 'var(--color-info)' }} />
            </div>
            <h2 className="stats-number">{submittedCount}</h2>
            <p className="text-muted" style={{ fontSize: '12px' }}>Awaiting release approval</p>
          </CardContent>
        </Card>

        <Card hoverLift>
          <CardContent>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span className="stats-label">Released / Approved</span>
              <CheckCircle size={20} style={{ color: 'var(--color-success)' }} />
            </div>
            <h2 className="stats-number">{approvedCount}</h2>
            <p className="text-muted" style={{ fontSize: '12px' }}>Finalized security payouts</p>
          </CardContent>
        </Card>
      </div>

      {/* Milestones list table */}
      <Card style={{ padding: '0px' }}>
        <CardHeader style={{ padding: '24px 32px' }}>
          <CardTitle>Milestone Entries</CardTitle>
          <CardDescription>Comprehensive ledger records of milestones across client and freelancer nodes</CardDescription>
        </CardHeader>
        <CardContent style={{ padding: '0px 32px 32px 32px' }}>
          {milestones.length === 0 ? (
            <EmptyState
              icon={Layers}
              title="No Milestones Found"
              description="No milestones have been configured in your active contracts yet."
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHeaderCell>Milestone Title</TableHeaderCell>
                  <TableHeaderCell>Associated Contract</TableHeaderCell>
                  <TableHeaderCell>Assigned Freelancer</TableHeaderCell>
                  <TableHeaderCell>Amount</TableHeaderCell>
                  <TableHeaderCell>Due Date</TableHeaderCell>
                  <TableHeaderCell>Status</TableHeaderCell>
                  <TableHeaderCell style={{ textAlign: 'right' }}>Actions</TableHeaderCell>
                </TableRow>
              </TableHeader>
              <TableBody>
                {milestones.map((m) => (
                  <TableRow key={m._id}>
                    <TableCell style={{ fontWeight: '600' }}>{m.title}</TableCell>
                    <TableCell>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <FileText size={14} className="text-muted" />
                        <span>{m.contractTitle}</span>
                      </div>
                    </TableCell>
                    <TableCell>{m.freelancer?.username || 'Freelancer Node'}</TableCell>
                    <TableCell style={{ fontWeight: '700', color: 'var(--primary)' }}>${m.amount}</TableCell>
                    <TableCell>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px' }}>
                        <Calendar size={13} className="text-muted" />
                        <span>{new Date(m.dueDate).toLocaleDateString()}</span>
                      </div>
                    </TableCell>
                    <TableCell><Badge status={m.status} /></TableCell>
                    <TableCell style={{ textAlign: 'right' }}>
                      <div style={{ display: 'inline-flex', gap: '6px', flexWrap: 'wrap' }}>
                        {/* History logs */}
                        {(m.status === 'submitted' || m.status === 'approved' || m.status === 'rejected' || m.status === 'disputed') && (
                          <Button 
                            variant="outline" 
                            size="sm" 
                            onClick={() => viewSubmissionHistory(m.contractId, m._id, m.title)}
                            icon={<History size={13} />}
                          >
                            Logs
                          </Button>
                        )}

                        {/* Freelancer: Upload deliverable */}
                        {m.contractStatus?.toLowerCase() === 'active' && m.status !== 'approved' && m.status !== 'disputed' && user.role === 'freelancer' && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setUploadMilestone(m);
                              setUploadFile(null);
                              setUploadNotes('');
                              setShowUploadModal(true);
                            }}
                            icon={<Upload size={13} />}
                          >
                            Upload
                          </Button>
                        )}

                        {/* Client: Approve submitted milestone */}
                        {m.contractStatus?.toLowerCase() === 'active' && m.status === 'submitted' && user.role === 'client' && (
                          <Button
                            size="sm"
                            style={{ color: 'var(--color-success)' }}
                            onClick={() => handleApproveMilestone(m)}
                            loading={reviewLoading}
                            icon={<CheckCircle size={13} />}
                          >
                            Approve
                          </Button>
                        )}

                        {/* Client: Reject submitted milestone */}
                        {m.contractStatus?.toLowerCase() === 'active' && m.status === 'submitted' && user.role === 'client' && (
                          <Button
                            size="sm"
                            variant="outline"
                            style={{ color: 'var(--color-danger)' }}
                            onClick={() => openRejectModal(m)}
                            icon={<XCircle size={13} />}
                          >
                            Reject
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* SUBMISSION HISTORY TIMELINE MODAL */}
      <Modal
        isOpen={showHistoryModal}
        onClose={() => { setShowHistoryModal(false); setHistoryList([]); setSelectedMilestone(null); }}
        title={`Submission History: ${selectedMilestone?.title || ''}`}
        maxWidth="600px"
      >
        {historyLoading ? (
          <Loader message="Loading submission log file list..." />
        ) : historyList.length === 0 ? (
          <EmptyState
            icon={FolderOpen}
            title="No deliverable files found"
            description="This milestone has no uploaded deliverable logs."
          />
        ) : (
          <div className="timeline-container" style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
            {historyList.map((d, index) => (
              <div key={d._id} style={{
                border: '1px solid var(--border-color)',
                borderRadius: '10px',
                padding: '16px',
                backgroundColor: 'var(--bg-color)',
                position: 'relative'
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
                  <span style={{ fontSize: '12px', fontWeight: '700', color: 'var(--primary)' }}>Version {d.version}</span>
                  <span style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>{new Date(d.createdAt).toLocaleString()}</span>
                </div>
                <p style={{ fontSize: '13px', fontWeight: '500', marginBottom: '6px' }}>File: {d.fileName}</p>
                {d.notes && <p style={{ fontSize: '13px', color: 'var(--text-secondary)', fontStyle: 'italic', marginBottom: '10px' }}>Notes: {d.notes}</p>}
                
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Badge status={d.status} />
                  <a
                    href={`/api/deliverables/${d._id}/download`}
                    download
                    style={{ textDecoration: 'none' }}
                  >
                    <Button variant="ghost" size="sm" icon={<Clock size={12} />}>
                      Download File
                    </Button>
                  </a>
                </div>
              </div>
            ))}
          </div>
        )}
      </Modal>

      {/* UPLOAD DELIVERABLE MODAL */}
      <Modal
        isOpen={showUploadModal}
        onClose={() => { setShowUploadModal(false); setUploadFile(null); setUploadNotes(''); setUploadMilestone(null); }}
        title={`Upload Deliverable: ${uploadMilestone?.title || ''}`}
        maxWidth="500px"
      >
        <form onSubmit={handleUploadDeliverable}>
          <p style={{ fontSize: '13px', color: 'var(--text-secondary)', marginBottom: '16px', lineHeight: '1.5' }}>
            Contract: <strong>{uploadMilestone?.contractTitle || 'N/A'}</strong><br />
            Milestone: <strong>{uploadMilestone?.title || 'N/A'}</strong> — ${uploadMilestone?.amount || 0}
          </p>

          {/* Drag & Drop Zone */}
          <div
            onDragEnter={(e) => { e.preventDefault(); setDragActive(true); }}
            onDragLeave={(e) => { e.preventDefault(); setDragActive(false); }}
            onDragOver={(e) => { e.preventDefault(); setDragActive(true); }}
            onDrop={(e) => { e.preventDefault(); setDragActive(false); if (e.dataTransfer.files[0]) setUploadFile(e.dataTransfer.files[0]); }}
            onClick={() => fileInputRef.current?.click()}
            style={{
              border: `2px dashed ${dragActive ? 'var(--primary)' : 'var(--border-color)'}`,
              borderRadius: '12px',
              padding: '28px',
              textAlign: 'center',
              cursor: 'pointer',
              transition: 'all 0.2s',
              backgroundColor: dragActive ? 'rgba(37, 99, 235, 0.04)' : 'var(--bg-color)',
              marginBottom: '16px',
            }}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.zip,.txt,.png,.jpg,.jpeg"
              onChange={(e) => { if (e.target.files[0]) setUploadFile(e.target.files[0]); }}
              style={{ display: 'none' }}
            />
            <Upload size={24} style={{ color: dragActive ? 'var(--primary)' : 'var(--text-secondary)', marginBottom: '6px' }} />
            {uploadFile ? (
              <div>
                <p style={{ fontSize: '13px', fontWeight: '600', color: 'var(--text-primary)' }}>{uploadFile.name}</p>
                <p className="text-muted" style={{ fontSize: '12px' }}>{formatBytes(uploadFile.size)}</p>
              </div>
            ) : (
              <div>
                <p style={{ fontSize: '13px', fontWeight: '500', color: 'var(--text-primary)' }}>
                  Drag & drop or <span style={{ color: 'var(--primary)' }}>browse</span>
                </p>
                <p className="text-muted" style={{ fontSize: '11px', marginTop: '2px' }}>PDF, ZIP, TXT, PNG, JPG • Max 10MB</p>
              </div>
            )}
          </div>

          <Input
            label="Submission Notes (optional)"
            type="textarea"
            value={uploadNotes}
            onChange={(e) => setUploadNotes(e.target.value)}
            placeholder="Describe changes..."
          />

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '16px' }}>
            <Button type="button" variant="ghost" onClick={() => { setShowUploadModal(false); setUploadFile(null); }}>Cancel</Button>
            <Button type="submit" loading={uploadLoading} icon={<Upload size={16} />}>Upload</Button>
          </div>
        </form>
      </Modal>

      {/* REJECT DELIVERABLE MODAL */}
      <Modal
        isOpen={showRejectModal}
        onClose={() => { setShowRejectModal(false); setRejectTargetDeliverable(null); setRejectFeedback(''); }}
        title="Reject Deliverable"
        maxWidth="450px"
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <p style={{ fontSize: '13px', color: 'var(--text-secondary)', lineHeight: '1.5' }}>
            Provide revision feedback. The freelancer will be notified and can re-submit.
          </p>
          <Input
            label="Revision Requirements"
            type="textarea"
            required
            value={rejectFeedback}
            onChange={(e) => setRejectFeedback(e.target.value)}
            placeholder="Describe what modifications are required..."
          />
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
            <Button type="button" variant="ghost" onClick={() => { setShowRejectModal(false); setRejectTargetDeliverable(null); }}>Cancel</Button>
            <Button variant="danger" loading={reviewLoading} onClick={handleRejectSubmit} icon={<XCircle size={16} />}>Reject with Feedback</Button>
          </div>
        </div>
      </Modal>

      {/* TOAST CONTAINER */}
      {toastMessage && (
        <div className="toast-container" style={{ position: 'fixed', bottom: '24px', right: '24px', zIndex: 1000 }}>
          <Toast message={toastMessage} timestamp={toastTimestamp} />
        </div>
      )}
    </div>
  );
};

export default MilestonesPage;
