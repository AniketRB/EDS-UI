# Student Question Bank API Documentation

## Overview

This API allows students to contribute questions to the global question pool. Students can submit questions for review by faculty members, and once approved, these questions become part of the institutional question bank.

## Base URL

```
/api/v1/student/question-bank
```

## Authentication

All endpoints require student authentication. The student ID is extracted from the JWT token.

## Endpoints

### 1. Submit Question for Review

**POST** `/contribute`

Submit a new question for faculty review.

#### Request Body

```json
{
  "question_text": "What is the time complexity of binary search?",
  "question_image_src": "https://example.com/image.jpg", // Optional
  "question_options": [
    {
      "option_text": "O(1)",
      "is_correct": false
    },
    {
      "option_text": "O(log n)",
      "is_correct": true
    },
    {
      "option_text": "O(n)",
      "is_correct": false
    },
    {
      "option_text": "O(n²)",
      "is_correct": false
    }
  ],
  "correct_option": "O(log n)",
  "subject_id": 1,
  "question_tags": ["algorithms", "complexity", "search"] // Optional
}
```

#### Validation Rules

- `question_text`: Required, 10-1000 characters
- `question_options`: Required array, 2-6 items
- Each option must have unique text
- Exactly one option must be marked as correct
- `correct_option` must match the text of the correct option
- `subject_id`: Must be a valid subject for student's course/branch/semester
- `question_tags`: Optional array, max 10 tags, each 2-30 characters

#### Response

```json
{
  "success": true,
  "message": "Question submitted successfully for review",
  "data": {
    "student_question_id": 123,
    "question_text": "What is the time complexity of binary search?",
    "subject": {
      "subject_id": 1,
      "subject_name": "Data Structures",
      "subject_code": "CS201"
    },
    "question_tags": ["algorithms", "complexity", "search"],
    "submitted_at": "2024-01-15T10:30:00Z",
    "status": "pending_review"
  }
}
```

### 2. Get My Contributions

**GET** `/my-contributions`

Retrieve student's submitted questions with optional filters.

#### Query Parameters

- `page`: Page number (default: 1)
- `limit`: Items per page (default: 10, max: 50)
- `subject_id`: Filter by subject ID
- `is_reviewed`: Filter by review status (true/false)
- `search`: Search in question text and tags

#### Response

```json
{
  "success": true,
  "message": "Student contributions retrieved successfully",
  "data": {
    "questions": [
      {
        "student_question_id": 123,
        "question_text": "What is the time complexity of binary search?",
        "question_image_src": null,
        "question_options": [...],
        "correct_option": "O(log n)",
        "subject": {
          "subject_id": 1,
          "subject_name": "Data Structures",
          "subject_code": "CS201"
        },
        "question_tags": ["algorithms", "complexity"],
        "is_reviewed": true,
        "reviewer_name": "Dr. John Smith",
        "faculty_remark": "Good question, well structured",
        "submitted_at": "2024-01-15T10:30:00Z",
        "status": "reviewed"
      }
    ],
    "pagination": {
      "page": 1,
      "limit": 10,
      "total": 25,
      "pages": 3
    }
  }
}
```

### 3. Get Contribution by ID

**GET** `/contribution/:questionId`

Retrieve a specific question contribution.

#### Response

```json
{
  "success": true,
  "message": "Question contribution retrieved successfully",
  "data": {
    "student_question_id": 123,
    "question_text": "What is the time complexity of binary search?",
    "question_image_src": null,
    "question_options": [...],
    "correct_option": "O(log n)",
    "subject": {
      "subject_id": 1,
      "subject_name": "Data Structures",
      "subject_code": "CS201"
    },
    "question_tags": ["algorithms", "complexity"],
    "is_reviewed": true,
    "reviewer_name": "Dr. John Smith",
    "faculty_remark": "Good question, well structured",
    "submitted_at": "2024-01-15T10:30:00Z",
    "status": "reviewed",
    "can_edit": false
  }
}
```

### 4. Update Contribution

**PUT** `/contribution/:questionId`

Update a question contribution (only if not yet reviewed).

#### Request Body

Same as submit endpoint, but all fields are optional.

#### Response

