import dotenv from 'dotenv';
dotenv.config();

import { KafkaManager } from '@job-agent/shared';
import { scrapeLinkedIn } from './scrapers/linkedin';
import { scrapeIndeed } from './scrapers/indeed';
import { scrapeNaukri } from './scrapers/naukri';

const TOPIC = 'job-events';

async function bootstrap() {
  console.log('[Scraper Service] Starting...');

  // Initialize Kafka Manager
  const kafkaManager = new KafkaManager('scraper-service-client');
  
  const consumer = kafkaManager.getConsumer();
  await kafkaManager.connectConsumer();
  
  await consumer.subscribe({ topic: TOPIC, fromBeginning: false });
  console.log(`[Scraper Service] Subscribed to topic: ${TOPIC}`);

  await consumer.run({
    eachMessage: async ({ message }) => {
      const eventName = message.key?.toString();
      
      if (eventName === 'START_SCRAPE') {
        const payload = JSON.parse(message.value?.toString() || '{}');
        const { userId, role, location } = payload;
        
        console.log(`[Scraper Service] Received START_SCRAPE event for user ${userId}`);
        console.log(`[Scraper Service] Target: ${role} in ${location}`);

        try {
          // Run all scrapers in parallel
          const results = await Promise.allSettled([
            scrapeLinkedIn(role, location, 0),
            scrapeIndeed(role, location),
            scrapeNaukri(role, location),
          ]);

          const allJobs = results.flatMap(r => r.status === 'fulfilled' ? r.value : []);
          
          console.log(`[Scraper Service] Scrape completed. Found ${allJobs.length} jobs. Saving to database...`);
          
          // Connect to the DB manually since scraper service might need its own instance
          const { PrismaClient: VectorClient } = require('@job-agent/db-vector/client');
          const { Pool } = require('pg');
          const { PrismaPg } = require('@prisma/adapter-pg');

          const vectorPool = new Pool({
            connectionString: process.env.VECTOR_DATABASE_URL.replace('-pooler', ''),
            max: 5
          });
          
          const vectorDb = new VectorClient({ adapter: new PrismaPg(vectorPool) });
          
          let savedCount = 0;
          for (const job of allJobs) {
            try {
              await vectorDb.job.upsert({
                where: { link: job.link },
                update: {},
                create: {
                  userId: userId,
                  title: job.title,
                  company: job.company,
                  location: job.location,
                  link: job.link,
                  linkHash: require('crypto').createHash('sha256').update(job.link).digest('hex'),
                  source: job.source,
                  status: 'QUEUED',
                  idempotencyKey: require('crypto').createHash('md5').update(job.link).digest('hex')
                }
              });
              savedCount++;
            } catch (err) {
              // Ignore duplicates or missing fields
            }
          }
          
          console.log(`[Scraper Service] Successfully saved ${savedCount} new jobs to Vector DB.`);

          // Publish the result back to Kafka so the Temporal Workflow/AI Service can pick it up
          await kafkaManager.connectProducer();
          await kafkaManager.publishEvent(TOPIC, 'SCRAPE_COMPLETED', {
            userId,
            jobs: allJobs
          });
          
        } catch (error) {
          console.error('[Scraper Service] Scrape failed:', error);
        }
      }
    },
  });
}

bootstrap().catch(console.error);
