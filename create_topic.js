const { Kafka } = require('kafkajs');
const fs = require('fs');
const path = require('path');

const certsDir = path.resolve('./packages/shared/certs');
const kafka = new Kafka({
  clientId: 'admin-client',
  brokers: ['kafka-17d81b6e-sampremm.c.aivencloud.com:11442'],
  ssl: {
    rejectUnauthorized: true,
    ca: [fs.readFileSync(path.join(certsDir, 'ca.pem'), 'utf-8')],
    key: fs.readFileSync(path.join(certsDir, 'service.key'), 'utf-8'),
    cert: fs.readFileSync(path.join(certsDir, 'service.cert'), 'utf-8')
  }
});

async function run() {
  const admin = kafka.admin();
  await admin.connect();
  await admin.createTopics({ topics: [{ topic: 'job-events', numPartitions: 3 }] });
  console.log("Topic created!");
  await admin.disconnect();
}
run().catch(console.error);
