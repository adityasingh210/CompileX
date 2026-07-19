import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { Pencil, Search } from 'lucide-react';
import axiosClient from '../utils/axiosClient';
import '../App.css';

const AdminUpdateList = () => {
  const navigate = useNavigate();
  const [problems, setProblems] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    fetchProblems();
  }, []);

  const fetchProblems = async () => {
    try {
      setLoading(true);
      setError(null);
      const { data } = await axiosClient.get('/problem/getAllProblem?limit=100000');
      setProblems(data.problems || []);
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to fetch problems');
    } finally {
      setLoading(false);
    }
  };

  const filtered = problems.filter((p) =>
    p.title?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="cxa-root">
      <div className="cxa-admin-header">
        <div className="cxa-admin-eyebrow">// admin console</div>
        <h1 className="cxa-admin-title">Update Problems</h1>
        <p className="cxa-admin-sub">Select a problem to edit its details.</p>
      </div>

      <div className="cxa-users-searchbar">
        <Search size={16} />
        <input
          type="text"
          placeholder="Search by title..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {error && <div className="cxa-users-error">{error}</div>}

      {loading ? (
        <div className="cxa-users-loading">Loading...</div>
      ) : filtered.length === 0 ? (
        <div className="cxa-users-empty">No problems found.</div>
      ) : (
        <div className="cxa-users-list">
          {filtered.map((problem, index) => (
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
              </div>

              <div className="cxa-user-actions">
                <button
                  className="cxa-user-btn cxa-user-btn-admin"
                  onClick={() => navigate(`/admin/update/${problem._id}`)}
                >
                  <Pencil size={16} /> Edit
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default AdminUpdateList;