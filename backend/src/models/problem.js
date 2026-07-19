const mongoose = require('mongoose');
const { Schema } = mongoose;

const problemSchema = new Schema({
    problemNumber: {
        type: Number,
        required: true,
        unique: true
    },
    title: {
        type: String,
        required: true
    },
    description: {
        type: String,
        required: true
    },
    difficulty: {
        type: String,
        enum: ['Easy', 'Medium', 'Hard'],
        required: true
    },
    tags: {
        type: [String],
        enum: [
            "Array", "Linked List", "Graph", "Dynamic Programming", "Tree", 
            "Binary Tree", "Binary Search Tree", "Heap", "Stack", "Queue", 
            "Greedy", "Backtracking", "Trie", "String", "Hashing", 
            "Two Pointers", "Sliding Window", "Binary Search", "Bit Manipulation", 
            "Math", "Recursion"
        ],
        required: true
    },
    testCases: [
        {
            input: { type: String, required: true },
            output: { type: String, required: true },
            is_hidden: { type: Boolean, default: false } 
        }
    ],
    structure: {
        type: String, 
        required: true
    },
    languageTemplates: [
        {
            language: {
                type: String,
                required: true 
            },
            boilerplateCode: {
                type: String,
                required: true
            },
            referenceSolution: {
                type: String, 
                required: true
            }
        }
    ],
    hint: {
        type: [String], 
        default: []
    },
    problemCreator: {
        type: Schema.Types.ObjectId,
        ref: 'user', 
        required: true
    }
}, { timestamps: true });

const Problem = mongoose.model('problem', problemSchema);

module.exports = Problem;


