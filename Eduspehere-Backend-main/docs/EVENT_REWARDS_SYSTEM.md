# Event-Based Campus Rewards System

## Clean, Simple, and Configurable

---

## System Overview

A focused rewards system where students earn points exclusively through event participation. Points are awarded based on roles, milestone completion, and verification by event coordinators.

### Core Workflow

1. **Admin** sets point conversion rate (e.g., 100 points = ₹1)
2. **Faculty/Admin** creates events with milestones
3. **Students** join events in different roles
4. **Students** complete milestones
5. **Coordinators** verify completion
6. **System** awards points automatically
7. **Students** redeem points for rewards

---

## Database Schema

```prisma
// 1. System Configuration (Superadmin Control)
model SystemConfig {
  config_id        Int      @id @default(autoincrement())
  config_key       String   @unique
  config_value     String
  description      String?
  last_updated_by  Int
  updated_at       DateTime @updatedAt

  updater          userrolesinfo @relation(fields: [last_updated_by], references: [user_role_id])
}

// Default configs:
// - points_per_rupee: "100" (100 points = ₹1)
// - min_redemption_points: "500"
// - max_points_per_event: "5000"

// 2. Points Wallet (Simple)
model PointsWallet {
  wallet_id        Int      @id @default(autoincrement())
  student_id       Int      @unique
  current_balance  Int      @default(0)
  lifetime_earned  Int      @default(0)
  lifetime_spent   Int      @default(0)
  created_at       DateTime @default(now())
  updated_at       DateTime @updatedAt

  student          studentinfo @relation(fields: [student_id], references: [student_id])
  transactions     PointsTransaction[]
  redemptions      PointsRedemption[]
}

// 3. Campus Events
model CampusEvent {
  event_id         Int      @id @default(autoincrement())
  event_name       String
  event_code       String   @unique // Easy reference code like "TECH2024"
  description      String?
  event_type       String   // 'technical', 'cultural', 'sports', 'academic'
  start_date       DateTime
  end_date         DateTime
  venue            String?
  max_participants Int?
  is_active        Boolean  @default(true)
  created_by       Int
  created_at       DateTime @default(now())

  creator          userrolesinfo @relation(fields: [created_by], references: [user_role_id])
  roles            EventRole[]
  milestones       EventMilestone[]
  members          EventMember[]
}

// 4. Event Roles (Configure points for each role)
model EventRole {
  role_id          Int      @id @default(autoincrement())
  event_id         Int
  role_name        String   // 'coordinator', 'volunteer', 'participant'
  role_description String?
  base_points      Int      // Points just for joining in this role
  max_members      Int?     // Optional limit for this role

  event            CampusEvent @relation(fields: [event_id], references: [event_id], onDelete: Cascade)
  members          EventMember[]

  @@unique([event_id, role_name])
}

// 5. Event Members
model EventMember {
  member_id        Int      @id @default(autoincrement())
  event_id         Int
  student_id       Int
  role_id          Int
  joined_at        DateTime @default(now())
  points_earned    Int      @default(0)
  is_active        Boolean  @default(true)

  event            CampusEvent @relation(fields: [event_id], references: [event_id])
  student          studentinfo @relation(fields: [student_id], references: [student_id])
  role             EventRole @relation(fields: [role_id], references: [role_id])
  completions      MilestoneCompletion[]

  @@unique([event_id, student_id])
  @@index([student_id])
}

// 6. Event Milestones
model EventMilestone {
  milestone_id     Int      @id @default(autoincrement())
  event_id         Int
  milestone_name   String
  description      String?
  points_value     Int
  deadline         DateTime?
  order_index      Int      @default(0) // For sequential milestones
  required_role    Int?     // Optional: only specific roles can complete
  max_completions  Int?     // Optional: limit how many can complete this

  event            CampusEvent @relation(fields: [event_id], references: [event_id], onDelete: Cascade)
  required_role_ref EventRole? @relation(fields: [required_role], references: [role_id])
  completions      MilestoneCompletion[]

  @@index([event_id])
}

// 7. Milestone Completions (with verification)
model MilestoneCompletion {
  completion_id    Int      @id @default(autoincrement())
  milestone_id     Int
  member_id        Int
  status           CompletionStatus @default(PENDING)
  proof_text       String?  // Description of work done
  proof_image      String?  // Optional image URL
  submitted_at     DateTime @default(now())
  verified_by      Int?
  verified_at      DateTime?
  verifier_notes   String?
  points_awarded   Int      @default(0)

  milestone        EventMilestone @relation(fields: [milestone_id], references: [milestone_id])
  member           EventMember @relation(fields: [member_id], references: [member_id])
  verifier         userrolesinfo? @relation(fields: [verified_by], references: [user_role_id])

  @@unique([milestone_id, member_id])
  @@index([status])
}

// 8. Points Transactions (Audit trail)
model PointsTransaction {
  transaction_id   Int      @id @default(autoincrement())
  wallet_id        Int
  amount           Int
  transaction_type TransactionType
  reference_type   String   // 'event_join', 'milestone', 'redemption', 'admin_adjustment'
  reference_id     Int?
  description      String
  created_at       DateTime @default(now())

  wallet           PointsWallet @relation(fields: [wallet_id], references: [wallet_id])

  @@index([wallet_id])
  @@index([created_at])
}

// 9. Rewards Catalog
model RewardItem {
  reward_id        Int      @id @default(autoincrement())
  item_name        String
  item_code        String   @unique
  category         String   // 'canteen', 'voucher', 'certificate', 'merchandise'
  description      String?
  points_required  Int
  rupee_value      Decimal? @db.Decimal(10, 2) // Actual monetary value
  stock_quantity   Int?     // NULL = unlimited
  is_active        Boolean  @default(true)
  valid_from       DateTime?
  valid_until      DateTime?
  created_at       DateTime @default(now())

  redemptions      PointsRedemption[]
}

// 10. Points Redemption
model PointsRedemption {
  redemption_id    Int      @id @default(autoincrement())
  wallet_id        Int
  reward_id        Int
  points_spent     Int
  redemption_code  String   @unique // Unique code for verification
  status           RedemptionStatus @default(PENDING)
  requested_at     DateTime @default(now())
  approved_by      Int?
  approved_at      DateTime?
  claimed_at       DateTime?

  wallet           PointsWallet @relation(fields: [wallet_id], references: [wallet_id])
  reward           RewardItem @relation(fields: [reward_id], references: [reward_id])
  approver         userrolesinfo? @relation(fields: [approved_by], references: [user_role_id])

  @@index([status])
  @@index([redemption_code])
}

// Enums
enum CompletionStatus {
  PENDING
  APPROVED
  REJECTED
}

enum TransactionType {
  CREDIT
  DEBIT
}

enum RedemptionStatus {
  PENDING
  APPROVED
  CLAIMED
  EXPIRED
  CANCELLED
}
```

