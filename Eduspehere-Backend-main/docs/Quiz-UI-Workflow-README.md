# Quiz System User Interface Workflow

## Overview

This document outlines the user interface design workflow for the quiz management system based on the backend API structure and validation schemas.

## Main Interface Flows

### 1. Quiz Home Dashboard

**Route:** `/home`

- **Purpose:** Main landing page for quiz management
- **UI Elements:**
  - Dashboard overview with statistics
  - Quick access buttons to quiz rooms
  - Recent quiz activities summary

### 2. Quiz Rooms Management

#### 2.1 Quiz Rooms List View

**Route:** `/quiz-rooms` (GET)

- **Purpose:** Display all available quiz rooms
- **UI Elements:**
  - Grid/list view of quiz rooms
  - Search and filter options
  - "Create New Quiz" button
  - Quiz status indicators

#### 2.2 Create Quiz Form

**Route:** `/quiz-rooms` (POST)

- **Form Fields:**
  - **Quiz Title** (Required text input)
  - **Quiz Description** (Optional textarea)
  - **Course Selection** (Required dropdown)
  - **Branch Selection** (Required dropdown)
  - **Semester Selection** (Required dropdown)
  - **Subject Selection** (Required dropdown)
  - **Time Limit** (Required number input in minutes)
  - **Passing Score** (Required number input)
  - **Shuffle Questions** (Required toggle/checkbox)
  - **Access Code** (Optional text input for quiz protection)
  - **Scheduled Date & Time** (Optional datetime picker)
- **Actions:**
  - Save Draft button
  - Create Quiz button
  - Cancel button

### 3. Individual Quiz Room Management

#### 3.1 Quiz Room Details View

**Route:** `/quiz-room/:quizId` (GET)

- **UI Elements:**
  - Quiz information panel
  - Questions count and summary
  - Quiz settings overview
  - Status indicator
  - Action buttons (Edit, Start, Stop, etc.)

#### 3.2 Update Quiz Status Form

**Route:** `/quiz-room/:quizId` (PUT)

- **Form Fields:**
  - **Status Selection** (Required dropdown with predefined statuses)
  - **Scheduled Date & Time** (Required datetime picker)
  - **Time Limit** (Required number input)
  - **Passing Score** (Required number input)
- **Actions:**
  - Update button
  - Cancel button

### 4. Quiz Attempts Management

#### 4.1 Attempts Summary View

**Route:** `/quiz-room/:quizId/attempts-summary` (GET)

- **UI Elements:**
  - Table/list of all quiz attempts
  - Student information columns
  - Score and completion status
  - Attempt timestamps
  - Filter by date range, score, status

#### 4.2 Individual Attempt Details

**Route:** `/quiz-room/:quizId/attempts-summary/:id` (GET)

- **UI Elements:**
  - Student details
  - Detailed answer breakdown
  - Question-by-question review
  - Score calculation display
  - Time spent per question

### 5. Question Management

#### 5.1 Questions List View

**Route:** `/quiz-room/:quizId/quiz-question` (GET)

- **UI Elements:**
  - List of all questions in the quiz
  - Question type indicators
  - Points per question
  - Edit/Delete action buttons
  - "Add New Question" button

#### 5.2 Add Question Form

**Route:** `/quiz-room/:quizId/quiz-question` (POST)

- **Dynamic Form Fields:**
  - **Question Text** (Required textarea)
  - **Question Type** (Required dropdown: Multiple Choice, Short Answer, etc.)
  - **Points** (Required number input)
  - **Options Section** (Conditional - only for Multiple Choice):
    - Dynamic list of option inputs
    - Each option has:
      - **Option Text** (Required text input)
      - **Is Correct** (Required checkbox/radio)
    - Add/Remove option buttons
- **Form Behavior:**
  - Question options section appears/disappears based on question type
  - Validation ensures at least one correct answer for multiple choice
- **Actions:**
  - Add Question button
  - Save as Draft button
  - Cancel button

### 6. Quiz Auto-Marking

#### 6.1 Auto-Mark Interface

**Route:** `/quiz-room/:quizId/auto-mark` (POST)

- **UI Elements:**
  - Confirmation dialog explaining auto-marking process
  - Progress indicator during marking
  - Results summary after completion
  - Option to review marked answers

## User Experience Flow

### Quiz Creation Workflow

1. Navigate to Quiz Rooms → Click "Create New Quiz"
2. Fill out quiz details form with all required fields
3. Save quiz and proceed to add questions
4. Add questions one by one using the dynamic question form
5. Set quiz status to active when ready
6. Share quiz access code with students (if applicable)

### Quiz Management Workflow

1. View all quiz rooms from dashboard
2. Select specific quiz to manage
3. Monitor attempts in real-time through attempts summary
4. Use auto-marking feature for objective questions
5. Review individual student submissions
6. Update quiz settings as needed

### Form Validation UX

- Real-time validation feedback
- Required field indicators (\*)
- Error messages displayed inline
- Success confirmation after successful submissions
- Draft saving capability for incomplete forms

## Responsive Design Considerations

- Mobile-friendly form layouts
- Touch-optimized buttons and inputs
- Collapsible sections for complex forms
- Accessible navigation between different quiz management sections
