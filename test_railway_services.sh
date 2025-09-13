#!/bin/bash

# Railway Service Testing Script
# Test Backend and AI services with curl commands

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

echo -e "${BLUE}🚀 Railway Service Testing Script${NC}"
echo "=========================================="

# Configuration - UPDATE THESE WITH YOUR ACTUAL RAILWAY URLs
export BACKEND_URL="https://comforter-backend-production.up.railway.app"
export AI_SERVICE_URL="https://comforter-ai-production.up.railway.app"

# You can also test internal URLs if running from within Railway
# BACKEND_URL="http://backend.railway.internal:3000"
# AI_SERVICE_URL="http://ai-service.railway.internal:8888"

echo -e "${YELLOW}📝 Configuration:${NC}"
echo "Backend URL: $BACKEND_URL"
echo "AI Service URL: $AI_SERVICE_URL"
echo ""

# Function to test endpoint
test_endpoint() {
    local name="$1"
    local url="$2"
    local method="${3:-GET}"
    local data="$4"
    local headers="$5"
    
    echo -e "${BLUE}Testing: $name${NC}"
    echo "URL: $url"
    
    if [ "$method" = "POST" ] && [ -n "$data" ]; then
        if [ -n "$headers" ]; then
            response=$(curl -s -w "\nHTTP_CODE:%{http_code}\nTIME:%{time_total}" \
                -X "$method" \
                -H "$headers" \
                -d "$data" \
                "$url" || echo "CURL_ERROR")
        else
            response=$(curl -s -w "\nHTTP_CODE:%{http_code}\nTIME:%{time_total}" \
                -X "$method" \
                -H "Content-Type: application/json" \
                -d "$data" \
                "$url" || echo "CURL_ERROR")
        fi
    else
        response=$(curl -s -w "\nHTTP_CODE:%{http_code}\nTIME:%{time_total}" \
            -X "$method" \
            "$url" || echo "CURL_ERROR")
    fi
    
    # Parse response
    if [[ "$response" == *"CURL_ERROR"* ]]; then
        echo -e "${RED}❌ Connection failed${NC}"
    else
        http_code=$(echo "$response" | grep "HTTP_CODE:" | cut -d: -f2)
        time_total=$(echo "$response" | grep "TIME:" | cut -d: -f2)
        body=$(echo "$response" | sed '/HTTP_CODE:/,$d')
        
        if [ "$http_code" -ge 200 ] && [ "$http_code" -lt 300 ]; then
            echo -e "${GREEN}✅ Success (${http_code}) - ${time_total}s${NC}"
        elif [ "$http_code" -ge 400 ]; then
            echo -e "${RED}❌ Error (${http_code}) - ${time_total}s${NC}"
        else
            echo -e "${YELLOW}⚠️  Status (${http_code}) - ${time_total}s${NC}"
        fi
        
        if [ ${#body} -gt 500 ]; then
            echo "Response: ${body:0:500}..."
        else
            echo "Response: $body"
        fi
    fi
    
    echo ""
}

echo -e "${YELLOW}🔍 BACKEND SERVICE TESTS${NC}"
echo "==============================="

# Backend Health Check
test_endpoint "Backend Health Check" "$BACKEND_URL/api/health"

# Backend API Info
test_endpoint "Backend API Info" "$BACKEND_URL/api"

# Bible API - Get all translations
test_endpoint "Bible Translations" "$BACKEND_URL/api/bible/translations"

# Bible API - Get books for KJV
test_endpoint "Bible Books (KJV)" "$BACKEND_URL/api/bible/books/KJV"

# Bible API - Get specific verse
test_endpoint "Bible Verse (John 3:16 KJV)" "$BACKEND_URL/api/bible/verse/KJV/43/3/16"

# Bible API - Search verses
test_endpoint "Bible Search" "$BACKEND_URL/api/bible/search?query=love&translation=KJV&limit=3"

# User API - Test (might need auth)
test_endpoint "User Profile Test" "$BACKEND_URL/api/user/profile"

echo -e "${YELLOW}🤖 AI SERVICE TESTS${NC}"
echo "=========================="

# AI Service Health Check
test_endpoint "AI Service Health" "$AI_SERVICE_URL/health"

# AI Service Info
test_endpoint "AI Service Info" "$AI_SERVICE_URL/"

# Scripture Search Agent
scripture_search_data='{
    "query": "verses about love",
    "user_preferences": {
        "translation": "KJV"
    }
}'

test_endpoint "Scripture Search Agent" \
    "$AI_SERVICE_URL/scripture-search" \
    "POST" \
    "$scripture_search_data"

# Chatbot Agent
chatbot_data='{
    "query": "What does the Bible say about faith?",
    "conversation_history": [],
    "user_preferences": {}
}'

test_endpoint "Chatbot Agent" \
    "$AI_SERVICE_URL/chatbot" \
    "POST" \
    "$chatbot_data"

# Commentary Agent
commentary_data='{
    "verse_reference": "John 3:16",
    "translation": "KJV",
    "user_preferences": {}
}'

