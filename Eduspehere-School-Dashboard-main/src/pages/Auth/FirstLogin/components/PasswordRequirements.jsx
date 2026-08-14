import { Check } from "lucide-react";

const requirements = [
  "15 to 256 characters",
  "Use a long phrase you can remember",
  "Spaces and punctuation are allowed",
  "Do not reuse a password from another account",
];

const PasswordRequirements = () => (
  <div className="rounded-lg bg-muted/40 p-4" aria-labelledby="password-rules-heading">
    <p id="password-rules-heading" className="text-sm font-medium">
      Choose a secure password
    </p>
    <ul className="mt-2 grid gap-2 text-sm text-muted-foreground sm:grid-cols-2">
      {requirements.map((requirement) => (
        <li key={requirement} className="flex items-start gap-2">
          <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
          <span>{requirement}</span>
        </li>
      ))}
    </ul>
  </div>
);

export default PasswordRequirements;
