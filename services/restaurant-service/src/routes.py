from flask import Blueprint, request, jsonify
from bson import ObjectId
from bson.errors import InvalidId
from src.config import get_db

restaurant_bp = Blueprint("restaurants", __name__)


def serialize_restaurant(restaurant):
    """Convert MongoDB document to JSON-serializable dict."""
    restaurant["id"] = str(restaurant.pop("_id"))
    return restaurant


@restaurant_bp.route("/restaurants", methods=["POST"])
def create_restaurant():
    data = request.get_json()

    required = ["owner_id", "name", "address", "cuisine_type"]
    for field in required:
        if field not in data:
            return jsonify({"error": f"Missing field: {field}"}), 400

    restaurant = {
        "owner_id": data["owner_id"],
        "name": data["name"],
        "address": data["address"],
        "cuisine_type": data["cuisine_type"],
        "is_open": data.get("is_open", False),
        "rating": 0.0,
        "menu": [],
    }

    db = get_db()
    result = db.restaurants.insert_one(restaurant)
    restaurant["id"] = str(result.inserted_id)
    restaurant.pop("_id", None)

    return jsonify(restaurant), 201


@restaurant_bp.route("/restaurants", methods=["GET"])
def list_restaurants():
    db = get_db()
    query = {}

    # Filter by city
    city = request.args.get("city")
    if city:
        query["address.city"] = {"$regex": city, "$options": "i"}

    # Filter by cuisine
    cuisine = request.args.get("cuisine")
    if cuisine:
        query["cuisine_type"] = cuisine

    # Filter by open status
    is_open = request.args.get("is_open")
    if is_open is not None:
        query["is_open"] = is_open.lower() == "true"

    restaurants = list(db.restaurants.find(query))
    return jsonify([serialize_restaurant(r) for r in restaurants])


@restaurant_bp.route("/restaurants/<restaurant_id>", methods=["GET"])
def get_restaurant(restaurant_id):
    db = get_db()
    try:
        restaurant = db.restaurants.find_one({"_id": ObjectId(restaurant_id)})
    except InvalidId:
        return jsonify({"error": "Invalid restaurant ID"}), 400

    if not restaurant:
        return jsonify({"error": "Restaurant not found"}), 404

    return jsonify(serialize_restaurant(restaurant))


@restaurant_bp.route("/restaurants/<restaurant_id>/menu", methods=["POST"])
def add_menu_item(restaurant_id):
    data = request.get_json()
    db = get_db()

    required = ["name", "price", "category"]
    for field in required:
        if field not in data:
            return jsonify({"error": f"Missing field: {field}"}), 400

    menu_item = {
        "id": str(ObjectId()),
        "name": data["name"],
        "description": data.get("description", ""),
        "price": float(data["price"]),
        "category": data["category"],
        "image_url": data.get("image_url", ""),
        "is_available": data.get("is_available", True),
    }

    try:
        result = db.restaurants.update_one(
            {"_id": ObjectId(restaurant_id)},
            {"$push": {"menu": menu_item}},
        )
    except InvalidId:
        return jsonify({"error": "Invalid restaurant ID"}), 400

    if result.matched_count == 0:
        return jsonify({"error": "Restaurant not found"}), 404

    return jsonify(menu_item), 201


@restaurant_bp.route("/restaurants/<restaurant_id>/menu/<item_id>", methods=["PUT"])
def update_menu_item(restaurant_id, item_id):
    data = request.get_json()
    db = get_db()

    update_fields = {}
    for field in ["name", "description", "price", "category", "image_url", "is_available"]:
        if field in data:
            update_fields[f"menu.$.{field}"] = data[field]

    if not update_fields:
        return jsonify({"error": "No fields to update"}), 400

    try:
        result = db.restaurants.update_one(
            {"_id": ObjectId(restaurant_id), "menu.id": item_id},
            {"$set": update_fields},
        )
    except InvalidId:
        return jsonify({"error": "Invalid restaurant ID"}), 400

    if result.matched_count == 0:
        return jsonify({"error": "Restaurant or menu item not found"}), 404

    return jsonify({"message": "Menu item updated"})


@restaurant_bp.route("/restaurants/<restaurant_id>/status", methods=["PATCH"])
def update_status(restaurant_id):
    data = request.get_json()
    db = get_db()

    if "is_open" not in data:
        return jsonify({"error": "is_open field required"}), 400

    try:
        result = db.restaurants.update_one(
            {"_id": ObjectId(restaurant_id)},
            {"$set": {"is_open": bool(data["is_open"])}},
        )
    except InvalidId:
        return jsonify({"error": "Invalid restaurant ID"}), 400

    if result.matched_count == 0:
        return jsonify({"error": "Restaurant not found"}), 404

    return jsonify({"message": "Status updated", "is_open": data["is_open"]})
