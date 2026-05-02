# Notification System Design

## Stage 1
- APIs: `POST /notifications`, `GET /notifications/:id`, `GET /students/:studentId/notifications`, `PATCH /notifications/:id/read`, `GET /notifications/stream`.
- Headers: `Content-Type`, `Accept`, `X-Request-ID`, `X-Client-ID`.
- Request JSON includes `studentIds`, `type`, `title`, `message`; response JSON returns `success`, `notificationId`, `status`.
- Real-time: API publishes event -> WebSocket/PubSub pushes to students.

## Stage 2
- Choice: SQL (PostgreSQL/MySQL) for joins, ordering, filtering, consistency.
- Schema: `students`, `notifications`, `student_notifications`.
- Scaling issues: fan-out writes, unread query growth, sort cost on large data.
- Optimizations: composite indexes, partition/archive old records, queue-based async fan-out.

## Stage 3
- Slow query:
```sql
SELECT * FROM notifications
WHERE studentID = 1042 AND isRead = false
ORDER BY createdAt DESC;
```
- Why slow: `SELECT *`, missing composite index, heavy sorting.
- Correct index:
```sql
CREATE INDEX idx_notifications_student_read_created
ON notifications (studentID, isRead, createdAt DESC);
```
- Optimized query:
```sql
SELECT id, studentID, type, title, message, isRead, createdAt
FROM notifications
WHERE studentID = 1042 AND isRead = FALSE
ORDER BY createdAt DESC
LIMIT 20;
```
- Do not index every column; index only frequent filter/sort columns.
- Placement query (last 7 days):
```sql
SELECT DISTINCT studentID
FROM notifications
WHERE notificationType = 'Placement'
  AND createdAt >= NOW() - INTERVAL '7 days';
```

## Stage 4
- Fix overload with Redis cache, pagination, lazy loading, and push updates.
- Trade-offs: cache invalidation, client pagination state, extra lazy-load calls, WebSocket connection cost.

## Stage 5
- Problem: direct `notify_all()` loop is tightly coupled and fails partially on email errors.
- Solution: queue (Kafka/RabbitMQ) + async workers + retries + idempotency.
- Pseudocode:
```text
notify_all(event):
  msgId = hash(eventId + version)
  queue.publish(msgId, event)

worker:
  msg = queue.consume()
  if idempotency_store.has(msgId): ack; continue
  for each recipient: retry send up to 3 times (backoff)
  on repeated failure -> dead letter queue
  save msgId in idempotency_store; ack
```

## Stage 6
- Use `GET http://20.207.122.201/evaluation-service/notifications`.
- Priority weights: Placement > Result > Event.
- Rank by `priority = typeWeight + recency`, tie-break by latest `timestamp`.
- Return top 10 notifications.
