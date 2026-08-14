/* eslint-disable react/prop-types */
import {
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export const CanonicalUserField = ({
  form,
  name,
  label,
  users,
  manual,
  disabled,
}) => (
  <FormField
    control={form.control}
    name={name}
    render={({ field }) => (
      <FormItem>
        <FormLabel>{label}</FormLabel>
        {manual ? (
          <FormControl>
            <Input
              {...field}
              value={field.value ?? ""}
              disabled={disabled}
              placeholder="Canonical EduSphere user UUID"
            />
          </FormControl>
        ) : (
          <Select value={field.value} onValueChange={field.onChange} disabled={disabled}>
            <FormControl>
              <SelectTrigger>
                <SelectValue placeholder={`Select ${label.toLowerCase()}`} />
              </SelectTrigger>
            </FormControl>
            <SelectContent>
              {users.map((user) => (
                <SelectItem key={user.id} value={user.id}>
                  {user.fullName} · {user.email}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
        <FormDescription>
          {manual
            ? "User-directory access is unavailable; the backend still validates that this user belongs to the school."
            : users.length
              ? "Loaded from the canonical tenant user directory."
              : "No matching tenant identities are currently available."}
        </FormDescription>
        <FormMessage />
      </FormItem>
    )}
  />
);

export const DateWindowFields = ({ form, disabled }) => (
  <div className="grid gap-4 sm:grid-cols-2">
    <FormField
      control={form.control}
      name="startsOn"
      render={({ field }) => (
        <FormItem>
          <FormLabel>Starts on</FormLabel>
          <FormControl><Input {...field} value={field.value ?? ""} type="date" disabled={disabled} /></FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
    <FormField
      control={form.control}
      name="endsOn"
      render={({ field }) => (
        <FormItem>
          <FormLabel>Ends on</FormLabel>
          <FormControl><Input {...field} value={field.value ?? ""} type="date" disabled={disabled} /></FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  </div>
);
