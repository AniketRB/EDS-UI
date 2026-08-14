# Student Notifications API Documentation

## Overview

This comprehensive notification system allows students to:

- View all their notifications in an organized inbox
- Respond to acknowledgment notifications (polls/surveys)
- Manage notification preferences
- Subscribe/unsubscribe from push notifications
- View announcements and broadcasts
- Get notification statistics and dashboard

## Base URL

`/api/v1/student/notifications`

## Authentication

All endpoints require a valid student authentication token via the `validateStudentToken` middleware.

---

## Endpoints

### Dashboard & Statistics

#### 1. Get Notification Dashboard

```http
GET /dashboard
```

**Response:**

```json
{
  "success": true,
  "message": "Notification dashboard fetched successfully",
  "data": {
    "stats": {
      "total_notifications": 25,
      "unread_count": 8,
      "pending_acknowledgments": 3,
      "broadcast_notifications": 12,
      "read_notifications": 17
    },
    "recentNotifications": [
      {
        "notification_id": 123,
        "title": "Assignment Deadline Reminder",
        "body": "Your assignment for Computer Networks is due tomorrow...",
        "created_at": "2024-01-15T10:30:00Z",
        "is_broadcast": false,
        "is_read": false,
        "sender": "Prof. Smith"
      }
    ],
    "pendingAcknowledgments": [
      {
        "notification_id": 456,
        "title": "Course Feedback Survey",
        "description": "Please provide your feedback on the Computer Networks course...",
        "created_at": "2024-01-14T09:00:00Z",
        "sender": "Admin"
      }
    ]
  }
}
```

#### 2. Get Notification Statistics

```http
GET /stats
```

---

### Regular Notifications (Inbox)

#### 3. Get All Notifications

```http
GET /
```

**Query Parameters:**

- `page` (number, optional): Page number (default: 1)
- `limit` (number, optional): Items per page (default: 15)
- `type` (string, optional): `all|broadcast|direct` (default: all)
- `status` (string, optional): `all|read|unread` (default: all)

**Example:**

```http
GET /?page=1&limit=10&type=broadcast&status=unread
```

**Response:**

```json
{
  "success": true,
  "message": "Notifications fetched successfully",
  "data": {
    "notifications": [
      {
        "mapping_id": 789,
        "notification_id": 123,
        "title": "New Assignment Posted",
        "body": "A new assignment has been posted for Computer Networks course...",
        "attachments": [
          {
            "filename": "assignment.pdf",
            "url": "https://example.com/files/assignment.pdf"
          }
        ],
        "created_at": "2024-01-15T10:30:00Z",
        "is_broadcast": true,
        "is_college_level": false,
        "read_at": null,
        "is_read": false,
        "sender": {
          "user_full_name": "Prof. John Smith",
          "user_email": "john.smith@college.edu"
        }
      }
    ],
    "pagination": {
      "current_page": 1,
      "total_pages": 3,
      "total_count": 25,
      "per_page": 10,
      "has_next": true,
      "has_prev": false
    }
  }
}
```

#### 4. Get Notification by ID

```http
GET /:id
```

**Response:**

```json
{
  "success": true,
  "message": "Notification fetched successfully",
  "data": {
    "mapping_id": 789,
    "notification_id": 123,
    "title": "New Assignment Posted",
    "body": "A new assignment has been posted for Computer Networks course. Please check the attached file for detailed instructions...",
    "attachments": [
      {
        "filename": "assignment.pdf",
        "url": "https://example.com/files/assignment.pdf"
      }
    ],
    "created_at": "2024-01-15T10:30:00Z",
    "is_broadcast": true,
    "is_college_level": false,
    "read_at": "2024-01-15T11:00:00Z",
    "is_read": true,
    "sender": {
      "user_full_name": "Prof. John Smith",
      "user_email": "john.smith@college.edu",
      "user_image_src": "https://example.com/images/prof-smith.jpg"
    }
  }
}
```

#### 5. Mark Notification as Read

```http
PATCH /:id/read
```

**Response:**

```json
{
  "success": true,
  "message": "Notification marked as read",
  "data": null
}
```

#### 6. Delete Notification

```http
DELETE /:id
```

**Response:**

```json
{
  "success": true,
  "message": "Notification deleted successfully",
  "data": null
}
```

---

### Bulk Operations

