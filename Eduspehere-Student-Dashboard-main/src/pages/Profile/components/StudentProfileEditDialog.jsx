import { Button } from "@/components/ui/button";
import { Pencil } from "lucide-react";
import PropTypes from "prop-types";
import { Link } from "react-router-dom";

const StudentProfileEditDialog = ({ disabled }) => {
  return (
      <Button
        asChild
        size="sm"
        variant="outline"
        disabled={disabled}
      >
        <Link to="/dashboard/profile/setup"><Pencil className="size-4" aria-hidden="true" /> Edit profile</Link>
      </Button>
  );
};

StudentProfileEditDialog.propTypes = {
  disabled: PropTypes.bool,
};

export default StudentProfileEditDialog;
