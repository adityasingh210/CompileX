import { useState, useEffect } from 'react';
import { X } from 'lucide-react';
import axiosClient from '../utils/axiosClient';

const STATUS_LABELS = {
  accepted: 'Accepted',
  wrong: 'Wrong Answer',
  error: 'Error',
  pending: 'Pending',
};

const getStatusBadgeClass = (status) => {
  switch ((status || '').toLowerCase()) {
    case 'accepted': return 'cxa-badge-easy';
    case 'wrong': return 'cxa-badge-hard';
    case 'error': return 'cxa-badge-medium';
    case 'pending': return 'cxa-badge-neutral';
    default: return 'cxa-badge-neutral';
  }
};

const SubmissionHistory = ({ problemId }) => {
  const [submissions, setSubmissions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedSubmission, setSelectedSubmission] = useState(null);

  useEffect(() => {
    const fetchSubmissions = async () => {
      try {
        setLoading(true);
        const response = await axiosClient.get(`/problem/submittedProblem/${problemId}`);
        // defensive: backend might return a bare array or { submissions: [...] }
        const list = Array.isArray(response.data) ? response.data : (response.data?.submissions || []);
        setSubmissions(list);
        setError(null);
      } catch (err) {
        setError('Failed to fetch submission history');
        console.error(err);
      } finally {
        setLoading(false);
      }
    };

    fetchSubmissions();
  }, [problemId]);

  // Close modal on Escape
  useEffect(() => {
    if (!selectedSubmission) return;
    const handleKey = (e) => { if (e.key === 'Escape') setSelectedSubmission(null); };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [selectedSubmission]);

  const formatMemory = (memory) => {
    if (memory == null) return '—';
    if (memory < 1024) return `${memory} kB`;
    return `${(memory / 1024).toFixed(2)} MB`;
  };

  const formatDate = (dateString) => {
    if (!dateString) return '—';
    return new Date(dateString).toLocaleString();
  };

  if (loading) {
    return (
      <div className="cxa-loading-screen" style={{ minHeight: '16rem' }}>
        <span className="cxa-loading-big" aria-label="Loading"></span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="cxa-alert cxa-alert-error">
        <div className="cxa-alert-title">Error</div>
        <p className="cxa-alert-meta">{error}</p>
      </div>
    );
  }

  return (
    <div>
      {submissions.length === 0 ? (
        <p className="cxa-hint">// no submissions yet for this problem — hit "Submit" once you're ready</p>
      ) : (
        <>
          <div className="cxa-submission-table-wrap">
            <table className="cxa-submission-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Language</th>
                  <th>Status</th>
                  <th>Runtime</th>
                  <th>Memory</th>
                  <th>Test Cases</th>
                  <th>Submitted</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {submissions.map((sub, index) => (
                  <tr key={sub._id ?? index}>
                    <td className="cxa-submission-num">{index + 1}</td>
                    <td className="cxa-submission-mono">{sub.language}</td>
                    <td>
                      <span className={`cxa-badge ${getStatusBadgeClass(sub.status)}`}>
                        {STATUS_LABELS[sub.status?.toLowerCase()] || sub.status}
                      </span>
                    </td>
                    <td className="cxa-submission-mono">{sub.runtime != null ? `${sub.runtime}s` : '—'}</td>
                    <td className="cxa-submission-mono">{formatMemory(sub.memory)}</td>
                    <td className="cxa-submission-mono">{sub.testCasesPassed}/{sub.testCasesTotal}</td>
                    <td className="cxa-submission-date">{formatDate(sub.createdAt)}</td>
                    <td>
                      <button
                        className="cxa-btn cxa-btn-outline"
                        onClick={() => setSelectedSubmission(sub)}
                      >
                        Code
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <p className="cxa-hint" style={{ marginTop: '0.9rem' }}>
            // showing {submissions.length} submission{submissions.length === 1 ? '' : 's'}
          </p>
        </>
      )}

      {/* Code View Modal */}
      {selectedSubmission && (
        <div className="cxa-modal-overlay" onClick={() => setSelectedSubmission(null)}>
          <div className="cxa-modal-box cxa-window" onClick={(e) => e.stopPropagation()}>
            <div className="cxa-titlebar">
              <span className="cxa-dot"></span>
              <span className="cxa-dot"></span>
              <span className="cxa-dot"></span>
              <span className="cxa-filename">
                submission / <b>{selectedSubmission.language}</b>
              </span>
              <button
                className="cxa-modal-close"
                onClick={() => setSelectedSubmission(null)}
                aria-label="Close"
              >
                <X size={16} />
              </button>
            </div>

            <div className="cxa-modal-body">
              <div className="cxa-badges" style={{ marginBottom: '1rem', flexWrap: 'wrap' }}>
                <span className={`cxa-badge ${getStatusBadgeClass(selectedSubmission.status)}`}>
                  {STATUS_LABELS[selectedSubmission.status?.toLowerCase()] || selectedSubmission.status}
                </span>
                <span className="cxa-badge cxa-badge-neutral">Runtime: {selectedSubmission.runtime}s</span>
                <span className="cxa-badge cxa-badge-neutral">Memory: {formatMemory(selectedSubmission.memory)}</span>
                <span className="cxa-badge cxa-badge-neutral">
                  Passed: {selectedSubmission.testCasesPassed}/{selectedSubmission.testCasesTotal}
                </span>
              </div>

              {selectedSubmission.errorMessage && (
                <div className="cxa-alert cxa-alert-error" style={{ marginBottom: '1rem' }}>
                  <p className="cxa-alert-meta" style={{ margin: 0 }}>{selectedSubmission.errorMessage}</p>
                </div>
              )}

              <pre className="cxa-modal-code"><code>{selectedSubmission.code}</code></pre>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default SubmissionHistory;