```json
{
  "success": true,
  "message": "Question contribution updated successfully",
  "data": {
    "student_question_id": 123,
    "question_text": "Updated question text",
    "subject": {
      "subject_id": 1,
      "subject_name": "Data Structures",
      "subject_code": "CS201"
    },
    "question_tags": ["algorithms", "complexity"],
    "updated_at": "2024-01-15T11:30:00Z"
  }
}
```

### 5. Delete Contribution

**DELETE** `/contribution/:questionId`

Delete a question contribution (only if not yet reviewed).

#### Response

```json
{
  "success": true,
  "message": "Question contribution deleted successfully"
}
```

### 6. Get Available Subjects

**GET** `/subjects`

Get subjects available for question submission based on student's academic context.

#### Response

```json
{
  "success": true,
  "message": "Available subjects retrieved successfully",
  "data": [
    {
      "subject_id": 1,
      "subject_name": "Data Structures",
      "subject_code": "CS201"
    },
    {
      "subject_id": 2,
      "subject_name": "Database Management Systems",
      "subject_code": "CS401"
    }
  ]
}
```

### 7. Get Contribution Statistics

**GET** `/stats`

Get statistics about student's question contributions.

#### Response

```json
{
  "success": true,
  "message": "Contribution statistics retrieved successfully",
  "data": {
    "total_contributions": 25,
    "reviewed_contributions": 20,
    "pending_contributions": 5,
    "review_rate": 80,
    "subject_breakdown": [
      {
        "subject": {
          "subject_id": 1,
          "subject_name": "Data Structures",
          "subject_code": "CS201"
        },
        "count": 15
      },
      {
        "subject": {
          "subject_id": 2,
          "subject_name": "Database Management Systems",
          "subject_code": "CS401"
        },
        "count": 10
      }
    ]
  }
}
```

### 8. Get Approved Questions by Subject

**GET** `/approved/:subjectId`

Get approved questions for a specific subject (for reference).

#### Query Parameters

- `page`: Page number (default: 1)
- `limit`: Items per page (default: 10)
- `search`: Search in question text and tags

#### Response

```json
{
  "success": true,
  "message": "Approved questions retrieved successfully",
  "data": {
    "questions": [
      {
        "student_question_id": 456,
        "question_text": "Explain the concept of dynamic programming",
        "question_tags": ["algorithms", "optimization"],
        "contributor_name": "Alice Johnson",
        "submitted_at": "2024-01-10T09:15:00Z"
      }
    ],
    "pagination": {
      "page": 1,
      "limit": 10,
      "total": 50,
      "pages": 5
    }
  }
}
```

## Error Responses

### 400 Bad Request

```json
{
  "success": false,
  "message": "Validation error",
  "error": "At least 2 options are required"
}
```

### 401 Unauthorized

```json
{
  "success": false,
  "message": "Authentication required"
}
```

### 404 Not Found

```json
{
  "success": false,
  "message": "Question not found"
}
```

### 500 Internal Server Error

```json
{
  "success": false,
  "message": "Failed to submit question for review",
  "error": "Database connection error"
}
```

## Business Rules

1. **Subject Validation**: Students can only submit questions for subjects in their current course, branch, and semester.

2. **Question Options**:
   - Minimum 2 options, maximum 6 options
   - All options must have unique text
   - Exactly one option must be marked as correct
   - The `correct_option` field must match the text of the option marked as correct

3. **Edit Restrictions**: Students can only edit or delete questions that haven't been reviewed by faculty.

4. **Tags**:
   - Optional feature for categorizing questions
   - Maximum 10 tags per question
   - Each tag must be 2-30 characters
   - Tags are case-insensitive and automatically converted to lowercase

5. **Review Process**: Once faculty reviews a question, it becomes read-only for the student.

## Database Schema Reference

The API uses the `studentsubmittedquestionsinfo` table with the following key fields:

- `student_question_id`: Primary key
- `question_text`: The question content
- `question_options`: JSON array of options
- `correct_option`: The correct answer text
- `subject_id`: Reference to subject
- `student_id`: Reference to student
- `is_reviewed`: Boolean flag for review status
- `user_role_id`: Faculty member who reviewed (nullable)
- `faculty_remark`: Optional feedback from faculty
- `question_tags`: Array of tags
- `created_at`: Submission timestamp
