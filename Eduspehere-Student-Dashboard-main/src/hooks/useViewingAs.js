import { ViewingAsContextValue } from "@/contexts/viewing-as-value";
import { useContext } from "react";

export const useViewingAs = () => {
  const value = useContext(ViewingAsContextValue);
  if (!value) {
    throw new Error("useViewingAs must be used within ViewingAsProvider");
  }
  return value;
};
