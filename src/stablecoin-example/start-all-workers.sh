#!/bin/bash

echo "Starting all Temporal workers for Stablecoin example..."
echo "Press Ctrl+C to stop all workers"
echo ""

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Check if Temporal is running
echo "Checking Temporal server..."
if ! curl -s http://localhost:8233 > /dev/null 2>&1; then
    echo -e "${RED}❌ Temporal server is not running on localhost:7233${NC}"
    echo ""
    echo "Start Temporal with Docker:"
    echo "  docker run -p 7233:7233 -p 8233:8233 temporalio/auto-setup:latest"
    echo ""
    exit 1
fi
echo -e "${GREEN}✓ Temporal server is running${NC}"
echo ""

# Function to cleanup background processes
cleanup() {
    echo -e "\n${YELLOW}Stopping all workers...${NC}"
    jobs -p | xargs kill 2>/dev/null
    exit 0
}

trap cleanup SIGINT SIGTERM

# Start workers in background
echo -e "${BLUE}Starting Orchestration Worker...${NC}"
pnpm ts-node src/stablecoin-example/workers/orchestration-worker.ts &

sleep 1

echo -e "${BLUE}Starting Bank Worker...${NC}"
pnpm ts-node src/stablecoin-example/workers/bank-worker.ts &

sleep 1

echo -e "${BLUE}Starting Blockchain Worker...${NC}"
pnpm ts-node src/stablecoin-example/workers/blockchain-worker.ts &

sleep 1

echo -e "${BLUE}Starting Compliance Worker...${NC}"
pnpm ts-node src/stablecoin-example/workers/compliance-worker.ts &

echo ""
echo -e "${GREEN}✓ All workers started!${NC}"
echo ""
echo "You can now run deposits with:"
echo "  pnpm stablecoin:deposit"
echo "  pnpm stablecoin:deposit 5  (for 5 deposits)"
echo ""
echo "Temporal UI: http://localhost:8233"
echo ""
echo -e "${YELLOW}Press Ctrl+C to stop all workers${NC}"

# Wait for all background jobs
wait
