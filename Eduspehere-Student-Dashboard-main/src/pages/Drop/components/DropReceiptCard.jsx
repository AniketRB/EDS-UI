import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { CheckCircle2, Clock3, ShieldCheck } from "lucide-react";
import PropTypes from "prop-types";

const dateFormatter = new Intl.DateTimeFormat(undefined, {
  dateStyle: "medium",
  timeStyle: "short",
});

const statusDetails = {
  REVIEWING: { label: "Under review", icon: Clock3, variant: "secondary" },
  ADDRESSED: { label: "Addressed", icon: CheckCircle2, variant: "success" },
  ESCALATED: { label: "Escalated", icon: ShieldCheck, variant: "warning" },
  ARCHIVED: { label: "Archived", icon: ShieldCheck, variant: "outline" },
};

const formatDate = (value) =>
  value ? dateFormatter.format(new Date(value)) : "Not available";

const DropReceiptCard = ({ receipt, showIdentifier = false }) => {
  const status = statusDetails[receipt.status] || statusDetails.REVIEWING;
  const StatusIcon = status.icon;

  return (
    <Card>
      <CardContent className="p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-primary">
              {receipt.category.label}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              Submitted {formatDate(receipt.createdAt)}
            </p>
          </div>
          <Badge variant={status.variant}>
            <StatusIcon className="mr-1 size-3.5" aria-hidden="true" />
            {status.label}
          </Badge>
        </div>

        {receipt.addressedPublicNote ? (
          <div className="mt-4 rounded-lg border border-green-200 bg-green-50 p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-green-800">
              School accountability update
            </p>
            <p className="mt-2 whitespace-pre-line text-sm leading-6 text-green-950">
              {receipt.addressedPublicNote}
            </p>
            {receipt.addressedAt ? (
              <p className="mt-2 text-xs text-green-800">
                Addressed {formatDate(receipt.addressedAt)}
              </p>
            ) : null}
          </div>
        ) : (
          <p className="mt-4 text-sm leading-6 text-muted-foreground">
            No public accountability update has been posted for this receipt.
            The original anonymous message is never displayed here.
          </p>
        )}

        {showIdentifier ? (
          <p className="mt-4 break-all rounded bg-muted px-3 py-2 font-mono text-xs">
            Receipt ID: {receipt.id}
          </p>
        ) : null}
      </CardContent>
    </Card>
  );
};

DropReceiptCard.propTypes = {
  receipt: PropTypes.shape({
    addressedAt: PropTypes.string,
    addressedPublicNote: PropTypes.string,
    category: PropTypes.shape({
      label: PropTypes.string.isRequired,
      slug: PropTypes.string.isRequired,
    }).isRequired,
    createdAt: PropTypes.string.isRequired,
    id: PropTypes.string.isRequired,
    status: PropTypes.string.isRequired,
  }).isRequired,
  showIdentifier: PropTypes.bool,
};

export default DropReceiptCard;
