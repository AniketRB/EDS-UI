/* eslint-disable react/prop-types */
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Eye, EyeOff } from "lucide-react";
import { forwardRef, useState } from "react";

const PasswordField = forwardRef(
  ({ label, autoComplete, disabled, ...field }, ref) => {
    const [isVisible, setIsVisible] = useState(false);

    return (
      <div className="relative">
        <Input
          type={isVisible ? "text" : "password"}
          autoComplete={autoComplete}
          disabled={disabled}
          spellCheck="false"
          ref={ref}
          {...field}
        />
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="absolute right-0 top-0 h-9 w-9"
          onClick={() => setIsVisible((current) => !current)}
          disabled={disabled}
          aria-label={`${isVisible ? "Hide" : "Show"} ${label}`}
          aria-pressed={isVisible}
        >
          {isVisible ? (
            <EyeOff className="h-4 w-4" />
          ) : (
            <Eye className="h-4 w-4" />
          )}
        </Button>
      </div>
    );
  }
);

PasswordField.displayName = "PasswordField";

export default PasswordField;
