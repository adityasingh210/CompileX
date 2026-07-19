import { useEffect, useState } from 'react';
import { NavLink, useSearchParams, useNavigate } from 'react-router';
import { useSelector } from 'react-redux';
import axiosClient from '../utils/axiosClient';
import '../App.css';

const PAGE_LIMIT = 20;

const getDifficultyBadgeClass = (difficulty) => {
  switch ((difficulty || '').toLowerCase()) {
    case 'easy': return 'cxa-badge-easy';
    case 'medium': return 'cxa-badge-medium';
    case 'hard': return 'cxa-badge-hard';
    default: return 'cxa-badge-neutral';
  }
};

function SearchResults() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useSelector((state) => state.auth);
  const query = searchParams.get('q') || '';

  const [searchInput, setSearchInput] = useState(query);
  const [problems, setProblems] = useState([]);
  const [solvedProblems, setSolvedProblems] = useState([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalProblems, setTotalProblems] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setSearchInput(query);
    setPage(1);
  }, [query]);

  useEffect(() => {
    const fetchResults = async () => {
      if (!query) {
        setProblems([]);
        setTotalPages(1);
        setTotalProblems(0);
        setLoading(false);
        return;
      }
      setLoading(true);
      try {
        const { data } = await axiosClient.get('/problem/getAllProblem', {
          params: { search: query, page, limit: PAGE_LIMIT }
        });
        setProblems(data.problems || []);
        setTotalPages(data.totalPages || 1);
        setTotalProblems(data.totalProblems || 0);
      } catch (error) {
        console.error('Error searching problems:', error);
      } finally {
        setLoading(false);
      }
    };
    fetchResults();
  }, [query, page]);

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
  }, [user]);

  const solvedIds = new Set(solvedProblems.map(sp => sp._id));

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    const q = searchInput.trim();
    if (q) setSearchParams({ q });
  };

  return (
    <div className="cxa-root">
      <nav className="cxa-navbar">
        <NavLink to="/" className="cxa-brand">
          Compile<span className="cxa-brand-x">X</span>
          <span className="cxa-cursor" aria-hidden="true"></span>
        </NavLink>
        <button className="cxa-btn cxa-btn-ghost" onClick={() => navigate('/')}>
          ← back to problems
        </button>
      </nav>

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
            placeholder="Search problems by title..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            autoFocus
          />
          <button type="submit" className="cxa-search-submit">Search</button>
        </form>

        <p className="cxa-hint" style={{ margin: '1rem 0 0.5rem' }}>
          {query
            ? `// ${totalProblems} result${totalProblems === 1 ? '' : 's'} for "${query}"`
            : '// type something and hit search'}
        </p>
      </div>

      <div className="cxa-container" style={{ paddingTop: '0.75rem' }}>
        <div className="cxa-table">
          <div className="cxa-thead">
            <span></span>
            <span>#</span>
            <span>Problem</span>
            <span>Difficulty</span>
          </div>

          {loading ? (
            <div className="cxa-empty">// searching...</div>
          ) : problems.length === 0 ? (
            <div className="cxa-empty">
              {query ? `// nothing found for "${query}"` : '// no query yet'}
            </div>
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

        {totalPages > 1 && (
          <div className="cxa-pagination">
            <button className="cxa-page-btn" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page <= 1}>
              ← Prev
            </button>
            <span className="cxa-page-info">page {page} / {totalPages}</span>
            <button className="cxa-page-btn" onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page >= totalPages}>
              Next →
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export default SearchResults;