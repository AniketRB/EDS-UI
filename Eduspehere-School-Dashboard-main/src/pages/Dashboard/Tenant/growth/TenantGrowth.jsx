import { routes } from "@/utils/app.constants";
import { Navigate, useOutletContext, useParams } from "react-router-dom";
import AdminGrowthHub from "./components/AdminGrowthHub";
import TeacherGrowthStudentDetail from "./components/TeacherGrowthStudentDetail";
import TeacherGrowthWorkspace from "./components/TeacherGrowthWorkspace";
import {
  isTenantAdminGrowth,
  isTenantTeacherGrowth,
} from "./utils/tenantGrowth.utils";

const TenantGrowth = () => {
  const { studentId } = useParams();
  const { tenantContext, viewingAsReadOnly } = useOutletContext();
  const teacher = isTenantTeacherGrowth(tenantContext);
  const admin = isTenantAdminGrowth(tenantContext);
  const enabled = tenantContext?.features?.some(
    (feature) => feature.key === "growth.enabled" && feature.enabled === true,
  );

  if (!enabled || (!teacher && !admin))
    return <Navigate to={routes.CORE.FORBIDDEN} replace />;
  if (studentId && !teacher)
    return <Navigate to={routes.CORE.FORBIDDEN} replace />;
  if (studentId) {
    return (
      <TeacherGrowthStudentDetail
        studentId={studentId}
        viewingAsReadOnly={viewingAsReadOnly}
      />
    );
  }
  if (teacher) {
    return <TeacherGrowthWorkspace schoolName={tenantContext.school.name} />;
  }
  return <AdminGrowthHub tenantContext={tenantContext} />;
};

export default TenantGrowth;