---

## Workflow Diagrams

### 1. Event Creation & Setup

```
[Admin/Faculty]
      ↓
Create Event → Define Roles → Set Points per Role → Create Milestones
                    ↓              ↓                      ↓
              (Coordinator)   (Base: 500pts)     (Setup tasks: 100pts)
              (Volunteer)     (Base: 200pts)     (Day 1 duty: 150pts)
              (Participant)   (Base: 50pts)      (Attendance: 50pts)
```

### 2. Student Participation Flow

```
[Student]
    ↓
Browse Events → Apply for Role → Get Accepted → View Milestones
                                      ↓
                            [Earn base points]
                                      ↓
                            Complete Milestone → Submit Proof
                                                      ↓
                                              [Wait for verification]
```

### 3. Verification Process

```
[Student Submits]
        ↓
[PENDING Status] → [Coordinator Reviews] → [APPROVED/REJECTED]
                            ↓                      ↓
                    Check proof validity    Award points / Request resubmission
```

### 4. Redemption Flow

```
[Student]
    ↓
Check Balance → Browse Rewards → Request Redemption → Get Code
                                         ↓
                                 [Admin Approves]
                                         ↓
                              Use code at venue → Mark as Claimed
```

---

## API Endpoints

### Configuration Management (Superadmin)

