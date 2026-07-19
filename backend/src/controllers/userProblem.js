const {getLanguageById,submitBatch,submitToken,getwrappercode} = require("../utils/problemUtility");
const Problem = require("../models/problem");
const User = require("../models/user");
const Submission = require("../models/submission");
const SolutionVideo = require("../models/solutionVideo")
const { GoogleGenAI } =require('@google/genai');
const {problemValidator}=require("../utils/problemValidator")
const { getBoilerplate, getWrapperCode } = require('../codegen/codegen');
const{parseProblem}=require("../utils/parseProblem");

const createBoiler = async (req, res) => {
    const { structure } = req.body;

    if (!structure || !structure.trim()) {
        return res.status(400).json({
            success: false,
            message: "Structure cannot be empty"
        });
    }

    try {
        const parsedProblem = parseProblem(structure);
        console.log("nahi issue hai idhar");
        return res.status(200).json({
            success: true,
            boilerplates: {
                cpp: getBoilerplate('cpp', parsedProblem),
                java: getBoilerplate('java', parsedProblem),
                python: getBoilerplate('python', parsedProblem),
                javascript: getBoilerplate('javascript', parsedProblem),
            }
        });
    } catch (err) {
        return res.status(400).json({
            success: false,
            message: "Invalid structure, could not generate boilerplate",
            error: err.message
        });
    }
};

const createProblem = async (req, res) => {
    const result = problemValidator.safeParse(req.body);
    if (!result.success) {
        return res.status(400).json({
            errors: result.error.issues.map(err => ({
                field: err.path.join("."),
                message: err.message
            }))
        });
    } 
     const {
        problemNumber, title, description, difficulty, tags, structure,
        testCases, languageTemplates, hint
    } = result.data;
    try {
        const existingProblem = await Problem.findOne({ problemNumber: result.data.problemNumber });
        if (existingProblem) {
            return res.status(409).json({
                success: false,
                message: "Problem number already exists"
            });
        }
        
       const parsedProblem = parseProblem(structure);
        for (const template of languageTemplates) {
            const { language, referenceSolution } = template;
            
            // boilerplateCode DB mein save hoga — user isi ko editor mein dekhega
            template.boilerplateCode = getBoilerplate(language, parsedProblem);


            // wrapperCode sirf is validation step ke liye chahiye, ise template pe assign
            // NAHI kar rahe (isliye DB mein persist nahi hoga)
             
            const wrapperCode = getWrapperCode(language, parsedProblem);

            const finalStitchedCode = wrapperCode.replace("##USER_CODE_HERE##", referenceSolution);
            const languageId = getLanguageById(language);
            const encodedSourceCode = Buffer.from(finalStitchedCode).toString('base64');

            const submissions = testCases.map((testcase) => ({
                source_code: encodedSourceCode,
                language_id: languageId,
                stdin: Buffer.from(testcase.input || "").toString('base64'),
                expected_output:Buffer.from(testcase.output || "").toString('base64'),
            }));

            const submitResult = await submitBatch(submissions);
            const resultTokens = submitResult.map((value) => value.token);
 
            // Polling
            const testResult = await submitToken(resultTokens);

            // Check karna ki kya IS language ka solution pass hua ya nahi
            for (let i = 0; i < testResult.length; i++) {
                const test = testResult[i];

                if (test.status_id !== 3) {
                    const failedTestCase = testCases[i];
                    return res.status(400).json({
                        success: false,
                        message: `Validation failed for language: ${language}. Admin code did not pass all test cases.`,
                        reason: test.status?.description || "Wrong Answer or Runtime Error",
                        errorDetails: {
                            testCaseNumber: i + 1,
                            failedInput: failedTestCase ? failedTestCase.input : "N/A",
                            expectedOutput: failedTestCase ? failedTestCase.output : "N/A",
                            actualOutput: test.stdout ? Buffer.from(test.stdout, 'base64').toString('utf-8') : null,
                          compileOutput: test.compile_output ? Buffer.from(test.compile_output, 'base64').toString('utf-8') : null,
                        }
                    });
                }
            }
            // is language ke saare test cases pass ho gaye -> agli language pe jao
        }
        // Sirf tabhi yahan pahunchega jab SAARI languages ke reference solutions pass ho gaye
          const userProblem = await Problem.create({
            problemNumber,
            title,
            description,
            difficulty,
            tags,
            structure: JSON.stringify(req.body.structure),
            testCases,
            languageTemplates,
            hint,
            problemCreator: req.user._id
        });
        return res.status(201).json({
            success: true,
            message: "Problem created successfully",
            problem: userProblem
        });
 
    } catch (err) {
       console.log(err);
        return res.status(500).json({
            success: false,
            message: "Something went wrong while creating the problem",
            error: err.message
        });
    }
};

    
const updateProblem = async (req, res) => {
    const result = problemValidator.safeParse(req.body);
    if (!result.success) {
        return res.status(400).json({
            errors: result.error.issues.map(err => ({
                field: err.path.join("."),
                message: err.message
            }))
        });
    }
 
    const { id } = req.params;
 
    try {
        if (!id) {
            return res.status(400).send("Missing ID");
        }
 
        const existingProblem = await Problem.findById(id);
        if (!existingProblem) {
            return res.status(404).send("Problem not found");
        }
 
        const {
            problemNumber, title, description, difficulty, tags, structure,
            testCases, languageTemplates, hint
        } = result.data;
 
        const parsedProblem = parseProblem(structure);
 
        for (const template of languageTemplates) {
            const { language, referenceSolution } = template;
 
            template.boilerplateCode = getBoilerplate(language, parsedProblem);
 
            const wrapperCode = getWrapperCode(language, parsedProblem);
            const finalStitchedCode = wrapperCode.replace("##USER_CODE_HERE##", referenceSolution);
            const languageId = getLanguageById( language);
            const encodedSourceCode = Buffer.from(finalStitchedCode).toString('base64');
            const submissions = testCases.map((testcase) => ({
                source_code: encodedSourceCode,
                language_id: languageId,
                stdin: Buffer.from(testcase.input || "").toString('base64'),
                expected_output:Buffer.from(testcase.output || "").toString('base64'),
            }));
 
            const submitResult = await submitBatch(submissions);
            const resultTokens = submitResult.map((value) => value.token);
            const testResult = await submitToken(resultTokens);
 
            for (let i = 0; i < testResult.length; i++) {
                const test = testResult[i];
 
                if (test.status_id !== 3) {
                    const failedTestCase = testCases[i];
                    let obj={testCaseNumber: i + 1,
                            failedInput: failedTestCase ? failedTestCase.input : "N/A",
                            expectedOutput: failedTestCase ? failedTestCase.output : "N/A",
                            actualOutput: test.stdout ? Buffer.from(test.stdout, 'base64').toString('utf-8') : null,
                          compileOutput: test.compile_output ? Buffer.from(test.compile_output, 'base64').toString('utf-8') : null,}
                          console.log(obj);
 
                    return res.status(400).json({
                        success: false,
                        message: `Validation failed for language: ${language}. Admin code did not pass all test cases.`,
                        reason: test.status?.description || "Wrong Answer or Runtime Error",
                        errorDetails: {
                            testCaseNumber: i + 1,
                            failedInput: failedTestCase ? failedTestCase.input : "N/A",
                            expectedOutput: failedTestCase ? failedTestCase.output : "N/A",
                            actualOutput: test.stdout ? Buffer.from(test.stdout, 'base64').toString('utf-8') : null,
                          compileOutput: test.compile_output ? Buffer.from(test.compile_output, 'base64').toString('utf-8') : null,
                        }
                    });
                }
            }
           
        }
 
        const updatedProblem = await Problem.findByIdAndUpdate(
            id,
            {
                problemNumber,
                title,
                description,
                difficulty,
                tags,
                structure:JSON.stringify(req.body.structure),
                testCases,
                languageTemplates,
                hint
            },
            { new: true, runValidators: true }
        );
 
        return res.status(200).json({
            success: true,
            message: "Problem validated and updated successfully!",
            problemId: updatedProblem._id
        });
 
    } catch (err) {
        console.error("Error inside updateProblem Controller:", err.response?.data || err.message);
        return res.status(500).json({
            success: false,
            message: "Internal server error occurred while validating or updating the problem.",
            error: err.response?.data?.messages || err.message
        });
    }
};


