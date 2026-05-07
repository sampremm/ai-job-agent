import dotenv from 'dotenv';
dotenv.config();

import { Worker, NativeConnection } from '@temporalio/worker';
import { KafkaManager } from '@job-agent/shared';

// For simplicity, we implement the activities right here in the Orchestrator,
// but they act as "Saga Drivers" by publishing to Kafka and waiting.
import { activities } from '@job-agent/shared/dist/temporal/activities';

async function bootstrap() {
  console.log('[Orchestrator Service] Starting Temporal Worker...');

  const connection = await NativeConnection.connect({
    address: process.env.TEMPORAL_ADDRESS || 'localhost:7233',
  });

  // Initialize Temporal Worker
  const worker = await Worker.create({
    connection,
    workflowsPath: require.resolve('@job-agent/shared/dist/temporal/workflows'),
    activities, // Currently just mocked in shared, but will coordinate Kafka state
    taskQueue: 'job-agent-tasks',
  });

  await worker.run();
}

bootstrap().catch(console.error);
