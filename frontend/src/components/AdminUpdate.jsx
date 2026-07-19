import { useEffect, useState } from 'react';
import { useForm, useFieldArray } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import ReactMarkdown from 'react-markdown';
import Editor from '@monaco-editor/react';
import axiosClient from '../utils/axiosClient';
import { useNavigate, useParams } from 'react-router';
import { Plus, Trash2, Wand2 } from 'lucide-react';
import '../App.css';

const TAG_OPTIONS = [
  "Array", "Linked List", "Graph", "Dynamic Programming", "Tree", "Binary Tree",
  "Binary Search Tree", "Heap", "Stack", "Queue", "Greedy", "Backtracking", "Trie",
  "String", "Hashing", "Two Pointers", "Sliding Window", "Binary Search",
  "Bit Manipulation", "Math", "Recursion"
];

const LANGS = [
  { key: 'cpp', label: 'C++', monaco: 'cpp' },
  { key: 'java', label: 'Java', monaco: 'java' },
  { key: 'python', label: 'Python', monaco: 'python' },
  { key: 'javascript', label: 'JavaScript', monaco: 'javascript' },
];

// backend languageTemplates me "language" field label hoti hai (e.g. "C++"),
// isse hamari internal key (e.g. "cpp") pe map karna hai
const labelToKey = (label) => LANGS.find(l => l.label === label)?.key;

const problemSchema = z.object({
  problemNumber: z.number({ invalid_type_error: 'Problem number is required' }).int().positive(),
  title: z.string().min(1, 'Title is required'),
  description: z.string().min(1, 'Description is required'),
  difficulty: z.enum(['Easy', 'Medium', 'Hard']),
  tags: z.array(z.string()).min(1, 'Select at least one tag'),
  structure: z.object({
    functionName: z.string().min(1, 'Function name is required'),
    returnType: z.string().min(1, 'Return type is required'),
    params: z.array(
      z.object({
        name: z.string().min(1, 'Required'),
        type: z.string().min(1, 'Required')
      })
    ).min(1, 'Add at least one parameter')
  }),
  testCases: z.array(
    z.object({
      input: z.string().min(1, 'Input is required'),
      output: z.string().min(1, 'Output is required'),
      is_hidden: z.boolean()
    })
  ).min(1, 'At least one test case is required'),
  hint: z.array(z.object({ value: z.string() })).optional()
});

const emptyCodeTemplates = () =>
  LANGS.reduce((acc, l) => {
    acc[l.key] = { boilerplateCode: '', referenceSolution: '' };
    return acc;
  }, {});

