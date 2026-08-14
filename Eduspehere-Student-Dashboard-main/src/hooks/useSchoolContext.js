import { SchoolContextValue } from "@/contexts/school-context-value";
import { useContext } from "react";

export const useSchoolContext = () => {
  const value = useContext(SchoolContextValue);
  if (!value) {
    throw new Error("useSchoolContext must be used inside SchoolContextProvider");
  }
  return value;
};
