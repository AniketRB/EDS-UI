import { routes } from "@/utils/app.constants";
import { PERMISSIONS } from "@/utils/permissions.constants";
import {
  Activity,
  Award,
  BarChart3,
  Bell,
  BookOpenCheck,
  Building2,
  CalendarClock,
  ClipboardCheck,
  ClipboardList,
  ContactRound,
  Eye,
  Images,
  Inbox,
  LayoutDashboard,
  LibraryBig,
  Megaphone,
  MessageCircleHeart,
  ScrollText,
  Settings2,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trophy,
  UsersRound,
} from "lucide-react";
import { useLocation } from "react-router-dom";
import {
  canEnterTenantAchievements,
  getTenantAchievementClassTeacherClasses,
  hasTenantAchievementAuthority,
} from "../achievements/utils/tenantAchievements.utils";
import { canManageTenantDrop } from "../drop/utils/tenantDrop.utils";
import { canAccessTenantEcho } from "../echo/utils/tenantEcho.utils";
import { hasTenantHonourBoardAuthority } from "../honour-board/utils/tenantHonourBoard.utils";
import { canAccessTenantQuizzes } from "../quizzes/utils/tenantQuizzes.utils";
import {
  canEnterTenantSpark,
  getTenantSparkMappedClasses,
  hasTenantSparkAuthority,
} from "../spark/utils/tenantSpark.utils";
import { useTenantTeachingContext } from "../teacher/hooks/useTenantTeachingContext";
import {
  hasAnyTenantPermission,
  hasTenantPermission,
} from "../utils/tenantContext.utils";
import { getCurrentTenantNavigationEntry } from "../utils/tenantNavigation.utils";
import { getTenantInvitationKinds } from "../users/utils/tenantUsers.utils";
import { canManageTenantViewingAs } from "../viewing-as/utils/tenantViewingAs.utils";
import {
  canEnterTenantWall,
  getTenantWallMappedClasses,
  hasTenantWallAuthority,
} from "../wall/utils/tenantWall.utils";
import {
  getTenantWorkUpdateMode,
  tenantWorkUpdateModes,
} from "../work-updates/utils/tenantWorkUpdates.utils";

const item = (label, description, path, icon, relatedPaths = []) => ({
  label,
  description,
  path,
  icon,
  relatedPaths,
});
const compact = (values) => values.filter(Boolean);

