/* eslint-disable react/prop-types */
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { LockKeyhole } from "lucide-react";
import { joinRequirementNames } from "../utils/academicSetup.utils";

const AcademicSetupGate = ({ missing, action }) => (
  <Alert className="bg-muted/30">
    <LockKeyhole className="h-4 w-4" />
    <AlertTitle>Complete the earlier setup first</AlertTitle>
    <AlertDescription>
      Add {joinRequirementNames(missing)} before you can {action}.
    </AlertDescription>
  </Alert>
);

export default AcademicSetupGate;
