/* eslint-disable react/prop-types */
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Search, X } from "lucide-react";
import { useState } from "react";
import TenantErrorState from "../../components/TenantErrorState";
import { useTenantSentNotices } from "../hooks/useTenantNotifications";
import { normalizeTenantNotificationPagination } from "../utils/tenantNotifications.utils";
import TenantNotificationsPagination from "./TenantNotificationsPagination";
import TenantNotificationsSkeleton from "./TenantNotificationsSkeleton";
import TenantSentNoticeList from "./TenantSentNoticeList";

const DEFAULT_FILTERS = { page: 1, limit: 20, urgent: "ALL", search: "" };

const TenantSentNoticesPanel = ({ access, active, cacheScope }) => {
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [draft, setDraft] = useState({ urgent: "ALL", search: "" });
  const query = useTenantSentNotices(
    filters,
    access.canView && active,
    cacheScope,
  );
  const notices = Array.isArray(query.data?.items) ? query.data.items : [];
  const pagination = normalizeTenantNotificationPagination(
    query.data?.pagination,
    filters,
  );
  const hasFilters = Boolean(filters.search) || filters.urgent !== "ALL";
  const clearFilters = () => {
    const empty = { urgent: "ALL", search: "" };
    setDraft(empty);
    setFilters(DEFAULT_FILTERS);
  };

  return (
    <Card>
      <CardHeader className="space-y-4">
        <div>
          <CardTitle>{access.label}</CardTitle>
          <CardDescription>
            {pagination.total} {pagination.total === 1 ? "notice" : "notices"}
          </CardDescription>
        </div>
        <form
          className="grid gap-2 sm:grid-cols-[minmax(220px,1fr)_200px_auto_auto]"
          onSubmit={(event) => {
            event.preventDefault();
            setFilters((current) => ({ ...current, ...draft, page: 1 }));
          }}
        >
          <Input
            value={draft.search}
            onChange={(event) =>
              setDraft((current) => ({
                ...current,
                search: event.target.value,
              }))
            }
            placeholder={
              access.scope === "SCHOOL"
                ? "Search subject, message, or teacher"
                : "Search subject or message"
            }
            aria-label="Search sent notices"
            maxLength={120}
          />
          <Select
            value={draft.urgent}
            onValueChange={(urgent) =>
              setDraft((current) => ({ ...current, urgent }))
            }
          >
            <SelectTrigger aria-label="Filter sent notices by urgency">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All urgency</SelectItem>
              <SelectItem value="true">Urgent only</SelectItem>
              <SelectItem value="false">Not urgent</SelectItem>
            </SelectContent>
          </Select>
          <Button type="submit" variant="outline" className="gap-2">
            <Search className="h-4 w-4" />
            Apply
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Clear sent notice filters"
            disabled={!hasFilters && !draft.search && draft.urgent === "ALL"}
            onClick={clearFilters}
          >
            <X className="h-4 w-4" />
          </Button>
        </form>
      </CardHeader>
      <CardContent className="space-y-4">
        {query.isLoading ? <TenantNotificationsSkeleton /> : null}
        {query.isError ? (
          <TenantErrorState
            error={query.error}
            onRetry={query.refetch}
            title="Sent notices could not be loaded"
          />
        ) : null}
        {!query.isLoading && !query.isError ? (
          <>
            <TenantSentNoticeList
              notices={notices}
              hasFilters={hasFilters}
              showAuthor={access.scope === "SCHOOL"}
            />
            <TenantNotificationsPagination
              pagination={pagination}
              onPageChange={(page) =>
                setFilters((current) => ({ ...current, page }))
              }
              disabled={query.isFetching}
            />
          </>
        ) : null}
      </CardContent>
    </Card>
  );
};

export default TenantSentNoticesPanel;
