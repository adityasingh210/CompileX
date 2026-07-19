require('dotenv').config();
require('./config/dnsconfig');
const { Kafka, logLevel } = require('kafkajs');
const {kafka,consumer}=require("./config/kafka");
const mongoose = require('mongoose');
const Submission = require('./models/submission'); // adjust path as needed
const User = require('./models/user');
const { initPublisher, publishSubmissionEvent } = require('./config/redisPublisher');

const JUDGE0_STATUS_MAP = {
  3: 'ACCEPTED',
  4: 'WRONG_ANSWER',
  5: 'TIME_LIMIT_EXCEEDED',
  6: 'COMPILATION_ERROR',
  7: 'RUNTIME_ERROR',
  8: 'RUNTIME_ERROR',
  9: 'RUNTIME_ERROR',
  10: 'RUNTIME_ERROR',
  11: 'RUNTIME_ERROR',
  12: 'RUNTIME_ERROR',
  13: 'INTERNAL_ERROR',
  14: 'EXEC_FORMAT_ERROR',
};

 const STATUS_PRIORITY = {
  ACCEPTED: 0,
  WRONG_ANSWER: 1,
  TIME_LIMIT_EXCEEDED: 2,
  RUNTIME_ERROR: 3,
  COMPILATION_ERROR: 4,
  UNKNOWN_ERROR: 5
};


const mapJudge0Status = (statusId) => {
  if (statusId === 1 || statusId === 2) {// statusId 1 (in queue) or 2 (processing) — shouldn't normally reach here
    return 'PENDING';
  }

  return JUDGE0_STATUS_MAP[statusId] ?? 'UNKNOWN_ERROR'; 
};

// Core message processing logic

const processMessage = async (rawValue) => {
  let payload;

  try {
    payload = JSON.parse(rawValue);

//     {
//   "submissionId": "687f9c12ab34cd56ef789012",
//   "testcaseId": "687f9c98ab34cd56ef789099",
//   "result": {
//     "stdout": "15\n",
//     "stderr": null,
//     "compile_output": null,
//     "time": "0.002",
//     "memory": 1024,
//     "status": {
//       "id": 3,
//       "description": "Accepted"
//     },
//     "token": "abc123xyz"
//   }
// }

  } catch (err) {
    console.error('[judge0-worker] Failed to parse Kafka message JSON:', err.message);
    return; // malformed message — nothing we can do, skip it
  }

  const { submissionId, testcaseId, result } = payload;
  if (!submissionId || !testcaseId || !result) {
    console.error('[judge0-worker] Malformed payload, missing required fields:', payload);
    return;
  }

const submission = await Submission.findById(submissionId);
if (!submission) {
    console.error(`[judge0-worker] Submission not found: ${submissionId}. Skipping.`);
    return;
  }


  // 2. Locate the specific testcase sub-document
  const testcaseEntry = submission.testcases_results.find(
    (tc) => tc.testcase_id.toString() === testcaseId.toString()
  );

  if (!testcaseEntry) {
    console.error(
      `[judge0-worker] Testcase ${testcaseId} not found inside submission ${submissionId}. Skipping.`
    );
    return;
  }
    // 3. Idempotency guard 
    if (testcaseEntry.status !== 'PENDING') {
    console.warn(
      `[judge0-worker] Testcase ${testcaseId} for submission ${submissionId} already processed ` +
      `(status: ${testcaseEntry.status}). Skipping duplicate.`
    );
    return;
  }

    // 4. Map Judge0 status and update the testcase entry
  const statusId = result?.status?.id;
  const mappedStatus = mapJudge0Status(statusId);
   testcaseEntry.status = mappedStatus;
    testcaseEntry.time = result.time;
    testcaseEntry.memory = result.memory;
    submission.completedTestcases++;
    testcaseEntry.errorMessage = result.stderr ||result.compile_output ||null;

  console.log(
    `[judge0-worker] Submission ${submissionId}: ${submission.completedTestcases}/${submission.testCasesTotal} testcases done.`
  );
   // 6. If not all testcases are done yet, just persist this partial update and exit
  if (submission.completedTestcases < submission.testCasesTotal) {
    await submission.save();

    const room = `submission:${submissionId}`;

    if (testcaseEntry.is_hidden) {
      await publishSubmissionEvent(room, 'submission:progress', {
        completed: submission.completedTestcases,
        total: submission.testCasesTotal,
      });
    } else {
      await publishSubmissionEvent(room, 'testcase:result', {
        testcaseId,
        status: mappedStatus,
        is_hidden: false,
        time: testcaseEntry.time,
        memory: testcaseEntry.memory,
      });
    }

    return;
}

   // 7. Final Verdict — all testcases are processed


let totalRuntime = 0;
let peakMemory = 0;
let allAccepted = true;
let firstFailure = null;
let totalTestCasesPassed = 0;

// Final detailed verdict
let verdict = "ACCEPTED";

for (const tc of submission.testcases_results) {

  if (tc.status === "ACCEPTED") {
    totalRuntime += parseFloat(tc.time) || 0;
    peakMemory = Math.max(peakMemory, tc.memory || 0);
    totalTestCasesPassed++;
    continue;
  }

  allAccepted = false;
  

  if (!firstFailure) {
    firstFailure = tc;
  }

  // Higher priority verdict replace karega current verdict ko
  if (STATUS_PRIORITY[tc.status] > STATUS_PRIORITY[verdict]) {
    verdict = tc.status;
  }
}


if (allAccepted) {
  submission.status = "accepted";
} else if (verdict === "WRONG_ANSWER") {
  submission.status = "wrong";
} else {
  submission.status = "error";
}

if (submission.status === "accepted") {
    submission.runtime = totalRuntime;
    submission.memory = peakMemory;
}
else {
    submission.runtime = 0;
    submission.memory = 0;
}

submission.testCasesPassed = totalTestCasesPassed;
submission.failureReason = allAccepted ? null : verdict;
submission.errorMessage = firstFailure?.errorMessage;


try {
    await submission.save();
  } catch (err) {
    console.error(`[judge0-worker] Failed to save final verdict for ${submissionId}:`, err.message);
    return;
  }

  console.log(`[judge0-worker] Submission ${submissionId} finalized with status: ${submission.status}`);
  console.log(`[judge0-worker] Submission ${submissionId} finalized with status: ${submission.status}`);

  await publishSubmissionEvent(`submission:${submissionId}`, 'submission:final', {
  status: submission.status,
  testCasesPassed: submission.testCasesPassed,
  testCasesTotal: submission.testCasesTotal,
  runtime: submission.runtime,
  memory: submission.memory,
  failureReason: submission.failureReason,
  errorMessage: submission.errorMessage,
});

   // 8. Post-verdict action — update User's solved problems list

  if (submission.status === 'accepted') {
    try {
      await User.findByIdAndUpdate(
        submission.userId,
        { $addToSet: { problemSolved: submission.problemId } },
      );
      console.log(`[judge0-worker] User ${submission.userId} problemSolved updated.`);
    } catch (err) {
      console.error(
        `[judge0-worker] Failed to update user ${submission.userId} problemSolved list:`,
        err.message
      );
    }
  }
};


