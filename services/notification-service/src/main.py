import json
import os
import threading
from datetime import datetime, timezone

from fastapi import FastAPI
from pydantic import BaseModel
from confluent_kafka import Consumer

app = FastAPI(title='notification-service')

notifications_store = []


class Notification(BaseModel):
    user_id: str
    channel: str
    message: str


@app.get('/health')
def health():
    return {'status': 'ok', 'service': 'notification-service'}


@app.get('/notifications')
def list_notifications(limit: int = 50):
    return notifications_store[-limit:]


@app.post('/notifications')
def create_notification(payload: Notification):
    item = {
        'user_id': payload.user_id,
        'channel': payload.channel,
        'message': payload.message,
        'created_at': datetime.now(timezone.utc).isoformat(),
    }
    notifications_store.append(item)
    return {'status': 'queued', 'notification': item}


def consume_order_events():
    broker = os.getenv('KAFKA_BROKER', 'localhost:9092')
    consumer = Consumer({
        'bootstrap.servers': broker,
        'group.id': 'notification-service-group',
        'auto.offset.reset': 'earliest',
    })

    consumer.subscribe(['order.placed', 'order.accepted', 'order.picked_up', 'order.delivered'])

    while True:
        msg = consumer.poll(1.0)
        if msg is None:
            continue
        if msg.error():
            print(f'Notification consumer error: {msg.error()}')
            continue

        try:
            event = json.loads(msg.value().decode('utf-8'))
            status = event.get('status', 'UNKNOWN')
            customer_id = event.get('customerId', 'unknown-user')
            order_id = event.get('orderId', 'unknown-order')

            notifications_store.append({
                'user_id': customer_id,
                'channel': 'IN_APP',
                'message': f'Order {order_id} status is now {status}',
                'created_at': datetime.now(timezone.utc).isoformat(),
            })
            print(f'Notification queued for order {order_id}, status {status}')
        except Exception as exc:
            print(f'Notification parse error: {exc}')


@app.on_event('startup')
def startup_event():
    thread = threading.Thread(target=consume_order_events, daemon=True)
    thread.start()
