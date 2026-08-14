export const buildPasswordChangePayload = ({ currentPassword, newPassword }) => ({
  currentPassword,
  newPassword,
});

export const isPasswordChangeConfirmed = (response) =>
  response?.data?.data?.passwordChanged === true ||
  response?.data?.passwordChanged === true;

export const getPasswordChangeErrorMessage = (error) =>
  error?.response?.data?.message ||
  error?.response?.data?.error?.message ||
  error?.message ||
  "Password could not be changed. Please try again.";
