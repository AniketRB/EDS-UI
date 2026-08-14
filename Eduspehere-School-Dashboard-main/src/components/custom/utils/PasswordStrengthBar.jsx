/* eslint-disable react/prop-types */
import {
    HoverCard,
    HoverCardContent,
    HoverCardTrigger,
  } from "@/components/ui/hover-card";
  import { Info } from "lucide-react";

  const PASSWORD_STRENGTH_REQUIREMENTS = [
    "Length between 8-16 characters (Ex: Pass@123)",
    "Contains lowercase letters (a-z)",
    "Contains uppercase letters (A-Z)",
    "Contains at least 1 digit (0-9)",
    "Contains at least 1 special character (!@#$%)",
  ];

  const PasswordStrengthGuide = () => {
    return (
      <HoverCard>
        <HoverCardTrigger>
          <Info className="w-4 h-4" />
        </HoverCardTrigger>
        <HoverCardContent className="w-full">
          <ul className="list-disc list-inside flex flex-col gap-2 flex-wrap">
            {PASSWORD_STRENGTH_REQUIREMENTS.map((requirement) => (
              <li className="text-sm" key={requirement}>
                {requirement}
              </li>
            ))}
          </ul>
        </HoverCardContent>
      </HoverCard>
    );
  };

  export default function PasswordStrengthBar({ password = "" }) {
    const requirements = [
      {
        name: "Length between 8-16 characters",
        test: (pwd) => pwd.length >= 8 && pwd.length <= 16,
      },
      {
        name: "Contains lowercase letters",
        test: (pwd) => /[a-z]/.test(pwd),
      },
      {
        name: "Contains uppercase letters",
        test: (pwd) => /[A-Z]/.test(pwd),
      },
      {
        name: "Contains at least 1 digit",
        test: (pwd) => /\d/.test(pwd),
      },
      {
        name: "Contains at least 1 special character",
        test: (pwd) => /[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]/.test(pwd),
      },
    ];

    const getStrengthLevel = () => {
      const passedCount = requirements.filter((req) => req.test(password)).length;

      if (passedCount === 0) return "Very Weak";
      if (passedCount <= 2) return "Weak";
      if (passedCount <= 4) return "Moderate";
      return "Strong";
    };

    const getStrengthColor = () => {
      const level = getStrengthLevel();
      switch (level) {
        case "Very Weak":
          return "bg-red-500";
        case "Weak":
          return "bg-orange-500";
        case "Moderate":
          return "bg-yellow-500";
        case "Strong":
          return "bg-green-500";
        default:
          return "bg-gray-300";
      }
    };

    const strengthPercentage =
      (requirements.filter((req) => req.test(password)).length /
        requirements.length) *
      100;

    return (
      <div className="w-full py-2">
        <div className="flex justify-between mb-1 gap-2">
          <span className="text-sm font-medium">{getStrengthLevel()} </span>
          <PasswordStrengthGuide />
        </div>
        <div className="w-full bg-gray-200 rounded-full h-1">
          <div
            className={`h-1 rounded-full ${getStrengthColor()}`}
            style={{ width: `${strengthPercentage}%` }}
          ></div>
        </div>
      </div>
    );
  }
