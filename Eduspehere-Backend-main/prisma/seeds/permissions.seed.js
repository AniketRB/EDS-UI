import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

// ─── Permission definitions ───────────────────────────────────────────────────
// Kept intentionally lean: one permission = one meaningful access boundary.
// All slugs end up in the JWT payload, so every addition has a size cost.

const PERMISSIONS = [
  // Dashboard
  {
    slug: 'access_dashboard',
    name: 'Access Dashboard',
    description: 'Access the main dashboard, home page, and overview stats.',
  },

  // Students
  {
    slug: 'view_students',
    name: 'View Students',
    description: 'View student list, search, and read-only profile access.',
  },
  {
    slug: 'manage_students',
    name: 'Manage Students',
    description: 'Edit student profiles, bulk updates, and delete students.',
  },
  {
    slug: 'verify_students',
    name: 'Verify Students',
    description: 'Approve or reject unverified student registrations.',
  },
  {
    slug: 'manage_alumni',
    name: 'Manage Alumni',
    description: 'Mark or unmark students as alumni.',
  },

  // Quiz
  {
    slug: 'view_quizzes',
    name: 'View Quizzes',
    description: 'View the quiz list and quiz rooms in read-only mode.',
  },
  {
    slug: 'manage_quizzes',
    name: 'Manage Quizzes',
    description: 'Create, edit, and delete quizzes and their questions.',
  },
  {
    slug: 'conduct_quizzes',
    name: 'Conduct Quizzes',
    description: 'Publish, schedule, and auto-mark quiz attempts.',
  },
  {
    slug: 'view_quiz_reports',
    name: 'View Quiz Reports',
    description: 'Access attempt summaries, score distributions, and quiz analytics.',
  },

  // Surveys
  {
    slug: 'manage_surveys',
    name: 'Manage Surveys',
    description: 'Create, edit, publish, and delete surveys.',
  },
  {
    slug: 'view_survey_responses',
    name: 'View Survey Responses',
    description: 'Read survey responses and view response analytics.',
  },

  // Notifications
  {
    slug: 'send_notifications',
    name: 'Send Notifications',
    description: 'Create and send broadcast or targeted notifications.',
  },
  {
    slug: 'manage_acknowledgements',
    name: 'Manage Acknowledgements',
    description: 'Create acknowledgement-type notifications that require a student response.',
  },

  // Academics
  {
    slug: 'view_academics',
    name: 'View Academics',
    description: 'View subjects, course structures, and faculty-subject mappings.',
  },
  {
    slug: 'manage_academics',
    name: 'Manage Academics',
    description: 'Create and edit subjects and manage faculty-subject assignments.',
  },

  // Users
  {
    slug: 'view_users',
    name: 'View Users',
    description: 'View system user list and individual user profiles.',
  },
  {
    slug: 'manage_users',
    name: 'Manage Users',
    description: 'Create, edit, and delete system users.',
  },

  // RBAC
  {
    slug: 'manage_rbac',
    name: 'Manage RBAC',
    description: 'Configure role-level permissions and set per-user permission overrides.',
  },
  {
    slug: 'manage_permissions',
    name: 'Manage Permissions',
    description: 'Create and edit permission definitions (slugs, names, descriptions).',
  },

  // Master data
  {
    slug: 'manage_master_data',
    name: 'Manage Master Data',
    description:
      'Manage lookup tables — skills, courses, branches, cities, qualifications, achievement categories.',
  },

  // Configuration
  {
    slug: 'manage_app_config',
    name: 'Manage App Config',
    description:
      'Manage system-level application settings (registration, growth-meter threshold, deletion flags, etc.).',
  },

  // Campus Wall
  {
    slug: 'feature_thoughts',
    name: 'Feature Thoughts',
    description: 'Mark or unmark student thoughts as featured so they appear on the Campus Wall.',
  },
  {
    slug: 'view_campus_wall',
    name: 'View Campus Wall',
    description:
      'Access the admin Campus Wall page — browse public portfolios and view growth leaderboards (campus-wide and class-filtered).',
  },
];

// ─── Role defaults ────────────────────────────────────────────────────────────
// Keyed by usertypeinfo.user_type_name. These are the baseline grants per role.
// Individual users can be overridden via userpermissionoverrideinfo.

const ROLE_DEFAULTS = {
  SuperAdmin: [
    'access_dashboard',
    'view_students',
    'manage_students',
    'verify_students',
    'manage_alumni',
    'view_quizzes',
    'manage_quizzes',
    'conduct_quizzes',
    'view_quiz_reports',
    'manage_surveys',
    'view_survey_responses',
    'send_notifications',
    'manage_acknowledgements',
    'view_academics',
    'manage_academics',
    'view_users',
    'manage_users',
    'manage_rbac',
    'manage_permissions',
    'manage_master_data',
    'manage_app_config',
    'feature_thoughts',
    'view_campus_wall',
  ],

  Admin: [
    'access_dashboard',
    'view_students',
    'manage_students',
    'verify_students',
    'manage_alumni',
    'view_quizzes',
    'manage_quizzes',
    'conduct_quizzes',
    'view_quiz_reports',
    'manage_surveys',
    'view_survey_responses',
    'send_notifications',
    'manage_acknowledgements',
    'view_academics',
    'manage_academics',
    'view_users',
    'manage_users',
    'manage_rbac',
    'manage_master_data',
    'feature_thoughts',
    'view_campus_wall',
    // no manage_permissions, no manage_app_config — SuperAdmin only
  ],

  Faculty: [
    'access_dashboard',
    'view_students',
    'view_quizzes',
    'manage_quizzes',
    'conduct_quizzes',
    'view_quiz_reports',
    'view_academics',
    'send_notifications',
    'manage_surveys',
    'view_survey_responses',
    'view_campus_wall',
  ],

  Admission: [
    'access_dashboard',
    'view_students',
    'verify_students',
    'manage_alumni',
    'view_users',
    'send_notifications',
  ],

  Accounts: ['access_dashboard', 'view_students'],

  Department: [
    'access_dashboard',
    'view_students',
    'view_academics',
    'manage_academics',
    'view_users',
    'send_notifications',
  ],

  Transport: ['access_dashboard'],
};

