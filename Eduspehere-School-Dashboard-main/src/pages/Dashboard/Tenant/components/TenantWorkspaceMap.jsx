/* eslint-disable react/prop-types */
import { Button } from "@/components/ui/button";
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { ArrowUpRight, Grid2X2 } from "lucide-react";
import { Link } from "react-router-dom";

export default function TenantWorkspaceMap({ navigation }) {
  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button variant="outline" size="sm" className="gap-2 rounded-full bg-background/80"><Grid2X2 className="size-4" /> <span className="hidden sm:inline">Explore</span></Button>
      </SheetTrigger>
      <SheetContent className="w-full overflow-y-auto bg-[#fbf8f3] sm:max-w-xl">
        <SheetHeader className="pr-8">
          <SheetTitle className="text-2xl">Your school, connected</SheetTitle>
          <SheetDescription>Move by purpose. Only work available to your role appears here.</SheetDescription>
        </SheetHeader>
        <div className="mt-7 space-y-7">
          {navigation.groups.map((group) => (
            <section key={group.id}>
              <div className="mb-3 flex items-end justify-between gap-3">
                <div><h2 className="font-semibold">{group.label}</h2><p className="text-xs text-muted-foreground">{group.description}</p></div>
                <span className={`tenant-map-dot tenant-map-dot--${group.tone}`} />
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                {group.items.map((entry) => {
                  const Icon = entry.icon;
                  return (
                    <SheetClose asChild key={entry.path}>
                      <Link to={entry.path} className="group rounded-2xl border border-black/5 bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
                        <span className="flex items-center justify-between"><Icon className="size-5 text-primary" /><ArrowUpRight className="size-4 text-muted-foreground transition group-hover:text-foreground" /></span>
                        <span className="mt-3 block text-sm font-semibold">{entry.label}</span>
                        <span className="mt-1 block text-xs leading-5 text-muted-foreground">{entry.description}</span>
                      </Link>
                    </SheetClose>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      </SheetContent>
    </Sheet>
  );
}
