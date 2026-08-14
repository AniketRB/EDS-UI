/* eslint-disable react/prop-types */
import { getDirectoryInitials } from "../utils/schoolDirectory.utils";

const DirectoryPerson = ({ person, subtitle }) => (
  <div className="flex min-w-48 items-center gap-3">
    <span className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-full border bg-primary/10 text-sm font-semibold text-primary">
      {person.avatarUrl ? (
        <img src={person.avatarUrl} alt="" className="size-full object-cover" />
      ) : (
        getDirectoryInitials(person.fullName)
      )}
    </span>
    <span className="min-w-0">
      <span className="block truncate font-medium">{person.fullName}</span>
      <span className="block truncate text-xs text-muted-foreground">
        {subtitle}
      </span>
    </span>
  </div>
);

export default DirectoryPerson;