```typescript
// Get all configurations
GET /api/admin/config

// Update configuration
PUT /api/admin/config
{
  "config_key": "points_per_rupee",
  "config_value": "100"
}
```

### Event Management

```typescript
// Create event with roles and milestones
POST /api/events
{
  "event_name": "Tech Fest 2024",
  "event_code": "TECH2024",
  "event_type": "technical",
  "start_date": "2024-03-01",
  "end_date": "2024-03-03",
  "roles": [
    {
      "role_name": "coordinator",
      "base_points": 500,
      "max_members": 5
    },
    {
      "role_name": "volunteer",
      "base_points": 200,
      "max_members": 20
    }
  ],
  "milestones": [
    {
      "milestone_name": "Setup Day",
      "points_value": 100,
      "required_role": "volunteer"
    },
    {
      "milestone_name": "Event Management",
      "points_value": 200,
      "required_role": "coordinator"
    }
  ]
}

// Get event details
GET /api/events/:eventCode

// Join event
POST /api/events/:eventCode/join
{
  "student_id": 123,
  "role_name": "volunteer"
}
```

### Milestone Management

```typescript
// Submit milestone completion
POST /api/milestones/:milestoneId/complete
{
  "member_id": 456,
  "proof_text": "Completed venue setup for main hall",
  "proof_image": "url_to_image" // optional
}

// Verify milestone (Coordinator/Admin)
PUT /api/milestones/completions/:completionId
{
  "status": "APPROVED",
  "verifier_notes": "Good work on the setup"
}

// Get pending verifications
GET /api/events/:eventId/pending-verifications
```

### Points & Wallet

```typescript
// Get wallet balance
GET /api/wallet/:studentId

// Get transaction history
GET /api/wallet/:studentId/transactions?limit=50

// Get points summary for event
GET /api/events/:eventId/members/:studentId/points
```

### Rewards & Redemption

```typescript
// Get available rewards
GET /api/rewards?category=canteen

// Request redemption
POST /api/rewards/redeem
{
  "wallet_id": 789,
  "reward_id": 101,
  "points_to_spend": 500
}

// Approve redemption (Admin)
PUT /api/redemptions/:redemptionId/approve

// Claim reward (Mark as used)
PUT /api/redemptions/:code/claim
```

---

## Implementation Guide

### Phase 1: Core Setup (Week 1)

1. **Database Setup**
   - Create all tables
   - Add system configurations
   - Initialize wallets for existing students

2. **Basic APIs**
   - Configuration management
   - Wallet creation and balance check

### Phase 2: Event Management (Week 2)

1. **Event CRUD**
   - Create events with roles
   - Add milestones
   - Student registration

2. **Role Management**
   - Assign students to roles
   - Award base points on joining

### Phase 3: Milestone System (Week 3)

1. **Submission Flow**
   - Student submits completion
   - Upload proof (text/image)
2. **Verification System**
   - Coordinator dashboard
   - Approve/reject with notes
   - Auto-award points

### Phase 4: Redemption System (Week 4)

1. **Rewards Catalog**
   - Add redeemable items
   - Set point values
2. **Redemption Flow**
   - Request → Approve → Claim
   - Generate unique codes

---

## Point Distribution Examples

### Technical Fest (3-day event)

```
Coordinator (5 students):
- Base: 500 points
- Planning milestone: 200 points
- Execution milestone: 300 points
- Report submission: 100 points
Total: 1100 points (₹11 at 100pts/rupee)

Volunteer (20 students):
- Base: 200 points
- Setup day: 100 points
- Event day duty: 150 points
- Cleanup: 50 points
Total: 500 points (₹5)

Participant (100 students):
- Base: 50 points
- Attendance: 50 points
- Competition entry: 100 points
Total: 200 points (₹2)
```

### Workshop (1-day event)

