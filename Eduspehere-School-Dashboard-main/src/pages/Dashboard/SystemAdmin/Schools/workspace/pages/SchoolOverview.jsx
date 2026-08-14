/* eslint-disable react/prop-types */
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Mail, MapPin, Phone, School } from "lucide-react";
import { useLocation, useOutletContext } from "react-router-dom";
import DemoSchoolManagementCard from "../../demo/components/DemoSchoolManagementCard";
import SchoolSetupProgress from "../components/SchoolSetupProgress";

const Detail = ({ icon: Icon, label, value }) => (
  <div className="flex items-start gap-3 rounded-lg border p-3">
    <Icon className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
    <div className="min-w-0">
      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
        {label}
      </p>
      <p className="mt-1 break-words text-sm font-medium">{value || "Not added"}</p>
    </div>
  </div>
);

const SchoolOverview = () => {
  const { school, setupProgress } = useOutletContext();
  const location = useLocation();

  return (
    <div className="space-y-5">
      <DemoSchoolManagementCard
        school={school}
        initialResult={location.state?.demoProvisioning}
      />

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(360px,0.7fr)]">
        <Card>
          <CardHeader>
            <CardTitle>School overview</CardTitle>
            <CardDescription>
              Current tenant identity and contact information.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-2">
            <Detail
              icon={School}
              label="School type"
              value={[school.type, school.category].filter(Boolean).join(" · ")}
            />
            <Detail icon={School} label="Board" value={school.board} />
            <Detail icon={Mail} label="Contact email" value={school.contactEmail} />
            <Detail icon={Phone} label="Contact phone" value={school.contactPhone} />
            <div className="sm:col-span-2">
              <Detail
                icon={MapPin}
                label="Region and address"
                value={[school.region, school.address]
                  .filter((value) => typeof value === "string" && value)
                  .join(" · ")}
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Setup progress</CardTitle>
            <CardDescription>
              Continue configuring this school as each workspace area becomes available.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <SchoolSetupProgress setupProgress={setupProgress} />
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default SchoolOverview;
