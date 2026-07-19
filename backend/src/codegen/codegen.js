const { generateCppWrapper, generateCppBoilerplate } = require('./generators/generateCppWrapper');
const { generateJavaWrapper, generateJavaBoilerplate } = require('./generators/generateJavaWrapper');
const { generatePythonWrapper, generatePythonBoilerplate } = require('./generators/generatePythonWrapper');
const { generateJsWrapper, generateJsBoilerplate } = require('./generators/generateJsWrapper');

// Helper function: Agar parsedProblem string hai toh object mein badle, nahi toh direct use karein
function ensureObject(parsedProblem) {
  if (typeof parsedProblem === 'string') {
    try {
      return JSON.parse(parsedProblem);
    } catch (e) {
      throw new Error("Generators ke liye parsedProblem valid JSON string nahi hai: " + e.message);
    }
  }
  return parsedProblem;
}

// Editor mein user/admin ko yahi dikhta hai (fill-in-the-blank stub)
function getBoilerplate(language, parsedProblem) {
  // FIXED: Ensure generators get a clean JavaScript Object
  const problemObj = ensureObject(parsedProblem);
  const langKey = language.toLowerCase().trim();
  console.log(langKey);
  switch (langKey) {
    case 'cpp': return generateCppBoilerplate(problemObj);
    case 'java': return generateJavaBoilerplate(problemObj);
    case 'python': return generatePythonBoilerplate(problemObj);
    case 'javascript': return generateJsBoilerplate(problemObj);
    default: throw new Error(`Unsupported language: ${language}`);
  }
}

// Judge0 ko bhejne wala poora template (runtime + ##USER_CODE_HERE## + driver).
function getWrapperCode(language, parsedProblem) {
  // FIXED: Ensure generators get a clean JavaScript Object
  const problemObj = ensureObject(parsedProblem);
  const langKey = language.toLowerCase().trim();

  switch (langKey) {
    case 'cpp': return generateCppWrapper(problemObj);
    case 'java': return generateJavaWrapper(problemObj);
    case 'python': return generatePythonWrapper(problemObj);
    case 'javascript': return generateJsWrapper(problemObj);
    default: throw new Error(`Unsupported language: ${language}`);
  }
}

module.exports = { getBoilerplate, getWrapperCode };