test_endpoint "Commentary Agent" \
    "$AI_SERVICE_URL/commentary" \
    "POST" \
    "$commentary_data"

# Devotional Creator Agent
devotional_data='{
    "theme": "hope",
    "user_preferences": {
        "translation": "KJV",
        "length": "short"
    }
}'

test_endpoint "Devotional Creator Agent" \
    "$AI_SERVICE_URL/devotional" \
    "POST" \
    "$devotional_data"

# Prayer Assistant Agent
prayer_data='{
    "prayer_request": "Please pray for strength during difficult times",
    "user_preferences": {}
}'

test_endpoint "Prayer Assistant Agent" \
    "$AI_SERVICE_URL/prayer-assistant" \
    "POST" \
    "$prayer_data"

# Study Guide Agent
study_guide_data='{
    "topic": "faith",
    "study_level": "beginner",
    "user_preferences": {
        "translation": "KJV"
    }
}'

test_endpoint "Study Guide Agent" \
    "$AI_SERVICE_URL/study-guide" \
    "POST" \
    "$study_guide_data"

echo -e "${YELLOW}🔐 AUTHENTICATION TESTS${NC}"
echo "============================"

# Test user registration (might fail if user exists)
register_data='{
    "email": "test@example.com",
    "password": "testpassword123",
    "name": "Test User"
}'

test_endpoint "User Registration" \
    "$BACKEND_URL/api/auth/register" \
    "POST" \
    "$register_data"

# Test user login
login_data='{
    "email": "test@example.com",
    "password": "testpassword123"
}'

echo -e "${BLUE}Testing: User Login${NC}"
echo "URL: $BACKEND_URL/api/auth/login"

login_response=$(curl -s -w "\nHTTP_CODE:%{http_code}" \
    -X POST \
    -H "Content-Type: application/json" \
    -d "$login_data" \
    "$BACKEND_URL/api/auth/login" || echo "CURL_ERROR")

if [[ "$login_response" == *"CURL_ERROR"* ]]; then
    echo -e "${RED}❌ Login failed${NC}"
    JWT_TOKEN=""
else
    http_code=$(echo "$login_response" | grep "HTTP_CODE:" | cut -d: -f2)
    body=$(echo "$login_response" | sed '/HTTP_CODE:/,$d')
    
    if [ "$http_code" -eq 200 ]; then
        echo -e "${GREEN}✅ Login successful${NC}"
        # Extract JWT token if login successful
        JWT_TOKEN=$(echo "$body" | grep -o '"token":"[^"]*' | cut -d'"' -f4)
        echo "JWT Token: ${JWT_TOKEN:0:50}..."
    else
        echo -e "${RED}❌ Login failed (${http_code})${NC}"
        echo "Response: $body"
        JWT_TOKEN=""
    fi
fi

echo ""

# Test authenticated endpoint if we have a token
if [ -n "$JWT_TOKEN" ]; then
    echo -e "${BLUE}Testing: Authenticated User Profile${NC}"
    echo "URL: $BACKEND_URL/api/user/profile"
    
    auth_response=$(curl -s -w "\nHTTP_CODE:%{http_code}" \
        -H "Authorization: Bearer $JWT_TOKEN" \
        "$BACKEND_URL/api/user/profile" || echo "CURL_ERROR")
    
    if [[ "$auth_response" == *"CURL_ERROR"* ]]; then
        echo -e "${RED}❌ Authenticated request failed${NC}"
    else
        http_code=$(echo "$auth_response" | grep "HTTP_CODE:" | cut -d: -f2)
        body=$(echo "$auth_response" | sed '/HTTP_CODE:/,$d')
        
        if [ "$http_code" -eq 200 ]; then
            echo -e "${GREEN}✅ Authenticated request successful${NC}"
        else
            echo -e "${RED}❌ Authenticated request failed (${http_code})${NC}"
        fi
        
        echo "Response: $body"
    fi
    echo ""
fi

echo -e "${YELLOW}📊 PERFORMANCE TESTS${NC}"
echo "======================"

# Test response times for key endpoints
echo -e "${BLUE}Response Time Test - Backend Health${NC}"
curl -w "Time: %{time_total}s | Size: %{size_download} bytes | Status: %{http_code}\n" \
    -o /dev/null -s "$BACKEND_URL/api/health"

echo -e "${BLUE}Response Time Test - AI Service Health${NC}"
curl -w "Time: %{time_total}s | Size: %{size_download} bytes | Status: %{http_code}\n" \
    -o /dev/null -s "$AI_SERVICE_URL/health"

echo ""
echo -e "${GREEN}🏁 Testing Complete!${NC}"
echo "================================"
echo ""
echo -e "${YELLOW}💡 Tips:${NC}"
echo "1. Update BACKEND_URL and AI_SERVICE_URL with your actual Railway URLs"
echo "2. Check Railway service logs for detailed error information"
echo "3. Verify environment variables are set correctly in Railway"
echo "4. Test internal URLs from within Railway services for better performance"