#### 7. Mark Multiple Notifications as Read

```http
PATCH /bulk/read
```

**Request Body:**

```json
{
  "notificationIds": [123, 456, 789]
}
```

**Response:**

```json
{
  "success": true,
  "message": "Notifications marked as read",
  "data": null
}
```

#### 8. Mark All Notifications as Read

```http
PATCH /all/read
```

**Response:**

```json
{
  "success": true,
  "message": "All notifications marked as read",
  "data": null
}
```

---

### Acknowledgment Notifications (Polls/Surveys)

#### 9. Get Acknowledgment Notifications

```http
GET /acknowledgments
```

**Query Parameters:**

- `page` (number, optional): Page number (default: 1)
- `limit` (number, optional): Items per page (default: 10)
- `status` (string, optional): `all|responded|pending` (default: all)

**Response:**

```json
{
  "success": true,
  "message": "Acknowledgment notifications fetched successfully",
  "data": {
    "notifications": [
      {
        "notification_id": 456,
        "title": "Course Feedback Survey",
        "description": "Please provide your feedback on the Computer Networks course. Your input is valuable for improving the course content.",
        "is_broadcast": true,
        "is_college_level": false,
        "created_at": "2024-01-14T09:00:00Z",
        "sender": {
          "user_full_name": "Academic Admin",
          "user_email": "admin@college.edu"
        },
        "options": [
          {
            "option_id": 101,
            "option_text": "Excellent"
          },
          {
            "option_id": 102,
            "option_text": "Good"
          },
          {
            "option_id": 103,
            "option_text": "Average"
          },
          {
            "option_id": 104,
            "option_text": "Poor"
          }
        ],
        "student_response": null,
        "has_responded": false,
        "total_responses": 45
      }
    ],
    "pagination": {
      "current_page": 1,
      "total_pages": 2,
      "total_count": 12,
      "per_page": 10,
      "has_next": true,
      "has_prev": false
    }
  }
}
```

#### 10. Get Acknowledgment Notification by ID

```http
GET /acknowledgments/:id
```

#### 11. Submit Response to Acknowledgment Notification

```http
POST /acknowledgments/:id/respond
```

**Request Body:**

```json
{
  "optionId": 102
}
```

**Response:**

```json
{
  "success": true,
  "message": "Response submitted successfully",
  "data": null
}
```

#### 12. Update Acknowledgment Response

```http
PATCH /acknowledgments/:id/respond
```

**Request Body:**

```json
{
  "optionId": 101
}
```

---

### Announcements & Broadcasts

#### 13. Get Broadcast Announcements

```http
GET /announcements
```

**Query Parameters:**

- `page` (number, optional): Page number (default: 1)
- `limit` (number, optional): Items per page (default: 10)
- `category` (string, optional): Category filter (default: all)

**Response:**

```json
{
  "success": true,
  "message": "Announcements fetched successfully",
  "data": {
    "announcements": [
      {
        "notification_id": 789,
        "title": "College Fest 2024",
        "body": "We are excited to announce the College Fest 2024! Join us for three days of cultural events, competitions, and fun activities...",
        "attachments": [
          {
            "filename": "fest-schedule.pdf",
            "url": "https://example.com/files/fest-schedule.pdf"
          }
        ],
        "created_at": "2024-01-10T08:00:00Z",
        "is_college_level": true,
        "sender": {
          "user_full_name": "Event Committee",
          "user_email": "events@college.edu"
        },
        "is_read": false
      }
    ],
    "pagination": {
      "current_page": 1,
      "total_pages": 5,
      "total_count": 50,
      "per_page": 10,
      "has_next": true,
      "has_prev": false
    }
  }
}
```

---

### Notification Preferences & Push Subscriptions

#### 14. Get Notification Preferences

```http
GET /preferences
```

**Response:**

```json
{
  "success": true,
  "message": "Notification preferences fetched successfully",
  "data": {
    "push_notifications_enabled": true,
    "has_subscription_token": true,
    "subscription_info": {
      "subscription_id": 123,
      "student_id": 456,
      "subscription_endpoint": "https://fcm.googleapis.com/fcm/send/...",
      "isnotificationenable": true
    }
  }
}
```

#### 15. Update Notification Preferences

```http
PATCH /preferences
```

**Request Body:**

