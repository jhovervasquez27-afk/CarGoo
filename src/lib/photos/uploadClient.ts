export interface UploadProgressResult<T> {
  data: T;
}

export function uploadFormDataWithProgress<T = Record<string, unknown>>(
  url: string,
  method: "POST" | "PUT",
  formData: FormData,
  onProgress?: (percent: number) => void,
  headers?: Record<string, string>
): Promise<T> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open(method, url, true);
    xhr.timeout = 45000;

    if (headers) {
      for (const [key, value] of Object.entries(headers)) {
        xhr.setRequestHeader(key, value);
      }
    }

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && onProgress) {
        const percent = Math.min(99, Math.round((event.loaded / event.total) * 100));
        onProgress(percent);
      }
    };

    xhr.onload = () => {
      let parsed: Record<string, unknown> = {};
      try {
        parsed = xhr.responseText ? JSON.parse(xhr.responseText) : {};
      } catch {
        parsed = {};
      }

      if (xhr.status >= 200 && xhr.status < 300) {
        if (onProgress) onProgress(100);
        resolve(parsed as T);
      } else {
        const serverMsg =
          typeof parsed.error === "string"
            ? parsed.error
            : `No se pudo completar la operación (código ${xhr.status}). Intenta nuevamente.`;
        reject(new Error(serverMsg));
      }
    };

    xhr.onerror = () => {
      reject(
        new Error(
          "No se pudo conectar con el servidor. Verifica tu conexión a internet e intenta nuevamente."
        )
      );
    };

    xhr.ontimeout = () => {
      reject(
        new Error(
          "La carga tardó demasiado tiempo. Revisa tu conexión a internet o intenta con una imagen más liviana."
        )
      );
    };

    xhr.send(formData);
  });
}
