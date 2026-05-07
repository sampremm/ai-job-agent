import dotenv from 'dotenv';
dotenv.config();

import { KafkaManager } from '@job-agent/shared';

// For this example, we mock the pgvector cosine similarity function
// In production, you would import the vector client from @job-agent/db-vector
async function computeHybridScore(jobVector: number[], candidateVector: number[], keywordScore: number): Promise<number> {
  // Mock hybrid scoring (0.6 * vector_similarity + 0.3 * keyword + 0.1 * rule)
  // To keep this demo self-contained, we return a mock high score for demonstration
  return 0.85; 
}

const TOPIC = 'job-events';

async function bootstrap() {
  console.log('[Matching Service] Starting...');

  const kafkaManager = new KafkaManager('matching-service-client');
  const consumer = kafkaManager.getConsumer();
  
  await kafkaManager.connectConsumer();
  await consumer.subscribe({ topic: TOPIC, fromBeginning: false });
  console.log(`[Matching Service] Subscribed to topic: ${TOPIC}`);

  await consumer.run({
    eachMessage: async ({ message }) => {
      const eventName = message.key?.toString();
      
      if (eventName === 'EVALUATE_MATCH') {
        const payload = JSON.parse(message.value?.toString() || '{}');
        const { jobId, userId, jobVector, userVector } = payload;
        
        console.log(`[Matching Service] Evaluating match for job ${jobId} and user ${userId}`);
        
        try {
          const score = await computeHybridScore(jobVector, userVector, 1.0);
          
          await kafkaManager.connectProducer();
          
          if (score >= 0.6) {
            console.log(`[Matching Service] Match successful (Score: ${score}). Emitting MATCH_SUCCESS.`);
            await kafkaManager.publishEvent(TOPIC, 'MATCH_SUCCESS', { jobId, userId, score });
          } else {
            console.log(`[Matching Service] Match failed (Score: ${score}). Emitting MATCH_FAILED.`);
            await kafkaManager.publishEvent(TOPIC, 'MATCH_FAILED', { jobId, userId, score });
          }
        } catch (err) {
          console.error('[Matching Service] Match evaluation failed:', err);
        }
      }
    },
  });
}

bootstrap().catch(console.error);
