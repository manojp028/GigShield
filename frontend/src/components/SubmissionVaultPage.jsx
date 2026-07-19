import React, { useEffect, useState, useRef } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import { apiFetch, getAccessToken } from '../utils/api.js';
import { 
  FolderLock,
  Download,
  Calendar,
  FileCheck,
  HardDrive,
  FileCode,
  Tag,
  Search,
  AlertCircle,
  Trash2,
  Upload,
  CheckCircle,
  XCircle,
  MessageSquare,
  Filter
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

const SubmissionVaultPage = () => {
  const { user } = useAuth();
  const [deliverables, setDeliverables] = useState([]);
  const [contracts, setContracts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [toastMessage, setToastMessage] = useState(null);
  const [toastTimestamp, setToastTimestamp] = useState(null);

  // Upload state
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [selectedContractId, setSelectedContractId] = useState('');
  const [selectedMilestoneId, setSelectedMilestoneId] = useState('');
  const [uploadFile, setUploadFile] = useState(null);
  const [uploadNotes, setUploadNotes] = useState('');
  const [uploadLoading, setUploadLoading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadStatus, setUploadStatus] = useState('idle');
  const [dragActive, setDragActive] = useState(false);
  const fileInputRef = useRef(null);

  // Reject modal state
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [rejectTargetId, setRejectTargetId] = useState(null);
  const [rejectFeedback, setRejectFeedback] = useState('');
  const [reviewLoading, setReviewLoading] = useState(false);

  const triggerToast = (msg) => {
    setToastMessage(msg);
    setToastTimestamp(new Date());
    setTimeout(() => { setToastMessage(null); }, 5000);
  };

  // Fetch deliverables
  const fetchDeliverables = async () => {
    try {
      setLoading(true);
      const res = await apiFetch('/deliverables');
      const data = await res.json();
      if (res.ok) {
        setDeliverables(data.data);
      } else {
        triggerToast(data.error || 'Failed to fetch vault deliverables.');
      }
    } catch (err) {
      console.error(err);
      triggerToast('Error loading file ledger records.');
    } finally {
      setLoading(false);
    }
  };

  // Fetch active contracts for upload dropdown
  const fetchContracts = async () => {
    try {
      const res = await apiFetch('/contracts');
      const data = await res.json();
      if (res.ok) {
        setContracts(data.data);
      }
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchDeliverables();
    fetchContracts();
  }, []);

  // Get active contracts for upload (only active status, only freelancer's contracts)
  const activeContracts = contracts.filter(c => {
    const s = (c.status || '').toLowerCase();
    const isFreelancerContract = c.freelancer?._id === user.id || c.freelancer === user.id;
    return s === 'active' && isFreelancerContract;
  });

  // Get milestones for selected contract (only non-approved, non-disputed)
  const selectedContract = contracts.find(c => c._id === selectedContractId);
  const availableMilestones = selectedContract?.milestones?.filter(
    m => m.status !== 'approved' && m.status !== 'disputed'
  ) || [];

  // Upload handlers
  const handleDrag = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') setDragActive(true);
    else if (e.type === 'dragleave') setDragActive(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      setUploadFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileChange = (e) => {
    if (e.target.files && e.target.files[0]) {
      setUploadFile(e.target.files[0]);
    }
  };

  const handleUploadSubmit = async (e) => {
    e.preventDefault();
    if (!uploadFile) { alert('Please select a file to upload.'); return; }
    if (!selectedContractId) { alert('Please select a contract.'); return; }
    if (!selectedMilestoneId) { alert('Please select a milestone.'); return; }

    setUploadLoading(true);
    setUploadStatus('uploading');
    setUploadProgress(10);

    const progressInterval = setInterval(() => {
      setUploadProgress(prev => (prev < 85 ? prev + Math.random() * 15 : prev));
    }, 300);

    try {
      const formData = new FormData();
      formData.append('contractId', selectedContractId);
      formData.append('milestoneId', selectedMilestoneId);
      formData.append('notes', uploadNotes);
      formData.append('file', uploadFile);

      const res = await apiFetch('/deliverables', {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      clearInterval(progressInterval);

      if (res.ok) {
        setUploadProgress(100);
        setUploadStatus('success');
        triggerToast(`Deliverable V${data.data.version} uploaded successfully!`);
        setTimeout(() => {
          setShowUploadModal(false);
          resetUploadState();
          fetchDeliverables();
          fetchContracts();
        }, 1200);
      } else {
        setUploadStatus('error');
        triggerToast(data.error || 'Failed to upload file.');
      }
    } catch (err) {
      clearInterval(progressInterval);
      setUploadStatus('error');
      console.error(err);
      triggerToast('Network error during upload.');
    } finally {
      setUploadLoading(false);
    }
  };

  const resetUploadState = () => {
    setUploadFile(null);
    setUploadNotes('');
    setUploadProgress(0);
    setUploadStatus('idle');
    setSelectedContractId('');
    setSelectedMilestoneId('');
  };

  // Client review: Approve
  const handleApprove = async (deliverableId) => {
    try {
      setReviewLoading(true);
      const res = await apiFetch(`/deliverables/${deliverableId}/approve`, { method: 'PUT' });
      const data = await res.json();
      if (res.ok) {
        triggerToast('Deliverable approved! Escrow funds released.');
        fetchDeliverables();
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

  // Client review: Reject
  const handleRejectOpen = (deliverableId) => {
    setRejectTargetId(deliverableId);
    setRejectFeedback('');
    setShowRejectModal(true);
  };

  const handleRejectSubmit = async () => {
    if (!rejectFeedback.trim()) {
      alert('Please provide revision feedback for the freelancer.');
      return;
    }
    try {
      setReviewLoading(true);
      const res = await apiFetch(`/deliverables/${rejectTargetId}/reject`, {
        method: 'PUT',
        body: JSON.stringify({ feedback: rejectFeedback }),
      });
      const data = await res.json();
      if (res.ok) {
        triggerToast('Deliverable rejected. Freelancer notified with feedback.');
        setShowRejectModal(false);
        setRejectTargetId(null);
        setRejectFeedback('');
        fetchDeliverables();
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

  // Delete deliverable
  const handleDelete = async (id) => {
    if (!window.confirm('Permanently delete this submission? This will remove the file from disk and revert the milestone status.')) return;
    try {
      const res = await apiFetch(`/deliverables/${id}`, { method: 'DELETE' });
      const data = await res.json();
      if (res.ok) {
        triggerToast('Deliverable deleted successfully.');
        fetchDeliverables();
        fetchContracts();
      } else {
        triggerToast(data.error || 'Failed to delete deliverable.');
      }
    } catch (err) {
      console.error(err);
      triggerToast('Error during deletion.');
    }
  };

  // Format bytes
  const formatBytes = (bytes, decimals = 2) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const dm = decimals < 0 ? 0 : decimals;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
  };

  // Filter deliverables
  const filteredDeliverables = deliverables.filter((d) => {
    // Status filter
    if (statusFilter !== 'all' && d.status !== statusFilter) return false;
    // Search filter
    const query = searchQuery.toLowerCase();
    if (!query) return true;
    const titleMatch = d.contractId?.title?.toLowerCase().includes(query);
    const fileMatch = d.fileName?.toLowerCase().includes(query);
    const notesMatch = d.notes?.toLowerCase().includes(query);
    return titleMatch || fileMatch || notesMatch;
  });

  // Aggregates
  const totalFilesCount = deliverables.length;
  const totalSize = deliverables.reduce((sum, d) => sum + (d.fileSize || 0), 0);
  const approvedCount = deliverables.filter(d => d.status === 'approved').length;
  const pendingCount = deliverables.filter(d => d.status === 'uploaded').length;

  // Check if current user is client on a deliverable's contract
  const isClientOf = (deliverable) => {
    return deliverable.contractId?.client === user.id || deliverable.contractId?.client?._id === user.id;
  };

  const isFreelancerOf = (deliverable) => {
    return deliverable.freelancerId?._id === user.id || deliverable.freelancerId === user.id;
  };

  if (loading) {
    return <Loader message="Decrypting deliverable file ledger indices..." />;
  }

  const statusTabs = [
    { key: 'all', label: 'All Files' },
    { key: 'uploaded', label: 'Pending Review' },
    { key: 'approved', label: 'Approved' },
    { key: 'rejected', label: 'Rejected' },
  ];

  return (
    <div className="dashboard-container animate-fade-in" style={{ padding: '30px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
        <div>
          <h1 style={{ fontSize: '32px', fontWeight: '700', letterSpacing: '-0.03em', color: 'var(--text-primary)' }}>
            Secure Submission Vault
          </h1>
          <p className="text-muted">Upload, review, and manage cryptographically tracked deliverable files</p>
        </div>
        {user.role === 'freelancer' && (
          <Button 
            onClick={() => { resetUploadState(); setShowUploadModal(true); }}
            icon={<Upload size={16} />}
          >
            Upload Deliverable
          </Button>
        )}
      </div>

      {/* Aggregate Cards */}
      <div className="grid-4" style={{ marginBottom: '32px' }}>
        <Card hoverLift>
          <CardContent>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span className="stats-label">Secure Files Stored</span>
              <FolderLock size={20} style={{ color: 'var(--primary)' }} />
            </div>
            <h2 className="stats-number">{totalFilesCount}</h2>
            <p className="text-muted" style={{ fontSize: '12px' }}>Total file versions in vault</p>
          </CardContent>
        </Card>

        <Card hoverLift>
          <CardContent>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span className="stats-label">Vault Storage Volume</span>
              <HardDrive size={20} style={{ color: 'var(--color-info)' }} />
            </div>
            <h2 className="stats-number">{formatBytes(totalSize)}</h2>
            <p className="text-muted" style={{ fontSize: '12px' }}>Accumulated disk size</p>
          </CardContent>
        </Card>

        <Card hoverLift>
          <CardContent>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span className="stats-label">Approved Files</span>
              <FileCheck size={20} style={{ color: 'var(--color-success)' }} />
            </div>
            <h2 className="stats-number">{approvedCount}</h2>
            <p className="text-muted" style={{ fontSize: '12px' }}>Submissions marked verified</p>
          </CardContent>
        </Card>

        <Card hoverLift>
          <CardContent>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span className="stats-label">Pending Audits</span>
              <AlertCircle size={20} style={{ color: 'var(--color-warning)' }} />
            </div>
            <h2 className="stats-number">{pendingCount}</h2>
            <p className="text-muted" style={{ fontSize: '12px' }}>Awaiting review release</p>
          </CardContent>
        </Card>
      </div>

      {/* File Vault Panel */}
      <Card style={{ padding: '0px' }}>
        <CardHeader style={{ padding: '24px 32px', borderBottom: '1px solid var(--border-color)', display: 'flex', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', margin: '0', gap: '16px', flexWrap: 'wrap' }}>
          <div>
            <CardTitle>Vault Ledger List</CardTitle>
            <CardDescription>Search, filter, and manage deliverable submissions</CardDescription>
          </div>
          
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
            {/* Status Filter Tabs */}
            <div style={{ display: 'flex', gap: '4px', background: 'var(--bg-color)', borderRadius: '8px', padding: '3px', border: '1px solid var(--border-color)' }}>
              {statusTabs.map(tab => (
                <button
                  key={tab.key}
                  onClick={() => setStatusFilter(tab.key)}
                  style={{
                    padding: '5px 12px',
                    borderRadius: '6px',
                    fontSize: '11px',
                    fontWeight: '600',
                    border: 'none',
                    cursor: 'pointer',
                    transition: 'all 0.2s',
                    backgroundColor: statusFilter === tab.key ? 'var(--primary)' : 'transparent',
                    color: statusFilter === tab.key ? '#fff' : 'var(--text-secondary)',
                  }}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Search */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', width: '240px', position: 'relative' }}>
              <Search size={16} style={{ position: 'absolute', left: '12px', color: 'var(--text-secondary)' }} />
              <input
                type="text"
                placeholder="Search files, contracts..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                style={{
                  width: '100%',
                  height: '34px',
                  paddingLeft: '36px',
                  paddingRight: '12px',
                  borderRadius: '8px',
                  border: '1px solid var(--border-color)',
                  backgroundColor: 'var(--bg-color)',
                  color: 'var(--text-primary)',
                  fontSize: '12px',
                  outline: 'none'
                }}
              />
            </div>
          </div>
        </CardHeader>
        
        <CardContent style={{ padding: '0px 32px 32px 32px' }}>
          {filteredDeliverables.length === 0 ? (
            <EmptyState
              icon={FolderLock}
              title="No Files Found"
              description={statusFilter !== 'all' 
                ? `No ${statusFilter} files match your search criteria.`
                : "No files match your query or have been uploaded to the vault yet."
              }
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHeaderCell>File Name</TableHeaderCell>
                  <TableHeaderCell>Contract</TableHeaderCell>
                  <TableHeaderCell>Uploaded By</TableHeaderCell>
                  <TableHeaderCell>Size</TableHeaderCell>
                  <TableHeaderCell>Uploaded At</TableHeaderCell>
                  <TableHeaderCell>Version</TableHeaderCell>
                  <TableHeaderCell>Status</TableHeaderCell>
                  <TableHeaderCell style={{ textAlign: 'right' }}>Actions</TableHeaderCell>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredDeliverables.map((d) => (
                  <TableRow key={d._id}>
                    <TableCell>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <FileCode size={18} style={{ color: 'var(--primary)' }} />
                        <div>
                          <span style={{ fontWeight: '600', display: 'block' }}>{d.fileName}</span>
                          {d.notes && <span className="text-muted" style={{ fontSize: '11px', fontStyle: 'italic' }}>Notes: {d.notes}</span>}
                          {d.status === 'rejected' && d.feedback && (
                            <span style={{ fontSize: '11px', color: 'var(--color-danger)', display: 'block', marginTop: '2px' }}>
                              Feedback: {d.feedback}
                            </span>
                          )}
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>{d.contractId?.title || 'Contract Node'}</TableCell>
                    <TableCell>{d.freelancerId?.username || 'Freelancer Node'}</TableCell>
                    <TableCell>{formatBytes(d.fileSize)}</TableCell>
                    <TableCell>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px' }}>
                        <Calendar size={13} className="text-muted" />
                        <span>{new Date(d.createdAt).toLocaleString()}</span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '11px', fontWeight: '700', color: 'var(--primary)', backgroundColor: 'rgba(37, 99, 235, 0.08)', padding: '2px 8px', borderRadius: '4px' }}>
                        <Tag size={10} /> V{d.version}
                      </span>
                    </TableCell>
                    <TableCell><Badge status={d.status} /></TableCell>
                    <TableCell style={{ textAlign: 'right' }}>
                      <div style={{ display: 'inline-flex', gap: '6px', alignItems: 'center', justifyContent: 'flex-end', flexWrap: 'wrap' }}>
                        {/* Download */}
                        <a
                          href={`/api/deliverables/${d._id}/download?token=${getAccessToken()}`}
                          download
                          style={{ textDecoration: 'none' }}
                        >
                          <Button variant="ghost" size="sm" icon={<Download size={14} />}>
                            Download
                          </Button>
                        </a>

                        {/* Client: Approve (only for 'uploaded' status deliverables) */}
                        {isClientOf(d) && d.status === 'uploaded' && (
                          <Button
                            variant="ghost"
                            size="sm"
                            style={{ color: 'var(--color-success)' }}
                            onClick={() => handleApprove(d._id)}
                            loading={reviewLoading}
                            icon={<CheckCircle size={14} />}
                          >
                            Approve
                          </Button>
                        )}

                        {/* Client: Reject (only for 'uploaded' status deliverables) */}
                        {isClientOf(d) && d.status === 'uploaded' && (
                          <Button
                            variant="ghost"
                            size="sm"
                            style={{ color: 'var(--color-danger)' }}
                            onClick={() => handleRejectOpen(d._id)}
                            icon={<XCircle size={14} />}
                          >
                            Reject
                          </Button>
                        )}

                        {/* Freelancer: Delete (only own submissions, not approved) */}
                        {isFreelancerOf(d) && d.status !== 'approved' && (
                          <Button
                            variant="ghost"
                            size="sm"
                            style={{ color: 'var(--color-danger)' }}
                            onClick={() => handleDelete(d._id)}
                            icon={<Trash2 size={14} />}
                          >
                            Delete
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

      {/* UPLOAD DELIVERABLE MODAL */}
      <Modal
        isOpen={showUploadModal}
        onClose={() => { setShowUploadModal(false); resetUploadState(); }}
        title="Secure Upload Vault"
        maxWidth="560px"
      >
        <form onSubmit={handleUploadSubmit} style={{ padding: '0px' }}>
          <p style={{ fontSize: '13px', color: 'var(--text-secondary)', marginBottom: '20px', lineHeight: '1.5' }}>
            Files uploaded here are indexed for version history, and can only be accessed by the contract client and assigned jurors.
          </p>

          {/* Contract Selector */}
          <div style={{ marginBottom: '16px' }}>
            <label style={{ display: 'block', fontSize: '12px', fontWeight: '600', marginBottom: '6px', color: 'var(--text-primary)' }}>
              Select Contract
            </label>
            <select
              value={selectedContractId}
              onChange={(e) => { setSelectedContractId(e.target.value); setSelectedMilestoneId(''); }}
              required
              style={{
                width: '100%',
                height: '40px',
                padding: '0 12px',
                borderRadius: '8px',
                border: '1px solid var(--border-color)',
                backgroundColor: 'var(--bg-color)',
                color: 'var(--text-primary)',
                fontSize: '13px',
                outline: 'none',
              }}
            >
              <option value="">-- Select an active contract --</option>
              {activeContracts.map(c => (
                <option key={c._id} value={c._id}>{c.title} (${c.totalAmount})</option>
              ))}
            </select>
            {activeContracts.length === 0 && (
              <p style={{ fontSize: '11px', color: 'var(--color-warning)', marginTop: '4px' }}>
                No active contracts found. A contract must be in ACTIVE status to upload deliverables.
              </p>
            )}
          </div>

          {/* Milestone Selector */}
          {selectedContractId && (
            <div style={{ marginBottom: '16px' }}>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: '600', marginBottom: '6px', color: 'var(--text-primary)' }}>
                Select Milestone
              </label>
              <select
                value={selectedMilestoneId}
                onChange={(e) => setSelectedMilestoneId(e.target.value)}
                required
                style={{
                  width: '100%',
                  height: '40px',
                  padding: '0 12px',
                  borderRadius: '8px',
                  border: '1px solid var(--border-color)',
                  backgroundColor: 'var(--bg-color)',
                  color: 'var(--text-primary)',
                  fontSize: '13px',
                  outline: 'none',
                }}
              >
                <option value="">-- Select milestone --</option>
                {availableMilestones.map(m => (
                  <option key={m._id} value={m._id}>{m.title} — ${m.amount} ({m.status})</option>
                ))}
              </select>
            </div>
          )}

          {/* Drag & Drop Upload Zone */}
          <div
            onDragEnter={handleDrag}
            onDragLeave={handleDrag}
            onDragOver={handleDrag}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            style={{
              border: `2px dashed ${dragActive ? 'var(--primary)' : 'var(--border-color)'}`,
              borderRadius: '12px',
              padding: '32px',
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
              onChange={handleFileChange}
              style={{ display: 'none' }}
            />
            <Upload size={28} style={{ color: dragActive ? 'var(--primary)' : 'var(--text-secondary)', marginBottom: '8px' }} />
            {uploadFile ? (
              <div>
                <p style={{ fontSize: '14px', fontWeight: '600', color: 'var(--text-primary)' }}>{uploadFile.name}</p>
                <p className="text-muted" style={{ fontSize: '12px' }}>{formatBytes(uploadFile.size)}</p>
              </div>
            ) : (
              <div>
                <p style={{ fontSize: '13px', fontWeight: '500', color: 'var(--text-primary)' }}>
                  Drag & drop your file here, or <span style={{ color: 'var(--primary)' }}>browse</span>
                </p>
                <p className="text-muted" style={{ fontSize: '11px', marginTop: '4px' }}>
                  Supports: PDF, ZIP, TXT, PNG, JPG • Max 10MB
                </p>
              </div>
            )}
          </div>

          {/* Progress Bar */}
          {uploadStatus !== 'idle' && (
            <div style={{ marginBottom: '16px' }}>
              <div style={{
                width: '100%',
                height: '6px',
                backgroundColor: 'var(--border-color)',
                borderRadius: '4px',
                overflow: 'hidden',
              }}>
                <div style={{
                  width: `${uploadProgress}%`,
                  height: '100%',
                  backgroundColor: uploadStatus === 'error' ? 'var(--color-danger)' : uploadStatus === 'success' ? 'var(--color-success)' : 'var(--primary)',
                  borderRadius: '4px',
                  transition: 'width 0.3s ease',
                }} />
              </div>
              <p style={{ fontSize: '11px', marginTop: '4px', color: 'var(--text-secondary)', textAlign: 'center' }}>
                {uploadStatus === 'uploading' && `Uploading... ${Math.round(uploadProgress)}%`}
                {uploadStatus === 'success' && 'Upload successful!'}
                {uploadStatus === 'error' && 'Upload failed. Please try again.'}
              </p>
            </div>
          )}

          {/* Notes */}
          <Input
            label="Submission Notes (optional)"
            type="textarea"
            value={uploadNotes}
            onChange={(e) => setUploadNotes(e.target.value)}
            placeholder="Describe changes or deliverable details..."
          />

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '20px' }}>
            <Button type="button" variant="ghost" onClick={() => { setShowUploadModal(false); resetUploadState(); }}>
              Cancel
            </Button>
            <Button type="submit" loading={uploadLoading} icon={<Upload size={16} />}>
              Upload File
            </Button>
          </div>
        </form>
      </Modal>

      {/* REJECT DELIVERABLE MODAL */}
      <Modal
        isOpen={showRejectModal}
        onClose={() => { setShowRejectModal(false); setRejectTargetId(null); setRejectFeedback(''); }}
        title="Reject Deliverable"
        maxWidth="450px"
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <p style={{ fontSize: '13px', color: 'var(--text-secondary)', lineHeight: '1.5' }}>
            Provide detailed feedback explaining what revisions are needed. The freelancer will be notified and can re-submit.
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
            <Button type="button" variant="ghost" onClick={() => { setShowRejectModal(false); setRejectTargetId(null); }}>
              Cancel
            </Button>
            <Button variant="danger" loading={reviewLoading} onClick={handleRejectSubmit} icon={<XCircle size={16} />}>
              Reject with Feedback
            </Button>
          </div>
        </div>
      </Modal>

      {/* TOAST */}
      {toastMessage && (
        <div className="toast-container" style={{ position: 'fixed', bottom: '24px', right: '24px', zIndex: 1000 }}>
          <Toast message={toastMessage} timestamp={toastTimestamp} />
        </div>
      )}
    </div>
  );
};

export default SubmissionVaultPage;
