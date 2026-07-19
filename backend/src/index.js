require('dotenv').config();
require('./config/dnsconfig');
require("./config/passport");
const express = require('express')
const { producer } = require('./config/kafka');
const app = express();
const main =  require('./config/db')
const cookieParser =  require('cookie-parser');
const authRouter = require("./routes/userAuth");
const redisClient = require('./config/redis');
const problemRouter = require("./routes/problemCreator");
const submitRouter = require("./routes/submit")
const aiRouter = require("./routes/aiChatting")
const videoRouter = require("./routes/videoCreator");
const cors = require('cors')
const webhookRoutes = require('./routes/webhookRoutes');
const {mongoose } = require('mongoose');
const { initSocket } = require('./config/socket');
const http =require("http");

const server = http.createServer(app); // websocket needs http server 


app.use(cors({
    origin: process.env.CLIENT_URL,
    credentials: true 
}))

app.use(express.json());
app.use(cookieParser());

app.use('/user',authRouter);
app.use('/problem',problemRouter);
app.use('/submission',submitRouter);
app.use('/ai',aiRouter);
app.use("/video",videoRouter);
app.use('/v1/callbacks', webhookRoutes); //unauthenticated unauthorized  route 

const InitalizeConnection = async ()=>{
   try {
    console.log("Connecting Mongo...");
    await main();
    console.log("MongoDB Connected");

    console.log("Connecting Kafka...");
    await producer.connect();
    console.log("Kafka Producer Connected");

    console.log("Connecting Redis...");
    await redisClient.connect();
    console.log("Redis Connected");

    await initSocket(server);

    server.listen(process.env.PORT, () => {
        console.log("Server listening at port:", process.env.PORT);
    });

} catch (err) {
    console.error("FAILED:", err);
    console.error(err);
    console.error(err.stack);

    if (err.errors) {
        console.error("Inner Errors:");
        for (const e of err.errors) {
            console.error(e);
        }
    }
}
}

const shutdown = async (signal) => {
  console.log(`${signal} received. Shutting down...`);

  try {
    await Promise.all([
      producer.disconnect(),
      redisClient.disconnect(),
      mongoose.disconnect(),
    ]);

    console.log("All connections closed.");
    process.exit(0);

  } catch (err) {
    console.error("Shutdown Error:", err);
    process.exit(1);
  }
};

process.on("SIGINT", () => shutdown("SIGINT")); //signal interrupt
process.on("SIGTERM", () => shutdown("SIGTERM"));//signal terminate (dokcer or CLI)


InitalizeConnection();

