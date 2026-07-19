import { useState, useEffect, useRef } from 'react';
import { useForm } from 'react-hook-form';
import Editor from '@monaco-editor/react';
import ReactMarkdown from 'react-markdown';
import { useParams } from 'react-router';
import axiosClient from "../utils/axiosClient"
import SubmissionHistory from "../components/SubmissionHistory"
import ChatAi from '../components/ChatAi';
import Editorial from '../components/Editorial';
import { getSocket } from '../utils/socket';
import '../App.css';

const langMap = {
        cpp: 'C++',
        java: 'Java',
        javascript: 'JavaScript',
        python: 'Python'
};

const ProblemPage = () => {
  const [problem, setProblem] = useState(null);
  const [selectedLanguage, setSelectedLanguage] = useState('javascript');
  const [code, setCode] = useState('');

  // Separate loading states so Run/Submit/initial-fetch never fight over one spinner
  const [pageLoading, setPageLoading] = useState(false);
  const [runLoading, setRunLoading] = useState(false);
  const [submitLoading, setSubmitLoading] = useState(false);

  const [runResult, setRunResult] = useState(null);
  const [submitResult, setSubmitResult] = useState(null);
  const [activeLeftTab, setActiveLeftTab] = useState('description');
  const [activeRightTab, setActiveRightTab] = useState('code');
  const [liveTestcases, setLiveTestcases] = useState([]); // sirf visible ones
  const [hiddenProgress, setHiddenProgress] = useState({ completed: 0, total: 0 });
  const socketRef = useRef(null);

  const editorRef = useRef(null);
  let { problemId } = useParams();

  const { handleSubmit } = useForm();

  // Case-insensitive lookup so "Python" / "python" / "PYTHON" in the DB all work
  const findTemplate = (templates, lang) =>
    templates?.find(sc => sc.language?.toLowerCase() === lang?.toLowerCase());

  useEffect(() => {
    const fetchProblem = async () => {
      setPageLoading(true);
      try {
        const response = await axiosClient.get(`/problem/problemById/${problemId}`);
        const fetchedProblem = response.data.problem;

        const template = findTemplate(fetchedProblem.languageTemplates, selectedLanguage);

        setProblem(fetchedProblem);
        setCode(template?.boilerplateCode || '// boilerplate not available for this language');
      } catch (error) {
        console.error('Error fetching problem:', error);
      } finally {
        setPageLoading(false);
      }
    };

    fetchProblem();
  }, [problemId]);

  useEffect(() => {
  return () => {
    if (socketRef.current) socketRef.current.disconnect();
  };
}, []);

  const handleEditorChange = (value) => {
    setCode(value || '');
  };

  const handleEditorDidMount = (editor) => {
    editorRef.current = editor;
  };

  // Give the Monaco editor a theme that matches CompileX's palette
  const handleEditorWillMount = (monaco) => {
    monaco.editor.defineTheme('compilex-dark', {
      base: 'vs-dark',
      inherit: true,
      rules: [],
      colors: {
        'editor.background': '#12161F',
        'editor.lineHighlightBackground': '#171C27',
        'editorLineNumber.foreground': '#4a5164',
        'editorLineNumber.activeForeground': '#8B7FF5',
        'editorCursor.foreground': '#8B7FF5',
        'editor.selectionBackground': '#8B7FF540',
        'editorGutter.background': '#12161F',
      },
    });
  };

  const handleLanguageChange = (language) => {
    setSelectedLanguage(language);
    if (problem && problem.languageTemplates) {
      const nextTemplate = findTemplate(problem.languageTemplates, language);
      setCode(nextTemplate?.boilerplateCode || '// boilerplate not available for this language');
    }
  };

  const handleRun = async () => {
    setRunLoading(true);
    setRunResult(null);

    try {
      const response = await axiosClient.post(`/submission/run/${problemId}`, {
        code,
        language: selectedLanguage
      });

      setRunResult(response.data);
      setActiveRightTab('testcase');
    } catch (error) {
      console.error('Error running code:', error);
      setRunResult({
        success: false,
        error: 'Internal server error',
        testCases: []
      });
      setActiveRightTab('testcase');
    } finally {
      setRunLoading(false);
    }
  };

const handleSubmitCode = async () => {
    setSubmitLoading(true);
    setSubmitResult(null);
    setLiveTestcases([]);
    setHiddenProgress({ completed: 0, total: 0 });
    setActiveRightTab('result');
     const visible = (problem.testCases || [])
      .filter(tc => !tc.is_hidden)
      .map(tc => ({
        testcaseId: tc._id,
        stdin: tc.input,
        expected_output: tc.output,
        status: 'running',
      }));

    setLiveTestcases(visible);
    setHiddenProgress({ completed: 0, total: 0 });

    try {
      const response = await axiosClient.post(`/submission/submit/${problemId}`, {
        code: code,
        language: selectedLanguage
      });
      const { submissionId} = response.data;

      const socket = getSocket();
      socketRef.current = socket;
      if (!socket.connected) {      
  socket.connect();
}
      socket.emit('subscribe:submission', submissionId);

      socket.on('testcase:result', (data) => {
        setLiveTestcases(prev =>
          prev.map(tc =>
            tc.testcaseId === data.testcaseId
              ? { ...tc, status: data.status, time: data.time, memory: data.memory }
              : tc
          )
        );
      });

      socket.on('submission:progress', (data) => {
        setHiddenProgress({ completed: data.completed, total: data.total });
      });

      socket.on('submission:final', (data) => {
        setSubmitResult({
          accepted: data.status === 'accepted',
          error: data.status !== 'accepted' ? data.failureReason : null,
          passedTestCases: data.testCasesPassed,
          totalTestCases: data.testCasesTotal,
          runtime: data.runtime,
          memory: data.memory,
        });
        setSubmitLoading(false);
        socket.emit('unsubscribe:submission', submissionId);
        socket.off('testcase:result');
        socket.off('submission:progress');
        socket.off('submission:final');
        socket.disconnect();
      });

    } catch (error) {
      console.error('Error submitting code:', error);
      setSubmitResult({
        accepted: false,
        error: 'Internal server error',
        passedTestCases: 0,
        totalTestCases: 0
      });
      setSubmitLoading(false);
      setActiveRightTab('result');
    }
};

  const getLanguageForMonaco = (lang) => {
    switch (lang) {
      case 'javascript': return 'javascript';
      case 'java': return 'java';
      case 'cpp': return 'cpp';
      case 'python': return 'python';
      default: return 'javascript';
    }
  };

  const getDifficultyBadgeClass = (difficulty) => {
    switch (difficulty) {
      case 'easy': return 'cxa-badge-easy';
      case 'medium': return 'cxa-badge-medium';
      case 'hard': return 'cxa-badge-hard';
      default: return 'cxa-badge-neutral';
    }
  };

  const fileExt = { javascript: 'js', java: 'java', cpp: 'cpp', python: 'py' };

  if (pageLoading && !problem) {
    return (
      <div className="cxa-root">
        <div className="cxa-loading-screen">
          <span className="cxa-loading-big" aria-label="Loading"></span>
        </div>
      </div>
    );
  }

  return (
    <div className="cxa-root">
      <div className="cxa-split">
        {/* Left Panel */}
        <div className="cxa-panel cxa-panel-l">
          {/* Left Tabs */}
          <div className="cxa-tabbar">
            <button
              className={`cxa-tab ${activeLeftTab === 'description' ? 'cxa-tab-active' : ''}`}
              onClick={() => setActiveLeftTab('description')}
            >
              Description
            </button>
            <button
              className={`cxa-tab ${activeLeftTab === 'editorial' ? 'cxa-tab-active' : ''}`}
              onClick={() => setActiveLeftTab('editorial')}
            >
              Editorial
            </button>
            <button
              className={`cxa-tab ${activeLeftTab === 'solutions' ? 'cxa-tab-active' : ''}`}
              onClick={() => setActiveLeftTab('solutions')}
            >
              Solutions
            </button>
            <button
              className={`cxa-tab ${activeLeftTab === 'submissions' ? 'cxa-tab-active' : ''}`}
              onClick={() => setActiveLeftTab('submissions')}
            >
              Submissions
            </button>
            <button
              className={`cxa-tab ${activeLeftTab === 'chatAI' ? 'cxa-tab-active' : ''}`}
              onClick={() => setActiveLeftTab('chatAI')}
            >
              ChatAI
            </button>
          </div>

          {/* Left Content */}
          <div className="cxa-content">
            {problem && (
              <>
                {activeLeftTab === 'description' && (
                  <div>
                    <div className="cxa-problem-header">
                      <h1 className="cxa-problem-title">{problem.title}</h1>
                      <span className={`cxa-badge ${getDifficultyBadgeClass(problem.difficulty)}`}>
                        {problem.difficulty.charAt(0).toUpperCase() + problem.difficulty.slice(1)}
                      </span>
                      {(Array.isArray(problem.tags) ? problem.tags : [problem.tags]).filter(Boolean).map((tag, i) => (
                        <span className="cxa-badge cxa-badge-tag" key={i}>{tag}</span>
                      ))}
                    </div>

                    <div className="cxa-markdown-body" style={{ padding: 0 }}>
                      {problem.description?.trim() ? (
                        <ReactMarkdown>{problem.description}</ReactMarkdown>
                      ) : (
                        <span className="cxa-markdown-empty">// no description provided</span>
                      )}
                    </div>
                    {Array.isArray(problem.hint) && problem.hint.length > 0 && (
             <div className="cxa-hints-section">
    <h2 className="cxa-section-heading">Hints</h2>
    {problem.hint.map((h, i) => (
      <details key={i} className="cxa-hint-item">
        <summary className="cxa-hint-summary">Hint {i + 1}</summary>
        <p className="cxa-hint-text">{h}</p>
      </details>
    ))}
  </div>
)}
                  </div>
                )}

                {activeLeftTab === 'editorial' && (
                  <div>
                    <h2 className="cxa-section-heading" style={{ marginTop: 0 }}>Editorial</h2>
                    <Editorial secureUrl={problem.secureUrl} thumbnailUrl={problem.thumbnailUrl} duration={problem.duration} />
                  </div>
                )}

                {activeLeftTab === 'solutions' && (
                  <div>
                    <h2 className="cxa-section-heading" style={{ marginTop: 0 }}>Solutions</h2>
                   {problem.isSolved ? (
    problem.languageTemplates?.length ? (
      problem.languageTemplates.map((template, index) => (
        <div key={index} className="cxa-solution cxa-window">
          <div className="cxa-titlebar">
            <span className="cxa-dot"></span>
            <span className="cxa-dot"></span>
            <span className="cxa-dot"></span>
            <span className="cxa-filename">
              {problem?.title?.toLowerCase().replace(/\s+/g, '-')}.
              <b>{fileExt[template?.language?.toLowerCase()] || template?.language}</b>
            </span>
          </div>
          <pre><code>{template?.referenceSolution}</code></pre>
        </div>
      ))
    ) : (
      <p className="cxa-hint">// no reference solution available</p>
    )
) : (
    <p className="cxa-hint">// solutions unlock after you solve this problem</p>
)}
              </div>
                )}

                {activeLeftTab === 'submissions' && (
                  <div>
                    <h2 className="cxa-section-heading" style={{ marginTop: 0 }}>My Submissions</h2>
                    <SubmissionHistory problemId={problemId} />
                  </div>
                )}

                {activeLeftTab === 'chatAI' && (
                  <div>
                    <h2 className="cxa-section-heading" style={{ marginTop: 0 }}>Chat with AI</h2>
                    <ChatAi problem={problem} code={code} language={selectedLanguage}></ChatAi>
                  </div>
                )}
              </>
            )}
          </div>
        </div>

        {/* Right Panel */}
        <div className="cxa-panel">
          {/* Right Tabs */}
          <div className="cxa-tabbar">
            <button
              className={`cxa-tab ${activeRightTab === 'code' ? 'cxa-tab-active' : ''}`}
              onClick={() => setActiveRightTab('code')}
            >
              Code
            </button>
            <button
              className={`cxa-tab ${activeRightTab === 'testcase' ? 'cxa-tab-active' : ''}`}
              onClick={() => setActiveRightTab('testcase')}
            >
              Testcase
              {runLoading && <span className="cxa-tab-dot" aria-hidden="true"></span>}
            </button>
            <button
              className={`cxa-tab ${activeRightTab === 'result' ? 'cxa-tab-active' : ''}`}
              onClick={() => setActiveRightTab('result')}
            >
              Result
              {submitLoading && <span className="cxa-tab-dot" aria-hidden="true"></span>}
            </button>
          </div>

          {/* Right Content */}
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0 }}>
            {activeRightTab === 'code' && (
              <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0 }}>
                {/* Language Selector */}
                <div className="cxa-editor-toolbar">
                  <div className="cxa-lang-group">
                    {['javascript', 'java', 'cpp', 'python'].map((lang) => (
                      <button
                        key={lang}
                        className={`cxa-lang-btn ${selectedLanguage === lang ? 'cxa-lang-btn-active' : ''}`}
                        onClick={() => handleLanguageChange(lang)}
                      >
                        {langMap[lang]}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Monaco Editor */}
                <div style={{ flex: 1, minHeight: 0 }}>
                  <Editor
                    height="100%"
                    language={getLanguageForMonaco(selectedLanguage)}
                    value={code}
                    onChange={handleEditorChange}
                    onMount={handleEditorDidMount}
                    beforeMount={handleEditorWillMount}
                    theme="compilex-dark"
                    options={{
                      fontSize: 14,
                      fontFamily: "'JetBrains Mono', monospace",
                      minimap: { enabled: false },
                      scrollBeyondLastLine: false,
                      automaticLayout: true,
                      tabSize: 2,
                      insertSpaces: true,
                      wordWrap: 'on',
                      lineNumbers: 'on',
                      glyphMargin: false,
                      folding: true,
                      lineDecorationsWidth: 10,
                      lineNumbersMinChars: 3,
                      renderLineHighlight: 'line',
                      selectOnLineNumbers: true,
                      roundedSelection: false,
                      readOnly: false,
                      cursorStyle: 'line',
                      mouseWheelZoom: true,
                    }}
                  />
                </div>

                {/* Action Buttons */}
                <div className="cxa-editor-footer">
                  <div>
                    <button
                      className="cxa-btn cxa-btn-ghost"
                      onClick={() => setActiveRightTab('testcase')}
                    >
                      Console
                    </button>
                  </div>
                  <div style={{ display: 'flex', gap: '0.5rem' }}>
                    <button
                      className="cxa-btn cxa-btn-outline"
                      onClick={handleRun}
                      disabled={runLoading || submitLoading}
                    >
                      {runLoading && <span className="cxa-spinner" aria-hidden="true"></span>}
                      Run
                    </button>
                    <button
                      className="cxa-btn cxa-btn-primary"
                      onClick={handleSubmitCode}
                      disabled={runLoading || submitLoading}
                    >
                      {submitLoading && <span className="cxa-spinner" aria-hidden="true"></span>}
                      Submit
                    </button>
                  </div>
                </div>
              </div>
            )}

            {activeRightTab === 'testcase' && (
              <div className="cxa-content">
                <h3 className="cxa-section-heading" style={{ marginTop: 0 }}>Test Results</h3>
                {runLoading ? (
                  <p className="cxa-hint">// running your code against the example test cases...</p>
                ) : runResult ? (
                  <div className={`cxa-alert ${runResult.success ? 'cxa-alert-success' : 'cxa-alert-error'}`}>
                    {runResult.success ? (
                      <div>
                        <div className="cxa-alert-title">✅ All test cases passed!</div>
                        <p className="cxa-alert-meta">Runtime: {runResult.runtime + " sec"}</p>
                        <p className="cxa-alert-meta">Memory: {runResult.memory + " KB"}</p>

                        <div style={{ marginTop: '0.85rem' }}>
                          {runResult.testCases?.length ? runResult.testCases.map((tc, i) => (
                            <div key={i} className="cxa-tc">
                              <div className="cxa-tc-row"><span className="cxa-tc-key">Input:</span> <span>{tc.stdin}</span></div>
                              <div className="cxa-tc-row"><span className="cxa-tc-key">Expected:</span> <span>{tc.expected_output}</span></div>
                              <div className="cxa-tc-row"><span className="cxa-tc-key">Output:</span> <span>{tc.stdout}</span></div>
                              <div className="cxa-tc-pass">✓ Passed</div>
                            </div>
                          )) : (
                            <p className="cxa-hint">// no test case details returned</p>
                          )}
                        </div>
                      </div>
                    ) : (
                      <div>
                        <div className="cxa-alert-title">❌ {runResult.error || 'Error'}</div>
                        <div style={{ marginTop: '0.85rem' }}>
                          {runResult.testCases?.length ? runResult.testCases.map((tc, i) => (
                            <div key={i} className="cxa-tc">
                              <div className="cxa-tc-row"><span className="cxa-tc-key">Input:</span> <span>{tc.stdin}</span></div>
                              <div className="cxa-tc-row"><span className="cxa-tc-key">Expected:</span> <span>{tc.expected_output}</span></div>
                              <div className="cxa-tc-row"><span className="cxa-tc-key">Output:</span> <span>{tc.stdout}</span></div>
                              <div className={tc.status_id == 3 ? 'cxa-tc-pass' : 'cxa-tc-fail'}>
                                {tc.status_id == 3 ? '✓ Passed' : '✗ Failed'}
                              </div>
                            </div>
                          )) : (
                            <p className="cxa-hint">// no test case details returned</p>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <p className="cxa-hint">// click "Run" to test your code against the example test cases</p>
                )}
              </div>
            )}

           {activeRightTab === 'result' && (
  <div className="cxa-content">
    <h3 className="cxa-section-heading" style={{ marginTop: 0 }}>Submission Result</h3>

    {submitLoading ? (
      <div>
        {liveTestcases.map((tc) => (
          <div key={tc.testcaseId} className="cxa-tc">
            <div className="cxa-tc-row">
              <span className="cxa-tc-key">Input:</span> <span>{tc.stdin}</span>
            </div>
            <div className="cxa-tc-row">
              <span className="cxa-tc-key">Expected:</span> <span>{tc.expected_output}</span>
            </div>
            {tc.status === 'running' && (
              <div className="cxa-tc-running">
                <span className="cxa-spinner" aria-hidden="true"></span> Running...
              </div>
            )}
            {tc.status === 'ACCEPTED' && <div className="cxa-tc-pass">✓ Passed</div>}
            {tc.status !== 'running' && tc.status !== 'ACCEPTED' && (
              <div className="cxa-tc-fail">✗ {tc.status}</div>
            )}
          </div>
        ))}

        {hiddenProgress.total > 0 && (
          <p className="cxa-hint">
            Hidden test cases: {hiddenProgress.completed}/{hiddenProgress.total} completed
          </p>
        )}
      </div>
    ) : submitResult ? (
      <div className={`cxa-alert ${submitResult.accepted ? 'cxa-alert-success' : 'cxa-alert-error'}`}>
        {submitResult.accepted ? (
          <div>
            <div className="cxa-alert-title">🎉 Accepted</div>
            <p className="cxa-alert-meta">Test Cases Passed: {submitResult.passedTestCases}/{submitResult.totalTestCases}</p>
            <p className="cxa-alert-meta">Runtime: {submitResult.runtime + " sec"}</p>
            <p className="cxa-alert-meta">Memory: {submitResult.memory + "KB"}</p>
          </div>
        ) : (
          <div>
            <div className="cxa-alert-title">❌ {submitResult.error}</div>
            <p className="cxa-alert-meta">Test Cases Passed: {submitResult.passedTestCases}/{submitResult.totalTestCases}</p>
          </div>
        )}
      </div>
    ) : (
      <p className="cxa-hint">// click "Submit" to submit your solution for evaluation</p>
    )}
  </div>
)}
          </div>
        </div>
      </div>
    </div>
  );
};

export default ProblemPage;