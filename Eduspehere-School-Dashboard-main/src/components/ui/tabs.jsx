import * as React from "react";
import * as TabsPrimitive from "@radix-ui/react-tabs";

import { cn } from "@/lib/utils";

const Tabs = TabsPrimitive.Root;

const TabsList = React.forwardRef(({ className, ...props }, ref) => (
  <TabsPrimitive.List
    ref={ref}
    className={cn(
      "inline-flex h-9 items-center justify-center rounded-lg bg-muted p-1 text-muted-foreground",
      className,
    )}
    {...props}
  />
));
TabsList.displayName = TabsPrimitive.List.displayName;

const TabsTrigger = React.forwardRef(({ className, ...props }, ref) => (
  <TabsPrimitive.Trigger
    ref={ref}
    className={cn(
      "inline-flex items-center justify-center whitespace-nowrap rounded-md px-3 py-1 text-sm font-medium ring-offset-background transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 data-[state=active]:bg-background data-[state=active]:text-foreground data-[state=active]:shadow",
      className,
    )}
    {...props}
  />
));
TabsTrigger.displayName = TabsPrimitive.Trigger.displayName;

const TabsContent = React.forwardRef(({ className, ...props }, ref) => (
  <TabsPrimitive.Content
    ref={ref}
    className={cn(
      "mt-2 min-w-0 max-w-full ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
      className,
    )}
    {...props}
  />
));
TabsContent.displayName = TabsPrimitive.Content.displayName;

const WorkspaceTabsList = React.forwardRef(({ className, ...props }, ref) => (
  <TabsList
    ref={ref}
    className={cn(
      "h-auto w-full max-w-full justify-start gap-0 overflow-x-auto overscroll-x-contain rounded-xl bg-muted p-1",
      className,
    )}
    {...props}
  />
));
WorkspaceTabsList.displayName = "WorkspaceTabsList";

const WorkspaceTabsTrigger = React.forwardRef(
  ({ className, icon, children, ...props }, ref) => (
    <TabsTrigger
      ref={ref}
      className={cn(
        "min-w-28 flex-1 gap-2 px-3 py-2 data-[state=active]:shadow-sm sm:min-w-32 sm:px-4 [&_svg]:size-4 [&_svg]:shrink-0",
        className,
      )}
      {...props}
    >
      {icon ? (
        <span aria-hidden="true" className="inline-flex shrink-0">
          {icon}
        </span>
      ) : null}
      {children}
    </TabsTrigger>
  ),
);
WorkspaceTabsTrigger.displayName = "WorkspaceTabsTrigger";

export {
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
  WorkspaceTabsList,
  WorkspaceTabsTrigger,
};
