const Submission = require('../models/submission');
const { producer } = require('../config/kafka');

const decode = (str) => (str ? Buffer.from(str, 'base64').toString('utf-8') : str);

const handleJudge0Callback = async (req, res) => {
  const { submissionId, testcaseId } = req.params;
  const { secret } = req.query;

  try {
    if (!submissionId || !testcaseId || !secret) {
      return res.status(400).json({ error: 'Missing required parameters' });
    }

    const submission = await Submission.findById(submissionId).select('webhook_secret').lean();
    if (!submission) {
      return res.status(404).json({ error: 'Submission not found' });
    }

    if (submission.webhook_secret !== secret) {
      return res.status(403).json({ error: 'Unauthorized' });
    }

    if (!req.body.status) {
      return res.status(400).json({ error: "Missing Judge0 status" });
    }

    await producer.send({
      topic: process.env.KAFKA_RESULTS_TOPIC,
      messages: [
        {
          key: submissionId,
          value: JSON.stringify({
            submissionId,
            testcaseId,
            result: {
              status: req.body.status,
              stdout: decode(req.body.stdout),
              stderr: decode(req.body.stderr),
              compile_output: decode(req.body.compile_output),
              message: decode(req.body.message),
              time: req.body.time,
              memory: req.body.memory,
            },
          }),
        },
      ],
    });

    console.log(`[judge0-callback] Queued testcase ${testcaseId} for submission ${submissionId}`);
    return res.sendStatus(200);
  } catch (err) {
    console.error('Judge0 callback error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
};

module.exports = { handleJudge0Callback };