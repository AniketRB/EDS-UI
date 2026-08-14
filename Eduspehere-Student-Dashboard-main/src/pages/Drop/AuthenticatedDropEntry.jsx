import FeatureUnavailable from "@/components/common/FeatureUnavailable";
import ReadOnlyPreviewNotice from "@/components/common/ReadOnlyPreviewNotice";
import { useViewingAs } from "@/hooks/useViewingAs";
import { useSchoolContext } from "@/hooks/useSchoolContext";
import { routes } from "@/utils/nav.constant";
import { Navigate } from "react-router-dom";

const AuthenticatedDropEntry = () => {
  const { context, capability } = useSchoolContext();
  const { isReadOnly } = useViewingAs();
  const drop = capability("drop");

  if (!drop.available) {
    return <FeatureUnavailable capabilityKey="drop" title="The Drop" />;
  }

  if (isReadOnly) {
    return (
      <main className="p-4 sm:p-6">
        <ReadOnlyPreviewNotice
          title="Anonymous Drop submission is disabled"
          message="Support preview does not open the public anonymous submission form, so the administrator cannot create a Drop entry while viewing as this student."
        />
      </main>
    );
  }

  return (
    <Navigate
      to={routes.PUBLIC_DROP.getPath(context.school.slug)}
      replace
    />
  );
};

export default AuthenticatedDropEntry;
