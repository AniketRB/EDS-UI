import { Home, ArrowLeft } from "lucide-react";
import { routes } from "@/utils/app.constants";
import { Link } from "react-router-dom";
import PropTypes from "prop-types";

const NotFoundPage = ({
  show404 = true,
  title = "Page Not Found",
  message = "The page you're looking for doesn't exist or has been moved. Check the URL or try one of these",
}) => {
  return (
    <div className="h-[90vh] bg-gradient-to-b from-gray-50 to-white flex items-center justify-center p-4">
      <div className="max-w-2xl w-full text-center space-y-8">
        <div className="space-y-4">
          {show404 && (
            <h1 className="text-8xl font-bold bg-gradient-to-r from-blue-600 to-blue-400 bg-clip-text text-transparent">
              404
            </h1>
          )}
          <h2 className="text-2xl font-semibold text-gray-900">{title}</h2>
          <p className="text-gray-600 max-w-md mx-auto">{message}</p>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <button
            onClick={() => window.history.back()}
            className="flex items-center justify-center gap-2 p-4 rounded-xl bg-white border border-gray-200 hover:border-blue-200 hover:shadow-lg transition-all duration-300"
          >
            <ArrowLeft className="h-5 w-5 text-blue-600" />
            <span>Go Back</span>
          </button>

          <Link
            to={routes.CORE.path}
            className="flex items-center justify-center gap-2 p-4 rounded-xl bg-blue-600 text-white hover:bg-blue-700 transition-colors"
          >
            <Home className="h-5 w-5" />
            <span>Public home</span>
          </Link>
        </div>
      </div>
    </div>
  );
};

NotFoundPage.propTypes = {
  show404: PropTypes.bool,
  title: PropTypes.string,
  message: PropTypes.string,
};

export default NotFoundPage;