// whole message lifecycle
//message from kafka broker looks like 

// {
//   topic: "judge0-results",

//   partition: 0,

//   message: {
//     key: Buffer(...),

//     value: Buffer(...)
//   }
// }

const safeProcessMessage = async ({ message }) => {
  try {
    await processMessage(message.value.toString()); //message from kafka <Buffer 7b 22 73 75 ...> we need to convert it into JSON string
  } catch (err) {
    console.error('[judge0-worker] Unexpected error while processing message:', err);
  }
};

const run = async () => {
  try {
    await mongoose.connect(process.env.DB_CONNECT_STRING);
    console.log('[judge0-worker] MongoDB connected successfully.');
    await initPublisher(); // redis pub/sub for websocket
    console.log('[judge0-worker] Redis publisher connected.');
    await consumer.connect();
    console.log('[judge0-worker] Kafka consumer connected.');

    await consumer.subscribe({ topic: process.env.KAFKA_RESULTS_TOPIC, fromBeginning: false }); 

    await consumer.run({
      // Sequential processing per partition (kafkajs default) preserves ordering
      // per submissionId, since submissionId is the partition key.
      eachMessage: safeProcessMessage,
    });

    console.log(`[judge0-worker] Listening on topic "${process.env.KAFKA_RESULTS_TOPIC}" (group: 'judge0-worker-group')`);
  } catch (err) {
    console.error('[judge0-worker] Fatal startup error:', err);
    process.exit(1);
  }
};


// Graceful shutdown
const shutdown = async (signal) => {
  console.log(`[judge0-worker] Received ${signal}, shutting down gracefully...`);
  try {
    await consumer.disconnect();
    console.log('[judge0-worker] Shutdown complete.');
    await mongoose.connection.close();
    console.log('[judge0-worker] MongoDB connection closed.');
    process.exit(0);
  } catch (err) {
    console.error('[judge0-worker] Error during shutdown:', err);
    process.exit(1);
  }
};

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

run();