import { LoaderCircle } from "lucide-react";

/* eslint-disable react/prop-types */

const LoadingSpinner = ({ spinnerColor = "text-primary" }) => {
  return (
    <div className="flex justify-center items-start">
      <LoaderCircle className={`${spinnerColor} animate-spin`} />
    </div>
  );
};

export default LoadingSpinner;
