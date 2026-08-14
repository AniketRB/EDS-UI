import { LoaderCircle } from "lucide-react";
import PropTypes from "prop-types";

const LoadingSpinner = ({ spinnerColor = "text-primary" }) => {
  return (
    <div className="flex justify-center items-start">
      <LoaderCircle className={`${spinnerColor} animate-spin`} />
    </div>
  );
};

LoadingSpinner.propTypes = {
  spinnerColor: PropTypes.string,
};

export default LoadingSpinner;
