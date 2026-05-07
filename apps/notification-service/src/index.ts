import dotenv from 'dotenv';
dotenv.config();

import { KafkaManager } from '@job-agent/shared';
// We assume emailNotifier exposes a sendEmail method. If it's different, you can adjust it!
import { notifyApplied } from './notifications/emailNotifier';

// User provided keys (Fallback to env for security, but defaulted to provided keys)
process.env.MAILJET_API_KEY = process.env.MAILJET_API_KEY || 'ee2e0f0421b191f4ce71e4b5c75978ed';
process.env.MAILJET_SECRET_KEY = process.env.MAILJET_SECRET_KEY || '1039da22d130ad04c6fce727a1402ff3';

const TOPIC = 'job-events';

async function bootstrap() {
  console.log('[Notification Service] Starting...');

  const kafkaManager = new KafkaManager('notification-service-client');
  const consumer = kafkaManager.getConsumer();
  
  await kafkaManager.connectConsumer();
  await consumer.subscribe({ topic: TOPIC, fromBeginning: false });
  console.log(`[Notification Service] Subscribed to topic: ${TOPIC}`);

  await consumer.run({
    eachMessage: async ({ message }) => {
      const eventName = message.key?.toString();
      
      if (eventName === 'SEND_NOTIFICATION') {
        const payload = JSON.parse(message.value?.toString() || '{}');
        const { job, userContext } = payload;
        
        console.log(`[Notification Service] Sending email notification to ${userContext.email} for job ${job.company}`);
        
        try {
          await notifyApplied(job, userContext);
          console.log(`[Notification Service] Notification sent successfully!`);
        } catch (err: any) {
          console.error(`[Notification Service] Notification failed:`, err.message);
        }
      }
    },
  });
}

bootstrap().catch(console.error);
