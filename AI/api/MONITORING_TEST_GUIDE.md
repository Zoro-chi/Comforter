# Monitoring System Testing Guide

This guide explains how to test the comprehensive monitoring system for the Comforter AI service.

## 🧪 Available Test Scripts

### 1. `test_monitoring.py` - Comprehensive Test Suite
**Purpose**: Complete unit testing of all monitoring components
**Usage**: 
```bash
cd /Users/zoro/Desktop/JR/Projects/Comforter/AI
python test_monitoring.py
```
**What it tests**:
- Request logging and metrics collection
- AI agent response time tracking
- Cache hit/miss logging
- Error logging and tracking
- Rate limit violation logging
- RequestTracker context manager
- Health check functionality
- Analytics summary generation
- Top endpoints reporting
- Performance trends analysis
- Prometheus metrics generation
- WebSocket connection tracking
- Automatic log trimming
- Load testing simulation

### 2. `monitor_dashboard.py` - Interactive Live Dashboard
**Purpose**: Real-time monitoring dashboard with live metrics
**Usage**:
```bash
python monitor_dashboard.py
```
**Features**:
- Live metrics display (updates every 5 seconds)
- Interactive menu system
- API endpoint testing
- Real-time health monitoring
- Performance trends visualization
- Prometheus metrics inspection

### 3. `quick_monitor_test.py` - Quick Validation
**Purpose**: Fast test to verify monitoring is working with live API
**Usage**:
```bash
python quick_monitor_test.py
```
**What it does**:
- Checks API server connectivity
- Creates test authentication token
- Makes sample API calls to generate data
- Tests Prometheus metrics endpoint
- Validates health check functionality

## 🚀 Testing Workflow

### Step 1: Start the AI Service
```bash
# Terminal 1: Start the AI API service
cd /Users/zoro/Desktop/JR/Projects/Comforter/AI
source .venv/bin/activate
python api/main.py
```
The service should start on `http://localhost:8888`

### Step 2: Run Quick Validation
```bash
# Terminal 2: Quick test
cd /Users/zoro/Desktop/JR/Projects/Comforter/AI
python quick_monitor_test.py
```
This verifies basic monitoring functionality.

### Step 3: Run Comprehensive Tests
```bash
# Run full test suite
python test_monitoring.py
```
This tests all monitoring components thoroughly.

### Step 4: Use Live Dashboard
```bash
# Interactive monitoring dashboard
python monitor_dashboard.py
```
Select option 2 for live dashboard, or option 3 to generate test data.

## 📊 What to Monitor

### Key Metrics
1. **Request Metrics**
   - Total requests per endpoint
   - Response times (min, max, average, p95, p99)
   - Status code distribution
   - Error rates

2. **AI Agent Performance**
   - Response times per agent type
   - Agent utilization patterns
   - Success/failure rates

3. **System Health**
   - Overall service status
   - Individual component health
   - Resource utilization

4. **User Patterns**
   - Requests by user tier (free, premium, enterprise)
   - Most popular endpoints
   - Usage trends over time

### Prometheus Metrics Available
Access at: `http://localhost:8888/metrics`

- `ai_api_requests_total` - Total API requests by method, endpoint, status
- `ai_api_request_duration_seconds` - Request processing time
- `ai_agent_response_time_seconds` - AI agent response times
- `ai_api_active_websocket_connections` - Active WebSocket connections
- `ai_api_cache_hits_total` - Cache performance
- `ai_api_errors_total` - Error tracking
- `ai_api_rate_limit_hits_total` - Rate limiting violations

## 🔍 Testing Scenarios

### Scenario 1: Normal Operations
```bash
# Generate normal traffic
python monitor_dashboard.py
# Select option 3: Test API endpoints
```

### Scenario 2: Load Testing
```bash
# Run load tests
python test_monitoring.py
# The script includes automatic load testing
```

### Scenario 3: Error Testing
```bash
# Test with invalid tokens, malformed requests
curl -X POST http://localhost:8888/ai/chat \
  -H "Authorization: Bearer invalid_token" \
  -H "Content-Type: application/json" \
  -d '{"message": "test"}'
```

