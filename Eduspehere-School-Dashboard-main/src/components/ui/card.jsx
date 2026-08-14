import * as React from "react";

import { cn } from "@/lib/utils";
import { Link } from "react-router-dom";

const Card = React.forwardRef(({ className, href, ...props }, ref) =>
  href ? (
    <Link
      to={href}
      ref={ref}
      className={cn(
        "min-w-0 max-w-full rounded-2xl border border-border/70 bg-card text-card-foreground shadow-[0_16px_45px_-38px_rgba(49,32,62,0.55)]",
        className,
      )}
      {...props}
    />
  ) : (
    <div
      ref={ref}
      className={cn(
        "min-w-0 max-w-full rounded-2xl border border-border/70 bg-card text-card-foreground shadow-[0_16px_45px_-38px_rgba(49,32,62,0.55)]",
        className,
      )}
      {...props}
    />
  ),
);
Card.displayName = "Card";

const CardHeader = React.forwardRef(({ className, ...props }, ref) => (
  <div
    ref={ref}
    className={cn("flex min-w-0 flex-col space-y-1.5 p-4 sm:p-5", className)}
    {...props}
  />
));
CardHeader.displayName = "CardHeader";

const CardTitle = React.forwardRef(({ className, ...props }, ref) => (
  <div
    ref={ref}
    className={cn(
      "min-w-0 break-words font-semibold leading-tight tracking-tight",
      className,
    )}
    {...props}
  />
));
CardTitle.displayName = "CardTitle";

const CardDescription = React.forwardRef(({ className, ...props }, ref) => (
  <div
    ref={ref}
    className={cn("min-w-0 break-words text-sm text-muted-foreground", className)}
    {...props}
  />
));
CardDescription.displayName = "CardDescription";

const CardContent = React.forwardRef(({ className, ...props }, ref) => (
  <div ref={ref} className={cn("min-w-0 p-5 pt-0", className)} {...props} />
));
CardContent.displayName = "CardContent";

const CardFooter = React.forwardRef(({ className, ...props }, ref) => (
  <div
    ref={ref}
    className={cn("flex min-w-0 items-center p-5 pt-0", className)}
    {...props}
  />
));
CardFooter.displayName = "CardFooter";

export {
  Card,
  CardHeader,
  CardFooter,
  CardTitle,
  CardDescription,
  CardContent,
};
