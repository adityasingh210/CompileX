const Problem = require("../models/problem");
const Submission = require("../models/submission");
const User = require("../models/user");
const crypto = require('crypto');
const {getLanguageById,submitBatch,submitToken} = require("../utils/problemUtility");
const { getWrapperCode }= require('../codegen/codegen');
const{parseProblem}=require("../utils/parseProblem");

const submitCode = async (req, res) => {
    try {
        const userId = req.user._id;
        const problemId = req.params.id;

        let { code, language } = req.body;

        if (!userId || !code || !problemId || !language)
            return res.status(400).send("Some field are missing");

        const languageId = getLanguageById(language);
        if (!languageId) {
            return res.status(400).json({ message: "Unsupported language" });
        }

        // Fetch the problem from database
        const problem = await Problem.findById(problemId);
        if (!problem) {
            return res.status(404).json({ message: "Problem not found" });
        }

        if (!problem.testCases || problem.testCases.length === 0) {
            return res.status(400).json({ message: "No test cases configured for this problem" });
        }

        //  STITCHING 
        // problem.structure se parsedProblem nikalo, uss language ka wrapper generate karo,
        // aur user ke submitted code (poori Solution class/function) ko placeholder pe daalo.
        const parsedProblem = parseProblem(problem.structure);
        const wrapperCode = getWrapperCode(language, parsedProblem);
        const finalStitchedCode = wrapperCode.replace("##USER_CODE_HERE##", code);

        // submission store karo pehle — YAHAN raw `code` hi save hoga (stitched nahi),
        // taaki baad mein user ko uska original code hi wapas dikha sakein.
        const webhookSecret = crypto.randomBytes(16).toString('hex');
        const submittedResult = await Submission.create({
            userId,
            problemId,
            code,
            language,
            status: 'pending',
            testCasesTotal: problem.testCases.length,
            webhook_secret: webhookSecret,
            testcases_results: problem.testCases.map(tc => ({
                testcase_id: tc._id,
                is_hidden: tc.is_hidden,  
                status: 'PENDING'
            }))
        });
       
        const submissionId = submittedResult._id;

        // Judge0 ko STITCHED code jayega
       // Judge0 ko STITCHED code jayega
      const submissions = problem.testCases.map((testcase) => ({
           source_code: Buffer.from(finalStitchedCode).toString('base64'),
           language_id: languageId,
           stdin: Buffer.from(testcase.input).toString('base64'),
           expected_output: Buffer.from(testcase.output).toString('base64'),
           callback_url: `${process.env.BACKEND_CALLBACK_URL}/v1/callbacks/judge0/${submissionId}/${testcase._id}?secret=${webhookSecret}`
      }));
       await submitBatch(submissions);

        return res.status(200).json({
            message: "Submission received. Processing...",
            submissionId: submissionId
        });
    } catch (error) {
        console.error(error);
        return res.status(500).json({ message: "Internal server error" });
    }
};
 

const runCode = async (req, res) => {
    try {
        const userId = req.user._id;
        const problemId = req.params.id;
        let { code, language } = req.body;

        if (!userId || !code || !problemId || !language)
            return res.status(400).send("Some fields are missing");
        const languageId = getLanguageById(language);
        if (!languageId) return res.status(400).json({ message: "Unsupported language" });

        const problem = await Problem.findById(problemId);
        if (!problem) return res.status(404).json({ message: "Problem not found" });

        // 1. Filter only visible (sample) test cases
        const visibleTestCases = problem.testCases.filter(tc => !tc.is_hidden);
        if (visibleTestCases.length === 0) {
            return res.status(400).json({ message: "No sample test cases configured" });
        }

        // 2. CODE STITCHING 
        const parsedProblem = parseProblem(problem.structure);
        const wrapperCode = getWrapperCode(language, parsedProblem);
        const finalStitchedCode = wrapperCode.replace("##USER_CODE_HERE##", code);

        const decode = (str) => (str ? Buffer.from(str, 'base64').toString('utf-8') : str);

const submissions = visibleTestCases.map((testcase) => ({
    source_code: Buffer.from(finalStitchedCode).toString('base64'),
    language_id: languageId,
    stdin: Buffer.from(testcase.input).toString('base64'),
    expected_output: Buffer.from(testcase.output).toString('base64')
}));

// 3. Synchronous Polling (Because it's fast for 1-2 cases)
const submitResult = await submitBatch(submissions);
const resultToken = submitResult.map((value) => value.token);
const testResult = await submitToken(resultToken);

if (!Array.isArray(testResult)) {
    return res.status(500).json({
        message: "Invalid Judge0 response"
    });
}

// 4. Verdict
let testCasesPassed = 0;
let runtime = 0;
let memory = 0;
let success = true;

const decodedResults = testResult.map((test) => ({
    ...test,
    stdin: decode(test.stdin),
    expected_output: decode(test.expected_output),
    stdout: decode(test.stdout),
    stderr: decode(test.stderr),
    compile_output: decode(test.compile_output),
    message: decode(test.message)
}));

for (const test of decodedResults) {
    if (test.status_id === 3) {
        testCasesPassed++;
        runtime += parseFloat(test.time) || 0;
        memory = Math.max(memory, test.memory || 0);
    } else {
        success = false;
    }
}

return res.status(200).json({
    success,
    totalTestCases: visibleTestCases.length,
    passedTestCases: testCasesPassed,
    testCases: decodedResults,
    runtime,
    memory
});

    } catch (err) {
        console.error(err);
        return res.status(500).send("Internal Server Error " + err);
    }
};




module.exports = {submitCode,runCode };



//     language_id: 54,  
//     stdin: '2 3',
//     expected_output: '5',
//     stdout: '5',
//     status_id: 3,
//     created_at: '2025-05-12T16:47:37.239Z',
//     finished_at: '2025-05-12T16:47:37.695Z',
//     time: '0.002',
//     memory: 904,
//     stderr: null,
//     token: '611405fa-4f31-44a6-99c8-6f407bc14e73',
