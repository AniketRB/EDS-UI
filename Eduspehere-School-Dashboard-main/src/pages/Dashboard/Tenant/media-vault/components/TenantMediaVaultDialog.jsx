/* eslint-disable react/prop-types */
import { useRef, useState } from "react";
import {
  Check,
  FileText,
  Image as ImageIcon,
  Loader2,
  UploadCloud,
} from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  useTenantMediaVault,
  useUploadTenantMedia,
} from "../hooks/useTenantMediaVault";

const IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const DOCUMENT_TYPES = new Set([
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
]);
const IMAGE_MAX_BYTES = 2 * 1024 * 1024;
const DOCUMENT_MAX_BYTES = 5 * 1024 * 1024;

const getMediaVaultErrorMessage = (error, fallback) =>
  error?.response?.data?.message || error?.message || fallback;

const TenantMediaVaultDialog = ({
  open,
  onOpenChange,
  onSelect,
  selectedAssetId,
  allowedKinds = ["IMAGE"],
}) => {
  const inputRef = useRef(null);
  const [dragging, setDragging] = useState(false);
  const [localError, setLocalError] = useState("");
  const [uploadNotice, setUploadNotice] = useState("");
  const kindFilter = allowedKinds.length === 1 ? allowedKinds[0] : "";
  const mediaQuery = useTenantMediaVault(open, kindFilter);
  const uploadMutation = useUploadTenantMedia();

  const upload = async (file) => {
    setLocalError("");
    setUploadNotice("");
    const kind = IMAGE_TYPES.has(file?.type)
      ? "IMAGE"
      : DOCUMENT_TYPES.has(file?.type)
        ? "DOCUMENT"
        : "";
    if (!kind || !allowedKinds.includes(kind)) {
      setLocalError(
        allowedKinds.includes("DOCUMENT")
          ? "Choose a JPEG, PNG, WebP, PDF, DOCX, XLSX, or PPTX file."
          : "Choose a JPEG, PNG, or WebP image.",
      );
      return;
    }
    const maximum = kind === "IMAGE" ? IMAGE_MAX_BYTES : DOCUMENT_MAX_BYTES;
    if (file.size > maximum) {
      setLocalError(
        `Choose a ${kind === "IMAGE" ? "image" : "document"} that is ${maximum / (1024 * 1024)} MB or smaller.`,
      );
      return;
    }
    try {
      const result = await uploadMutation.mutateAsync(file);
      setUploadNotice(
        result.reused
          ? "That file was already stored, so the existing copy was reused."
          : "File uploaded and added to your vault.",
      );
      onSelect(result.item);
    } catch {
      // The mutation error is rendered below.
    }
  };

  const items = mediaQuery.data?.items ?? [];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle>Your Media Vault</DialogTitle>
          <DialogDescription>
            Upload once and reuse allowed images and documents across supported
            school tools. Duplicate files reuse the existing stored asset.
          </DialogDescription>
        </DialogHeader>

        <button
          type="button"
          className={`flex min-h-36 w-full flex-col items-center justify-center rounded-xl border-2 border-dashed p-6 text-center transition ${
            dragging
              ? "border-primary bg-primary/5"
              : "border-muted-foreground/30 hover:border-primary/60"
          }`}
          disabled={uploadMutation.isPending}
          onClick={() => inputRef.current?.click()}
          onDragEnter={(event) => {
            event.preventDefault();
            setDragging(true);
          }}
          onDragOver={(event) => event.preventDefault()}
          onDragLeave={() => setDragging(false)}
          onDrop={(event) => {
            event.preventDefault();
            setDragging(false);
            void upload(event.dataTransfer.files?.[0]);
          }}
        >
          {uploadMutation.isPending ? (
            <Loader2 className="mb-3 h-8 w-8 animate-spin text-primary" />
          ) : (
            <UploadCloud className="mb-3 h-8 w-8 text-primary" />
          )}
          <span className="font-medium">
            {uploadMutation.isPending
              ? "Preparing your file..."
              : "Drop a file here or click to choose"}
          </span>
          <span className="mt-1 text-xs text-muted-foreground">
            Images: JPEG, PNG, WebP · 2 MB. Documents: PDF, DOCX, XLSX,
            PPTX · 5 MB. No video.
          </span>
        </button>
        <input
          ref={inputRef}
          type="file"
          className="sr-only"
          accept={[
            ...(allowedKinds.includes("IMAGE")
              ? ["image/jpeg", "image/png", "image/webp"]
              : []),
            ...(allowedKinds.includes("DOCUMENT")
              ? [...DOCUMENT_TYPES]
              : []),
          ].join(",")}
          onChange={(event) => {
            void upload(event.target.files?.[0]);
            event.target.value = "";
          }}
        />

        {localError || uploadMutation.isError ? (
          <Alert variant="destructive">
            <AlertDescription>
              {localError ||
                getMediaVaultErrorMessage(
                  uploadMutation.error,
                  "The file could not be uploaded.",
                )}
            </AlertDescription>
          </Alert>
        ) : null}
        {uploadNotice ? (
          <Alert>
            <Check className="h-4 w-4" />
            <AlertDescription>{uploadNotice}</AlertDescription>
          </Alert>
        ) : null}

        <div>
          <div className="mb-3 flex items-center justify-between gap-3">
            <h3 className="font-semibold">Reusable files</h3>
            <span className="text-xs text-muted-foreground">
              {items.length} in your vault
            </span>
          </div>
          {mediaQuery.isLoading ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
              {Array.from({ length: 8 }, (_, index) => (
                <div
                  key={index}
                  className="aspect-square animate-pulse rounded-lg bg-muted"
                />
              ))}
            </div>
          ) : items.length ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
              {items.map((item) => {
                const selected = item.id === selectedAssetId;
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={`group relative overflow-hidden rounded-xl border-2 text-left transition ${
                      selected
                        ? "border-primary ring-2 ring-primary/20"
                        : "border-transparent hover:border-primary/50"
                    }`}
                    onClick={() => onSelect(item)}
                  >
                    {item.kind === "DOCUMENT" ? (
                      <span className="flex aspect-square w-full flex-col items-center justify-center gap-2 bg-muted p-3 text-center">
                        <FileText className="h-10 w-10 text-primary" />
                        <span className="line-clamp-2 text-xs">
                          {item.originalName || item.label || "Document"}
                        </span>
                      </span>
                    ) : (
                      <img
                        src={item.url}
                        alt={item.label || "Media Vault image"}
                        loading="lazy"
                        className="aspect-square w-full bg-muted object-cover"
                      />
                    )}
                    <span className="block truncate border-t bg-background px-2 py-1.5 text-xs">
                      {item.label || "Vault image"}
                    </span>
                    {selected ? (
                      <span className="absolute right-2 top-2 flex size-7 items-center justify-center rounded-full bg-primary text-primary-foreground">
                        <Check className="h-4 w-4" />
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="rounded-xl border border-dashed p-8 text-center">
              <ImageIcon className="mx-auto h-8 w-8 text-muted-foreground" />
              <p className="mt-3 font-medium">Your vault is empty</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Upload your first allowed file above.
              </p>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default TenantMediaVaultDialog;
