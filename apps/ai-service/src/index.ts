import dotenv from 'dotenv';
dotenv.config();

import { KafkaManager, generateEmbedding } from '@job-agent/shared';
import { generatePitch } from './agent/filter';
import { generateCoverLetter } from './agent/coverLetter';

const TOPIC = 'job-events';

async function bootstrap() {
  console.log('[AI Service] Starting...');

  const kafkaManager = new KafkaManager('ai-service-client');
  const consumer = kafkaManager.getConsumer();
  
  await kafkaManager.connectConsumer();
  await consumer.subscribe({ topic: TOPIC, fromBeginning: false });
  console.log(`[AI Service] Subscribed to topic: ${TOPIC}`);

  await consumer.run({
    eachMessage: async ({ message }) => {
      const eventName = message.key?.toString();
      const payload = JSON.parse(message.value?.toString() || '{}');
      
      // Handle Embeddings
      if (eventName === 'GENERATE_EMBEDDINGS') {
        const { jobId, text, userContext } = payload;
        console.log(`[AI Service] Generating embeddings for job ${jobId}`);
        
        try {
          const vector = await generateEmbedding(text, userContext);
          await kafkaManager.connectProducer();
          await kafkaManager.publishEvent(TOPIC, 'EMBEDDINGS_GENERATED', { jobId, vector, userId: userContext.id });
        } catch (err) {
          console.error('[AI Service] Embedding failed:', err);
        }
      }

      // Handle Pitch Generation
      if (eventName === 'GENERATE_PITCH') {
        const { job, userContext } = payload;
        console.log(`[AI Service] Generating pitch for ${job.company}`);
        
        try {
          const pitchData = await generatePitch(job, userContext);
          await kafkaManager.connectProducer();
          await kafkaManager.publishEvent(TOPIC, 'PITCH_GENERATED', { 
            jobId: job.id, 
            userId: userContext.id,
            pitch: pitchData.pitch,
            applyLine: pitchData.applyLine
          });
        } catch (err) {
          console.error('[AI Service] Pitch generation failed:', err);
        }
      }
    },
  });
}

bootstrap().catch(console.error);
