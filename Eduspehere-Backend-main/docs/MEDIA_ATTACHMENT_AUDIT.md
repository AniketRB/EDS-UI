# Media and attachment audit

Date: 2026-07-31

## Canonical Media Vault policy

- **Images:** JPEG, PNG, or WebP input; maximum 2 MB.
- **Documents:** PDF, DOCX, XLSX, or PPTX; maximum 5 MB.
- **Not accepted:** video, audio, executable files, standalone archives, legacy binary Office
  formats, or macro-enabled Office formats.
- Image content is decoded, orientation-normalized, bounded to 24 million input pixels, resized
  within 1600 × 1600, and encoded as WebP.
- Document type is detected from file bytes and must match the declared MIME type.
- Storage keys use a SHA-256 content checksum. Identical content is stored once per school and may
  be reused by multiple user library entries.
- Immutable images receive a one-year immutable cache policy. Documents use private one-day
  caching and attachment disposition.
- At most two image transforms run in each application worker, with a bounded queue, so upload
  bursts cannot consume unbounded CPU.
- Lists are caller-owned, paginated, privately cached, and filterable by `IMAGE` or `DOCUMENT`.

## Active attachment surfaces

| Surface | Previous input | Current rule |
| --- | --- | --- |
| Spark prompt and option images | Media Vault image asset ID | Still vault-backed; document assets are now explicitly rejected |
| Quiz question and option images | Media Vault image asset ID | Still vault-backed; document assets are now explicitly rejected |
| School/Class Wall gallery images | Media Vault image asset ID | Still vault-backed; document assets are now explicitly rejected |
| Teacher resource attachment | Arbitrary URL | Owned Media Vault image/document asset ID |
| Student homework attachment | Arbitrary URL | Student-owned Media Vault image/document asset ID |
| Achievement evidence | Arbitrary HTTPS URL | Submitter-owned Media Vault image/document asset ID |
| School Wall consent evidence | Arbitrary HTTPS URL | Recording administrator's owned Media Vault image/document asset ID |
| Link and Video learning activities | `attachmentUrl` overloaded as an attachment | Explicit external HTTP(S) link; linked content is not copied into Media Vault |

Historical URL columns remain readable so existing records are not broken. New mutation schemas do
not accept those legacy URL fields.

## Non-active legacy upload code

The repository still contains older route modules for generic file upload, student document vault,
profile images, legacy achievement images, and project thumbnails. Those modules are not mounted by
the current `/api/v1` router. They remain separate from the active EduSphere attachment contract and
should either be removed or migrated deliberately before being mounted again.

Notification and tutor attachment structures also belong to those unmounted legacy modules. They
must not be exposed without adopting the same byte limits, content detection, ownership checks, and
asset-ID references.