// ─── Seed logic ───────────────────────────────────────────────────────────────
// Additive-only. Re-running this seed will:
//   • upsert any permissions defined above by slug (refreshes name/description,
//     inserts missing rows; never deletes),
//   • add any missing (role, permission) mappings per ROLE_DEFAULTS,
//   • union the role defaults into each user's denormalised permissions[] cache
//     while respecting explicit revokes in userpermissionoverrideinfo.
// Nothing is deleted or downgraded. Existing per-user overrides, manual grants,
// and slugs no longer present in ROLE_DEFAULTS are left intact. To do a full
// reset, drop the rows manually.

export async function seedPermissions() {
  // 1. Upsert each permission by slug — additive, with name/description drift
  //    picked up by callers that read them (e.g. RBAC admin UI).
  console.log('\n📋 Upserting permissions...');
  for (const p of PERMISSIONS) {
    await prisma.permissionsinfo.upsert({
      where: { permission_slug: p.slug },
      create: {
        permission_name: p.name,
        permission_slug: p.slug,
        permission_description: p.description,
      },
      update: {
        permission_name: p.name,
        permission_description: p.description,
      },
    });
  }
  console.log(`   ✓ ${PERMISSIONS.length} permissions upserted`);

  // Build slug → id lookup
  const allPerms = await prisma.permissionsinfo.findMany({
    select: { permission_id: true, permission_slug: true },
  });
  const permIdBySlug = Object.fromEntries(
    allPerms.map((p) => [p.permission_slug, p.permission_id]),
  );

  // 2. Fetch all user types
  const userTypes = await prisma.usertypeinfo.findMany({
    select: { user_type_id: true, user_type_name: true },
  });

  if (userTypes.length === 0) {
    console.warn('   ⚠ No user types found — skipping role permission mapping.');
    console.warn('     Create user types first, then re-run this seed.');
    return;
  }

  // 3. Ensure each ROLE_DEFAULTS entry has its (user_type, permission) row.
  //    Existing rows are skipped via skipDuplicates. Slugs that have been
  //    removed from ROLE_DEFAULTS are NOT pruned — that's intentional.
  console.log('\n🔐 Ensuring role permission mappings exist...');
  let totalAdded = 0;

  for (const userType of userTypes) {
    const slugs = ROLE_DEFAULTS[userType.user_type_name];

    if (!slugs) {
      console.log(`   — ${userType.user_type_name}: no defaults defined, skipping`);
      continue;
    }

    const records = slugs
      .map((slug) => {
        const pid = permIdBySlug[slug];
        if (!pid) {
          console.warn(`   ⚠ Unknown slug "${slug}" in ROLE_DEFAULTS[${userType.user_type_name}]`);
          return null;
        }
        return { user_type_id: userType.user_type_id, permission_id: pid };
      })
      .filter(Boolean);

    const result = await prisma.rolepermissioninfo.createMany({
      data: records,
      skipDuplicates: true,
    });
    console.log(
      `   ✓ ${userType.user_type_name}: +${result.count} new (${records.length - result.count} already mapped)`,
    );
    totalAdded += result.count;
  }
  console.log(`   ✓ ${totalAdded} new role-permission mappings added`);

  // 4. Top up each user's denormalised permissions[] with any role-default
  //    slugs they're missing. Existing slugs (including ones added manually
  //    or via override) are preserved. Explicit revokes in
  //    userpermissionoverrideinfo block their slug from being re-added.
  console.log('\n🔄 Topping up user permission caches...');

  const users = await prisma.userrolesinfo.findMany({
    select: {
      user_role_id: true,
      user_type_id: true,
      permissions: true,
      userpermissionoverrideinfo: {
        select: {
          is_granted: true,
          permissionsinfo: { select: { permission_slug: true } },
        },
      },
    },
  });

  let toppedUp = 0;
  for (const user of users) {
    const userType = userTypes.find((ut) => ut.user_type_id === user.user_type_id);
    const roleSlugs = userType ? (ROLE_DEFAULTS[userType.user_type_name] ?? []) : [];

    const revokedSlugs = new Set(
      user.userpermissionoverrideinfo
        .filter((o) => !o.is_granted)
        .map((o) => o.permissionsinfo?.permission_slug)
        .filter(Boolean),
    );

    const current = new Set(user.permissions);
    const before = current.size;
    for (const slug of roleSlugs) {
      if (revokedSlugs.has(slug)) continue;
      current.add(slug);
    }

    if (current.size === before) continue;

    await prisma.userrolesinfo.update({
      where: { user_role_id: user.user_role_id },
      data: { permissions: [...current] },
    });
    toppedUp++;
  }
  console.log(`   ✓ ${toppedUp} of ${users.length} users topped up`);

  console.log('\n✅ Permission seed complete (additive).\n');
}
