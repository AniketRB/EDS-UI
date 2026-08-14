# Simplified Campus Rewards System

## Tailored for Your Existing Platform

---

## Overview

A streamlined rewards system that integrates with your existing features to gamify student engagement through points earned from quizzes, daily logins, skills, achievements, and events.

## Core Features

### 1. Points System (Simple & Direct)

#### Earning Points

- **Quiz Performance**: 10-50 points based on score
- **Daily Login**: 5 points (max once per day)
- **Skill Addition**: 20 points per new skill
- **Achievement Upload**: 30 points per verified achievement
- **Event Participation**: Variable (20-200 points based on role)

#### Point Values

- 1 point = ₹0.50 value
- Students can earn 500-2000 points monthly (₹250-1000)

---

## Database Schema Additions

### New Tables Required

```prisma
// 1. Points Wallet
model PointsWallet {
  wallet_id    Int      @id @default(autoincrement())
  student_id   Int      @unique
  balance      Int      @default(0)
  total_earned Int      @default(0)
  total_spent  Int      @default(0)
  created_at   DateTime @default(now())
  updated_at   DateTime @updatedAt

  student      studentinfo @relation(fields: [student_id], references: [student_id])
  transactions PointTransaction[]
}

// 2. Points Transactions
model PointTransaction {
  transaction_id   Int      @id @default(autoincrement())
  wallet_id        Int
  amount           Int
  type             TransactionType
  source           String   // 'quiz', 'login', 'skill', 'achievement', 'event'
  reference_id     Int?     // ID of related entity (quiz_id, skill_id, etc.)
  description      String
  created_at       DateTime @default(now())

  wallet PointsWallet @relation(fields: [wallet_id], references: [wallet_id])
}

// 3. Campus Events
model CampusEvent {
  event_id         Int      @id @default(autoincrement())
  event_name       String
  event_type       String   // 'fest', 'workshop', 'seminar', 'competition'
  description      String?
  start_date       DateTime
  end_date         DateTime
  points_pool      Int      @default(0) // Total points available for distribution
  created_by       Int
  status           EventStatus @default(UPCOMING)
  created_at       DateTime @default(now())

  creator          userrolesinfo @relation(fields: [created_by], references: [user_role_id])
  participants     EventParticipant[]
  tasks            EventTask[]
}

// 4. Event Participants
model EventParticipant {
  participant_id   Int      @id @default(autoincrement())
  event_id         Int
  student_id       Int
  role             String   // 'organizer', 'volunteer', 'participant'
  points_earned    Int      @default(0)
  joined_at        DateTime @default(now())

  event    CampusEvent @relation(fields: [event_id], references: [event_id])
  student  studentinfo @relation(fields: [student_id], references: [student_id])

  @@unique([event_id, student_id])
}

// 5. Event Tasks (Simple)
model EventTask {
  task_id          Int      @id @default(autoincrement())
  event_id         Int
  task_name        String
  points_value     Int
  assigned_to      Int?
  completed        Boolean  @default(false)
  completed_at     DateTime?

  event    CampusEvent @relation(fields: [event_id], references: [event_id])
  assignee studentinfo? @relation(fields: [assigned_to], references: [student_id])
}

// 6. Rewards Catalog
model RewardItem {
  reward_id        Int      @id @default(autoincrement())
  item_name        String
  category         String   // 'canteen', 'voucher', 'merchandise'
  points_cost      Int
  stock_quantity   Int      @default(0)
  is_active        Boolean  @default(true)
  created_at       DateTime @default(now())

  redemptions      RewardRedemption[]
}

// 7. Redemptions
model RewardRedemption {
  redemption_id    Int      @id @default(autoincrement())
  student_id       Int
  reward_id        Int
  points_spent     Int
  status           RedemptionStatus @default(PENDING)
  redeemed_at      DateTime @default(now())
  completed_at     DateTime?

  student  studentinfo @relation(fields: [student_id], references: [student_id])
  reward   RewardItem @relation(fields: [reward_id], references: [reward_id])
}

// Enums
enum TransactionType {
  CREDIT
  DEBIT
}

enum EventStatus {
  UPCOMING
  ONGOING
  COMPLETED
  CANCELLED
}

enum RedemptionStatus {
  PENDING
  APPROVED
  COMPLETED
  CANCELLED
}
```

---

## Implementation Strategy

### Phase 1: Core Points System (Week 1-2)

1. Create points wallet for each student
2. Integrate with existing quiz system
3. Add daily login tracking
4. Connect to skills and achievements

### Phase 2: Event Management (Week 3-4)

1. Basic event creation interface
2. Student registration for events
3. Simple task assignment
4. Points distribution for participation

### Phase 3: Rewards & Redemption (Week 5-6)

1. Create rewards catalog
2. Build redemption interface
3. Add approval workflow
4. Integration with canteen/vendors

---

## API Endpoints

### Points Management

```typescript
// Get student's points balance
GET /api/points/balance/:studentId

// Get transaction history
GET /api/points/transactions/:studentId

// Award points (internal use)
POST /api/points/award
{
  "student_id": 123,
  "amount": 50,
  "source": "quiz",
  "reference_id": 456,
  "description": "Quiz completion bonus"
}
```

### Event Management

```typescript
// List all events
GET /api/events

// Create event (faculty/admin)
POST /api/events

// Join event
POST /api/events/:eventId/join

// Complete task
PUT /api/events/tasks/:taskId/complete
```

