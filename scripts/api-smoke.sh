#!/usr/bin/env bash
set -euo pipefail

API_BASE="${API_BASE_URL:-http://localhost}"
PASSWORD="${DEMO_PASSWORD:-Pass@123}"

log() {
  printf "\n[%s] %s\n" "$(date +%H:%M:%S)" "$1"
}

json_get() {
  local json="$1"
  local expr="$2"
  node -e "const d=JSON.parse(process.argv[1]); const v=(new Function('d', 'return ' + process.argv[2]))(d); if (v===undefined||v===null) process.exit(2); process.stdout.write(String(v));" "$json" "$expr"
}

request() {
  local method="$1"
  local path="$2"
  local payload="${3:-}"
  local token="${4:-}"

  local curl_args=(
    -sS
    -X "$method"
    "$API_BASE$path"
    -H "Content-Type: application/json"
  )

  if [[ -n "$token" ]]; then
    curl_args+=( -H "Authorization: Bearer $token" )
  fi

  if [[ -n "$payload" ]]; then
    curl_args+=( -d "$payload" )
  fi

  curl "${curl_args[@]}"
}

upsert_user() {
  local email="$1"
  local name="$2"
  local role="$3"

  local register_payload
  register_payload=$(cat <<JSON
{"email":"$email","password":"$PASSWORD","name":"$name","role":"$role"}
JSON
)

  set +e
  local reg
  reg=$(request POST "/api/auth/register" "$register_payload")
  local reg_code=$?
  set -e

  if [[ $reg_code -eq 0 ]] && [[ "$reg" == *"accessToken"* ]]; then
    echo "$reg"
    return 0
  fi

  local login_payload
  login_payload=$(cat <<JSON
{"email":"$email","password":"$PASSWORD"}
JSON
)
  request POST "/api/auth/login" "$login_payload"
}

log "Starting API smoke flow against $API_BASE"

log "Upserting customer, owner, and driver users"
CUSTOMER_RAW=$(upsert_user "customer@demo.local" "Demo Customer" "CUSTOMER")
OWNER_RAW=$(upsert_user "owner@demo.local" "Demo Owner" "RESTAURANT_OWNER")
DRIVER_RAW=$(upsert_user "driver@demo.local" "Demo Driver" "DRIVER")

CUSTOMER_ID=$(json_get "$CUSTOMER_RAW" "d.user.id")
OWNER_ID=$(json_get "$OWNER_RAW" "d.user.id")
DRIVER_ID=$(json_get "$DRIVER_RAW" "d.user.id")
CUSTOMER_TOKEN=$(json_get "$CUSTOMER_RAW" "d.accessToken")

log "Creating test restaurant"
CREATE_RESTAURANT_PAYLOAD=$(cat <<JSON
{"owner_id":"$OWNER_ID","name":"Smoke Test Kitchen","address":{"street":"11 DevOps Road","city":"Bangalore","state":"KA","zip":"560001","lat":12.9716,"lng":77.5946},"cuisine_type":["Indian","Fusion"],"is_open":true}
JSON
)
RESTAURANT_RAW=$(request POST "/api/restaurants/" "$CREATE_RESTAURANT_PAYLOAD")
RESTAURANT_ID=$(json_get "$RESTAURANT_RAW" "d.id")

log "Adding a menu item"
ADD_MENU_PAYLOAD='{"name":"Test Burrito Bowl","price":8.49,"category":"Bowls"}'
MENU_RAW=$(request POST "/api/restaurants/$RESTAURANT_ID/menu" "$ADD_MENU_PAYLOAD")
MENU_ID=$(json_get "$MENU_RAW" "d.id")

log "Placing an order as customer"
PLACE_ORDER_PAYLOAD=$(cat <<JSON
{"customerId":"$CUSTOMER_ID","restaurantId":"$RESTAURANT_ID","deliveryAddress":"221B Baker Street","items":[{"menuItemId":"$MENU_ID","name":"Test Burrito Bowl","price":8.49,"quantity":2}]}
JSON
)
ORDER_RAW=$(request POST "/api/orders/" "$PLACE_ORDER_PAYLOAD" "${CUSTOMER_TOKEN}")
ORDER_ID=$(json_get "$ORDER_RAW" "d.id")

log "Fetching customer orders"
ORDERS_RAW=$(request GET "/api/orders/my?customerId=$CUSTOMER_ID" "" "${CUSTOMER_TOKEN}")
ORDER_COUNT=$(json_get "$ORDERS_RAW" "d.length")

log "Updating driver location"
DRIVER_LOC_PAYLOAD='{"lat":12.972,"lng":77.595}'
DRIVER_LOC_RAW=$(request PATCH "/api/delivery/drivers/$DRIVER_ID/location" "$DRIVER_LOC_PAYLOAD")

log "Smoke run complete"
echo "customerId=$CUSTOMER_ID"
echo "ownerId=$OWNER_ID"
echo "driverId=$DRIVER_ID"
echo "restaurantId=$RESTAURANT_ID"
echo "menuId=$MENU_ID"
echo "orderId=$ORDER_ID"
echo "orderCountForCustomer=$ORDER_COUNT"
echo "driverLocationResponse=$DRIVER_LOC_RAW"

log "Success: Auth, restaurant, order, and delivery APIs responded"
