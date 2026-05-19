FROM golang:1.22-alpine AS build

WORKDIR /app

COPY go.mod ./
RUN go mod download

COPY . .
RUN go build -o delivery-service ./cmd/server

FROM alpine:3.20

WORKDIR /app
COPY --from=build /app/delivery-service ./delivery-service

EXPOSE 3005

CMD ["./delivery-service"]