### Rewards

```typescript
// Get available rewards
GET /api/rewards

// Redeem reward
POST /api/rewards/redeem
{
  "student_id": 123,
  "reward_id": 789,
  "points": 100
}
```

---

## Integration Points with Existing System

### 1. Quiz Integration

```javascript
// In your existing quiz submission handler
async function submitQuiz(attemptId) {
  // ... existing quiz logic ...

  // Award points based on score
  const pointsEarned = Math.floor(score / 2); // 50% of score as points
  await awardPoints(studentId, pointsEarned, 'quiz', quizId);
}
```

### 2. Daily Login Tracking

```javascript
// In your login handler
async function handleStudentLogin(studentId) {
  // ... existing login logic ...

  // Check if already logged in today
  const hasLoggedToday = await checkDailyLogin(studentId);
  if (!hasLoggedToday) {
    await awardPoints(studentId, 5, 'login', null);
  }
}
```

### 3. Skills System

```javascript
// When adding new skill
async function addStudentSkill(studentId, skillId) {
  // ... existing skill logic ...

  await awardPoints(studentId, 20, 'skill', skillId);
}
```

### 4. Achievements

```javascript
// When achievement is verified
async function verifyAchievement(achievementId) {
  // ... existing achievement logic ...

  await awardPoints(studentId, 30, 'achievement', achievementId);
}
```

---

## Simplified Points Distribution

### Academic Activities

| Activity       | Points | Frequency    |
| -------------- | ------ | ------------ |
| Quiz (80-100%) | 40-50  | Per quiz     |
| Quiz (60-79%)  | 25-35  | Per quiz     |
| Quiz (40-59%)  | 10-20  | Per quiz     |
| Daily Login    | 5      | Once daily   |
| Weekly Streak  | 20     | Weekly bonus |

### Profile Building

| Activity           | Points | Frequency       |
| ------------------ | ------ | --------------- |
| Add Skill          | 20     | Per skill       |
| Upload Achievement | 30     | Per achievement |
| Profile Completion | 50     | One-time        |

### Event Participation

| Role            | Points  | Per Event |
| --------------- | ------- | --------- |
| Event Organizer | 150-200 | Per event |
| Volunteer       | 50-100  | Per event |
| Participant     | 20-30   | Per event |
| Task Completion | 10-50   | Per task  |

---

## Benefits Over Complex System

1. **Easier Implementation**: Works with your existing tables
2. **Lower Maintenance**: Fewer moving parts
3. **Clear Value Proposition**: Students understand earning/spending
4. **Gradual Rollout**: Can implement in phases
5. **Minimal Training**: Simple enough for immediate adoption

---

## Quick Start Implementation

### Step 1: Database Migration

```sql
-- Run the Prisma migration to add new tables
npx prisma migrate dev --name add_rewards_system
```

### Step 2: Initialize Points Wallets

```javascript
// Create wallets for existing students
async function initializeWallets() {
  const students = await prisma.studentinfo.findMany();

  for (const student of students) {
    await prisma.pointsWallet.create({
      data: {
        student_id: student.student_id,
        balance: 0,
      },
    });
  }
}
```

### Step 3: Add Points Service

```javascript
class PointsService {
  async awardPoints(studentId, amount, source, referenceId, description) {
    const wallet = await prisma.pointsWallet.findUnique({
      where: { student_id: studentId },
    });

    await prisma.pointTransaction.create({
      data: {
        wallet_id: wallet.wallet_id,
        amount,
        type: 'CREDIT',
        source,
        reference_id: referenceId,
        description,
      },
    });

    await prisma.pointsWallet.update({
      where: { wallet_id: wallet.wallet_id },
      data: {
        balance: { increment: amount },
        total_earned: { increment: amount },
      },
    });
  }

  async redeemPoints(studentId, amount, rewardId) {
    // Deduct points and create redemption record
  }
}
```

---

## Monitoring & Analytics

### Key Metrics to Track

- Daily active users earning points
- Average points per student
- Most popular redemption items
- Event participation rates
- Quiz completion rates

### Simple Dashboard Queries

```sql
-- Top point earners
SELECT s.student_full_name, pw.balance
FROM PointsWallet pw
JOIN studentinfo s ON pw.student_id = s.student_id
ORDER BY pw.balance DESC
LIMIT 10;

-- Points distribution by source
SELECT source, SUM(amount) as total_points
FROM PointTransaction
WHERE type = 'CREDIT'
GROUP BY source;
```

---

## Future Enhancements (Optional)

Once the basic system is running:

1. **Leaderboards**: Weekly/monthly rankings
2. **Badges**: Visual achievements for milestones
3. **Team Challenges**: Group-based competitions
4. **Merchant Integration**: Direct vendor partnerships
5. **Parent Visibility**: Points summary for parents

---

## Support & Maintenance

### Common Issues & Solutions

1. **Points Not Credited**
   - Check transaction logs
   - Verify source system integration
   - Ensure wallet exists for student

2. **Redemption Failures**
   - Verify sufficient balance
   - Check reward availability
   - Review approval workflow

3. **Event Points Distribution**
   - Confirm task completion
   - Verify participant registration
   - Check event status

---

## Conclusion

This simplified system provides 80% of the value with 20% of the complexity. It integrates seamlessly with your existing features while providing a clear path for future enhancements. Start with Phase 1, gather feedback, and expand based on actual usage patterns.