export const useTenantNavigation = (context) => {
  const location = useLocation();
  const { user } = context;
  const canManageUsers =
    hasTenantPermission(context, PERMISSIONS.MANAGE_TENANT_USERS) &&
    getTenantInvitationKinds(user.kind).length > 0;
  const canViewProfile = hasAnyTenantPermission(context, [
    PERMISSIONS.VIEW_TENANT_SCHOOL_PROFILE,
    PERMISSIONS.MANAGE_TENANT_SCHOOL_PROFILE,
  ]);
  const canViewAcademics = hasTenantPermission(
    context,
    PERMISSIONS.VIEW_TENANT_ACADEMICS,
  );
  const canViewPeople =
    ["PRINCIPAL", "SCHOOL_ADMIN", "TEACHER"].includes(user.kind) &&
    hasAnyTenantPermission(context, [
      PERMISSIONS.VIEW_TENANT_ACADEMICS,
      PERMISSIONS.VIEW_ASSIGNED_GROWTH,
    ]);
  const canViewConfiguration = hasTenantPermission(
    context,
    PERMISSIONS.VIEW_TENANT_CONFIGURATION,
  );
  const canViewRbac = hasTenantPermission(
    context,
    PERMISSIONS.VIEW_TENANT_RBAC,
  );
  const growthEnabled = context?.features?.some(
    (feature) => feature.key === "growth.enabled" && feature.enabled === true,
  );
  const canViewGrowth =
    (growthEnabled &&
      user.kind === "TEACHER" &&
      hasTenantPermission(context, PERMISSIONS.VIEW_ASSIGNED_GROWTH)) ||
    (growthEnabled &&
      ["PRINCIPAL", "SCHOOL_ADMIN"].includes(user.kind) &&
      canViewAcademics);
  const canViewStaffActivity =
    ["PRINCIPAL", "SCHOOL_ADMIN"].includes(user.kind) && canViewAcademics;
  const canViewAnomalies =
    growthEnabled &&
    user.kind === "PRINCIPAL" &&
    hasTenantPermission(context, PERMISSIONS.MANAGE_TENANT_GROWTH);
  const canManageResources =
    user.kind === "TEACHER" &&
    hasTenantPermission(context, PERMISSIONS.MANAGE_TENANT_RESOURCES);
  const canManagePlanner =
    user.kind === "TEACHER" &&
    hasTenantPermission(context, PERMISSIONS.MANAGE_TENANT_PLANNER);
  const canViewNotifications = hasTenantPermission(
    context,
    PERMISSIONS.VIEW_TENANT_NOTIFICATIONS,
  );
  const canManageAnnouncements = hasTenantPermission(
    context,
    PERMISSIONS.MANAGE_TENANT_ANNOUNCEMENTS,
  );
  const canViewAudit = hasAnyTenantPermission(context, [
    PERMISSIONS.VIEW_TENANT_AUDIT_SCHOOL,
    PERMISSIONS.VIEW_TENANT_AUDIT_OWN,
  ]);
  const hasAchievementAuthority = hasTenantAchievementAuthority(context);
  const hasSparkAuthority = hasTenantSparkAuthority(context);
  const hasWallAuthority = hasTenantWallAuthority(context);
  const teachingQuery = useTenantTeachingContext(
    user.kind === "TEACHER" &&
      (hasAchievementAuthority || hasSparkAuthority || hasWallAuthority),
  );
  const teachingClasses = teachingQuery.data?.classes ?? [];
  const canViewAchievements = canEnterTenantAchievements(
    context,
    getTenantAchievementClassTeacherClasses(teachingClasses),
    teachingQuery.isSuccess,
  );
  const canViewSpark = canEnterTenantSpark(
    context,
    getTenantSparkMappedClasses(teachingClasses),
    teachingQuery.isSuccess,
  );
  const canViewWall = canEnterTenantWall(
    context,
    getTenantWallMappedClasses(teachingClasses),
    teachingQuery.isSuccess,
  );

  const primary = [
    item(
      "Today",
      "What needs your attention now",
      routes.TENANT.routes.overview.path,
      LayoutDashboard,
    ),
    item(
      "My profile",
      "Your role, assignments, and activity",
      routes.TENANT.routes.staffProfile.path,
      ContactRound,
    ),
  ];
  const groups = [
    {
      id: "school",
      label: "People & school",
      description: "Roster, structure, and access",
      tone: "coral",
      items: compact([
        canViewPeople &&
          item(
            user.kind === "TEACHER" ? "My students" : "Students & faculty",
            user.kind === "TEACHER"
              ? "Students associated with your classes"
              : "School directory and complete profiles",
            routes.TENANT.routes.people.path,
            UsersRound,
            [
              routes.TENANT.routes.studentProfile.path,
              routes.TENANT.routes.studentProfileEdit.path,
              routes.TENANT.routes.facultyProfile.path,
            ],
          ),
        canManageUsers &&
          item(
            "Access & invitations",
            "Invite people and manage account access",
            routes.TENANT.routes.users.path,
            ShieldCheck,
          ),
        canViewAcademics &&
          item(
            "Academic structure",
            "Years, classes, mappings, and timetable",
            routes.TENANT.routes.academicSetup.path,
            BookOpenCheck,
          ),
        canViewRbac &&
          item(
            "Roles & access",
            "Permissions and responsibility",
            routes.TENANT.routes.rbac.path,
            ShieldCheck,
          ),
        canViewProfile &&
          item(
            "School profile",
            "Identity and public school details",
            routes.TENANT.routes.profile.path,
            Building2,
          ),
        canViewConfiguration &&
          item(
            "School settings",
            "Feature readiness and configuration",
            routes.TENANT.routes.configuration.path,
            Settings2,
          ),
      ]),
    },
    {
      id: "learning",
      label: "Teaching & learning",
      description: "Plan, teach, reflect, celebrate",
      tone: "saffron",
      items: compact([
        canManagePlanner &&
          item(
            "Planner",
            "Your teaching week",
            routes.TENANT.routes.planner.path,
            CalendarClock,
          ),
        canManageResources &&
          item(
            "Learning activities",
            "Assign and follow up",
            routes.TENANT.routes.resources.path,
            LibraryBig,
          ),
        canAccessTenantQuizzes(context) &&
          item(
            "Quizzes",
            "Assess and review",
            routes.TENANT.routes.quizzes.path,
            ClipboardList,
          ),
        canViewSpark &&
          item(
            "Spark",
            "Prompts and participation",
            routes.TENANT.routes.spark.path,
            Sparkles,
          ),
        canAccessTenantEcho(context) &&
          item(
            "Echo",
            "Reflection and moderation",
            routes.TENANT.routes.echo.path,
            MessageCircleHeart,
          ),
        canViewAchievements &&
          item(
            "Achievements",
            "Evidence and verification",
            routes.TENANT.routes.achievements.path,
            Award,
          ),
        canViewWall &&
          item(
            "Class & School Walls",
            "Share with classes and curate the school story",
            routes.TENANT.routes.wall.path,
            Images,
          ),
        hasTenantHonourBoardAuthority(context) &&
          item(
            "Honour Board",
            "Culture and recognition",
            routes.TENANT.routes.honourBoard.path,
            Trophy,
          ),
      ]),
    },
    {
      id: "insight",
      label: "Progress & insight",
      description: "See patterns, then act",
      tone: "mint",
      items: compact([
        canViewGrowth &&
          item(
            "Growth",
            "Class and student progress",
            routes.TENANT.routes.growth.path,
            BarChart3,
          ),
        canViewStaffActivity &&
          item(
            "Staff activity",
            "Participation and support signals",
            routes.TENANT.routes.staffActivity.path,
            Activity,
          ),
        canViewAnomalies &&
          item(
            "Anomaly review",
            "Govern unusual patterns",
            routes.TENANT.routes.anomalies.path,
            ShieldAlert,
          ),
      ]),
    },
    {
      id: "communication",
      label: "Communication",
      description: "Keep the school connected",
      tone: "lilac",
      items: compact([
        canViewNotifications &&
          item(
            "Inbox",
            "Your school notifications",
            routes.TENANT.routes.notifications.path,
            Bell,
          ),
        canManageAnnouncements &&
          item(
            "Announcements",
            "Publish school-wide updates",
            routes.TENANT.routes.announcements.path,
            Megaphone,
          ),
        getTenantWorkUpdateMode(context) !== tenantWorkUpdateModes.NONE &&
          item(
            "Work updates",
            "Private and shared staff notes",
            routes.TENANT.routes.workUpdates.path,
            ClipboardCheck,
          ),
        canManageTenantDrop(context) &&
          item(
            "The Drop",
            "Anonymous concerns and ideas",
            routes.TENANT.routes.drop.path,
            Inbox,
          ),
      ]),
    },
    {
      id: "trust",
      label: "Trust & governance",
      description: "Audit, support, and accountability",
      tone: "sky",
      items: compact([
        canViewAudit &&
          item(
            "Audit activity",
            "A permanent record of action",
            routes.TENANT.routes.audit.path,
            ScrollText,
          ),
        canManageTenantViewingAs(context) &&
          item(
            "Viewing As",
            "Read-only support preview",
            routes.TENANT.routes.viewingAs.path,
            Eye,
          ),
      ]),
    },
  ].filter((group) => group.items.length);
  const allItems = [...primary, ...groups.flatMap((group) => group.items)];
  const current = getCurrentTenantNavigationEntry(
    allItems,
    location.pathname,
    primary[0],
  );
  const activeGroup =
    groups.find((group) =>
      group.items.some((entry) => entry.path === current.path),
    )?.id ?? null;
  return { primary, groups, allItems, current, activeGroup };
};
