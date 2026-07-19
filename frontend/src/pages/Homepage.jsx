import { useEffect, useState } from 'react';
import { NavLink, useNavigate } from 'react-router';
import { useDispatch, useSelector } from 'react-redux';
import axiosClient from '../utils/axiosClient';
import { logoutUser } from '../authSlice';
import '../App.css';

const TOPICS = [
  'Array', 'String', 'Hashing', 'Two Pointers', 'Sliding Window', 'Binary Search',
  'Linked List', 'Stack', 'Queue', 'Tree', 'Binary Tree', 'Binary Search Tree',
  'Heap', 'Graph', 'Dynamic Programming', 'Greedy', 'Backtracking', 'Trie',
  'Bit Manipulation', 'Math', 'Recursion'
];

const DIFFICULTIES = ['Easy', 'Medium', 'Hard'];
const PAGE_LIMIT = 20;

const getDifficultyBadgeClass = (difficulty) => {
  switch ((difficulty || '').toLowerCase()) {
    case 'easy': return 'cxa-badge-easy';
    case 'medium': return 'cxa-badge-medium';
    case 'hard': return 'cxa-badge-hard';
    default: return 'cxa-badge-neutral';
  }
};

function Homepage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { user } = useSelector((state) => state.auth);

  const [problems, setProblems] = useState([]);
  const [solvedProblems, setSolvedProblems] = useState([]);
  const [selectedTopics, setSelectedTopics] = useState([]);
  const [selectedDifficulty, setSelectedDifficulty] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalProblems, setTotalProblems] = useState(0);
  const [loadingList, setLoadingList] = useState(true);
  const [searchInput, setSearchInput] = useState('');
  const [counts, setCounts] = useState({ total: 0, Easy: 0, Medium: 0, Hard: 0 });

  // Fetch the paginated / filtered problem list
  useEffect(() => {
    const fetchProblems = async () => {
      setLoadingList(true);
      try {
        const params = { page, limit: PAGE_LIMIT };
        if (selectedDifficulty) params.difficulty = selectedDifficulty;
        if (selectedTopics.length) params.tags = selectedTopics.join(',');
        const { data } = await axiosClient.get('/problem/getAllProblem',{ params });
        setProblems(data.problems || []);
        setTotalPages(data.totalPages || 1);
        setTotalProblems(data.totalProblems || 0);
      } catch (error) {
        console.error('Error fetching problems:', error);
      } finally {
        setLoadingList(false);
      }
    };
    fetchProblems();
  }, [page, selectedDifficulty, selectedTopics]);

  // Reset to page 1 whenever a filter changes
  useEffect(() => {
    setPage(1);
  }, [selectedDifficulty, selectedTopics]);

  // Fetch the user's solved problems (for the checkmark + stats strip)
  useEffect(() => {
    const fetchSolved = async () => {
      try {
        const { data } = await axiosClient.get('/problem/problemSolvedByUser');
        setSolvedProblems(data || []);
      } catch (error) {
        console.error('Error fetching solved problems:', error);
      }
    };
    if (user) fetchSolved();
    else setSolvedProblems([]);
  }, [user]);

  // Lightweight count queries (limit:1) just to read totalProblems per difficulty for the stats strip
  useEffect(() => {
    const fetchCounts = async () => {
      try {
        const [all, easy, medium, hard] = await Promise.all([
          axiosClient.get('/problem/getAllProblem', { params: { limit: 1 } }),
          axiosClient.get('/problem/getAllProblem', { params: { limit: 1, difficulty: 'Easy' } }),
          axiosClient.get('/problem/getAllProblem', { params: { limit: 1, difficulty: 'Medium' } }),
          axiosClient.get('/problem/getAllProblem', { params: { limit: 1, difficulty: 'Hard' } }),
        ]);
        setCounts({
          total: all.data.totalProblems || 0,
          Easy: easy.data.totalProblems || 0,
          Medium: medium.data.totalProblems || 0,
          Hard: hard.data.totalProblems || 0,
        });
      } catch (error) {
        console.error('Error fetching counts:', error);
      }
    };
    fetchCounts();
  }, []);

  const handleLogout = () => {
    dispatch(logoutUser());
    setSolvedProblems([]);
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    const q = searchInput.trim();
    if (q) navigate(`/search?q=${encodeURIComponent(q)}`);
  };

  const toggleTopic = (topic) => {
    setSelectedTopics(prev =>
      prev.includes(topic) ? prev.filter(t => t !== topic) : [...prev, topic]
    );
  };

  const selectDifficulty = (level) => {
    setSelectedDifficulty(prev => (prev === level ? '' : level));
  };

  const solvedIds = new Set(solvedProblems.map(sp => sp._id));
  const solvedByDifficulty = solvedProblems.reduce((acc, sp) => {
    acc[sp.difficulty] = (acc[sp.difficulty] || 0) + 1;
    return acc;
  }, {});

  const pct = (solved, total) => (total ? Math.min(100, Math.round((solved / total) * 100)) : 0);

  return (
    <div className="cxa-root">
      {/* Navigation Bar */}
      <nav className="cxa-navbar">
        <NavLink to="/" className="cxa-brand">
          Compile<span className="cxa-brand-x">X</span>
          <span className="cxa-cursor" aria-hidden="true"></span>
        </NavLink>
        <div className="cxa-tabs">
  <NavLink to="/" className="cxa-tab cxa-tab-active" end>Problems</NavLink>
  <NavLink to="/leaderboard" className="cxa-tab">Leaderboard</NavLink>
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
            <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
              <path d="M2.5 4.5L6 8l3.5-3.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
          <ul className="cxa-menu">
            <li>
              <button className="cxa-menu-item" onClick={handleLogout}>Logout</button>
            </li>
            {user?.role === 'admin' && (
              <li>
                <NavLink to="/admin" className="cxa-menu-item">Admin</NavLink>
              </li>
            )}
          </ul>
        </div>
      </nav>

      {/* Search hero */}
      <div className="cxa-hero">
        <form onSubmit={handleSearchSubmit} className="cxa-search-bar">
          <span className="cxa-search-icon" aria-hidden="true">
            <svg width="16" height="16" viewBox="0 0 20 20" fill="none">
              <circle cx="9" cy="9" r="6.5" stroke="currentColor" strokeWidth="1.6" />
              <path d="M18 18l-4-4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
          </span>
          <input
            type="text"
            className="cxa-search-input"
            placeholder="Search problems by title... (e.g. Two Sum)"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
          />
          <button type="submit" className="cxa-search-submit">Search</button>
        </form>

        {/* Stats strip */}
        <div className="cxa-stats-strip">
          <div className="cxa-stat-card">
            <div className="cxa-stat-top">
              <span className="cxa-stat-num">{solvedProblems.length}</span>
              <span className="cxa-stat-total">/ {counts.total}</span>
            </div>
            <div className="cxa-stat-label">Total Solved</div>
            <div className="cxa-stat-bar-track">
              <div className="cxa-stat-bar-fill" style={{ width: `${pct(solvedProblems.length, counts.total)}%` }}></div>
            </div>
          </div>
          {DIFFICULTIES.map(level => (
            <div className="cxa-stat-card" key={level}>
              <div className="cxa-stat-top">
                <span className="cxa-stat-num">{solvedByDifficulty[level] || 0}</span>
                <span className="cxa-stat-total">/ {counts[level]}</span>
              </div>
              <div className="cxa-stat-label">{level}</div>
              <div className="cxa-stat-bar-track">
                <div
                  className={`cxa-stat-bar-fill cxa-stat-bar-fill-${level.toLowerCase()}`}
                  style={{ width: `${pct(solvedByDifficulty[level] || 0, counts[level])}%` }}
                ></div>
              </div>
            </div>
          ))}
        </div>

        {/* Topics */}
        <div className="cxa-filter-block">
          <div className="cxa-filter-heading">// topics</div>
          <div className="cxa-pill-row">
            {TOPICS.map(topic => (
              <button
                key={topic}
                type="button"
                className={`cxa-topic-pill ${selectedTopics.includes(topic) ? 'cxa-topic-pill-active' : ''}`}
                onClick={() => toggleTopic(topic)}
              >
                {topic}
              </button>
            ))}
          </div>
        </div>

        {/* Difficulty */}
        <div className="cxa-filter-block">
          <div className="cxa-filter-heading">// difficulty</div>
          <div className="cxa-pill-row">
            {DIFFICULTIES.map(level => (
              <button
                key={level}
                type="button"
                className={`cxa-diff-pill cxa-diff-${level.toLowerCase()} ${selectedDifficulty === level ? 'cxa-diff-pill-active' : ''}`}
                onClick={() => selectDifficulty(level)}
              >
                {level}
              </button>
            ))}
            {(selectedDifficulty || selectedTopics.length > 0) && (
              <button
                type="button"
                className="cxa-diff-clear"
                onClick={() => { setSelectedDifficulty(''); setSelectedTopics([]); }}
              >
                clear filters
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Problems Table */}
      <div className="cxa-container" style={{ paddingTop: 0 }}>
        <div className="cxa-table">
          <div className="cxa-thead">
            <span></span>
            <span>#</span>
            <span>Problem</span>
            <span>Difficulty</span>
          </div>

          {loadingList ? (
            <div className="cxa-empty">// loading problems...</div>
          ) : problems.length === 0 ? (
            <div className="cxa-empty">// no problems match these filters</div>
          ) : (
            problems.map((problem, index) => {
              const isSolved = solvedIds.has(problem._id);
              return (
                <div key={problem._id} className="cxa-row">
                  {isSolved ? (
                    <span className="cxa-check" title="Solved">
                      <svg width="14" height="14" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                        <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                      </svg>
                    </span>
                  ) : (
                    <span className="cxa-check-empty" aria-hidden="true">
                      <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
                        <circle cx="5" cy="5" r="4" stroke="currentColor" strokeWidth="1.2" />
                      </svg>
                    </span>
                  )}

                  <span className="cxa-lineno">{String((page - 1) * PAGE_LIMIT + index + 1).padStart(3, '0')}</span>

                  <NavLink to={`/problem/${problem._id}`} className="cxa-title-link">
                    {problem.title}
                  </NavLink>

                  <span className="cxa-badges">
                    <span className={`cxa-badge ${getDifficultyBadgeClass(problem.difficulty)}`}>
                      {problem.difficulty}
                    </span>
                    {(problem.tags || []).slice(0, 2).map(tag => (
                      <span className="cxa-badge cxa-badge-tag" key={tag}>{tag}</span>
                    ))}
                  </span>
                </div>
              );
            })
          )}
        </div>

        {/* Pagination */}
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
              page {page} / {totalPages} · {totalProblems} problems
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

export default Homepage;