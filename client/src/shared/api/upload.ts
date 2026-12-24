import { toError } from "./client";

// fetch пешрафти фиристоданро нишон намедиҳад, барои ҳамин XMLHttpRequest.
export const sendFile = (
  path: string,
  file: Blob,
  onProgress: (part: number) => void,
  signal: AbortSignal,
) =>
  new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", `/api${path}`);
    xhr.responseType = "json";
    xhr.upload.onprogress = ({ loaded, total }) =>
      onProgress(total ? loaded / total : 0);
    xhr.onload = () =>
      xhr.status < 300 ? resolve() : reject(toError(xhr.status, xhr.response));
    xhr.onerror = xhr.onabort = () => reject(toError(0));
    if (signal.aborted) return reject(toError(0));
    signal.addEventListener("abort", () => xhr.abort(), { once: true });
    xhr.send(file);
  });
