import fs from 'fs';
import path from 'path';
import { Kafka, Producer, Consumer, KafkaConfig } from 'kafkajs';

export class KafkaManager {
  private kafka: Kafka;
  private producer: Producer;
  private consumer: Consumer;
  private clientId: string;

  constructor(clientId: string, brokers: string[] = ['kafka-17d81b6e-sampremm.c.aivencloud.com:11442']) {
    this.clientId = clientId;
    const certsDir = path.resolve(__dirname, '../../certs');
    
    const config: KafkaConfig = { 
      clientId, 
      brokers,
      ssl: {
        rejectUnauthorized: true,
        ca: [fs.readFileSync(path.join(certsDir, 'ca.pem'), 'utf-8')],
        key: fs.readFileSync(path.join(certsDir, 'service.key'), 'utf-8'),
        cert: fs.readFileSync(path.join(certsDir, 'service.cert'), 'utf-8')
      }
    };

    this.kafka = new Kafka(config);
    this.producer = this.kafka.producer();
    this.consumer = this.kafka.consumer({ groupId: `${clientId}-group` });
  }

  async connectProducer() {
    await this.producer.connect();
    console.log(`[Kafka] Producer ${this.clientId} connected.`);
  }

  async connectConsumer() {
    await this.consumer.connect();
    console.log(`[Kafka] Consumer ${this.clientId} connected.`);
  }

  async publishEvent(topic: string, eventName: string, payload: any) {
    await this.producer.send({
      topic,
      messages: [{ key: eventName, value: JSON.stringify(payload) }],
    });
    console.log(`[Kafka] Published ${eventName} to topic ${topic}`);
  }

  getConsumer() {
    return this.consumer;
  }
}
