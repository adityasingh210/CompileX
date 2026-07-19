const { z } = require("zod");

const DIFFICULTIES = ["Easy", "Medium", "Hard"];

const TAGS = [
  "Array", "Linked List", "Graph", "Dynamic Programming", "Tree",
  "Binary Tree", "Binary Search Tree", "Heap", "Stack", "Queue",
  "Greedy", "Backtracking", "Trie", "String", "Hashing",
  "Two Pointers", "Sliding Window", "Binary Search", "Bit Manipulation",
  "Math", "Recursion",
];

const testCaseSchema = z.object({
  input: z
    .string()
    .trim()
    .min(1, "Input is required"),

  output: z
    .string()
    .trim()
    .min(1, "Output is required"),

  is_hidden: z
    .boolean()
    .default(false),
});

// Frontend matches language labels like 'C++', 'Java', etc.
const languageTemplateSchema = z.object({
  language: z
    .string()
    .trim()
    .min(1, "Language is required"),

  boilerplateCode: z
    .string()
    .default(""), // Added to support boilerplate code from frontend

  referenceSolution: z
    .string()
    .min(1, "Reference solution is required"),
});

const problemValidator = z.object({
  problemNumber: z
    .number({
      required_error: "Problem number is required",
      invalid_type_error: "Problem number must be a number",
    })
    .int("Problem number must be an integer")
    .positive("Problem number must be greater than 0"),

  title: z
    .string()
    .trim()
    .min(1, "Title is required"),

  description: z
    .string()
    .trim()
    .min(1, "Description is required"),

  difficulty: z.enum(DIFFICULTIES),

  // Frontend allows generic strings in schema, but checkboxes match TAGS perfectly
  tags: z
    .array(z.enum(TAGS))
    .min(1, "At least one tag is required"),

  // UPDATED: Frontend stringifies the object, so backend can accept 
  // either a direct valid JSON string OR pre-parsed object structure.
  structure: z.preprocess((val) => {
    if (typeof val === "string") {
      try { return JSON.parse(val); } catch { return val; }
    }
    return val;
  }, z.object({
    functionName: z.string().min(1, "Function name is required"),
    returnType: z.string().min(1, "Return type is required"),
    params: z.array(
      z.object({
        name: z.string().min(1, "Parameter name is required"),
        type: z.string().min(1, "Parameter type is required")
      })
    ).min(1, "At least one parameter is required")
  })),

  // Frontend validates test cases, this remains strictly verified here too
  testCases: z
    .array(testCaseSchema)
    .min(1, "At least one test case is required"), 
    // Note: If you want to strictly enforce a hidden test case again, you can append
    // .refine((cases) => cases.some((tc) => tc.is_hidden === true), { message: "At least one hidden test case is required" })

  languageTemplates: z
    .array(languageTemplateSchema)
    .min(1, "At least one language template is required"),

  // UPDATED: Standardizes both raw strings or sanitized array from frontend
  hint: z
    .array(z.string().trim().min(1, "Hint cannot be empty"))
    .default([]),
});

module.exports = { problemValidator };