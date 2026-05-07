import dotenv from 'dotenv';
dotenv.config();

import { KafkaManager } from '@job-agent/shared';
import { applyLinkedIn } from './apply/linkedinApply';

const TOPIC = 'job-events';

async function bootstrap() {
  console.log('[Apply Service] Starting...');

  const kafkaManager = new KafkaManager('apply-service-client');
  const consumer = kafkaManager.getConsumer();
  
  await kafkaManager.connectConsumer();
  await consumer.subscribe({ topic: TOPIC, fromBeginning: false });
  console.log(`[Apply Service] Subscribed to topic: ${TOPIC}`);

  await consumer.run({
    eachMessage: async ({ message }) => {
      const eventName = message.key?.toString();
      
      if (eventName === 'EXECUTE_APPLY') {
        const payload = JSON.parse(message.value?.toString() || '{}');
        const { job, pitch, resumePath, userContext } = payload;
        
        console.log(`[Apply Service] Attempting auto-apply for job: ${job.title} at ${job.company}`);
        
        try {
          // Attempt the auto-application
          if (job.source === 'linkedin') {
            await applyLinkedIn(job, pitch, resumePath);
          } else {
            console.log(`[Apply Service] Auto-apply not currently supported for source: ${job.source}`);
            return;
          }

          // Publish success back to the event stream
          console.log(`[Apply Service] Auto-apply successful for ${job.company}`);
          await kafkaManager.connectProducer();
          await kafkaManager.publishEvent(TOPIC, 'APPLY_SUCCESS', { 
            jobId: job.id, 
            userId: userContext.id,
            timestamp: new Date().toISOString()
          });

        } catch (err: any) {
          console.error(`[Apply Service] Auto-apply failed for ${job.company}:`, err.message);
          
          await kafkaManager.connectProducer();
          await kafkaManager.publishEvent(TOPIC, 'APPLY_FAILED', { 
            jobId: job.id, 
            userId: userContext.id,
            error: err.message 
          });
        }
      }
    },
  });
}

bootstrap().catch(console.error);
