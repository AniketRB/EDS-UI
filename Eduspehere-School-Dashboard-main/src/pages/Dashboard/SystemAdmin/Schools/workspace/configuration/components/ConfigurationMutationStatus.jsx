/* eslint-disable react/prop-types */
import { getConfigurationErrorMessage } from "../utils/configuration.utils";

const ConfigurationMutationStatus = ({ mutation, successMessage }) => (
  <div aria-live="polite">
    {mutation.isError ? (
      <p className="text-sm font-medium text-destructive" role="alert">
        {getConfigurationErrorMessage(mutation.error)}
      </p>
    ) : null}
    {mutation.isSuccess ? (
      <p className="text-sm font-medium text-emerald-700" role="status">
        {successMessage}
      </p>
    ) : null}
  </div>
);

export default ConfigurationMutationStatus;
