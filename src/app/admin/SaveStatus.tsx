import { useEffect, useState } from "react";
import { CloudUpload, TriangleAlert } from "lucide-react";
import { preparePhoto } from "@/utils/cropImage";

type Stage = "idle" | "uploading" | "saving" | "error";

export function uploadPhoto(file: File, progress: (value: number) => void): Promise<string> {
  return new Promise((resolve, reject) => {
    const body = new FormData();
    body.append("file", file);
    const request = new XMLHttpRequest();
    request.open("POST", "/api/upload");
    request.responseType = "json";
    request.timeout = 60000;
    request.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total) progress(Math.round(event.loaded * 100 / event.total));
    };
    request.onerror = () => reject(new Error("Koneksi terputus. Periksa jaringan dan coba lagi."));
    request.ontimeout = () => reject(new Error("Upload terlalu lama. Coba lagi atau pilih foto yang lebih kecil."));
    request.onload = () => {
      if (request.status === 413) {
        reject(new Error("Foto terlalu besar. Perkecil ukuran foto dan coba lagi."));
      } else if (request.status >= 200 && request.status < 300 && request.response?.success && request.response.url) {
        resolve(request.response.url);
      } else {
        reject(new Error(request.response?.error || `Foto gagal diunggah (HTTP ${request.status}). Periksa penyimpanan server.`));
      }
    };
    request.send(body);
  });
}

export function useSaveStatus(dirty: boolean, cropping: boolean, cancel: () => void) {
  const [stage, setStage] = useState<Stage>("idle");
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState("");
  const busy = stage === "saving" || stage === "uploading";

  useEffect(() => {
    if (!dirty && !busy) return;
    function beforeUnload(e: BeforeUnloadEvent) {
      e.preventDefault();
      e.returnValue = true;
    }
    window.addEventListener("beforeunload", beforeUnload);
    return () => window.removeEventListener("beforeunload", beforeUnload);
  }, [dirty, busy]);

  useEffect(() => {
    function escape(e: KeyboardEvent) {
      if (e.key === "Escape" && !cropping && !busy && !e.repeat) cancel();
    }
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, [busy, cropping, cancel]);

  async function prepare(file: File | null, existing: string) {
    let url = existing;
    if (file) {
      setProgress(0);
      setStage("uploading");
      url = await uploadPhoto(await preparePhoto(file), setProgress);
    }
    setStage("saving");
    return url;
  }

  function failed(reason: unknown) {
    setError(reason instanceof Error && !(reason instanceof TypeError)
      ? reason.message : "Penyimpanan gagal. Periksa jaringan dan coba lagi.");
    setStage("error");
  }

  const status = (
    <div className="saveStatus" role="status" aria-live="polite">
      {stage === "error" ? (
        <span className="saveError"><TriangleAlert size={15} />{error} Form masih terbuka.</span>
      ) : stage === "uploading" ? (
        <>
          <CloudUpload size={15} />
          {progress === 100 ? "Menunggu konfirmasi server…" : `Mengunggah foto · ${progress}%`}
          <progress value={progress} max="100" aria-label="Progres upload" />
        </>
      ) : stage === "saving" ? "Menyimpan data…" : dirty ? "Perubahan belum disimpan" : "Belum ada perubahan"}
    </div>
  );

  return { status, busy, prepare, failed, reset: () => setStage("idle") };
}

export function usePreviewCleanup(url: string | null, retained?: string) {
  // A recrop can use the current preview. Keep that URL alive until replaced.
  const disposable = url?.startsWith("blob:") && url !== retained ? url : null;
  useEffect(() => () => {
    if (disposable) URL.revokeObjectURL(disposable);
  }, [disposable]);
}
