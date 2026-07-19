const axios = require('axios');



const getLanguageById = (lang)=>{

    const language = {
    "cpp": 54,
    "java": 62,
    "javascript": 63,
    "python": 71,
}
    return language[lang.toLowerCase()];
}


// submitBatch is used to submit the code to judging platform (judge0)
const submitBatch = async (submissions) => {
    try {
        const response = await axios.request({
            method: 'POST',
            url: `${process.env.JUDGE0_CALLBACK_BASE_URL}/submissions/batch?base64_encoded=true`,
            headers: {
                'Content-Type': 'application/json'
            },
            data: {
                submissions
            },
        });

        return response.data;

    } catch (err) {
               console.log("STATUS:", err.response?.status);
               console.log("DATA:", err.response?.data);
               console.log("MESSAGE:", err.message);

    throw err;
}
}

const waiting = async (timer) => {
    return new Promise((resolve) => {
        setTimeout(resolve, timer);
    });
}
// Default backoff pattern: shuru mein jaldi-jaldi check karo (fast cases turant mil jaayein),
// baad mein slow down karo (Judge0 pe load kam rahe). Total ~11 seconds, 10 attempts.
const DEFAULT_WAIT_TIMES = [300, 300, 500, 500, 1000, 1000, 1500, 2000, 2000, 2000];
 
// JUDGE0_MAX_RETRIES env se attempt count control karta hai. Agar env set hai:
//   - kam attempts chahiye  -> DEFAULT_WAIT_TIMES ka shuru ka hissa use hota hai
//   - zyada attempts chahiye -> aakhri wait-time (2000ms) repeat karke list badhti hai


// Env set nahi hai -> DEFAULT_WAIT_TIMES jaisi hai waisi use hoti hai (10 attempts).
const getWaitTimes = () => {
    const maxRetries = parseInt(process.env.JUDGE0_MAX_RETRIES, 10);
 
    if (!maxRetries || maxRetries <= 0) return DEFAULT_WAIT_TIMES;
 
    if (maxRetries <= DEFAULT_WAIT_TIMES.length) {
        return DEFAULT_WAIT_TIMES.slice(0, maxRetries);
    }
 
    const lastWait = DEFAULT_WAIT_TIMES[DEFAULT_WAIT_TIMES.length - 1];
    const extra = Array(maxRetries - DEFAULT_WAIT_TIMES.length).fill(lastWait);
    return [...DEFAULT_WAIT_TIMES, ...extra];
};



//  Polling function to get results using tokens
const submitToken = async (resultToken) => {
    // Agar tokens array khali hai toh direct empty array return karein
    if (!resultToken || resultToken.length === 0) return [];

    const options = {
        method: 'GET',
        url: `${process.env.JUDGE0_CALLBACK_BASE_URL}/submissions/batch`,
        params: {
            tokens: resultToken.join(","),
            base64_encoded: 'true',
            fields: '*' 
        },
    };

    async function fetchData() {
        try {
            const response = await axios.request(options);
            return response.data;
        } catch (error) {
            console.error("Error fetching batch token data:", error.response?.data || error.message);
            return null; // Error aane par null return karein taaki loop crash na ho
        }
    }
  const waitTimes = getWaitTimes();

    for (let attempt = 0; attempt < waitTimes.length; attempt++) {
        const result = await fetchData();

        // Agar network error ki wajah se result nahi mila, toh wait karke continue karein
         if (result && result.submissions) {
            const isResultObtained = result.submissions.every((r) => r.status_id > 2);
            if (isResultObtained) {
                return result.submissions;
            }
        }
 
        await waiting(waitTimes[attempt]);
    }

    throw new Error("Judge0 Timeout: Execution took too long.");
}

module.exports = { 
    getLanguageById, 
    submitBatch, 
    submitToken,  
};