```
Organizer (2 students):
- Base: 300 points
- Complete planning: 150 points
- Execute workshop: 150 points
Total: 600 points (₹6)

Helper (5 students):
- Base: 100 points
- Setup: 50 points
- Assistance: 100 points
Total: 250 points (₹2.50)
```

---

## Admin Dashboard Features

### 1. Configuration Panel

- Set points-to-rupee conversion
- Define maximum points per event
- Set redemption limits

### 2. Event Overview

- Active events with participant count
- Pending verifications count
- Points distributed per event

### 3. Verification Queue

- List of pending milestone completions
- Proof review interface
- Bulk approval options

### 4. Analytics

- Total points in circulation
- Redemption patterns
- Most active events
- Top point earners

---

## Security & Validation

### Business Rules

1. **One Role per Event**: Student can only have one role per event
2. **Milestone Once**: Each milestone can only be completed once per student
3. **Role Restrictions**: Some milestones only available to specific roles
4. **Point Limits**: Maximum points per event (configurable)
5. **Verification Required**: All completions need approval before points

### Fraud Prevention

- Image proof for high-value milestones
- Verification by multiple coordinators for large points
- Daily point earning limits
- Redemption approval for high-value items

---

## Sample Code Implementation

### Points Service

```javascript
class PointsService {
  async awardPoints(studentId, amount, referenceType, referenceId, description) {
    const wallet = await prisma.pointsWallet.findUnique({
      where: { student_id: studentId },
    });

    if (!wallet) {
      throw new Error('Wallet not found');
    }

    // Create transaction
    await prisma.pointsTransaction.create({
      data: {
        wallet_id: wallet.wallet_id,
        amount,
        transaction_type: 'CREDIT',
        reference_type: referenceType,
        reference_id: referenceId,
        description,
      },
    });

    // Update wallet
    await prisma.pointsWallet.update({
      where: { wallet_id: wallet.wallet_id },
      data: {
        current_balance: { increment: amount },
        lifetime_earned: { increment: amount },
      },
    });

    return wallet.current_balance + amount;
  }

  async getConversionRate() {
    const config = await prisma.systemConfig.findUnique({
      where: { config_key: 'points_per_rupee' },
    });
    return parseInt(config.config_value);
  }
}
```

### Milestone Verification

```javascript
async function verifyMilestone(completionId, verifierId, status, notes) {
  const completion = await prisma.milestoneCompletion.findUnique({
    where: { completion_id: completionId },
    include: {
      milestone: true,
      member: true,
    },
  });

  if (!completion || completion.status !== 'PENDING') {
    throw new Error('Invalid completion');
  }

  // Update completion
  const updated = await prisma.milestoneCompletion.update({
    where: { completion_id: completionId },
    data: {
      status,
      verified_by: verifierId,
      verified_at: new Date(),
      verifier_notes: notes,
      points_awarded: status === 'APPROVED' ? completion.milestone.points_value : 0,
    },
  });

  // Award points if approved
  if (status === 'APPROVED') {
    await pointsService.awardPoints(
      completion.member.student_id,
      completion.milestone.points_value,
      'milestone',
      completionId,
      `Milestone: ${completion.milestone.milestone_name}`,
    );
  }

  return updated;
}
```

---

## Benefits of This Approach

1. **Clear Workflow**: Everyone knows their role and what to do
2. **Transparent**: Students see exactly how to earn points
3. **Configurable**: Admin can adjust point values anytime
4. **Scalable**: Works for small workshops to large fests
5. **Verifiable**: Built-in verification prevents fraud
6. **Trackable**: Complete audit trail of all points

---

## Quick Start Checklist

- [ ] Set up database tables
- [ ] Configure initial point conversion rate
- [ ] Create first test event
- [ ] Add roles and milestones
- [ ] Test student joining flow
- [ ] Test milestone submission
- [ ] Test verification process
- [ ] Test redemption flow
- [ ] Deploy to production
- [ ] Train coordinators on verification

---

This system provides a clean, focused approach to event-based rewards with proper verification and configurable point values. The workflow is straightforward and every action is tracked for transparency.
