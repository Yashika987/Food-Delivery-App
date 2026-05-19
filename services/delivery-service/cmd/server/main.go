package main

import (
	"context"
	"net/http"
	"os"
	"sync"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/gorilla/websocket"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/redis/go-redis/v9"
)

type locationUpdate struct {
	DriverID string  `json:"driverId"`
	Lat      float64 `json:"lat"`
	Lng      float64 `json:"lng"`
}

type deliveryStatusUpdate struct {
	Status string `json:"status"`
}

var (
	upgrader = websocket.Upgrader{CheckOrigin: func(r *http.Request) bool { return true }}
	wsMu     sync.Mutex
	clients  = map[string][]*websocket.Conn{}
)

func main() {
	port := getEnv("PORT", "3005")
	dbURL := getEnv("DATABASE_URL", "postgresql://foodapp:foodapp_secret@localhost:5432/delivery_db")
	redisHost := getEnv("REDIS_HOST", "localhost")
	redisPort := getEnv("REDIS_PORT", "6379")

	ctx := context.Background()
	pool, err := pgxpool.New(ctx, dbURL)
	if err != nil {
		panic(err)
	}
	defer pool.Close()

	rdb := redis.NewClient(&redis.Options{
		Addr: redisHost + ":" + redisPort,
	})
	if err := rdb.Ping(ctx).Err(); err != nil {
		panic(err)
	}

	r := gin.Default()

	r.GET("/health", func(c *gin.Context) {
		if err := pool.Ping(ctx); err != nil {
			c.JSON(http.StatusServiceUnavailable, gin.H{"status": "error", "message": err.Error()})
			return
		}
		c.JSON(http.StatusOK, gin.H{"status": "ok", "service": "delivery-service"})
	})

	r.PATCH("/drivers/:id/location", func(c *gin.Context) {
		var req locationUpdate
		if err := c.BindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "invalid payload"})
			return
		}

		driverID := c.Param("id")
		req.DriverID = driverID

		key := "driver:location:" + driverID
		if err := rdb.HSet(ctx, key, map[string]interface{}{
			"lat":       req.Lat,
			"lng":       req.Lng,
			"updated_at": time.Now().UTC().Format(time.RFC3339),
		}).Err(); err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to save location"})
			return
		}

		c.JSON(http.StatusOK, gin.H{"message": "location updated", "driverId": driverID, "lat": req.Lat, "lng": req.Lng})
	})

	r.GET("/drivers/:id/location", func(c *gin.Context) {
		driverID := c.Param("id")
		key := "driver:location:" + driverID

		loc, err := rdb.HGetAll(ctx, key).Result()
		if err != nil || len(loc) == 0 {
			c.JSON(http.StatusNotFound, gin.H{"error": "location not found"})
			return
		}

		c.JSON(http.StatusOK, gin.H{"driverId": driverID, "location": loc})
	})

	r.PATCH("/deliveries/:id/status", func(c *gin.Context) {
		var req deliveryStatusUpdate
		if err := c.BindJSON(&req); err != nil || req.Status == "" {
			c.JSON(http.StatusBadRequest, gin.H{"error": "status is required"})
			return
		}

		deliveryID := c.Param("id")
		_, err := pool.Exec(ctx, "UPDATE deliveries SET status=$1, updated_at=NOW() WHERE id=$2", req.Status, deliveryID)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to update status"})
			return
		}

		broadcast(deliveryID, gin.H{"deliveryId": deliveryID, "status": req.Status})
		c.JSON(http.StatusOK, gin.H{"message": "delivery status updated", "deliveryId": deliveryID, "status": req.Status})
	})

	r.GET("/ws/tracking/:orderId", func(c *gin.Context) {
		orderID := c.Param("orderId")
		conn, err := upgrader.Upgrade(c.Writer, c.Request, nil)
		if err != nil {
			return
		}

		registerClient(orderID, conn)
		defer unregisterClient(orderID, conn)

		for {
			if _, _, err := conn.ReadMessage(); err != nil {
				break
			}
		}
	})

	if err := r.Run(":" + port); err != nil {
		panic(err)
	}
}

func registerClient(orderID string, conn *websocket.Conn) {
	wsMu.Lock()
	defer wsMu.Unlock()
	clients[orderID] = append(clients[orderID], conn)
}

func unregisterClient(orderID string, conn *websocket.Conn) {
	wsMu.Lock()
	defer wsMu.Unlock()
	conns := clients[orderID]
	next := make([]*websocket.Conn, 0, len(conns))
	for _, c := range conns {
		if c != conn {
			next = append(next, c)
		}
	}
	clients[orderID] = next
	_ = conn.Close()
}

func broadcast(orderID string, payload interface{}) {
	wsMu.Lock()
	defer wsMu.Unlock()
	for _, conn := range clients[orderID] {
		_ = conn.WriteJSON(payload)
	}
}

func getEnv(key string, fallback string) string {
	value := os.Getenv(key)
	if value == "" {
		return fallback
	}
	return value
}
