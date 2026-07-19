const mongoose = require('mongoose');
const Schema = mongoose.Schema;

const submissionSchema = new Schema({
  userId: {
    type: Schema.Types.ObjectId,
    ref: 'user',
    required: true,
  },
  problemId: {
    type: Schema.Types.ObjectId,
    ref: 'problem',
    required: true,
  },
  code: {
    type: String,
    required: true,
  },
  language: {
    type: String,
    required: true,
    enum: ['javascript', 'cpp', 'java','python'],
  },
  status: {
    type: String,
    enum: ['pending', 'accepted', 'wrong', 'error'],
    default: 'pending'
  },
  runtime: {
    type: Number,  // milliseconds
    default: 0
  },
  memory: {
    type: Number,  // kB
    default: 0
  },
  errorMessage: {
    type: String,
    default: ''
  },
  testCasesPassed: {
    type: Number,
    default: 0
  },
  completedTestcases: {
    type: Number,
    default: 0
  },
  failureReason: {
  type: String,
  enum: [
    'WRONG_ANSWER',
    'TIME_LIMIT_EXCEEDED',
    'RUNTIME_ERROR',
    'COMPILATION_ERROR'
  ],
  default: null
},
  testCasesTotal: {  
    type: Number,
    default: 0
  },
  webhook_secret: {
    type: String,
    required: true
  },
  testcases_results: [
    {
      testcase_id: {
        type: Schema.Types.ObjectId,
        required: true
      },
       is_hidden: {               
        type: Boolean,
        default: false
      },
      status: {
        type: String,
        enum: ['PENDING', 'ACCEPTED', 'WRONG_ANSWER', 'TIME_LIMIT_EXCEEDED', 'RUNTIME_ERROR', 'COMPILATION_ERROR'],
        default: 'PENDING'
      },
      time: {
        type: String, 
        default: null
      },
      memory: {
        type: Number, 
        default: null
      },
      errorMessage: {
        type:String,
        default:null
    }
    }
  ]
}, { 
  timestamps: true
});


submissionSchema.index({userId:1 , problemId:1}); //compound indexing


const Submission = mongoose.model('submission',submissionSchema);

module.exports = Submission;