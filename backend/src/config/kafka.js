const { Kafka, logLevel } = require('kafkajs');

const kafka = new Kafka({
  clientId: 'judge0-service-client',
  brokers: [process.env.KAFKA_BROKER],
  logLevel: logLevel.ERROR,
});

const producer = kafka.producer({
  idempotent: true, //idempotency(repeated message se save karta hai)
});
const consumer = kafka.consumer({ groupId: 'judge0-worker-group' });


module.exports = {
  kafka,
  producer,
  consumer,
};