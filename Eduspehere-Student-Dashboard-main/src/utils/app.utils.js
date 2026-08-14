export const getInitials = (name) => {
  if (typeof name !== "string") return "";

  return name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part[0]?.toUpperCase())
    .join("")
    .slice(0, 3);
};
