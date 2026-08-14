/* eslint-disable react/prop-types */
import { useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Check,
  FileText,
  Image,
  Loader2,
  Paperclip,
  UploadCloud,
  X,
} from "lucide-react";
import axiosInstance from "@/core/axios";
import { API_ENDPOINTS, QUERY_KEYS } from "@/utils/api.constants";
import { Button } from "@/components/ui/button";

const IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const DOCUMENT_TYPES = new Set([
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
]);

const payload = (response) => response?.data?.data ?? response?.data ?? response;

const StudentMediaVaultPicker = ({ value, onChange, disabled }) => {
  const [open, setOpen] = useState(false);
  const [localError, setLocalError] = useState("");
  const inputRef = useRef(null);
  const queryClient = useQueryClient();
  const queryKey = [QUERY_KEYS.SCHOOL.MEDIA_VAULT, "ALL"];
  const vault = useQuery({
    queryKey,
    queryFn: async () => {
      const response = await axiosInstance.get(
        `${API_ENDPOINTS.SCHOOL.MEDIA_VAULT}?page=1&limit=100`,
      );
      return payload(response)?.items ?? [];
    },
    enabled: open,
    staleTime: 5 * 60_000,
    gcTime: 30 * 60_000,
  });
  const upload = useMutation({
    mutationFn: async (file) => {
      const body = new FormData();
      body.append("file", file);
      const response = await axiosInstance.post(
        API_ENDPOINTS.SCHOOL.MEDIA_VAULT,
        body,
      );
      return payload(response);
    },
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.SCHOOL.MEDIA_VAULT] });
      onChange(result.item);
      setOpen(false);
    },
  });
  const items = Array.isArray(vault.data) ? vault.data : [];
  const selected = items.find((item) => item.id === value);

  const uploadFile = (file) => {
    setLocalError("");
    const image = IMAGE_TYPES.has(file?.type);
    const document = DOCUMENT_TYPES.has(file?.type);
    if (!image && !document) {
      setLocalError("Choose JPEG, PNG, WebP, PDF, DOCX, XLSX, or PPTX. Video is not supported.");
      return;
    }
    const maximum = image ? 2 * 1024 * 1024 : 5 * 1024 * 1024;
    if (file.size > maximum) {
      setLocalError(`${image ? "Images" : "Documents"} must be ${image ? 2 : 5} MB or smaller.`);
      return;
    }
    upload.mutate(file);
  };

  return (
    <>
      <Button
        type="button"
        variant="outline"
        className="w-full justify-start gap-2"
        disabled={disabled}
        onClick={() => setOpen(true)}
      >
        <Paperclip className="size-4" />
        {selected?.label || selected?.originalName || (value ? "Selected vault file" : "Choose from Media Vault")}
      </Button>
      {open ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setOpen(false);
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="student-media-vault-title"
            className="max-h-[90vh] w-full max-w-3xl space-y-4 overflow-y-auto rounded-xl bg-white p-5 shadow-xl"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 id="student-media-vault-title" className="text-lg font-semibold">
                  Your Media Vault
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
              Images are capped at 2 MB; PDF and macro-free Office documents at 5 MB. Video is disabled.
                </p>
              </div>
              <Button
                type="button"
                size="icon"
                variant="ghost"
                aria-label="Close Media Vault"
                onClick={() => setOpen(false)}
              >
                <X className="size-4" />
              </Button>
            </div>
          <button
            type="button"
            className="flex min-h-28 flex-col items-center justify-center rounded-xl border-2 border-dashed p-5"
            disabled={upload.isPending}
            onClick={() => inputRef.current?.click()}
          >
            {upload.isPending ? <Loader2 className="size-7 animate-spin" /> : <UploadCloud className="size-7" />}
            <span className="mt-2 text-sm font-medium">Upload or reuse a file</span>
          </button>
          <input
            ref={inputRef}
            type="file"
            className="sr-only"
            accept={[...IMAGE_TYPES, ...DOCUMENT_TYPES].join(",")}
            onChange={(event) => {
              uploadFile(event.target.files?.[0]);
              event.target.value = "";
            }}
          />
          {localError || upload.isError ? (
            <p className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
              {localError ||
                upload.error?.response?.data?.message ||
                "The file could not be uploaded."}
            </p>
          ) : null}
          {vault.isLoading ? (
            <div className="h-32 animate-pulse rounded-xl bg-muted" />
          ) : items.length ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {items.map((item) => (
                <button
                  type="button"
                  key={item.id}
                  className="relative overflow-hidden rounded-xl border p-2 text-left"
                  onClick={() => {
                    onChange(item);
                    setOpen(false);
                  }}
                >
                  {item.kind === "IMAGE" ? (
                    <img src={item.url} alt="" loading="lazy" className="aspect-video w-full rounded-lg object-cover" />
                  ) : (
                    <span className="flex aspect-video items-center justify-center rounded-lg bg-muted">
                      <FileText className="size-9" />
                    </span>
                  )}
                  <span className="mt-2 block truncate text-xs">{item.label || item.originalName || "Vault file"}</span>
                  {item.id === value ? <Check className="absolute right-3 top-3 size-5 rounded-full bg-primary p-1 text-primary-foreground" /> : null}
                </button>
              ))}
            </div>
          ) : (
            <div className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">
              <Image className="mx-auto mb-2 size-7" /> No reusable files yet.
            </div>
          )}
          </section>
        </div>
      ) : null}
    </>
  );
};

export default StudentMediaVaultPicker;