function AdminUpdate() {
  const navigate = useNavigate();
  const { id } = useParams();

  const {
    register,
    control,
    handleSubmit,
    watch,
    getValues,
    reset,
    formState: { errors }
  } = useForm({
    resolver: zodResolver(problemSchema),
    defaultValues: {
      problemNumber: undefined,
      title: '',
      description: '',
      difficulty: 'Easy',
      tags: [],
      structure: { functionName: '', returnType: '', params: [{ name: '', type: '' }] },
      testCases: [{ input: '', output: '', is_hidden: false }],
      hint: []
    }
  });

  const { fields: paramFields, append: appendParam, remove: removeParam } = useFieldArray({
    control, name: 'structure.params'
  });
  const { fields: testCaseFields, append: appendTestCase, remove: removeTestCase } = useFieldArray({
    control, name: 'testCases'
  });
  const { fields: hintFields, append: appendHint, remove: removeHint } = useFieldArray({
    control, name: 'hint'
  });

  const [mdTab, setMdTab] = useState('write');
  const descriptionValue = watch('description');
  const structureValue = watch('structure');

  const [codeTemplates, setCodeTemplates] = useState(emptyCodeTemplates());
  const [activeLang, setActiveLang] = useState('cpp');
  const [generatingBoiler, setGeneratingBoiler] = useState(false);
  const [boilerError, setBoilerError] = useState(null);
  const [boilerGenerated, setBoilerGenerated] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState(null);

  const [pageLoading, setPageLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);

  // ---- fetch existing problem & pre-fill everything ----
  useEffect(() => {
    const fetchProblem = async () => {
      try {
        setPageLoading(true);
        setLoadError(null);

        // ⚠️ assumption: single-problem GET route. Adjust path if yours differs.
        const { data } = await axiosClient.get(`/problem/problemById/${id}`);
        const problem = data.problem || data;

        const parsedStructure = typeof problem.structure === 'string'
          ? JSON.parse(problem.structure)
          : problem.structure;

        reset({
          problemNumber: problem.problemNumber,
          title: problem.title,
          description: problem.description,
          difficulty: problem.difficulty,
          tags: problem.tags || [],
          structure: {
            functionName: parsedStructure?.functionName || '',
            returnType: parsedStructure?.returnType || '',
            params: parsedStructure?.params?.length ? parsedStructure.params : [{ name: '', type: '' }]
          },
          testCases: problem.testCases?.length
            ? problem.testCases
            : [{ input: '', output: '', is_hidden: false }],
          hint: (problem.hint || []).map((h) => ({ value: h }))
        });

        // pre-fill code editors from existing languageTemplates
        const next = emptyCodeTemplates();
        (problem.languageTemplates || []).forEach((tpl) => {
          const key = labelToKey(tpl.language);
          if (key) {
            next[key] = {
              boilerplateCode: tpl.boilerplateCode || '',
              referenceSolution: tpl.referenceSolution || ''
            };
          }
        });
        setCodeTemplates(next);
        setBoilerGenerated(true); // existing problem already has boilerplate, unlock editors directly
      } catch (err) {
        setLoadError(err?.response?.data?.message || 'Failed to load problem');
      } finally {
        setPageLoading(false);
      }
    };

    fetchProblem();
  }, [id, reset]);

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

  const handleGenerateBoilerplate = async () => {
    const structure = getValues('structure');
    const paramsValid = structure.params.every(p => p.name.trim() && p.type.trim());

    if (!structure.functionName.trim() || !structure.returnType.trim() || !paramsValid) {
      setBoilerError('Fill in the function name, return type, and every parameter (name + type) before generating.');
      return;
    }

    setBoilerError(null);
    setGeneratingBoiler(true);
    try {
      const { data } = await axiosClient.post('/problem/createBoiler', {
        structure: JSON.stringify(structure)
      });

      const b = data.boilerplates;
      const next = emptyCodeTemplates();
      LANGS.forEach(l => {
        const code = b?.[l.key] ?? '';
        // regenerate boilerplate, but keep existing reference solutions if writer hasn't rewritten them
        next[l.key] = {
          boilerplateCode: code,
          referenceSolution: codeTemplates[l.key]?.referenceSolution?.trim() || code
        };
      });
      setCodeTemplates(next);
      setBoilerGenerated(true);
      setActiveLang('cpp');
    } catch (error) {
      setBoilerError(error.response?.data?.message || 'Failed to generate boilerplate. Check the function signature and try again.');
    } finally {
      setGeneratingBoiler(false);
    }
  };

  const handleSolutionChange = (value) => {
    setCodeTemplates(prev => ({
      ...prev,
      [activeLang]: { ...prev[activeLang], referenceSolution: value ?? '' }
    }));
  };

  const onSubmit = async (formData) => {
    const missing = LANGS.filter(l => !codeTemplates[l.key]?.referenceSolution?.trim());
    if (missing.length) {
      setSubmitError(`Write a reference solution for: ${missing.map(m => m.label).join(', ')}.`);
      return;
    }

    const payload = {
      problemNumber: formData.problemNumber,
      title: formData.title,
      description: formData.description,
      difficulty: formData.difficulty,
      tags: formData.tags,
      structure: JSON.stringify(formData.structure),
      testCases: formData.testCases,
      languageTemplates: LANGS.map(l => ({
        language: l.key,
        boilerplateCode: codeTemplates[l.key].boilerplateCode,
        referenceSolution: codeTemplates[l.key].referenceSolution
      })),
      hint: (formData.hint || []).map(h => h.value).filter(v => v.trim())
    };

    setSubmitError(null);
    setSubmitting(true);
    try {
      await axiosClient.put(`/problem/update/${id}`, payload);
      alert('Problem updated successfully!');
      navigate('/admin/update');
    } catch (error) {
      setSubmitError(error.response?.data?.message || error.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (pageLoading) {
    return (
      <div className="cxa-root">
        <div className="cxa-users-loading">Loading problem...</div>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="cxa-root">
        <div className="cxa-users-error" style={{ margin: '40px auto', maxWidth: 480 }}>{loadError}</div>
      </div>
    );
  }

  return (
    <div className="cxa-root">
      <div className="cxa-form-shell">
        <div className="cxa-page-header">
          <div className="cxa-page-eyebrow">// admin / edit problem</div>
          <h1 className="cxa-page-title">Update Problem</h1>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} noValidate>
          {/* Basic Information */}
          <div className="cxa-section cxa-window">
            <div className="cxa-titlebar">
              <span className="cxa-dot"></span><span className="cxa-dot"></span><span className="cxa-dot"></span>
              <span className="cxa-filename">problem / <b>basic-info.json</b></span>
            </div>
            <div className="cxa-section-body">
              <div className="cxa-row-flex">
                <div className="cxa-field">
                  <label className="cxa-label">problemNumber</label>
                  <input
                    type="number"
                    className={`cxa-input cxa-input-mono ${errors.problemNumber ? 'cxa-input-error' : ''}`}
                    placeholder="1"
                    {...register('problemNumber', { valueAsNumber: true })}
                  />
                  {errors.problemNumber && <div className="cxa-field-error">// {errors.problemNumber.message}</div>}
                </div>

                <div className="cxa-field">
                  <label className="cxa-label">difficulty</label>
                  <select className="cxa-select" style={{ width: '100%' }} {...register('difficulty')}>
                    <option value="Easy">Easy</option>
                    <option value="Medium">Medium</option>
                    <option value="Hard">Hard</option>
                  </select>
                </div>
              </div>

              <div className="cxa-field">
                <label className="cxa-label">title</label>
                <input
                  type="text"
                  className={`cxa-input ${errors.title ? 'cxa-input-error' : ''}`}
                  placeholder="Two Sum"
                  {...register('title')}
                />
                {errors.title && <div className="cxa-field-error">// {errors.title.message}</div>}
              </div>

              <div className="cxa-field">
                <label className="cxa-label">tags</label>
                <div className="cxa-tag-grid">
                  {TAG_OPTIONS.map(tag => (
                    <label className="cxa-tag-pill" key={tag}>
                      <input type="checkbox" value={tag} className="cxa-tag-checkbox" {...register('tags')} />
                      <span>{tag}</span>
                    </label>
                  ))}
                </div>
                {errors.tags && <div className="cxa-field-error">// {errors.tags.message}</div>}
              </div>
            </div>
          </div>

          {/* Description (Markdown) */}
          <div className="cxa-section cxa-window">
            <div className="cxa-titlebar">
              <span className="cxa-dot"></span><span className="cxa-dot"></span><span className="cxa-dot"></span>
              <span className="cxa-filename">problem / <b>description.md</b></span>
            </div>
            <div className="cxa-md-tabbar">
              <button type="button" className={`cxa-tab ${mdTab === 'write' ? 'cxa-tab-active' : ''}`} onClick={() => setMdTab('write')}>Write</button>
              <button type="button" className={`cxa-tab ${mdTab === 'preview' ? 'cxa-tab-active' : ''}`} onClick={() => setMdTab('preview')}>Preview</button>
            </div>
            {mdTab === 'write' ? (
              <textarea
                className="cxa-md-textarea"
                placeholder={'Describe the problem in markdown...'}
                {...register('description')}
              />
            ) : (
              <div className="cxa-markdown-body">
                {descriptionValue?.trim()
                  ? <ReactMarkdown>{descriptionValue}</ReactMarkdown>
                  : <span className="cxa-markdown-empty">// nothing to preview yet</span>}
              </div>
            )}
            {errors.description && (
              <div className="cxa-field-error" style={{ padding: '0 1.1rem 0.9rem' }}>// {errors.description.message}</div>
            )}
          </div>

          {/* Function structure */}
          <div className="cxa-section cxa-window">
            <div className="cxa-titlebar">
              <span className="cxa-dot"></span><span className="cxa-dot"></span><span className="cxa-dot"></span>
              <span className="cxa-filename">problem / <b>structure.json</b></span>
            </div>
            <div className="cxa-section-body">
              <div className="cxa-row-flex">
                <div className="cxa-field">
                  <label className="cxa-label">functionName</label>
                  <input
                    type="text"
                    className={`cxa-input cxa-input-mono ${errors.structure?.functionName ? 'cxa-input-error' : ''}`}
                    placeholder="twoSum"
                    {...register('structure.functionName')}
                  />
                  {errors.structure?.functionName && <div className="cxa-field-error">// {errors.structure.functionName.message}</div>}
                </div>
                <div className="cxa-field">
                  <label className="cxa-label">returnType</label>
                  <input
                    type="text"
                    className={`cxa-input cxa-input-mono ${errors.structure?.returnType ? 'cxa-input-error' : ''}`}
                    placeholder="int[]"
                    {...register('structure.returnType')}
                  />
                  {errors.structure?.returnType && <div className="cxa-field-error">// {errors.structure.returnType.message}</div>}
                </div>
              </div>

              <label className="cxa-label">params</label>
              {paramFields.map((field, index) => (
                <div key={field.id} className="cxa-array-row">
                  <div className="cxa-array-row-head">
                    <span className="cxa-array-index">param {index + 1}</span>
                    {paramFields.length > 1 && (
                      <button type="button" className="cxa-remove-btn" onClick={() => removeParam(index)} aria-label="Remove parameter">
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                  <div className="cxa-row-flex">
                    <div className="cxa-field" style={{ marginBottom: 0 }}>
                      <input type="text" className="cxa-input cxa-input-mono" placeholder="name (e.g. nums)" {...register(`structure.params.${index}.name`)} />
                    </div>
                    <div className="cxa-field" style={{ marginBottom: 0 }}>
                      <input type="text" className="cxa-input cxa-input-mono" placeholder="type (e.g. int[])" {...register(`structure.params.${index}.type`)} />
                    </div>
                  </div>
                </div>
              ))}
              {errors.structure?.params && !Array.isArray(errors.structure.params) && (
                <div className="cxa-field-error">// {errors.structure.params.message}</div>
              )}
              <button type="button" className="cxa-btn-dashed" onClick={() => appendParam({ name: '', type: '' })}>
                <Plus size={13} style={{ display: 'inline', marginRight: 4, verticalAlign: -2 }} />
                Add parameter
              </button>

              <div className="cxa-json-preview">
                {JSON.stringify(structureValue, null, 2)}
              </div>
            </div>

            <div className="cxa-generate-bar">
              <span className="cxa-hint">
                {boilerGenerated ? '// boilerplate loaded — regenerate if you changed the signature' : '// generates starter code for C++, Java, Python & JavaScript'}
              </span>
              <button type="button" className="cxa-btn cxa-btn-primary" onClick={handleGenerateBoilerplate} disabled={generatingBoiler}>
                {generatingBoiler ? <span className="cxa-spinner" aria-hidden="true"></span> : <Wand2 size={13} />}
                {generatingBoiler ? 'generating...' : 'regenerate boilerplate'}
              </button>
            </div>
            {boilerError && (
              <div className="cxa-field-error" style={{ padding: '0 1.25rem 1rem' }}>// {boilerError}</div>
            )}
          </div>

          {/* Reference solutions */}
          <div className="cxa-section cxa-window">
            <div className="cxa-titlebar">
              <span className="cxa-dot"></span><span className="cxa-dot"></span><span className="cxa-dot"></span>
              <span className="cxa-filename">problem / <b>solutions</b></span>
            </div>
            <div className="cxa-editor-toolbar">
              <div className="cxa-lang-group">
                {LANGS.map(l => (
                  <button
                    key={l.key}
                    type="button"
                    className={`cxa-lang-btn ${activeLang === l.key ? 'cxa-lang-btn-active' : ''}`}
                    onClick={() => setActiveLang(l.key)}
                  >
                    {l.label}
                  </button>
                ))}
              </div>
            </div>
            {boilerGenerated ? (
              <div style={{ height: '360px' }}>
                <Editor
                  height="100%"
                  language={LANGS.find(l => l.key === activeLang)?.monaco}
                  value={codeTemplates[activeLang]?.referenceSolution ?? ''}
                  onChange={handleSolutionChange}
                  beforeMount={handleEditorWillMount}
                  theme="compilex-dark"
                  options={{
                    fontSize: 14,
                    fontFamily: "'JetBrains Mono', monospace",
                    minimap: { enabled: false },
                    scrollBeyondLastLine: false,
                    automaticLayout: true,
                    tabSize: 2,
                    wordWrap: 'on',
                  }}
                />
              </div>
            ) : (
              <div className="cxa-boiler-empty">// generate boilerplate above to unlock the editors</div>
            )}
          </div>

          {/* Test cases */}
          <div className="cxa-section cxa-window">
            <div className="cxa-titlebar">
              <span className="cxa-dot"></span><span className="cxa-dot"></span><span className="cxa-dot"></span>
              <span className="cxa-filename">problem / <b>testcases.json</b></span>
            </div>
            <div className="cxa-section-body">
              {testCaseFields.map((field, index) => (
                <div key={field.id} className="cxa-array-row">
                  <div className="cxa-array-row-head">
                    <span className="cxa-array-index">case {index + 1}</span>
                    {testCaseFields.length > 1 && (
                      <button type="button" className="cxa-remove-btn" onClick={() => removeTestCase(index)} aria-label="Remove test case">
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                  <div className="cxa-field">
                   <textarea
                      className="cxa-input cxa-input-mono"
                      placeholder="input (one param per line)"
                      rows={3}
                     {...register(`testCases.${index}.input`)}/>
                    {errors.testCases?.[index]?.input && <div className="cxa-field-error">// {errors.testCases[index].input.message}</div>}
                  </div>
                  <div className="cxa-field">
                    <input type="text" className="cxa-input cxa-input-mono" placeholder="output" {...register(`testCases.${index}.output`)} />
                    {errors.testCases?.[index]?.output && <div className="cxa-field-error">// {errors.testCases[index].output.message}</div>}
                  </div>
                  <div className="cxa-checkbox-row">
                    <input type="checkbox" id={`hidden-${field.id}`} className="cxa-checkbox" {...register(`testCases.${index}.is_hidden`)} />
                    <label htmlFor={`hidden-${field.id}`} className="cxa-checkbox-label">hidden test case</label>
                  </div>
                </div>
              ))}
              {errors.testCases && !Array.isArray(errors.testCases) && (
                <div className="cxa-field-error">// {errors.testCases.message}</div>
              )}
              <button type="button" className="cxa-btn-dashed" onClick={() => appendTestCase({ input: '', output: '', is_hidden: false })}>
                <Plus size={13} style={{ display: 'inline', marginRight: 4, verticalAlign: -2 }} />
                Add test case
              </button>
            </div>
          </div>

          {/* Hints */}
          <div className="cxa-section cxa-window">
            <div className="cxa-titlebar">
              <span className="cxa-dot"></span><span className="cxa-dot"></span><span className="cxa-dot"></span>
              <span className="cxa-filename">problem / <b>hints.json</b></span>
            </div>
            <div className="cxa-section-body">
              {hintFields.length === 0 && (
                <p className="cxa-hint" style={{ marginBottom: '0.9rem' }}>// optional — add hints to nudge users toward the solution</p>
              )}
              {hintFields.map((field, index) => (
                <div key={field.id} className="cxa-array-row">
                  <div className="cxa-array-row-head">
                    <span className="cxa-array-index">hint {index + 1}</span>
                    <button type="button" className="cxa-remove-btn" onClick={() => removeHint(index)} aria-label="Remove hint">
                      <Trash2 size={14} />
                    </button>
                  </div>
                  <input type="text" className="cxa-input" placeholder="Think about using a hash map..." {...register(`hint.${index}.value`)} />
                </div>
              ))}
              <button type="button" className="cxa-btn-dashed" onClick={() => appendHint({ value: '' })}>
                <Plus size={13} style={{ display: 'inline', marginRight: 4, verticalAlign: -2 }} />
                Add hint
              </button>
            </div>
          </div>

          <div className="cxa-submit-bar">
            <button type="submit" className="cxa-btn cxa-btn-primary" disabled={submitting} style={{ padding: '0.65rem 1.5rem' }}>
              {submitting && <span className="cxa-spinner" aria-hidden="true"></span>}
              {submitting ? 'updating...' : 'update problem'}
            </button>
            {submitError && <span className="cxa-field-error">// {submitError}</span>}
          </div>
        </form>
      </div>
    </div>
  );
}

export default AdminUpdate;