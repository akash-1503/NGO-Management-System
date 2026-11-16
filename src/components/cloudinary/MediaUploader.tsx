
"use client";

import { useRef, useState } from "react";
import type { ChangeEvent } from "react";
import { UploadCloud, X } from "lucide-react";
import type { UploadedMedia } from "../../types/cloudinary";

export type MediaUploaderVariant = "pill" | "dropzone" | "solid";

interface MediaUploaderProps {
  onUpload: (media: UploadedMedia) => void;
  multiple?: boolean;
  accept?: "image" | "video" | "all";
  allowGif?: boolean;
  folder?: string;
  buttonText?: string;
  variant?: MediaUploaderVariant;
  className?: string;
}

const MAX_IMAGE_SIZE = 5 * 1024 * 1024; // 5 MB
const MAX_VIDEO_SIZE = 50 * 1024 * 1024; // 50 MB

const IMAGE_EXTENSIONS = ["jpg", "jpeg", "png", "webp"];
const GIF_EXTENSION = "gif";
const VIDEO_EXTENSIONS = ["mp4"];

const VARIANT_BUTTON_CLASSES: Record<MediaUploaderVariant, string> = {
  pill: "w-full flex items-center justify-center gap-2 rounded-full border border-gray-300 bg-white px-5 py-3 text-[13px] font-extrabold text-gray-900 shadow-sm transition-colors hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50",
  dropzone:
    "w-full h-24 flex flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-gray-300 bg-gray-50 text-center p-2 text-[11px] font-bold text-gray-600 transition-colors hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-50",
  solid:
    "w-full flex items-center justify-center gap-2 rounded-full bg-blue-600 px-5 py-3 text-[13px] font-extrabold text-white shadow-sm transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50",
};

const VARIANT_ICON_CLASSES: Record<MediaUploaderVariant, string> = {
  pill: "w-4 h-4 text-gray-600",
  dropzone: "w-5 h-5 text-gray-400",
  solid: "w-4 h-4 text-white",
};

type MediaKind = "image" | "video";

