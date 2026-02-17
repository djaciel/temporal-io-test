#!/bin/bash

# Colors
GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
NC='\033[0m'

DATA_DIR="src/stablecoin-example/data"

echo -e "${BLUE}════════════════════════════════════════════════${NC}"
echo -e "${BLUE}  STABLECOIN WORKFLOW RESULTS${NC}"
echo -e "${BLUE}════════════════════════════════════════════════${NC}"
echo ""

# Transactions
if [ -f "$DATA_DIR/transactions.json" ]; then
    echo -e "${GREEN}📊 TRANSACTIONS:${NC}"
    echo ""
    cat "$DATA_DIR/transactions.json" | jq '.'
    echo ""
    
    # Stats
    TOTAL=$(cat "$DATA_DIR/transactions.json" | jq 'length')
    COMPLETED=$(cat "$DATA_DIR/transactions.json" | jq '[.[] | select(.status == "COMPLETED")] | length')
    FAILED=$(cat "$DATA_DIR/transactions.json" | jq '[.[] | select(.status == "FAILED")] | length')
    
    echo -e "${YELLOW}Stats:${NC}"
    echo "  Total: $TOTAL"
    echo "  Completed: $COMPLETED"
    echo "  Failed: $FAILED"
    echo ""
else
    echo -e "${YELLOW}No transactions found yet${NC}"
    echo ""
fi

# Notifications
if [ -f "$DATA_DIR/notifications.json" ]; then
    echo -e "${GREEN}📧 NOTIFICATIONS:${NC}"
    echo ""
    cat "$DATA_DIR/notifications.json" | jq '.'
    echo ""
else
    echo -e "${YELLOW}No notifications found yet${NC}"
    echo ""
fi

echo -e "${BLUE}════════════════════════════════════════════════${NC}"
