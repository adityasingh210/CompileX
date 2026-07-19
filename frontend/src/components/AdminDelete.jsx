import { useEffect, useState } from 'react';
import { Trash2 } from 'lucide-react';
import axiosClient from '../utils/axiosClient';
import '../App.css';

const AdminDelete = () => {
  const [problems, setProblems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [deletingId, setDeletingId] = useState(null);

  useEffect(() => {
    fetchProblems();
  }, []);

  const fetchProblems = async () => {
    try {
      setLoading(true);
      setError(null);
      // admin page pe sab problems chahiye, isliye limit bahut high rakh diya
      const { data } = await axiosClient.get('/problem/getAllProblem?limit=100000');
      setProblems(data.problems || []);
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to fetch problems');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Are you sure you want to delete this problem?')) return;

    setDeletingId(id);
    try {
      await axiosClient.delete(`/problem/delete/${id}`);
      setProblems((prev) => prev.filter((p) => p._id !== id));
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to delete problem');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="cxa-root">
      <div className="cxa-admin-header">
        <div className="cxa-admin-eyebrow">// admin console</div>
        <h1 className="cxa-admin-title">Delete Problems</h1>
        <p className="cxa-admin-sub">
          {loading ? 'Loading problems...' : `${problems.length} problem${problems.length !== 1 ? 's' : ''} on CompileX.`}
        </p>
      </div>

      {error && <div className="cxa-users-error">{error}</div>}

      {loading ? (
        <div className="cxa-users-loading">Loading...</div>
      ) : problems.length === 0 ? (
        <div className="cxa-users-empty">No problems found.</div>
      ) : (
        <div className="cxa-users-list">
          {problems.map((problem, index) => (
            <div key={problem._id} className="cxa-user-row">
              <div className="cxa-user-info">
                <span className="cxa-user-name">
                  {index + 1}. {problem.title}
                </span>
                <span
                  className={`cxa-diff-badge cxa-diff-${problem.difficulty?.toLowerCase()}`}
                >
                  {problem.difficulty}
                </span>
                {Array.isArray(problem.tags) ? (
                  problem.tags.map((tag, i) => (
                    <span key={i} className="cxa-tag-badge">{tag}</span>
                  ))
                ) : (
                  problem.tags && (
                    <span className="cxa-tag-badge">{problem.tags}</span>
                  )
                )}
              </div>

              <div className="cxa-user-actions">
                <button
                  className="cxa-user-btn cxa-user-btn-delete"
                  disabled={deletingId === problem._id}
                  onClick={() => handleDelete(problem._id)}
                >
                  <Trash2 size={16} />
                  {deletingId === problem._id ? 'Deleting...' : 'Delete'}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default AdminDelete;