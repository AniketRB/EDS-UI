/* eslint-disable react/prop-types */
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { AlertCircle } from "lucide-react";
import { getAcademicRelationshipErrorMessage } from "../utils/academicRelationships.utils";

const RelationshipMutationStatus = ({ mutation }) =>
  mutation.isError ? (
    <Alert variant="destructive">
      <AlertCircle className="h-4 w-4" />
      <AlertTitle>Relationship was not saved</AlertTitle>
      <AlertDescription>
        {getAcademicRelationshipErrorMessage(mutation.error)}
      </AlertDescription>
    </Alert>
  ) : null;

export default RelationshipMutationStatus;
