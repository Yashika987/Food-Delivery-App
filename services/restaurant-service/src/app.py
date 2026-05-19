import os
from flask import Flask
from src.config import init_mongo, init_redis
from src.routes import restaurant_bp

app = Flask(__name__)


@app.route("/health")
def health():
    return {"status": "ok", "service": "restaurant-service"}


app.register_blueprint(restaurant_bp)


# Initialize connections on startup
with app.app_context():
    init_mongo()
    init_redis()


if __name__ == "__main__":
    port = int(os.environ.get("PORT", 3002))
    app.run(host="0.0.0.0", port=port, debug=True)
