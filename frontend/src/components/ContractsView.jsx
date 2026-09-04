import React, { useEffect, useState, useRef } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import { apiFetch, getAccessToken } from '../utils/api.js';
import { 
  FileText, 
  Plus, 
  FileCode, 
  X, 
  Upload, 
  Download, 
  History,
  AlertTriangle,
  FolderOpen,
  DollarSign,
  Calendar,
  CheckCircle,
  FileCheck,
  ChevronRight,
  ChevronLeft,
  Search
} from 'lucide-react';
import { Button } from './ui/Button.jsx';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from './ui/Card.jsx';
import { Modal } from './ui/Modal.jsx';
import { Badge } from './ui/Badge.jsx';
import { Input } from './ui/Input.jsx';
import { Table, TableHeader, TableBody, TableRow, TableCell, TableHeaderCell } from './ui/Table.jsx';
import { EmptyState } from './ui/EmptyState.jsx';
import { Loader } from './ui/Loader.jsx';
import { Toast } from './ui/Toast.jsx';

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
  
  // Escrow Proposal Acceptance Workflow UI State
  const [actionLoading, setActionLoading] = useState(false);
  const [showRejectConfirmModal, setShowRejectConfirmModal] = useState(false);
  const [rejectTargetId, setRejectTargetId] = useState(null);
  const [toastMessage, setToastMessage] = useState(null);
  const [toastTimestamp, setToastTimestamp] = useState(null);

  const triggerToast = (msg) => {
    setToastMessage(msg);
    setToastTimestamp(new Date());
    setTimeout(() => {
      setToastMessage(null);
    }, 5000);
  };
  
  // Create Contract Form State
  const [createStep, setCreateStep] = useState(1);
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
  const [uploadProgress, setUploadProgress] = useState(0);
  const [dragActive, setDragActive] = useState(false);
  const [uploadStatus, setUploadStatus] = useState('idle'); // 'idle' | 'uploading' | 'success' | 'error'
  const fileInputRef = useRef(null);

  // Dispute Form State
  const [disputeReason, setDisputeReason] = useState('');
  const [disputeDesc, setDisputeDesc] = useState('');
  const [disputeLoading, setDisputeLoading] = useState(false);

  // Reject Milestone Feedback State
  const [rejectFeedback, setRejectFeedback] = useState('');
  const [showRejectFormFor, setShowRejectFormFor] = useState(null);

  // Contract list filter/search
  const [contractSearch, setContractSearch] = useState('');
  const [contractStatusFilter, setContractStatusFilter] = useState('all');

  // Fetch contracts
  const fetchContracts = async () => {
    try {
      setLoading(true);
      const res = await apiFetch('/contracts');
      const data = await res.json();
      if (res.ok) {
        setContracts(data.data);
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
    if (e) e.preventDefault();

    // Step 1 Validation
    if (!newTitle.trim()) {
      triggerToast('Please provide a Contract Title in Step 1.');
      setCreateStep(1);
      return;
    }
    if (!newFreelancerId) {
      triggerToast('Please select a Freelancer Node in Step 1.');
      setCreateStep(1);
      return;
    }
    if (!newTotal || Number(newTotal) <= 0) {
      triggerToast('Please enter a valid Total Vault Budget in Step 1.');
      setCreateStep(1);
      return;
    }
    if (!newDesc.trim()) {
      triggerToast('Please enter Agreement Scope & Guidelines in Step 1.');
      setCreateStep(1);
      return;
    }

    // Step 2 Validation
    if (!newMilestones || newMilestones.length === 0) {
      triggerToast('At least one milestone is required.');
      return;
    }

    for (let i = 0; i < newMilestones.length; i++) {
      const m = newMilestones[i];
      if (!m.title.trim()) {
        triggerToast(`Milestone #${i + 1} requires a title.`);
        return;
      }
      if (!m.amount || Number(m.amount) <= 0) {
        triggerToast(`Milestone #${i + 1} requires a valid positive amount.`);
        return;
      }
      if (!m.dueDate) {
        triggerToast(`Milestone #${i + 1} requires a due date.`);
        return;
      }
    }

    const sum = newMilestones.reduce((acc, m) => acc + Number(m.amount), 0);
    if (Math.abs(sum - Number(newTotal)) > 0.01) {
      triggerToast(`The sum of milestones ($${sum}) must equal the contract total ($${newTotal}).`);
      return;
    }

    const formattedMilestones = newMilestones.map((m) => ({
      title: m.title.trim(),
      description: m.description?.trim() || `Deliverables for ${m.title.trim()}`,
      amount: Number(m.amount),
      dueDate: m.dueDate
    }));

    const payload = {
      freelancer: newFreelancerId,
      title: newTitle.trim(),
      description: newDesc.trim(),
      totalAmount: Number(newTotal),
      milestones: formattedMilestones
    };

    try {
      const res = await apiFetch('/contracts', {
        method: 'POST',
        body: JSON.stringify(payload)
      });

      const data = await res.json();

      if (res.ok && data.success) {
        triggerToast('Draft Escrow created successfully!');
        setShowCreateModal(false);
        await fetchContracts();
        // Reset state
        setNewTitle('');
        setNewDesc('');
        setNewTotal('');
        setNewFreelancerId('');
        setNewMilestones([{ title: 'Milestone 1', description: 'Phase 1 Deliverables', amount: '', dueDate: '' }]);
        setCreateStep(1);
      } else {
        const errorMsg = data.error || 'Failed to create contract';
        triggerToast(errorMsg);
      }
    } catch (err) {
      console.error('Exception during contract creation:', err);
      triggerToast('Error creating contract: ' + (err.message || 'Network error'));
    }
  };

  // Propose Contract (PATCH /api/vaults/:id/propose)
  const handleProposeContract = async (id) => {
    const originalContracts = [...contracts];
    const originalSelected = selectedContract ? { ...selectedContract } : null;

    // Optimistic UI Update
    setContracts(prev => prev.map(c => c._id === id ? { ...c, status: 'PROPOSED' } : c));
    if (selectedContract && selectedContract._id === id) {
      setSelectedContract(prev => ({ ...prev, status: 'PROPOSED' }));
    }

    try {
      setActionLoading(true);
      const res = await apiFetch(`/vaults/${id}/propose`, { method: 'PATCH' });
      const data = await res.json();
      if (res.ok) {
        triggerToast('Escrow proposal submitted successfully!');
        fetchContracts();
      } else {
        setContracts(originalContracts);
        setSelectedContract(originalSelected);
        triggerToast(data.error || 'Failed to propose escrow.');
      }
    } catch (err) {
      setContracts(originalContracts);
      setSelectedContract(originalSelected);
      triggerToast('Network error while proposing escrow.');
      console.error(err);
    } finally {
      setActionLoading(false);
    }
  };

  // Accept Contract (PATCH /api/vaults/:id/accept)
  const handleAcceptContract = async (id) => {
    const originalContracts = [...contracts];
    const originalSelected = selectedContract ? { ...selectedContract } : null;

    // Optimistic UI Update
    setContracts(prev => prev.map(c => c._id === id ? { ...c, status: 'ACCEPTED' } : c));
    if (selectedContract && selectedContract._id === id) {
      setSelectedContract(prev => ({ ...prev, status: 'ACCEPTED' }));
    }

    try {
      setActionLoading(true);
      const res = await apiFetch(`/vaults/${id}/accept`, { method: 'PATCH' });
      const data = await res.json();
      if (res.ok) {
        triggerToast('Escrow proposal accepted!');
        fetchContracts();
      } else {
        setContracts(originalContracts);
        setSelectedContract(originalSelected);
        triggerToast(data.error || 'Failed to accept proposal.');
      }
    } catch (err) {
      setContracts(originalContracts);
      setSelectedContract(originalSelected);
      triggerToast('Network error while accepting proposal.');
      console.error(err);
    } finally {
      setActionLoading(false);
    }
  };

  // Reject Contract Trigger
  const handleRejectContract = (id) => {
    setRejectTargetId(id);
    setShowRejectConfirmModal(true);
  };

  // Confirm Reject (PATCH /api/vaults/:id/reject)
  const confirmRejectContract = async () => {
    if (!rejectTargetId) return;
    const id = rejectTargetId;
    const originalContracts = [...contracts];
    const originalSelected = selectedContract ? { ...selectedContract } : null;

    // Optimistic UI Update
    setContracts(prev => prev.map(c => c._id === id ? { ...c, status: 'REJECTED' } : c));
    if (selectedContract && selectedContract._id === id) {
      setSelectedContract(prev => ({ ...prev, status: 'REJECTED' }));
    }

    try {
      setActionLoading(true);
      setShowRejectConfirmModal(false);
      const res = await apiFetch(`/vaults/${id}/reject`, { method: 'PATCH' });
      const data = await res.json();
      if (res.ok) {
        triggerToast('Escrow proposal rejected.');
        fetchContracts();
      } else {
        setContracts(originalContracts);
        setSelectedContract(originalSelected);
        triggerToast(data.error || 'Failed to reject proposal.');
      }
    } catch (err) {
      setContracts(originalContracts);
      setSelectedContract(originalSelected);
      triggerToast('Network error while rejecting proposal.');
      console.error(err);
    } finally {
      setActionLoading(false);
      setRejectTargetId(null);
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

  // Deposit Funds (PATCH /api/vaults/:id/deposit)
  const handleDepositFunds = async (id) => {
    const originalContracts = [...contracts];
    const originalSelected = selectedContract ? { ...selectedContract } : null;

    // Optimistic UI Update
    setContracts(prev => prev.map(c => c._id === id ? { ...c, status: 'active' } : c));
    if (selectedContract && selectedContract._id === id) {
      setSelectedContract(prev => ({ ...prev, status: 'active' }));
    }

    try {
      setActionLoading(true);
      const res = await apiFetch(`/vaults/${id}/deposit`, { method: 'PATCH' });
      const data = await res.json();
      if (res.ok) {
        triggerToast('Escrow funds deposited successfully! Contract is now ACTIVE.');
        fetchContracts();
      } else {
        setContracts(originalContracts);
        setSelectedContract(originalSelected);
        triggerToast(data.error || 'Failed to deposit funds.');
      }
    } catch (err) {
      setContracts(originalContracts);
      setSelectedContract(originalSelected);
      triggerToast('Network error during deposit.');
      console.error(err);
    } finally {
      setActionLoading(false);
    }
  };

  // Drag and Drop files handlers
  const handleDrag = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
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

  const triggerFileSelect = () => {
    fileInputRef.current.click();
  };

  // Deliverable Upload Form Submit with animated progress
  const handleUploadDeliverable = async (e) => {
    e.preventDefault();
    if (!uploadFile) {
      alert('Please select a file to upload.');
      return;
    }
    setUploadLoading(true);
    setUploadStatus('uploading');
    setUploadProgress(10);

    // Simulate progress bar movement for visual feedback
    const interval = setInterval(() => {
      setUploadProgress(prev => {
        if (prev >= 90) {
          clearInterval(interval);
          return 90;
        }
        return prev + 15;
      });
    }, 200);

    try {
      const formData = new FormData();
      formData.append('contractId', selectedContract._id);
      formData.append('milestoneId', selectedMilestoneId);
      formData.append('notes', uploadNotes);
      formData.append('file', uploadFile);

      const res = await apiFetch('/deliverables', {
        method: 'POST',
        body: formData,
      });

      const data = await res.json();
      clearInterval(interval);

      if (res.ok) {
        setUploadProgress(100);
        setUploadStatus('success');
        setTimeout(() => {
          setShowUploadModal(false);
          setUploadFile(null);
          setUploadNotes('');
          setUploadStatus('idle');
          setUploadProgress(0);
          fetchContracts();
        }, 1500);
      } else {
        setUploadStatus('error');
        alert(data.error || 'Failed to upload file');
      }
    } catch {
      clearInterval(interval);
      setUploadStatus('error');
      alert('Error during upload');
    } finally {
      setUploadLoading(false);
    }
  };

  // Approve Milestone
  const handleApproveMilestone = async (mId) => {
    try {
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
    } catch {
      alert('Error raising dispute');
    } finally {
      setDisputeLoading(false);
    }
  };

  const handleNextStep = () => {

    if (!newTitle.trim()) {
      triggerToast('Please enter a Contract Agreement Title.');
      return;
    }
    if (!newFreelancerId) {
      triggerToast('Please select a Freelancer Node.');
      return;
    }
    if (!newTotal || Number(newTotal) <= 0) {
      triggerToast('Please enter a valid Total Vault Budget.');
      return;
    }
    if (!newDesc.trim()) {
      triggerToast('Please provide Agreement Scope & Guidelines.');
      return;
    }

    setCreateStep(2);
  };

  return (
    <div className="contracts-container animate-fade-in">
      <div className="contracts-layout">
        {/* CONTRACTS SIDE LIST */}
        <div className="contracts-sidebar glass-panel" style={{ backgroundColor: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: '16px' }}>
          <div className="sidebar-header">
            <h3>Milestone Vaults</h3>
            {user.role === 'client' && (
              <Button onClick={() => { setCreateStep(1); setShowCreateModal(true); }} size="sm" icon={<Plus size={16} />} style={{ height: '32px', padding: '6px 12px' }}>
                New
              </Button>
            )}
          </div>

          {/* Search */}
          <div style={{ padding: '0 12px 8px', position: 'relative' }}>
            <Search size={14} style={{ position: 'absolute', left: '22px', top: '10px', color: 'var(--text-secondary)' }} />
            <input
              type="text"
              placeholder="Search contracts..."
              value={contractSearch}
              onChange={(e) => setContractSearch(e.target.value)}
              style={{
                width: '100%',
                height: '34px',
                paddingLeft: '32px',
                paddingRight: '10px',
                borderRadius: '8px',
                border: '1px solid var(--border-color)',
                backgroundColor: 'var(--bg-color)',
                color: 'var(--text-primary)',
                fontSize: '12px',
                outline: 'none',
                boxSizing: 'border-box',
              }}
            />
          </div>

          {/* Status Filter Tabs */}
          <div style={{ display: 'flex', gap: '2px', padding: '0 12px 10px', flexWrap: 'wrap' }}>
            {[
              { key: 'all', label: 'All' },
              { key: 'pending', label: 'Pending' },
              { key: 'active', label: 'Active' },
              { key: 'completed', label: 'Done' },
              { key: 'rejected', label: 'Rejected' },
            ].map(tab => (
              <button
                key={tab.key}
                onClick={() => setContractStatusFilter(tab.key)}
                style={{
                  padding: '3px 8px',
                  borderRadius: '6px',
                  fontSize: '10px',
                  fontWeight: '600',
                  border: 'none',
                  cursor: 'pointer',
                  transition: 'all 0.2s',
                  backgroundColor: contractStatusFilter === tab.key ? 'var(--primary)' : 'rgba(100,116,139,0.08)',
                  color: contractStatusFilter === tab.key ? '#fff' : 'var(--text-secondary)',
                }}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="contracts-list">
            {loading ? (
              <Loader message="" />
            ) : contracts.length === 0 ? (
              <p className="empty-msg">No active security escrows found.</p>
            ) : (() => {
              const filteredContracts = contracts.filter(c => {
                // Search filter
                if (contractSearch && !c.title?.toLowerCase().includes(contractSearch.toLowerCase())) return false;
                // Status filter
                if (contractStatusFilter === 'all') return true;
                const s = (c.status || '').toLowerCase();
                if (contractStatusFilter === 'pending') return s === 'proposed' || s === 'draft' || s === 'accepted';
                if (contractStatusFilter === 'active') return s === 'active';
                if (contractStatusFilter === 'completed') return s === 'completed';
                if (contractStatusFilter === 'rejected') return s === 'rejected' || s === 'cancelled';
                return true;
              });
              return filteredContracts.length === 0 ? (
                <p className="empty-msg">No contracts match this filter.</p>
              ) : filteredContracts.map((c) => (
                <div
                  key={c._id}
                  onClick={() => setSelectedContract(c)}
                  className={`contract-item-row ${selectedContract?._id === c._id ? 'active' : ''}`}
                >
                  <FileText size={18} style={{ color: selectedContract?._id === c._id ? 'var(--primary)' : 'var(--text-secondary)' }} />
                  <div className="item-details">
                    <h4>{c.title}</h4>
                    <div className="row-tags">
                      <span className="amount-label">${c.totalAmount}</span>
                      <Badge status={c.status} />
                    </div>
                  </div>
                </div>
              ))
            })()}
          </div>
        </div>

        {/* CONTRACT DETAIL VIEW */}
        <div className="contract-detail-panel glass-panel" style={{ backgroundColor: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: '16px' }}>
          {selectedContract ? (
            <div className="detail-scroll">
              <div className="detail-header">
                <div>
                  <Badge status={selectedContract.status} />
                  <h2>{selectedContract.title}</h2>
                  <p className="text-muted" style={{ fontSize: '12px', marginTop: '4px' }}>Vault Signature: {selectedContract._id}</p>
                </div>
                <div className="detail-actions">
                  {selectedContract.status?.toUpperCase() === 'DRAFT' && user.role === 'client' && (
                    <Button 
                      loading={actionLoading} 
                      onClick={() => handleProposeContract(selectedContract._id)}
                    >
                      Propose Escrow
                    </Button>
                  )}
                    {selectedContract.status === 'ACCEPTED' && user.role === 'client' && (
                      <Button
                        variant="primary"
                        onClick={() => handleDepositFunds(selectedContract._id)}
                      >
                        Deposit Funds
                      </Button>
                    )}
                  {selectedContract.status?.toUpperCase() === 'PROPOSED' && user.role === 'freelancer' && (
                    <>
                      <Button 
                        loading={actionLoading} 
                        variant="secondary" 
                        onClick={() => handleAcceptContract(selectedContract._id)}
                      >
                        Accept Proposal
                      </Button>
                      <Button 
                        loading={actionLoading} 
                        variant="danger" 
                        onClick={() => handleRejectContract(selectedContract._id)}
                      >
                        Reject Proposal
                      </Button>
                    </>
                  )}
                  {(selectedContract.status?.toUpperCase() === 'DRAFT' || selectedContract.status?.toUpperCase() === 'PROPOSED') && user.role === 'client' && (
                    <Button 
                      variant="outline" 
                      onClick={() => handleCancelContract(selectedContract._id)}
                    >
                      Withdraw Proposal
                    </Button>
                  )}
                  {selectedContract.status?.toUpperCase() === 'ACCEPTED' && (
                    <Badge status="completed">Accepted</Badge>
                  )}
                </div>
              </div>

              <div className="detail-body">
                <div className="metadata-grid">
                  <div className="meta-box">
                    <span>Depositing Client Node</span>
                    <p>{selectedContract.client.username || 'Client Node'}</p>
                  </div>
                  <div className="meta-box">
                    <span>Receiving Freelancer Node</span>
                    <p>{selectedContract.freelancer.username || 'Freelancer Node'}</p>
                  </div>
                  <div className="meta-box">
                    <span>Escrow Value Hold</span>
                    <p style={{ color: 'var(--primary)' }}>${selectedContract.totalAmount}</p>
                  </div>
                </div>

                <div className="description-section">
                  <h3>Project Specifications & Scope</h3>
                  <p>{selectedContract.description}</p>
                </div>

                {/* MILESTONES LIST */}
                <div className="milestones-section">
                  <h3>Assigned Milestone Vaults ({selectedContract.milestones.length})</h3>
                  <div className="milestones-list">
                    {selectedContract.milestones.map((m) => (
                      <div key={m._id} className="milestone-card">
                        <div className="milestone-card-header">
                          <div>
                            <h4>{m.title}</h4>
                            <p className="text-muted" style={{ fontSize: '13px' }}>{m.description}</p>
                          </div>
                          <div className="milestone-status-badge">
                            <span className="milestone-amount">${m.amount}</span>
                            <Badge status={m.status} />
                          </div>
                        </div>

                        <div className="milestone-footer">
                          <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                            <Calendar size={14} /> Due Date: {new Date(m.dueDate).toLocaleDateString()}
                          </span>
                          
                          <div className="milestone-actions">
                            {/* Vault submission history download */}
                            {(m.status === 'submitted' || m.status === 'approved' || m.status === 'rejected' || m.status === 'disputed') && (
                              <Button variant="ghost" onClick={() => viewSubmissionHistory(m._id)} icon={<History size={14} />} size="sm">
                                Vault History
                              </Button>
                            )}

                            {/* Freelancer submits work */}
                            {selectedContract.status === 'active' && m.status !== 'approved' && m.status !== 'disputed' && user.role === 'freelancer' && (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => {
                                  setSelectedMilestoneId(m._id);
                                  setUploadStatus('idle');
                                  setUploadFile(null);
                                  setShowUploadModal(true);
                                }}
                                icon={<Upload size={14} />}
                              >
                                Upload Deliverable
                              </Button>
                            )}

                            {/* Client approves/rejects work */}
                            {selectedContract.status === 'active' && m.status === 'submitted' && user.role === 'client' && (
                              <>
                                <Button size="sm" onClick={() => handleApproveMilestone(m._id)} icon={<FileCheck size={14} />}>
                                  Release Escrow
                                </Button>
                                <Button size="sm" variant="outline" onClick={() => setShowRejectFormFor(m._id)}>
                                  Revise
                                </Button>
                              </>
                            )}

                            {/* Dispute raise triggers */}
                            {selectedContract.status === 'active' && m.status !== 'approved' && m.status !== 'disputed' && (
                              <Button
                                size="sm"
                                variant="danger"
                                onClick={() => {
                                  setSelectedMilestoneId(m._id);
                                  setShowDisputeModal(true);
                                }}
                                icon={<AlertTriangle size={14} />}
                              >
                                Dispute
                              </Button>
                            )}
                          </div>
                        </div>

                        {/* Revision Reject Form */}
                        {showRejectFormFor === m._id && (
                          <form onSubmit={(e) => handleRejectMilestone(e, m._id)} className="reject-revision-form animate-fade-in">
                            <Input
                              label="Revision Requirements"
                              type="textarea"
                              required
                              value={rejectFeedback}
                              onChange={(e) => setRejectFeedback(e.target.value)}
                              placeholder="Describe what modifications must be applied by the freelancer node..."
                            />
                            <div className="form-actions">
                              <Button type="submit" variant="danger" size="sm">Submit Revision</Button>
                              <Button type="button" variant="outline" size="sm" onClick={() => setShowRejectFormFor(null)}>Cancel</Button>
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
            <EmptyState
              icon={FolderOpen}
              title="Select a Milestone Vault"
              description="Explore details of security agreements, upload deliverables, or monitor active arbitration ballots."
            />
          )}
        </div>
      </div>

      {/* CREATE CONTRACT DRAFT MODAL */}
      <Modal
        isOpen={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        title="Initiate Escrow Agreement"
        maxWidth="600px"
      >
        <div className="modal-steps-indicator">
          <div className={`step-node ${createStep >= 1 ? 'active' : ''} ${createStep > 1 ? 'completed' : ''}`}>
            <span>1. Core Details</span>
            {createStep > 1 && <ChevronRight size={14} />}
          </div>
          <div className={`step-node ${createStep === 2 ? 'active' : ''}`}>
            <span>2. Milestone Allocations</span>
          </div>
        </div>

        <form noValidate onSubmit={handleCreateContract} style={{ padding: '0px' }}>
          {createStep === 1 ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <Input 
                label="Contract Agreement Title" 
                required 
                type="text" 
                value={newTitle} 
                onChange={(e) => setNewTitle(e.target.value)} 
                placeholder="e.g. Production Web Design Integration" 
              />
              
              <Input 
                label="Freelancer Target Node" 
                type="select"
                required 
                value={newFreelancerId} 
                onChange={(e) => setNewFreelancerId(e.target.value)}
              >
                <option value="">-- Select Freelancer Node --</option>
                {freelancers.map(f => (
                  <option key={f._id} value={f._id}>{f.username} ({f.email})</option>
                ))}
              </Input>

              <Input 
                label="Total Vault Budget ($)" 
                required 
                type="number" 
                min="0" 
                value={newTotal} 
                onChange={(e) => setNewTotal(e.target.value)} 
                placeholder="500" 
                icon={<DollarSign size={16} />}
              />

              <Input 
                label="Agreement Scope & Guidelines" 
                type="textarea"
                required 
                value={newDesc} 
                onChange={(e) => setNewDesc(e.target.value)} 
                placeholder="Describe specifications and milestone expectations..." 
              />

              <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '12px' }}>
                <Button type="button" onClick={handleNextStep} iconRight={<ChevronRight size={16} />}>
                  Continue
                </Button>
              </div>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div className="form-milestones-list">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                  <label style={{ fontWeight: '600', color: 'var(--text-primary)' }}>Milestone Breakdown</label>
                  <Button type="button" variant="outline" size="sm" onClick={addMilestoneRow}>
                    + Add Milestone
                  </Button>
                </div>
                
                {newMilestones.map((m, idx) => (
                  <div key={idx} style={{ 
                    display: 'flex', 
                    flexDirection: 'column',
                    gap: '8px',
                    marginBottom: '12px',
                    padding: '12px',
                    border: '1px solid var(--border-color)',
                    borderRadius: '8px',
                    backgroundColor: 'var(--bg-color)'
                  }}>
                    <div style={{ display: 'flex', gap: '12px', alignItems: 'flex-end' }}>
                      <div style={{ flex: 2 }}>
                        <Input 
                          required 
                          type="text" 
                          value={m.title} 
                          onChange={(e) => updateMilestoneField(idx, 'title', e.target.value)} 
                          placeholder="Milestone Title" 
                          style={{ height: '38px' }}
                        />
                      </div>
                      <div style={{ flex: 1 }}>
                        <Input 
                          required 
                          type="number" 
                          min="0" 
                          value={m.amount} 
                          onChange={(e) => updateMilestoneField(idx, 'amount', e.target.value)} 
                          placeholder="Amt ($)" 
                          style={{ height: '38px' }}
                        />
                      </div>
                      <div style={{ flex: 1 }}>
                        <Input 
                          required 
                          type="date" 
                          value={m.dueDate} 
                          onChange={(e) => updateMilestoneField(idx, 'dueDate', e.target.value)} 
                          style={{ height: '38px' }}
                        />
                      </div>
                      {newMilestones.length > 1 && (
                        <Button type="button" variant="ghost" size="sm" onClick={() => removeMilestoneRow(idx)} style={{ height: '38px', color: 'var(--color-danger)' }}>
                          <X size={16} />
                        </Button>
                      )}
                    </div>
                    <div>
                      <Input
                        type="text"
                        value={m.description || ''}
                        onChange={(e) => updateMilestoneField(idx, 'description', e.target.value)}
                        placeholder="Milestone Description (optional)"
                        style={{ height: '34px', fontSize: '13px' }}
                      />
                    </div>
                  </div>
                ))}
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '12px' }}>
                <Button type="button" variant="outline" onClick={() => setCreateStep(1)} icon={<ChevronLeft size={16} />}>
                  Back
                </Button>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <Button type="button" variant="ghost" onClick={() => setShowCreateModal(false)}>Cancel</Button>
                  <Button type="submit">Create Draft Escrow</Button>
                </div>
              </div>
            </div>
          )}
        </form>
      </Modal>

      {/* DELIVERABLE UPLOAD MODAL */}
      <Modal
        isOpen={showUploadModal}
        onClose={() => setShowUploadModal(false)}
        title="Secure Upload Vault"
        maxWidth="500px"
      >
        <form onSubmit={handleUploadDeliverable} style={{ padding: '0px' }}>
          <p className="modal-info">Files uploaded here are encrypted, indexed for version history, and can only be accessed by the client and dispute jurors.</p>
          
          <div 
            className={`upload-zone ${dragActive ? 'drag-active' : ''}`}
            onDragEnter={handleDrag}
            onDragOver={handleDrag}
            onDragLeave={handleDrag}
            onDrop={handleDrop}
            onClick={triggerFileSelect}
            style={{ marginTop: '12px' }}
          >
            <input 
              ref={fileInputRef}
              type="file" 
              style={{ display: 'none' }} 
              onChange={handleFileChange}
            />
            {uploadStatus === 'idle' && (
              <>
                <Upload size={32} style={{ color: 'var(--text-secondary)' }} />
                <p>Drag and drop work deliverables here, or <strong>browse files</strong></p>
                <span>PDF, PNG, JPEG, ZIP, TXT (Max 10MB)</span>
              </>
            )}
            
            {uploadStatus === 'uploading' && (
              <div style={{ width: '100%' }}>
                <Loader message={`Uploading: ${uploadFile?.name || 'file'}`} />
                <div style={{ width: '100%', height: '6px', backgroundColor: 'var(--border-color)', borderRadius: '4px', overflow: 'hidden', marginTop: '8px' }}>
                  <div style={{ height: '100%', width: `${uploadProgress}%`, backgroundColor: 'var(--primary)', transition: 'width 0.2s ease' }} />
                </div>
                <span style={{ fontSize: '11px', marginTop: '4px', display: 'block' }}>{uploadProgress}% processed</span>
              </div>
            )}

            {uploadStatus === 'success' && (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px' }}>
                <CheckCircle size={36} style={{ color: 'var(--color-success)' }} />
                <p style={{ color: 'var(--color-success)' }}>Submission Vault Sealed Successfully!</p>
                <span>Version metadata logged</span>
              </div>
            )}

            {uploadStatus === 'error' && (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px' }}>
                <AlertTriangle size={36} style={{ color: 'var(--color-danger)' }} />
                <p style={{ color: 'var(--color-danger)' }}>Upload Failed</p>
                <span>Please try again</span>
              </div>
            )}
          </div>

          {uploadFile && uploadStatus === 'idle' && (
            <div className="file-preview-box">
              <div className="file-preview-details">
                <FileText size={18} style={{ color: 'var(--primary)' }} />
                <div>
                  <span>{uploadFile.name}</span>
                  <p style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>{Math.round(uploadFile.size / 1024)} KB</p>
                </div>
              </div>
              <Button type="button" variant="ghost" size="sm" onClick={() => setUploadFile(null)} style={{ color: 'var(--color-danger)', padding: '4px' }}>
                <X size={16} />
              </Button>
            </div>
          )}

          <div style={{ marginTop: '16px' }}>
            <Input 
              label="Submission Comments / Release Notes" 
              type="textarea"
              value={uploadNotes} 
              onChange={(e) => setUploadNotes(e.target.value)} 
              placeholder="Specify production links, documentation hashes, or changes made..." 
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '20px' }}>
            <Button type="button" variant="ghost" onClick={() => setShowUploadModal(false)}>Cancel</Button>
            <Button type="submit" disabled={uploadLoading || !uploadFile}>
              {uploadLoading ? 'Processing...' : 'Seal Submission'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* SUBMISSION HISTORY VAULT MODAL */}
      <Modal
        isOpen={showHistoryModal}
        onClose={() => setShowHistoryModal(false)}
        title="Submission Vault History"
        maxWidth="600px"
      >
        <div className="history-timeline" style={{ padding: '0px' }}>
          {historyList.length === 0 ? (
            <EmptyState
              icon={History}
              title="No upload logs"
              description="No historical versions uploaded to this milestone vault."
            />
          ) : (
            historyList.map((hist) => (
              <div key={hist._id} className="history-item">
                <div className="history-header">
                  <div>
                    <h4>Version {hist.version}</h4>
                    <Badge status={hist.status === 'uploaded' ? 'submitted' : hist.status} />
                  </div>
                  <a href={`/api/deliverables/${hist._id}/download?token=${getAccessToken()}`} className="btn btn-outline btn-sm" style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', height: '32px' }}>
                    <Download size={14} /> Download ({Math.round(hist.fileSize / 1024)} KB)
                  </a>
                </div>
                <p className="file-name-label" style={{ fontSize: '13px', fontWeight: '600' }}>File: {hist.fileName}</p>
                {hist.notes && <p className="history-notes">Notes: {hist.notes}</p>}
                {hist.feedback && <p className="history-feedback">Revision Feedback: {hist.feedback}</p>}
                <span className="history-date">Logged: {new Date(hist.createdAt).toLocaleString()}</span>
              </div>
            ))
          )}
        </div>
      </Modal>

      {/* DISPUTE RAISING MODAL */}
      <Modal
        isOpen={showDisputeModal}
        onClose={() => setShowDisputeModal(false)}
        title="File Peer Jury Dispute Ballot"
        maxWidth="500px"
      >
        <form onSubmit={handleRaiseDispute} style={{ padding: '0px' }}>
          <p className="modal-danger-info">Warning: Raising a dispute freezes active escrow releases. A panel of 3 independent jurors will review notes, specifications, and version histories to vote on final release consensus.</p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', marginTop: '12px' }}>
            <Input 
              label="Dispute Reason / Claim Title" 
              required 
              type="text" 
              value={disputeReason} 
              onChange={(e) => setDisputeReason(e.target.value)} 
              placeholder="e.g. Incomplete scope or missing document details" 
            />
            <Input 
              label="Detailed Evidence & Specifications Arguments" 
              type="textarea"
              required 
              value={disputeDesc} 
              onChange={(e) => setDisputeDesc(e.target.value)} 
              placeholder="Describe what specifications were unmet, deliverables that failed, or arguments in favor of your case..." 
            />
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '20px' }}>
            <Button type="button" variant="ghost" onClick={() => setShowDisputeModal(false)}>Cancel</Button>
            <Button type="submit" variant="danger" disabled={disputeLoading}>
              {disputeLoading ? 'Filing Dispute...' : 'File Dispute'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* CONFIRM REJECT PROPOSAL MODAL */}
      <Modal
        isOpen={showRejectConfirmModal}
        onClose={() => { setShowRejectConfirmModal(false); setRejectTargetId(null); }}
        title="Confirm Reject Escrow Proposal"
        maxWidth="400px"
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <p style={{ fontSize: '14px', color: 'var(--text-secondary)', lineHeight: '1.5' }}>
            Are you sure you want to reject this escrow proposal? This action cannot be undone and will transition the vault status to REJECTED.
          </p>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '16px' }}>
            <Button type="button" variant="ghost" onClick={() => { setShowRejectConfirmModal(false); setRejectTargetId(null); }}>
              Cancel
            </Button>
            <Button type="button" variant="danger" loading={actionLoading} onClick={confirmRejectContract}>
              Reject Proposal
            </Button>
          </div>
        </div>
      </Modal>

      {/* TOAST NOTIFICATION GRID */}
      {toastMessage && (
        <div className="toast-container" style={{ position: 'fixed', bottom: '24px', right: '24px', zIndex: 1000 }}>
          <Toast message={toastMessage} timestamp={toastTimestamp} />
        </div>
      )}
    </div>
  );
};

export default ContractsView;
