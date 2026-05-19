import os
from pymongo import MongoClient
import redis

mongo_client = None
mongo_db = None
redis_client = None


def init_mongo():
    global mongo_client, mongo_db
    uri = os.environ.get("MONGO_URI", "mongodb://foodapp:foodapp_secret@localhost:27017/restaurant_db?authSource=admin")
    mongo_client = MongoClient(uri)
    mongo_db = mongo_client.get_database()
    print("MongoDB connected successfully")


def init_redis():
    global redis_client
    host = os.environ.get("REDIS_HOST", "localhost")
    port = int(os.environ.get("REDIS_PORT", 6379))
    redis_client = redis.Redis(host=host, port=port, decode_responses=True)
    redis_client.ping()
    print("Redis connected successfully")


def get_db():
    return mongo_db


def get_redis():
    return redis_client
