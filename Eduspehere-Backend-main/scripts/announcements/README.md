# Announcement banner specs

Each `.json` file in this directory is a banner spec for the Firestore `announcements` collection. Use the `announce` CLI to push these to Firebase instead of clicking through the console.

See `internal-docs/announcement-banners.md` for the field reference.

## Quick reference

```bash
# List everything currently live
npm run announce -- list

# Push a new banner (auto-generates the Firestore doc id)
npm run announce -- create scripts/announcements/campus-wall.json

# Inspect one
npm run announce -- show <doc-id>

# Replace a banner's fields from a JSON file
npm run announce -- update <doc-id> scripts/announcements/campus-wall.json

# Toggle a banner on/off
npm run announce -- toggle <doc-id>

# Delete a banner (asks for confirmation)
npm run announce -- delete <doc-id>
```

## Required fields

| Field     | Type                             | Notes                       |
| --------- | -------------------------------- | --------------------------- |
| `enabled` | boolean                          | Show or hide                |
| `text`    | string                           | User-visible message        |
| `type`    | `info` \| `warning` \| `success` | Drives banner color         |
| `target`  | `student` \| `admin` \| `all`    | Audience                    |
| `order`   | number                           | Stack order, lower = higher |

## Optional fields

| Field       | Type   | Notes                                           |
| ----------- | ------ | ----------------------------------------------- |
| `cta_label` | string | Button text                                     |
| `cta_url`   | string | Path or full URL — must be set with `cta_label` |