const deleteProblem = async (req, res) => {
  const { id } = req.params;

  try {
    if (!id) {
      return res.status(400).json({
        success: false,
        message: "Problem ID is required",
      });
    }

    const deletedProblem = await Problem.findByIdAndDelete(id);

    if (!deletedProblem) {
      return res.status(404).json({
        success: false,
        message: "Problem not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Problem deleted successfully",
      problemId: deletedProblem._id,
    });
  } catch (err) {
    console.error("Error deleting problem:", err);

    return res.status(500).json({
      success: false,
      message: "Internal server error",
      error: err.message,
    });
  }
};

const getProblemById = async (req, res) => {
  const { id } = req.params;
  const userId = req.user._id; 

  try {
    if (!id) {
      return res.status(400).json({ success: false, message: "Problem ID is required" });
    }

    // Pehle user ka problemSolved check karo
    const user = await User.findById(userId).select('problemSolved').lean();
    const isSolved = user?.problemSolved?.some(pid => pid.toString() === id) ?? false;

    const baseFields = "_id problemNumber title description difficulty tags structure testCases languageTemplates.language languageTemplates.boilerplateCode hint";
    const fields = isSolved
      ? baseFields + " languageTemplates.referenceSolution"   // solved hai toh ye field bhi le aao
      : baseFields;

    const problem = await Problem.findById(id).select(fields);

    if (!problem) {
      return res.status(404).json({ success: false, message: "Problem not found" });
    }

    const video = await SolutionVideo.findOne({ problemId: id });
    const problemObj = problem.toObject();
    problemObj.testCases = (problemObj.testCases || []).filter((tc) => !tc.is_hidden);

    const responseData = {
      ...problemObj,
      isSolved,                          //frontend ko ye flag chahiye
      secureUrl: video?.secureUrl ?? null,
      thumbnailUrl: video?.thumbnailUrl ?? null,
      duration: video?.duration ?? null,
    };

    return res.status(200).json({ success: true, problem: responseData });
  } catch (err) {
    console.error("Error fetching problem:", err);
    return res.status(500).json({ success: false, message: "Internal Server Error", error: err.message });
  }
};

const getAllProblem = async (req, res) => {
  try {
    const page = Number(req.query.page) || 1;
    const limit = Number(req.query.limit) || 20;

    const skip = (page - 1) * limit;

    const filter = {};

    // Difficulty filter
    if (req.query.difficulty) {
      filter.difficulty = req.query.difficulty;
    }

    // Tag filter
    if (req.query.tag) {
      filter.tags = req.query.tag;
    }

    // Search by title
    if (req.query.search) {
      filter.title = {
        $regex: req.query.search,
        $options: "i",
      };
    }
    if (req.query.tags) {
     filter.tags = { $in: req.query.tags.split(',') };
    }

    const totalProblems = await Problem.countDocuments(filter); // to find count of all documents

    const problems = await Problem.find(filter)
      .select("_id title difficulty tags")
      .skip(skip)
      .limit(limit)
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      currentPage: page,
      limit,
      totalProblems,
      totalPages: Math.ceil(totalProblems / limit),
      problems,
    });
  } catch (err) {
    console.error("Error fetching problems:", err);

    return res.status(500).json({
      success: false,
      message: "Internal Server Error",
      error: err.message,
    });
  }
};


