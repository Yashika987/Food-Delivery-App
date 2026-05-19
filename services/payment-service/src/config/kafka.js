const { Kafka } = require('kafkajs');

const broker = process.env.KAFKA_BROKER || 'localhost:9092';
const kafka = new Kafka({
    clientId: 'payment-service',
    brokers: [broker],
});

const producer = kafka.producer();
const consumer = kafka.consumer({ groupId: 'payment-service-group' });

async function connectKafka() {
    await producer.connect();
    await consumer.connect();
    console.log('Payment Kafka connected successfully');
}

module.exports = { producer, consumer, connectKafka };
