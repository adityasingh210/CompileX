import { useEffect, useState } from 'react';
import axiosClient from '../utils/axiosClient';
import { NavLink } from 'react-router';
import '../App.css';

const getDifficultyBadgeClass = (difficulty) => {
  switch ((difficulty || '').toLowerCase()) {
    case 'easy': return 'cxa-badge-easy';
    case 'medium': return 'cxa-badge-medium';
    case 'hard': return 'cxa-badge-hard';
    default: return 'cxa-badge-neutral';
  }
};

const AdminVideo = () => {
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
      const { data } = await axiosClient.get('/problem/getAllProblem');
      setProblems(data.problems || []); // fix: array nikaal ke set karo
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to fetch problems');
      console.error(err);
      setProblems([]); // fallback
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Are you sure you want to delete this problem?')) return;

    try {
      setDeletingId(id);
      await axiosClient.delete(`/video/delete/${id}`);
      setProblems(prev => prev.filter(problem => problem._id !== id));
    } catch (err) {
      console.error(err);
      alert(err.response?.data?.error || 'Failed to delete video');
    } finally {
      setDeletingId(null);
    }
  };

  if (loading) {
    return (
      <div className="cxa-root">
        <div className="cxa-admin-loading">
          <span className="cxa-spinner cxa-spinner-lg"></span>
          <span>loading problems...</span>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="cxa-root">
        <div className="cxa-container">
          <div className="cxa-alert cxa-alert-error cxa-alert-block">{error}</div>
        </div>
      </div>
    );
  }

  return (
    <div className="cxa-root">
      <div className="cxa-container">
        <div className="cxa-admin-header">
          <h1 className="cxa-admin-title">// video upload & delete</h1>
          <p className="cxa-admin-sub">{problems.length} problems</p>
        </div>

        <div className="cxa-admin-table">
          <div className="cxa-admin-thead">
            <span>#</span>
            <span>Title</span>
            <span>Difficulty</span>
            <span>Tags</span>
            <span>Actions</span>
          </div>

          {problems.length === 0 ? (
            <div className="cxa-empty">// no problems found</div>
          ) : (
            problems.map((problem, index) => (
              <div key={problem._id} className="cxa-admin-row">
                <span className="cxa-lineno">{String(index + 1).padStart(3, '0')}</span>

                <span className="cxa-admin-title-cell">{problem.title}</span>

                <span>
                  <span className={`cxa-badge ${getDifficultyBadgeClass(problem.difficulty)}`}>
                    {problem.difficulty}
                  </span>
                </span>

                <span className="cxa-admin-tags-cell">
                  {(Array.isArray(problem.tags) ? problem.tags : [problem.tags]).filter(Boolean).map(tag => (
                    <span className="cxa-badge cxa-badge-tag" key={tag}>{tag}</span>
                  ))}
                </span>

                <span className="cxa-admin-actions">
                  <NavLink
                    to={`/admin/upload/${problem._id}`}
                    className="cxa-admin-btn cxa-admin-btn-upload"
                  >
                    Upload
                  </NavLink>
                  <button
                    onClick={() => handleDelete(problem._id)}
                    disabled={deletingId === problem._id}
                    className="cxa-admin-btn cxa-admin-btn-delete"
                  >
                    {deletingId === problem._id ? (
                      <span className="cxa-spinner"></span>
                    ) : (
                      'Delete'
                    )}
                  </button>
                </span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

export default AdminVideo;