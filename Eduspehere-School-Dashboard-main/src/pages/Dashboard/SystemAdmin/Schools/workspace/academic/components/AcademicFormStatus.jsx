/* eslint-disable react/prop-types */
import { getApiErrorMessage } from "../../../utils/school.utils";

const AcademicFormStatus = ({ mutation, successMessage }) => (
  <div aria-live="polite">
    {mutation.isError ? (
      <p className="text-sm font-medium text-destructive" role="alert">
        {getApiErrorMessage(mutation.error)}
      </p>
    ) : null}
    {mutation.isSuccess ? (
      <p className="text-sm font-medium text-emerald-700" role="status">
        {successMessage}
      </p>
    ) : null}
  </div>
);

export default AcademicFormStatus;
