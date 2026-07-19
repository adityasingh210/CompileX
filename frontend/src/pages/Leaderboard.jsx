import { useEffect, useState } from 'react';
import { NavLink, useNavigate } from 'react-router';
import { useSelector } from 'react-redux';
import axiosClient from '../utils/axiosClient';
import '../App.css';

const PAGE_LIMIT = 20;

function Leaderboard() {
  const navigate = useNavigate();
  const { user } = useSelector((state) => state.auth);

  const [entries, setEntries] = useState([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalUsers, setTotalUsers] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchLeaderboard = async () => {
      setLoading(true);
      try {
        const { data } = await axiosClient.get('problem/leaderboard', {
          params: { page, limit: PAGE_LIMIT }
        });
        setEntries(data.leaderboard || []);
        setTotalPages(data.totalPages || 1);
        setTotalUsers(data.totalUsers || 0);
      } catch (error) {
        console.error('Error fetching leaderboard:', error);
      } finally {
        setLoading(false);
      }
    };
    fetchLeaderboard();
  }, [page]);

  const getRankClass = (rank) => {
    if (rank === 1) return 'cxa-rank-gold';
    if (rank === 2) return 'cxa-rank-silver';
    if (rank === 3) return 'cxa-rank-bronze';
    return '';
  };

  return (
    <div className="cxa-root">
      <nav className="cxa-navbar">
        <NavLink to="/" className="cxa-brand">
          Compile<span className="cxa-brand-x">X</span>
          <span className="cxa-cursor" aria-hidden="true"></span>
        </NavLink>

        <div className="cxa-tabs">
          <NavLink to="/" className="cxa-tab" end>Problems</NavLink>
          <NavLink to="/leaderboard" className="cxa-tab cxa-tab-active">Leaderboard</NavLink>
        </div>

        <div className="cxa-dropdown">
          <button tabIndex={0} className="cxa-user-btn">
            <span className="cxa-avatar">
              {user?.avatar ? (
                <img src={user.avatar} alt={user?.firstName || 'Profile'} />
              ) : (
                (user?.firstName?.[0] || '?').toUpperCase()
              )}
            </span>
            {user?.firstName}
          </button>
        </div>
      </nav>

      <div className="cxa-container">
        <div className="cxa-leaderboard-header">
          <h1 className="cxa-leaderboard-title">// leaderboard</h1>
          <p className="cxa-leaderboard-sub">{totalUsers} coders ranked by problems solved</p>
        </div>

        <div className="cxa-lb-table">
          <div className="cxa-lb-thead">
            <span>Rank</span>
            <span>Coder</span>
            <span>Solved</span>
            <span className="cxa-lb-diff-col">Easy</span>
            <span className="cxa-lb-diff-col">Med</span>
            <span className="cxa-lb-diff-col">Hard</span>
          </div>

          {loading ? (
            <div className="cxa-empty">// loading leaderboard...</div>
          ) : entries.length === 0 ? (
            <div className="cxa-empty">// no submissions yet</div>
          ) : (
            entries.map((entry) => {
              const isMe = user && entry.userId === user._id;
              return (
                <div
                  key={entry.userId}
                  className={`cxa-lb-row ${isMe ? 'cxa-lb-row-me' : ''}`}
                >
                  <span className={`cxa-lb-rank ${getRankClass(entry.rank)}`}>
                    {entry.rank <= 3 ? '🏆' : '#' + entry.rank}
                  </span>

                  <span className="cxa-lb-user">
                    <span className="cxa-avatar cxa-avatar-sm">
                      {entry.avatar ? (
                        <img src={entry.avatar} alt={entry.firstName} />
                      ) : (
                        (entry.firstName?.[0] || '?').toUpperCase()
                      )}
                    </span>
                    {entry.firstName} {entry.lastName || ''}
                    {isMe && <span className="cxa-lb-you-badge">you</span>}
                  </span>

                  <span className="cxa-lb-total">{entry.totalSolved}</span>
                  <span className="cxa-lb-diff-col cxa-badge cxa-badge-easy">{entry.easy}</span>
                  <span className="cxa-lb-diff-col cxa-badge cxa-badge-medium">{entry.medium}</span>
                  <span className="cxa-lb-diff-col cxa-badge cxa-badge-hard">{entry.hard}</span>
                </div>
              );
            })
          )}
        </div>

        {totalPages > 1 && (
          <div className="cxa-pagination">
            <button
              className="cxa-page-btn"
              onClick={() => setPage(p => Math.max(1, p - 1))}
              disabled={page <= 1}
            >
              ← Prev
            </button>
            <span className="cxa-page-info">
              page {page} / {totalPages} · {totalUsers} coders
            </span>
            <button
              className="cxa-page-btn"
              onClick={() => setPage(p => Math.min(totalPages, p + 1))}
              disabled={page >= totalPages}
            >
              Next →
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export default Leaderboard;