```json
{
  "push_notifications_enabled": true,
  "subscription_info": {
    "enabled": true,
    "endpoint": "https://fcm.googleapis.com/fcm/send/..."
  }
}
```

#### 16. Subscribe to Push Notifications

```http
POST /push/subscribe
```

**Request Body:**

```json
{
  "subscriptionToken": "dA1BkZ3Xk0:APA91bH..."
}
```

**Response:**

```json
{
  "success": true,
  "message": "Successfully subscribed to push notifications",
  "data": null
}
```

#### 17. Unsubscribe from Push Notifications

```http
POST /push/unsubscribe
```

**Response:**

```json
{
  "success": true,
  "message": "Successfully unsubscribed from push notifications",
  "data": null
}
```

---

## Error Responses

### Common Error Formats

#### 400 Bad Request

```json
{
  "success": false,
  "message": "Validation error",
  "errors": [
    {
      "field": "optionId",
      "message": "Option ID is required"
    }
  ]
}
```

#### 404 Not Found

```json
{
  "success": false,
  "message": "Notification not found or access denied"
}
```

#### 401 Unauthorized

```json
{
  "success": false,
  "message": "Authentication required"
}
```

#### 403 Forbidden

```json
{
  "success": false,
  "message": "Access denied"
}
```

---

## Database Schema

### Key Tables

#### `studentnotificationmappinginfo`

- Maps notifications to specific students
- Tracks read status (`read_at`)
- Soft delete capability (`deleted_at`, `is_deleted`)

#### `notificationsinfo`

- Main notification content
- Supports attachments (JSON)
- Broadcast and college-level flags

#### `notificationacknowledgementinfo`

- Poll/survey notifications requiring responses
- Links to multiple choice options

#### `studentnotificationresponsesackinfo`

- Student responses to acknowledgment notifications
- One response per student per notification

---

## Features

### ✅ Comprehensive Notification Management

- **Inbox View**: Paginated list of all notifications with filtering
- **Read/Unread Tracking**: Automatic read status management
- **Bulk Operations**: Mark multiple notifications as read at once
- **Soft Delete**: Students can remove notifications from their view

### ✅ Interactive Notifications (Polls/Surveys)

- **Response System**: Students can respond to acknowledgment notifications
- **Option Management**: Multiple choice options with response tracking
- **Update Responses**: Students can change their responses
- **Status Tracking**: Separate endpoints for responded/pending notifications

### ✅ Smart Targeting

- **Direct Notifications**: Sent to specific students
- **Group Broadcasts**: Target by course/branch/semester
- **College-wide**: Notifications for all students
- **Permission-based**: Respects student group memberships

### ✅ Push Notification Integration

- **FCM Integration**: Firebase Cloud Messaging support
- **Subscription Management**: Subscribe/unsubscribe functionality
- **Preference Control**: Student-controlled notification settings
- **Token Management**: Secure token storage and updates

### ✅ Performance Optimizations

- **Redis Caching**: Intelligent caching strategy with TTL
- **Database Indexing**: Optimized queries with proper indexes
- **Pagination**: Efficient data loading with cursor-based pagination
- **Lazy Loading**: Only load data when requested

### ✅ Analytics & Insights

- **Dashboard Statistics**: Overview of notification metrics
- **Response Analytics**: Track acknowledgment response rates
- **Read Rates**: Monitor engagement with notifications
- **Preference Insights**: Understanding student notification preferences

---

## Implementation Notes

### Security Features

- **Authentication Required**: All endpoints require valid student tokens
- **Access Control**: Students only see notifications intended for them
- **Data Validation**: Comprehensive input validation using schemas
- **SQL Injection Protection**: Prisma ORM with parameterized queries

### Scalability Considerations

- **Efficient Queries**: Optimized database queries with indexes
- **Caching Strategy**: Redis caching with appropriate TTL
- **Pagination**: Handles large datasets efficiently
- **Queue Integration**: Push notifications processed asynchronously

### Error Handling

- **Graceful Degradation**: System continues working if non-critical features fail
- **Detailed Logging**: Comprehensive error logging for debugging
- **User-friendly Messages**: Clear error messages for students
- **Retry Logic**: Built-in retry for transient failures

This notification system provides a complete solution for student communication, supporting everything from simple announcements to interactive polls, with robust performance and security features.