const solvedAllProblembyUser =  async(req,res)=>{
   
    try{
       
      const userId = req.user._id;
      const user =  await User.findById(userId).populate({
        path:"problemSolved",
        select:"_id title difficulty tags"
      });
      
      res.status(200).send(user.problemSolved);

    }
    catch(err){
      res.status(500).send("Server Error");
    }
}

const submittedProblem = async (req, res) => {
  try {
    const userId = req.user._id;
    const problemId = req.params.pid;
 
    const ans = await Submission.find({ userId, problemId });
 
    if (ans.length == 0) {
      return res.status(200).send("No Submission is present");
    }
 
    return res.status(200).send(ans); 
  } catch (err) {
    return res.status(500).send("Internal Server Error");
  }
};
const getLeaderboard = async (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = Math.min(50, parseInt(req.query.limit) || 20);
    const skip = (page - 1) * limit;

    const result = await Submission.aggregate([
      { $match: { status: 'accepted' } },
      // unique (user, problem) pairs — ek problem multiple submit karne pe double count na ho
      { $group: { _id: { userId: '$userId', problemId: '$problemId' } } },
      {
        $lookup: {
          from: 'problems',
          localField: '_id.problemId',
          foreignField: '_id',
          as: 'problem'
        }
      },
      { $unwind: '$problem' },
      {
        $group: {
          _id: '$_id.userId',
          totalSolved: { $sum: 1 },
          easy: { $sum: { $cond: [{ $eq: ['$problem.difficulty', 'Easy'] }, 1, 0] } },
          medium: { $sum: { $cond: [{ $eq: ['$problem.difficulty', 'Medium'] }, 1, 0] } },
          hard: { $sum: { $cond: [{ $eq: ['$problem.difficulty', 'Hard'] }, 1, 0] } },
        }
      },
      { $sort: { totalSolved: -1, _id: 1 } },
      {
        $lookup: {
          from: 'users',
          localField: '_id',
          foreignField: '_id',
          as: 'user'
        }
      },
      { $unwind: '$user' },
      {
        $project: {
          _id: 0,
          userId: '$_id',
          firstName: '$user.firstName',
          lastName: '$user.lastName',
          avatar: '$user.avatar',
          totalSolved: 1,
          easy: 1,
          medium: 1,
          hard: 1,
        }
      },
      {
        $facet: {
          data: [{ $skip: skip }, { $limit: limit }],
          totalCount: [{ $count: 'count' }]
        }
      }
    ]);

    const data = result[0].data;
    const totalUsers = result[0].totalCount[0]?.count || 0;

    // rank add karo (page ke hisaab se offset)
    const ranked = data.map((entry, idx) => ({
      ...entry,
      rank: skip + idx + 1
    }));

    res.status(200).json({
      leaderboard: ranked,
      totalUsers,
      totalPages: Math.ceil(totalUsers / limit),
      currentPage: page
    });
  } catch (err) {
    res.status(500).json({ message: 'Error fetching leaderboard', error: err.message });
  }
};


module.exports = {createProblem,updateProblem,deleteProblem,getProblemById,getAllProblem,solvedAllProblembyUser,submittedProblem,createBoiler,getLeaderboard};