### Scenario 4: Rate Limiting Testing
```bash
# Make rapid requests to trigger rate limits
for i in {1..20}; do
  curl -X POST http://localhost:8888/ai/chat \
    -H "Authorization: Bearer $TOKEN" \
    -H "Content-Type: application/json" \
    -d '{"message": "test", "user_id": "test_user"}' &
done
```

## 📈 Interpreting Results

### Health Check Status
- **healthy**: System operating normally
- **degraded**: Some issues detected (>10% error rate)
- **unhealthy**: Serious issues (>25% error rate)
- **slow**: Performance issues (>30s average response time)

### Performance Baselines
- **Good Response Time**: < 500ms average
- **Acceptable Error Rate**: < 5%
- **Good Cache Hit Rate**: > 80%
- **WebSocket Connections**: Monitor for leaks

### Alerts to Set Up
1. Error rate > 10%
2. Average response time > 2 seconds
3. P95 response time > 5 seconds
4. No requests in last 5 minutes (service down)
5. Cache hit rate < 50%

## 🐛 Troubleshooting

### Common Issues

1. **"Cannot connect to API server"**
   ```bash
   # Check if service is running
   curl http://localhost:8888/health
   
   # Restart service
   python api/main.py
   ```

2. **"Token creation failed"**
   ```bash
   # Check environment variables
   grep JWT local.env
   
   # Verify auth module
   python -c "from utils.auth import create_token; print('OK')"
   ```

3. **"No metrics data"**
   - Generate some traffic first
   - Check if requests are reaching the monitoring system
   - Verify Prometheus metrics endpoint

4. **"Redis connection error"**
   ```bash
   # Check Redis connection
   redis-cli ping
   
   # Check Redis configuration
   grep REDIS local.env
   ```

### Debug Commands
```bash
# Check monitoring module import
python -c "from utils.monitoring import monitor; print('Monitoring OK')"

# Check health function
python -c "import asyncio; from utils.monitoring import health_check; print(asyncio.run(health_check()))"

# View current logs
python -c "from utils.monitoring import monitor; print(f'Logs: {len(monitor.request_logs)}')"
```

## 📱 Integration with External Monitoring

### Grafana Dashboard
Create dashboards using the Prometheus metrics:
```prometheus
# Request rate
rate(ai_api_requests_total[5m])

# Error rate
rate(ai_api_requests_total{status_code=~"5.."}[5m]) / rate(ai_api_requests_total[5m])

# Response time percentiles
histogram_quantile(0.95, ai_api_request_duration_seconds_bucket)
```

### Alertmanager Rules
```yaml
# High error rate alert
- alert: HighErrorRate
  expr: rate(ai_api_requests_total{status_code=~"5.."}[5m]) / rate(ai_api_requests_total[5m]) > 0.1
  for: 2m
  labels:
    severity: warning
  annotations:
    summary: High error rate detected

# Slow response time alert  
- alert: SlowResponseTime
  expr: histogram_quantile(0.95, ai_api_request_duration_seconds_bucket) > 2
  for: 5m
  labels:
    severity: warning
  annotations:
    summary: Slow API response times
```

## 🎯 Next Steps

1. **Set up continuous monitoring** in production
2. **Configure alerting** based on metrics
3. **Create dashboards** for operations team
4. **Implement log aggregation** for analysis
5. **Set up automated testing** as part of CI/CD

## 📞 Quick Reference

| Component | Endpoint/Command | Purpose |
|-----------|------------------|---------|
| Health Check | `GET /health` | Overall system status |
| Metrics | `GET /metrics` | Prometheus metrics |
| Test Suite | `python test_monitoring.py` | Comprehensive testing |
| Dashboard | `python monitor_dashboard.py` | Live monitoring |
| Quick Test | `python quick_monitor_test.py` | Fast validation |

## 🏆 Success Criteria

Your monitoring system is working correctly when:
- ✅ All test scripts run without errors
- ✅ Health check returns "healthy" status
- ✅ Prometheus metrics are generated
- ✅ Request patterns are tracked accurately
- ✅ Error rates are calculated correctly
- ✅ Performance trends are available
- ✅ Live dashboard shows real-time data
