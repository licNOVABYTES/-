#!/bin/bash
# Register Debezium connector after Kafka Connect is healthy
# Usage: ./setup-debezium.sh

CONNECT_URL="http://localhost:8083"
CONNECTOR_CONFIG="$(dirname "$0")/debezium-connector.json"

echo "Waiting for Kafka Connect to be ready..."
until curl -sf "${CONNECT_URL}/connectors" > /dev/null; do
  sleep 5
  echo "  still waiting..."
done
echo "Kafka Connect is ready."

echo "Registering Debezium PostgreSQL connector..."
curl -X POST "${CONNECT_URL}/connectors" \
  -H "Content-Type: application/json" \
  -d @"${CONNECTOR_CONFIG}"

echo ""
echo "Connector registered. Verify with:"
echo "  curl ${CONNECT_URL}/connectors/platform-postgres-connector/status"
