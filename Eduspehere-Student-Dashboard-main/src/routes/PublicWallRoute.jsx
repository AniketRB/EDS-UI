import { lazy } from "react";
import { useParams } from "react-router-dom";

const PublicSchoolWallPage = lazy(
  () => import("@/pages/Wall/PublicSchoolWallPage"),
);

const PublicWallRoute = () => {
  const { schoolSlug = "" } = useParams();
  return <PublicSchoolWallPage key={schoolSlug} />;
};

export default PublicWallRoute;
