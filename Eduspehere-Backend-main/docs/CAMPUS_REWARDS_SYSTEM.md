# Campus Rewards & Event Management System

## Complete Implementation Guide

---

## Table of Contents

1. [Executive Summary](#executive-summary)
2. [System Overview](#system-overview)
3. [Non-Technical Guide](#non-technical-guide)
4. [Technical Architecture](#technical-architecture)
5. [Database Design](#database-design)
6. [API Specifications](#api-specifications)
7. [Implementation Roadmap](#implementation-roadmap)
8. [Security & Compliance](#security-compliance)

---

## Executive Summary

### What is the Campus Rewards System?

A comprehensive gamification platform that transforms student engagement by converting academic performance, campus participation, and event management into tangible rewards. Students earn points through various activities and can redeem them for real-world benefits like canteen meals, food delivery vouchers, and e-commerce coupons.

### Key Benefits

- **For Students**: Earn money-equivalent rewards for academic excellence and campus participation
- **For Faculty**: Better student engagement and automated event management
- **For Administration**: Data-driven insights into student activities and improved event organization
- **For College**: Enhanced reputation, better event management, and increased student satisfaction

### Core Components

1. **Points System**: Earn points through attendance, assignments, quizzes, and events
2. **Event Management**: Task-based event organization with role assignments
3. **Redemption Platform**: Convert points to real value (canteen, vouchers, services)
4. **Validation System**: Multi-level approval for task completion and rewards

---

## System Overview

### 🎯 Vision

Create a self-sustaining ecosystem where academic excellence and campus contribution translate into tangible rewards, driving engagement and building practical skills.

### 💰 Economic Model

- **Base Conversion**: 1 point = ₹0.50 value
- **Average Monthly Earning**: ₹1,500-3,500 per student
- **Funding Sources**: Vendor partnerships, sponsor contributions, college budget allocation

### 🏗️ System Architecture

```
┌─────────────────────────────────────────────────────────┐
│                     Frontend Layer                       │
│  Student App | Faculty Portal | Admin Dashboard | POS    │
└────────────────────┬────────────────────────────────────┘
                     │
┌────────────────────▼────────────────────────────────────┐
│                     API Gateway                          │
│          Authentication | Rate Limiting | Routing        │
└────────────────────┬────────────────────────────────────┘
                     │
┌────────────────────▼────────────────────────────────────┐
│                  Business Logic Layer                    │
│   Points Engine | Event Manager | Validation Service     │
│   Redemption Service | Analytics | Notification Service  │
└────────────────────┬────────────────────────────────────┘
                     │
┌────────────────────▼────────────────────────────────────┐
│                    Data Layer                            │
│     PostgreSQL | Redis Cache | File Storage (S3)         │
└──────────────────────────────────────────────────────────┘
```

---

## Non-Technical Guide

### 📚 For Students

#### How to Earn Points

**Daily Activities**

- **Attend Classes**: 10 points per class
  - Mark attendance through app QR scan
  - Points credited instantly
  - Bonus for perfect week attendance

- **Submit Assignments**: 25 points
  - Upload through student portal
  - Extra 15 points for early submission
  - Quality bonus from faculty (up to 50 points)

- **Take Quizzes**: 10-50 points
  - Based on score percentage
  - Instant credit after submission
  - Improvement bonus for better scores

**Event Participation**

- **Join Event Teams**: Variable points
  - Apply for positions in fest committees
  - Complete assigned tasks
  - Earn based on task difficulty

- **Complete Tasks**: 10-500 points
  - Browse available tasks in app
  - Submit proof of completion
  - Get validated by organizers

#### How to Redeem Points

**Step 1: Check Balance**

- Open app → View points balance
- See earning history
- Check expiry dates (if any)

**Step 2: Browse Rewards**

- **Canteen**: Direct payment at counter
- **Vouchers**: Dominos, Amazon, etc.
- **Services**: Printing, WiFi boost, etc.

**Step 3: Redeem**

- Select reward → Confirm redemption
- Receive QR code or voucher code
- Use at vendor within validity period

#### Real-Life Scenarios

**Scenario 1: Daily Routine**

```
Morning: Attend 3 classes (30 points)
Afternoon: Submit assignment (25 points)
Evening: Help peer with project (20 points)
Total Daily Earning: 75 points = ₹37.50
```

**Scenario 2: Event Volunteer**

```
Join Tech Fest Marketing Team
Task: Get 5 sponsors (200 points)
Complete task with proof
Validation approved
Earn: 200 points = ₹100
```

### 👨‍🏫 For Faculty

#### Creating Events

**Step 1: Event Setup**

- Login to faculty portal
- Click "Create Event"
- Fill details:
  - Event name and dates
  - Expected participants
  - Points budget (e.g., 10,000 points)

**Step 2: Create Teams**

- Add committees (Technical, Marketing, etc.)
- Set team leads from student list
- Allocate points to each team

**Step 3: Define Tasks**

- Break event into milestones
- Create tasks under each milestone
- Set:
  - Difficulty level
  - Points reward
  - Due date
  - Proof requirements

**Step 4: Monitor Progress**

- Dashboard shows real-time progress
- Approve task completions
- Award bonus points for excellence

#### Task Examples for Annual Fest

**Marketing Team Tasks**

- Design event poster (50 points)
- Create social media campaign (75 points)
- Get sponsor commitments (200 points)
- Distribute pamphlets in campus (30 points)

**Technical Team Tasks**

- Setup registration website (150 points)
- Configure WiFi for venue (100 points)
- Live stream main events (120 points)
- Manage sound system (80 points)

### 🏫 For Administration

#### System Benefits

**Financial Advantages**

- Vendor partnerships bring discounts
- Reduced cash handling in canteen
- Sponsor-funded reward pools
- Trackable expense management

**Operational Benefits**

- Automated event management
- Digital attendance tracking
- Performance analytics
- Reduced manual processes

#### Monthly Reports Include

- Total points distributed
- Redemption patterns
- Student engagement metrics
- Event success rates
- Vendor utilization

---

## Technical Architecture

### 🔧 Technology Stack

#### Backend

```javascript
{
  "core": {
    "runtime": "Node.js v18+",
    "framework": "Express.js",
    "language": "TypeScript",
    "database": "PostgreSQL 14+",
    "orm": "Prisma",
    "cache": "Redis",
    "queue": "Bull Queue"
  },
  "services": {
    "authentication": "JWT + Refresh Tokens",
    "fileStorage": "AWS S3 / MinIO",
    "email": "SendGrid / SES",
    "sms": "Twilio / MSG91",
    "payments": "Razorpay (for partial payments)",
    "analytics": "Custom + Google Analytics"
  },
  "tools": {
    "monitoring": "Prometheus + Grafana",
    "logging": "Winston + ELK Stack",
    "testing": "Jest + Supertest",
    "documentation": "Swagger/OpenAPI",
    "containerization": "Docker + Kubernetes"
  }
}
```

### 🏗️ Microservices Architecture

#### Core Services

**1. Points Service**

```typescript
// Responsibilities
- Calculate points for activities
- Manage point transactions
- Handle point expiry
- Bulk point operations

// Key APIs
POST /points/earn
POST /points/deduct
GET /points/balance/:studentId
POST /points/transfer
GET /points/history

// Events Published
- PointsEarned
- PointsDeducted
- PointsExpired
```

**2. Event Management Service**

```typescript
// Responsibilities
- CRUD operations for events
- Team management
- Task assignment
- Milestone tracking

// Key APIs
POST /events
POST /events/:id/teams
POST /events/:id/tasks
PUT /tasks/:id/assign
GET /events/:id/progress

// Events Published
- EventCreated
- TaskAssigned
- TaskCompleted
- MilestoneAchieved
```

**3. Validation Service**

```typescript
// Responsibilities
- Review task submissions
- Multi-level approvals
- Auto-validation rules
- Fraud detection

// Key APIs
POST /validations/submit
POST /validations/review
GET /validations/pending
POST /validations/bulk-approve

// Events Published
- ValidationRequested
- TaskApproved
- TaskRejected
```

**4. Redemption Service**

```typescript
// Responsibilities
- Process redemptions
- Vendor integration
- Voucher generation
- QR code management

// Key APIs
POST /redemptions/create
GET /redemptions/available
POST /redemptions/voucher/generate
POST /canteen/transaction

// Events Published
- RedemptionCreated
- VoucherGenerated
- CanteenTransactionCompleted
```

### 📊 Database Design

#### Core Schema Structure

```prisma
// Complete schema for Points System
model StudentPoints {
  id                String   @id @default(cuid())
  student_id        Int      @unique
  current_balance   Int      @default(0)
  lifetime_earned   Int      @default(0)
  lifetime_redeemed Int      @default(0)
  tier              String   @default("BRONZE") // BRONZE, SILVER, GOLD, PLATINUM
  multiplier        Decimal  @default(1.0) // Tier-based multiplier
  created_at        DateTime @default(now())
  updated_at        DateTime @updatedAt

  // Relations
  student           studentinfo @relation(fields: [student_id], references: [student_id])
  transactions      PointTransaction[]
  redemptions       PointRedemption[]

  // Indexes
  @@index([current_balance])
  @@index([tier])
}

model PointTransaction {
  id                String   @id @default(cuid())
  student_points_id String
  amount            Int
  type              TransactionType
  category          String
  description       String
  reference_type    String?  // QUIZ, ASSIGNMENT, EVENT_TASK, etc.
  reference_id      String?  // ID of the related entity
  metadata          Json?    // Additional data
  expires_at        DateTime?
  created_at        DateTime @default(now())

  // Relations
  studentPoints     StudentPoints @relation(fields: [student_points_id], references: [id])

  // Indexes
  @@index([created_at])
  @@index([type])
  @@index([category])
  @@index([reference_type, reference_id])
}

model PointRedemption {
  id                String   @id @default(cuid())
  student_points_id String
  points_used       Int
  monetary_value    Decimal
  type              RedemptionType
  vendor            String
  status            RedemptionStatus @default(PENDING)
  voucher_code      String?
  qr_code           String?  @unique
  qr_secret         String?  // For validation
  expires_at        DateTime?
  used_at           DateTime?
  metadata          Json?
  created_at        DateTime @default(now())
  updated_at        DateTime @updatedAt

  // Relations
  studentPoints     StudentPoints @relation(fields: [student_points_id], references: [id])
  canteenTransaction CanteenTransaction?

  // Indexes
  @@index([status])
  @@index([vendor])
  @@index([expires_at])
  @@index([qr_code])
}

model CanteenTransaction {
  id                String   @id @default(cuid())
  redemption_id     String   @unique
  items             Json     // Array of {name, quantity, price}
  total_amount      Decimal
  points_used       Int
  cash_paid         Decimal? // For hybrid payments
  terminal_id       String?  // POS terminal identifier
  cashier_id        Int?     // Staff who processed
  transaction_time  DateTime @default(now())

  // Relations
  redemption        PointRedemption @relation(fields: [redemption_id], references: [id])
}

// Event Management Schema
model Event {
  id                String   @id @default(cuid())
  name              String
  slug              String   @unique
  description       String?  @db.Text
  type              EventType
  start_date        DateTime
  end_date          DateTime
  registration_start DateTime?
  registration_end  DateTime?
  venue             String?
  budget            Decimal?
  points_budget     Int
  points_allocated  Int      @default(0)
  expected_participants Int?
  actual_participants Int?   @default(0)
  status            EventStatus @default(DRAFT)
  visibility        EventVisibility @default(INTERNAL)
  banner_url        String?
  documents         Json?    // Array of document URLs
  settings          Json?    // Event-specific settings
  created_by        Int
  created_at        DateTime @default(now())
  updated_at        DateTime @updatedAt

  // Relations
  creator           userrolesinfo @relation(fields: [created_by], references: [user_role_id])
  teams             EventTeam[]
  milestones        EventMilestone[]
  tasks             EventTask[]
  announcements     EventAnnouncement[]
  registrations     EventRegistration[]
  feedback          EventFeedback[]

  // Indexes
  @@index([status])
  @@index([type])
  @@index([start_date])
  @@index([slug])
}

model EventTeam {
  id                String   @id @default(cuid())
  event_id          String
  name              String
  slug              String
  description       String?  @db.Text
  max_members       Int?
  current_members   Int      @default(0)
  points_allocated  Int      @default(0)
  points_used       Int      @default(0)
  team_lead_id      Int?
  status            TeamStatus @default(ACTIVE)
  created_at        DateTime @default(now())
  updated_at        DateTime @updatedAt

  // Relations
  event             Event @relation(fields: [event_id], references: [id], onDelete: Cascade)
  lead              studentinfo? @relation(fields: [team_lead_id], references: [student_id])
  members           EventTeamMember[]
  tasks             EventTask[]

  // Indexes
  @@unique([event_id, slug])
  @@index([status])
}

model EventTeamMember {
  id                String   @id @default(cuid())
  team_id           String
  student_id        Int
  role              TeamRole @default(MEMBER)
  title             String?  // Custom title like "Design Head"
  responsibilities  String?  @db.Text
  points_earned     Int      @default(0)
  tasks_completed   Int      @default(0)
  performance_rating Int?    // 1-5 rating
  feedback          String?  @db.Text
  joined_at         DateTime @default(now())
  left_at           DateTime?
  is_active         Boolean  @default(true)

  // Relations
  team              EventTeam @relation(fields: [team_id], references: [id], onDelete: Cascade)
  student           studentinfo @relation(fields: [student_id], references: [student_id])
  assignments       TaskAssignment[]

  // Indexes
  @@unique([team_id, student_id])
  @@index([is_active])
  @@index([role])
}

model EventMilestone {
  id                String   @id @default(cuid())
  event_id          String
  name              String
  description       String?  @db.Text
  due_date          DateTime
  priority          Priority @default(MEDIUM)
  status            MilestoneStatus @default(PENDING)
  progress          Int      @default(0) // 0-100
  completion_points Int
  completed_at      DateTime?
  completed_by      Int?
  created_at        DateTime @default(now())
  updated_at        DateTime @updatedAt

  // Relations
  event             Event @relation(fields: [event_id], references: [id], onDelete: Cascade)
  tasks             EventTask[]

  // Indexes
  @@index([status])
  @@index([due_date])
  @@index([priority])
}

model EventTask {
  id                String   @id @default(cuid())
  event_id          String
  team_id           String?
  milestone_id      String?
  parent_task_id    String?

  // Task Details
  title             String
  description       String   @db.Text
  instructions      String?  @db.Text
  type              TaskType
  category          String?  // TECHNICAL, MARKETING, LOGISTICS, etc.
  priority          Priority @default(MEDIUM)
  difficulty        Difficulty @default(MEDIUM)

  // Requirements
  skills_required   String[] // Array of skill tags
  estimated_hours   Float?
  max_assignees     Int      @default(1)
  min_assignees     Int      @default(1)

  // Timing
  available_from    DateTime?
  due_date          DateTime?

  // Rewards
  base_points       Int
  early_bonus       Int?     // Bonus for early completion
  quality_bonus     Int?     // Max bonus for excellent work

  // Validation
  requires_proof    Boolean  @default(true)
  proof_type        String[] // PHOTO, DOCUMENT, LINK, TEXT
  auto_approve      Boolean  @default(false)
  approvers_needed  Int      @default(1)
  approval_type     ApprovalType @default(SINGLE)

  // Status
  status            TaskStatus @default(CREATED)
  progress          Int      @default(0) // 0-100

  // Metadata
  created_by        Int
  created_at        DateTime @default(now())
  updated_at        DateTime @updatedAt

  // Relations
  event             Event @relation(fields: [event_id], references: [id], onDelete: Cascade)
  team              EventTeam? @relation(fields: [team_id], references: [id])
  milestone         EventMilestone? @relation(fields: [milestone_id], references: [id])
  parent            EventTask? @relation("Subtasks", fields: [parent_task_id], references: [id])
  subtasks          EventTask[] @relation("Subtasks")
  creator           userrolesinfo @relation(fields: [created_by], references: [user_role_id])

  assignments       TaskAssignment[]
  prerequisites     TaskDependency[] @relation("PrerequisiteFor")
  dependencies      TaskDependency[] @relation("DependsOn")
  comments          TaskComment[]
  attachments       TaskAttachment[]

  // Indexes
  @@index([status])
  @@index([type])
  @@index([priority])
  @@index([due_date])
  @@index([event_id, team_id])
}

model TaskAssignment {
  id                String   @id @default(cuid())
  task_id           String
  assignee_id       Int
  assigner_id       Int
  team_member_id    String?

  // Assignment Details
  assigned_at       DateTime @default(now())
  accepted_at       DateTime?
  rejected_at       DateTime?
  started_at        DateTime?
  completed_at      DateTime?

  // Status
  status            AssignmentStatus @default(ASSIGNED)
  progress          Int      @default(0) // 0-100

  // Performance
  time_spent_minutes Int?    @default(0)
  self_rating       Int?     // 1-5
  self_notes        String?  @db.Text

  // Points
  points_earned     Int?
  bonus_earned      Int?

  // Relations
  task              EventTask @relation(fields: [task_id], references: [id], onDelete: Cascade)
  assignee          studentinfo @relation(fields: [assignee_id], references: [student_id])
  assigner          userrolesinfo @relation(fields: [assigner_id], references: [user_role_id])
  teamMember        EventTeamMember? @relation(fields: [team_member_id], references: [id])

  submission        TaskSubmission?
  validations       TaskValidation[]
  timeLogs          TaskTimeLog[]

  // Indexes
  @@unique([task_id, assignee_id])
  @@index([status])
  @@index([assignee_id])
}

model TaskSubmission {
  id                String   @id @default(cuid())
  assignment_id     String   @unique

  // Submission Content
  submission_text   String?  @db.Text
  proof_urls        String[] // Array of file URLs
  proof_type        String   // PRIMARY proof type

  // Additional Data
  metadata          Json?    // Flexible data storage

  // Timing
  submitted_at      DateTime @default(now())
  updated_at        DateTime @updatedAt

  // Relations
  assignment        TaskAssignment @relation(fields: [assignment_id], references: [id], onDelete: Cascade)
  validations       TaskValidation[]
  attachments       SubmissionAttachment[]
}

model TaskValidation {
  id                String   @id @default(cuid())
  assignment_id     String
  submission_id     String?
  validator_id      Int

  // Validation Details
  status            ValidationStatus
  notes             String?  @db.Text
  quality_score     Int?     // 1-10

  // Points
  points_approved   Int?
  bonus_approved    Int?
  penalty_applied   Int?     @default(0)

  // Timing
  validated_at      DateTime @default(now())

  // Relations
  assignment        TaskAssignment @relation(fields: [assignment_id], references: [id], onDelete: Cascade)
  submission        TaskSubmission? @relation(fields: [submission_id], references: [id])
  validator         userrolesinfo @relation(fields: [validator_id], references: [user_role_id])

  // Indexes
  @@unique([assignment_id, validator_id])
  @@index([status])
  @@index([validated_at])
}

// Enums
enum TransactionType {
  EARNED
  DEDUCTED
  EXPIRED
  TRANSFERRED
  REFUNDED
}

enum RedemptionType {
  CANTEEN
  VOUCHER
  SERVICE
  CASH_EQUIVALENT
}

enum RedemptionStatus {
  PENDING
  APPROVED
  DELIVERED
  USED
  EXPIRED
  CANCELLED
}

enum EventType {
  ANNUAL_FEST
  TECH_FEST
  CULTURAL
  SPORTS
  WORKSHOP
  SEMINAR
  COMPETITION
  OTHER
}

enum EventStatus {
  DRAFT
  PUBLISHED
  REGISTRATION_OPEN
  ONGOING
  COMPLETED
  CANCELLED
}

enum EventVisibility {
  INTERNAL    // College only
  PUBLIC      // Open to all
  RESTRICTED  // Specific branches/years
}

enum TeamStatus {
  FORMING
  ACTIVE
  INACTIVE
  DISBANDED
}

enum TeamRole {
  LEAD
  CO_LEAD
  COORDINATOR
  MEMBER
  VOLUNTEER
}

enum MilestoneStatus {
  PENDING
  IN_PROGRESS
  COMPLETED
  DELAYED
  CANCELLED
}

enum TaskType {
  INDIVIDUAL
  GROUP
  OPEN        // Anyone can claim
  COMPETITIVE // Multiple submissions, best wins
  RECURRING   // Can be done multiple times
}

enum TaskStatus {
  DRAFT
  CREATED
  ASSIGNED
  IN_PROGRESS
  SUBMITTED
  UNDER_REVIEW
  COMPLETED
  CANCELLED
}

enum AssignmentStatus {
  ASSIGNED
  ACCEPTED
  REJECTED
  IN_PROGRESS
  SUBMITTED
  VALIDATED
  FAILED
  ABANDONED
}

enum ValidationStatus {
  APPROVED
  REJECTED
  NEEDS_REVISION
  PARTIAL
  PENDING
}

enum Priority {
  LOW
  MEDIUM
  HIGH
  URGENT
  CRITICAL
}

enum Difficulty {
  TRIVIAL     // 5-10 points
  EASY        // 10-25 points
  MEDIUM      // 30-50 points
  HARD        // 60-100 points
  EXPERT      // 100+ points
  LEGENDARY   // 200+ points
}

enum ApprovalType {
  AUTO        // Auto-approve on submission
  SINGLE      // One approver
  MULTIPLE    // Multiple approvers (any one)
  CONSENSUS   // All must approve
  MAJORITY    // Majority must approve
}
```

### 🔐 Security Implementation

#### Authentication Flow

```typescript
// JWT Token Structure
interface TokenPayload {
  userId: number;
  userType: 'STUDENT' | 'FACULTY' | 'ADMIN';
  permissions: string[];
  sessionId: string;
}

// Refresh Token Strategy
- Access Token: 15 minutes
- Refresh Token: 7 days
- Sliding session: Extends on activity
```

#### Security Measures

1. **Rate Limiting**
   - API calls: 100/minute per user
   - Point earnings: Daily caps
   - Redemptions: Cooldown periods

2. **Fraud Detection**
   - Unusual earning patterns
   - Multiple account detection
   - Location-based validation
   - Behavioral analysis

3. **Data Protection**
   - PII encryption at rest
   - TLS 1.3 for transit
   - GDPR compliance
   - Audit logging

---

## API Specifications

### 🔌 RESTful API Design

#### Base URL Structure

```
Production: https://api.campus-rewards.edu
Staging: https://staging-api.campus-rewards.edu
Development: http://localhost:3000/api/v1
```

#### Authentication Headers

```http
Authorization: Bearer <access_token>
X-Refresh-Token: <refresh_token>
X-Device-ID: <unique_device_id>
X-App-Version: 1.0.0
```

### 📝 Core API Endpoints

#### Points Management

**Earn Points**

```typescript
POST /api/v1/points/earn
Body: {
  studentId: number;
  category: "ATTENDANCE" | "QUIZ" | "ASSIGNMENT" | "EVENT";
  amount: number;
  referenceType: string;
  referenceId: string;
  description: string;
  metadata?: object;
}
Response: {
  transaction: {
    id: string;
    amount: number;
    newBalance: number;
    timestamp: string;
  }
}
```

**Get Balance**

```typescript
GET /api/v1/points/balance/:studentId
Response: {
  currentBalance: number;
  pendingPoints: number;
  expiringPoints: {
    amount: number;
    expiryDate: string;
  };
  tier: string;
  multiplier: number;
}
```

**Points History**

```typescript
GET /api/v1/points/history
Query: {
  studentId: number;
  startDate?: string;
  endDate?: string;
  category?: string;
  page?: number;
  limit?: number;
}
Response: {
  transactions: Transaction[];
  pagination: {
    total: number;
    page: number;
    pages: number;
  }
}
```

#### Event Management

**Create Event**

```typescript
POST /api/v1/events
Body: {
  name: string;
  description: string;
  type: EventType;
  startDate: string;
  endDate: string;
  venue?: string;
  pointsBudget: number;
  settings: {
    allowSelfAssignment: boolean;
    requireApproval: boolean;
    publicRegistration: boolean;
  }
}
Response: {
  event: Event;
  teams: Team[];
  milestones: Milestone[];
}
```

**Create Task**

```typescript
POST /api/v1/events/:eventId/tasks
Body: {
  title: string;
  description: string;
  type: TaskType;
  teamId?: string;
  milestoneId?: string;
  requirements: {
    estimatedHours: number;
    maxAssignees: number;
    skillsRequired: string[];
  };
  rewards: {
    basePoints: number;
    earlyBonus?: number;
    qualityBonus?: number;
  };
  validation: {
    requiresProof: boolean;
    proofTypes: string[];
    approversNeeded: number;
  };
  dueDate?: string;
}
Response: {
  task: Task;
  availableAssignees: Student[];
}
```

**Assign Task**

```typescript
POST /api/v1/tasks/:taskId/assign
Body: {
  assigneeIds: number[];
  teamMemberId?: string;
  notes?: string;
  dueDate?: string;
}
Response: {
  assignments: Assignment[];
  notifications: Notification[];
}
```

**Submit Task**

```typescript
POST /api/v1/tasks/:taskId/submit
Body: {
  submissionText?: string;
  proofUrls: string[];
  proofType: string;
  timeSpentMinutes?: number;
  selfRating?: number;
  metadata?: object;
}
Response: {
  submission: Submission;
  validationRequest: ValidationRequest;
  estimatedReviewTime: string;
}
```

**Validate Task**

```typescript
POST /api/v1/validations/:assignmentId
Body: {
  status: ValidationStatus;
  notes?: string;
  qualityScore?: number;
  pointsApproved: number;
  bonusApproved?: number;
  requiresRevision?: boolean;
}
Response: {
  validation: Validation;
  pointsAwarded: number;
  studentNotification: Notification;
}
```

#### Redemption System

**Browse Rewards**

```typescript
GET /api/v1/redemptions/catalog
Query: {
  category?: "CANTEEN" | "VOUCHER" | "SERVICE";
  vendor?: string;
  minPoints?: number;
  maxPoints?: number;
}
Response: {
  rewards: [
    {
      id: string;
      name: string;
      vendor: string;
      pointsCost: number;
      monetaryValue: number;
      availability: "IN_STOCK" | "LIMITED" | "OUT_OF_STOCK";
      description: string;
      terms: string[];
      imageUrl?: string;
    }
  ];
}
```

**Create Redemption**

```typescript
POST /api/v1/redemptions
Body: {
  rewardId: string;
  pointsToUse: number;
  deliveryMethod: "QR_CODE" | "VOUCHER" | "DIRECT";
  metadata?: {
    canteenItems?: object[];
    deliveryAddress?: string;
  }
}
Response: {
  redemption: {
    id: string;
    status: RedemptionStatus;
    qrCode?: string;
    voucherCode?: string;
    expiresAt: string;
    instructions: string;
  };
  newBalance: number;
}
```

**Canteen Transaction**

```typescript
POST /api/v1/canteen/transaction
Body: {
  qrCode: string;
  items: [
    {
      itemId: string;
      quantity: number;
      price: number;
    }
  ];
  paymentMethod: "POINTS" | "HYBRID";
  cashAmount?: number;
  terminalId: string;
}
Response: {
  transaction: {
    id: string;
    totalAmount: number;
    pointsUsed: number;
    cashPaid?: number;
    items: Item[];
    timestamp: string;
  };
  receipt: {
    url: string;
    transactionId: string;
  }
}
```

### 🔄 WebSocket Events

#### Real-time Updates

```typescript
// Connection
//api.campus-rewards.edu/socket

// Subscribe to events
ws: socket.emit('subscribe', {
  channels: ['points', 'tasks', 'notifications'],
  userId: studentId,
});

// Receive updates
socket.on('points.earned', (data) => {
  // Update UI with new points
});

socket.on('task.assigned', (data) => {
  // Show new task notification
});

socket.on('validation.completed', (data) => {
  // Update task status
});
```

---

## Implementation Roadmap

### 📅 Phase 1: Foundation (Weeks 1-4)

#### Week 1-2: Infrastructure Setup

- [ ] Set up development environment
- [ ] Initialize Node.js project with TypeScript
- [ ] Configure PostgreSQL database
- [ ] Set up Redis cache
- [ ] Implement Prisma ORM with migrations
- [ ] Set up Docker containers

#### Week 3-4: Core Services

- [ ] Implement authentication service
- [ ] Create user management APIs
- [ ] Build points calculation engine
- [ ] Develop basic CRUD operations
- [ ] Set up logging and monitoring

### 📅 Phase 2: Points System (Weeks 5-8)

#### Week 5-6: Points Engine

- [ ] Implement point earning logic
- [ ] Create transaction system
- [ ] Build balance management
- [ ] Add expiry mechanisms
- [ ] Implement tier system

#### Week 7-8: Integration

- [ ] Connect with existing quiz system
- [ ] Integrate attendance tracking
- [ ] Link assignment submissions
- [ ] Create admin dashboard
- [ ] Build reporting tools

### 📅 Phase 3: Event Management (Weeks 9-12)

#### Week 9-10: Event Core

- [ ] Build event creation system
- [ ] Implement team management
- [ ] Create task assignment logic
- [ ] Develop milestone tracking
- [ ] Add notification system

#### Week 11-12: Task Workflow

- [ ] Implement submission system
- [ ] Build validation workflow
- [ ] Create approval mechanisms
- [ ] Add progress tracking
- [ ] Develop analytics

### 📅 Phase 4: Redemption Platform (Weeks 13-16)

#### Week 13-14: Redemption Core

- [ ] Build rewards catalog
- [ ] Implement redemption logic
- [ ] Create QR code system
- [ ] Develop voucher generation
- [ ] Add vendor integration

#### Week 15-16: Canteen Integration

- [ ] Develop POS integration
- [ ] Build QR scanner app
- [ ] Implement hybrid payments
- [ ] Create reporting system
- [ ] Add reconciliation tools

### 📅 Phase 5: Testing & Deployment (Weeks 17-20)

#### Week 17-18: Testing

- [ ] Unit testing (>80% coverage)
- [ ] Integration testing
- [ ] Load testing
- [ ] Security testing
- [ ] UAT with students

#### Week 19-20: Deployment

- [ ] Production environment setup
- [ ] CI/CD pipeline
- [ ] Monitoring setup
- [ ] Documentation
- [ ] Training sessions

---

## Security & Compliance

### 🔒 Security Measures

#### Data Protection

1. **Encryption**
   - AES-256 for data at rest
   - TLS 1.3 for data in transit
   - Encrypted backups

2. **Access Control**
   - Role-based permissions
   - API key management
   - IP whitelisting for admin

3. **Audit Trail**
   - All transactions logged
   - User action tracking
   - System change logs

#### Fraud Prevention

**Pattern Detection**

```typescript
interface FraudIndicators {
  rapidEarning: boolean;      // >500 points/hour
  unusualPattern: boolean;    // Different from history
  multipleDevices: boolean;   // Same user, multiple devices
  locationAnomaly: boolean;   // Impossible location change
  bulkRedemption: boolean;    // Multiple high-value redemptions
}

// Automated checks
- Velocity checks on earning
- Behavioral analysis
- Device fingerprinting
- Geographic validation
```

**Limits & Controls**

```typescript
const LIMITS = {
  daily: {
    maxPoints: 500,
    maxRedemptions: 3,
    maxTransactions: 50,
  },
  weekly: {
    maxPoints: 2500,
    maxVouchers: 5,
  },
  monthly: {
    maxRedemptionValue: 5000, // ₹5000
  },
};
```

### 📋 Compliance

#### Regulatory Requirements

1. **Data Privacy**
   - GDPR compliance
   - Right to deletion
   - Data portability
   - Consent management

2. **Financial Compliance**
   - Transaction records
   - Tax implications
   - Audit requirements
   - Anti-money laundering

3. **Educational Standards**
   - Student data protection
   - Parental consent (if minors)
   - Academic integrity
   - Equal opportunity

---

## Monitoring & Analytics

### 📊 Key Metrics

#### System Health

```typescript
// Real-time monitoring
- API response time < 200ms
- Database query time < 50ms
- Cache hit rate > 90%
- Error rate < 0.1%
- Uptime > 99.9%
```

#### Business Metrics

```typescript
// Daily tracking
- Active users
- Points earned/redeemed
- Task completion rate
- Event participation
- Redemption patterns
```

### 📈 Analytics Dashboard

#### Student Analytics

- Points balance trends
- Earning patterns
- Redemption history
- Task performance
- Engagement score

#### Event Analytics

- Task completion rates
- Team performance
- Milestone progress
- Resource utilization
- Success metrics

#### Financial Analytics

- Points circulation
- Redemption costs
- Vendor utilization
- ROI calculation
- Budget tracking

---

## Support & Maintenance

### 🛠️ Operational Procedures

#### Daily Operations

- Monitor system health
- Review fraud alerts
- Process validations
- Handle support tickets
- Check vendor integrations

#### Weekly Tasks

- Database optimization
- Cache cleanup
- Security updates
- Performance review
- Vendor reconciliation

#### Monthly Activities

- System updates
- Security audit
- Performance tuning
- Vendor settlements
- Report generation

### 📞 Support Structure

#### Tier 1: Student Support

- App issues
- Point queries
- Redemption help
- Task questions

#### Tier 2: Faculty Support

- Event management
- Task validation
- Team management
- Analytics access

#### Tier 3: Technical Support

- System issues
- Integration problems
- Security concerns
- Performance issues

---

## Appendices

### A. Vendor Integration Guide

#### API Requirements

```typescript
// Vendor must provide
interface VendorAPI {
  generateVoucher(amount: number): Promise<VoucherCode>;
  validateVoucher(code: string): Promise<boolean>;
  getBalance(): Promise<number>;
  processRedemption(data: RedemptionData): Promise<Receipt>;
}
```

### B. Error Codes

```typescript
enum ErrorCodes {
  // Authentication (1xxx)
  INVALID_TOKEN = 1001,
  TOKEN_EXPIRED = 1002,
  INSUFFICIENT_PERMISSIONS = 1003,

  // Points (2xxx)
  INSUFFICIENT_BALANCE = 2001,
  DAILY_LIMIT_EXCEEDED = 2002,
  INVALID_TRANSACTION = 2003,

  // Events (3xxx)
  EVENT_NOT_FOUND = 3001,
  TASK_ALREADY_ASSIGNED = 3002,
  INVALID_SUBMISSION = 3003,

  // Redemption (4xxx)
  REWARD_UNAVAILABLE = 4001,
  VOUCHER_EXPIRED = 4002,
  INVALID_QR_CODE = 4003,
}
```

### C. Database Indexes

```sql
-- Performance critical indexes
CREATE INDEX idx_points_student_balance ON StudentPoints(student_id, current_balance);
CREATE INDEX idx_transactions_date ON PointTransaction(created_at DESC);
CREATE INDEX idx_tasks_status ON EventTask(status, due_date);
CREATE INDEX idx_redemptions_qr ON PointRedemption(qr_code);
CREATE INDEX idx_validations_pending ON TaskValidation(status) WHERE status = 'PENDING';
```

---

## Conclusion

The Campus Rewards & Event Management System represents a paradigm shift in student engagement, transforming academic participation into tangible rewards. By implementing this system, educational institutions can:

1. **Increase Engagement**: 70% expected increase in event participation
2. **Improve Performance**: 25% improvement in assignment submission rates
3. **Streamline Operations**: 50% reduction in event management overhead
4. **Generate Revenue**: Vendor partnerships offsetting operational costs
5. **Build Community**: Stronger student-institution relationships

The system is designed to be scalable, secure, and sustainable, providing long-term value to all stakeholders while maintaining the flexibility to adapt to changing needs.

---

**Document Version**: 1.0
**Last Updated**: 2024
**Next Review**: Quarterly

---

_This document is a living guide and will be updated based on implementation feedback and evolving requirements._