export default function MediaUploader({
  onUpload,
  multiple = false,
  accept = "all",
  allowGif = false,
  folder,
  buttonText = "Upload Media",
  variant = "pill",
  className,
}: MediaUploaderProps) {
  const [uploading, setUploading] = useState(false);
  const [uploadingFile, setUploadingFile] = useState("");
  const [error, setError] = useState("");

  const inputRef = useRef<HTMLInputElement>(null);

  /**
   * Restrict the native file picker to the supported formats.
   * This is a picker hint, not a security check.
   */
 const getAcceptAttribute = () => {
  if (accept === "image") {
    return allowGif
      ? ".jpg,.jpeg,.png,.gif,.webp,image/jpeg,image/png,image/gif,image/webp"
      : ".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp";
  }

  if (accept === "video") {
    return ".mp4,video/mp4";
  }

  return allowGif
    ? ".jpg,.jpeg,.png,.gif,.webp,.mp4,image/jpeg,image/png,image/gif,image/webp,video/mp4"
    : ".jpg,.jpeg,.png,.webp,.mp4,image/jpeg,image/png,image/webp,video/mp4";
};

  /**
   * Validate extension, MIME type (when supplied), and file size.
   */
  const validateFile = (file: File): string | null => {
  const extension = file.name.split(".").pop()?.toLowerCase();

  if (!extension) {
    return "File extension could not be identified.";
  }

  const isGif = extension === GIF_EXTENSION;
  const isImage =
    IMAGE_EXTENSIONS.includes(extension) || isGif;
  const isVideo = VIDEO_EXTENSIONS.includes(extension);

  if (!isImage && !isVideo) {
    return "Unsupported format. Only JPG, JPEG, PNG, WebP, GIF (when enabled), and MP4 are allowed.";
  }

  if (isGif && !allowGif) {
    return "GIF uploads are not allowed here. GIF is supported for cover images only.";
  }

  if (accept === "image" && !isImage) {
    return "Only supported image formats are allowed here.";
  }

  if (accept === "video" && !isVideo) {
    return "Only MP4 videos are allowed here.";
  }

  if (file.type) {
    const validImageMimeTypes = [
      "image/jpeg",
      "image/png",
      "image/webp",
      ...(allowGif ? ["image/gif"] : []),
    ];

    if (isImage && !validImageMimeTypes.includes(file.type)) {
      return "The file content type does not match the supported image formats.";
    }

    if (isVideo && file.type !== "video/mp4") {
      return "The file content type does not match MP4.";
    }
  }

  if (isImage && file.size > MAX_IMAGE_SIZE) {
    return "Image size must not exceed 5 MB.";
  }

  if (isVideo && file.size > MAX_VIDEO_SIZE) {
    return "Video size must not exceed 50 MB.";
  }

  if (file.size === 0) {
    return "The selected file is empty.";
  }

  return null;
};

  const getResourceType = (file: File): MediaKind => {
    const extension = file.name.split(".").pop()?.toLowerCase();

    return extension === "mp4" ? "video" : "image";
  };

  /**
   * Upload one validated file directly to Cloudinary.
   */

const uploadFile = async (file: File): Promise<UploadedMedia> => {
  const cloudName = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME;

  if (!cloudName) {
    throw new Error("Cloudinary cloud name is not configured.");
  }

  if (!folder) {
    throw new Error("Cloudinary upload folder is not configured.");
  }

  const resourceType = getResourceType(file);
  const timestamp = Math.round(Date.now() / 1000);

  const paramsToSign = {
    folder,
    timestamp,
  };

  type GalleryMediaPurpose =
    | "COVER"
    | "GALLERY_IMAGE"
    | "GALLERY_VIDEO";

  const galleryPurposeByFolder: Record<
    string,
    GalleryMediaPurpose
  > = {
    "ngo/gallery/covers": "COVER",
    "ngo/gallery/images": "GALLERY_IMAGE",
    "ngo/gallery/videos": "GALLERY_VIDEO",
  };

  const mediaPurpose = galleryPurposeByFolder[folder];

  const signResponse = await fetch("/api/cloudinary/sign", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      paramsToSign,
      ...(mediaPurpose ? { mediaPurpose } : {}),
    }),
  });

  const signData = await signResponse.json();

  if (!signResponse.ok || !signData?.success) {
    console.error("Cloudinary signing failed:", {
      status: signResponse.status,
      response: signData,
      folder,
      mediaPurpose,
    });

    throw new Error(
      signData?.message || "Unable to generate Cloudinary signature."
    );
  }

  if (
    !signData.signature ||
    !signData.apiKey ||
    !signData.uploadPreset
  ) {
    throw new Error(
      "Cloudinary signature, API key, or upload preset was not returned."
    );
  }

  const uploadUrl = `https://api.cloudinary.com/v1_1/${cloudName}/${resourceType}/upload`;

  const formData = new FormData();

  formData.append("file", file);
  formData.append("api_key", signData.apiKey);
  formData.append("timestamp", String(timestamp));
  formData.append("signature", signData.signature);
  formData.append("upload_preset", signData.uploadPreset);
  formData.append("folder", folder);

  const uploadResponse = await fetch(uploadUrl, {
    method: "POST",
    body: formData,
  });

  const uploadData = await uploadResponse.json();

  if (!uploadResponse.ok) {
    console.error("Cloudinary upload response:", uploadData);

    throw new Error(
      uploadData?.error?.message || "Cloudinary upload failed."
    );
  }

  if (!uploadData?.secure_url || !uploadData?.public_id) {
    throw new Error("Cloudinary did not return the expected media details.");
  }

  return {
    url: uploadData.secure_url,
    publicId: uploadData.public_id,
    resourceType: uploadData.resource_type,
    format: uploadData.format,
    width: uploadData.width,
    height: uploadData.height,
    bytes: uploadData.bytes,
  };
};


  /**
   * Validate selected files before starting uploads.
   */
  const handleFileChange = async (
    event: ChangeEvent<HTMLInputElement>
  ) => {
    const files = Array.from(event.target.files || []);

    if (files.length === 0) {
      return;
    }

    setError("");
    setUploading(true);

    const errors: string[] = [];

    try {
      const filesToUpload = multiple ? files : files.slice(0, 1);

      const validFiles: File[] = [];

      for (const file of filesToUpload) {
        const validationError = validateFile(file);

        if (validationError) {
          errors.push(`${file.name}: ${validationError}`);
        } else {
          validFiles.push(file);
        }
      }

      // Upload valid files sequentially.
      for (const file of validFiles) {
        try {
          setUploadingFile(file.name);

          const uploadedMedia = await uploadFile(file);

          console.log("Cloudinary upload successful:", uploadedMedia);

          onUpload(uploadedMedia);
        } catch (fileError) {
          console.error(`Failed to upload ${file.name}:`, fileError);

          const message =
            fileError instanceof Error
              ? fileError.message
              : "Failed to upload file.";

          errors.push(`${file.name}: ${message}`);
        }
      }
    } catch (uploadError) {
      console.error("Media upload error:", uploadError);

      errors.push(
        uploadError instanceof Error
          ? uploadError.message
          : "Media upload failed."
      );
    } finally {
      setUploading(false);
      setUploadingFile("");

      if (inputRef.current) {
        inputRef.current.value = "";
      }
    }

    if (errors.length > 0) {
      setError(errors.join("\n"));
    }
  };

  const handleButtonClick = () => {
    if (uploading) {
      return;
    }

    setError("");
    inputRef.current?.click();
  };

  const buttonClassName =
    className ?? VARIANT_BUTTON_CLASSES[variant];

  const iconClassName = VARIANT_ICON_CLASSES[variant];

  return (
    <div className="w-full">
      <input
        ref={inputRef}
        type="file"
        accept={getAcceptAttribute()}
        multiple={multiple}
        onChange={handleFileChange}
        className="hidden"
      />

      <button
        type="button"
        onClick={handleButtonClick}
        disabled={uploading}
        className={buttonClassName}
      >
        <UploadCloud className={iconClassName} />

        <span>
          {uploading
            ? uploadingFile
              ? `Uploading ${uploadingFile}...`
              : "Uploading..."
            : buttonText}
        </span>
      </button>

      {error && (
        <div
          role="alert"
          className="mt-2 flex items-start gap-2 whitespace-pre-line rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-600"
        >
          <span className="flex-1">{error}</span>

          <button
            type="button"
            onClick={() => setError("")}
            className="shrink-0 text-red-400 transition-colors hover:text-red-600"
            aria-label="Dismiss error"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
