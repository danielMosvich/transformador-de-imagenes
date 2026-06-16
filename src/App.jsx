import { useState, useRef, useEffect } from "react";
import {
  UploadCloud,
  // FileImage,
  Download,
  Trash2,
  ArrowRight,
  // CheckCircle,
  RefreshCw,
  Archive,
  Zap,
  // Github,
} from "lucide-react";
import JSZip from "jszip";
import ConverterWorker from "./converter.worker?worker";

const CONVERSION_FORMATS = {
  "image/png": "PNG",
  "image/jpeg": "JPEG",
  "image/webp": "WEBP",
};

function App() {
  const [files, setFiles] = useState([]);
  const [targetFormat, setTargetFormat] = useState("image/png");
  const [isConverting, setIsConverting] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef(null);

  // Clean up object URLs to avoid memory leaks
  useEffect(() => {
    return () => {
      files.forEach((f) => {
        if (f.previewUrl) URL.revokeObjectURL(f.previewUrl);
        if (f.convertedUrl) URL.revokeObjectURL(f.convertedUrl);
      });
    };
  }, []);

  const handleDragOver = (e) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);

    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      processSelectedFiles(e.dataTransfer.files);
    }
  };

  const handleFileInput = (e) => {
    if (e.target.files && e.target.files.length > 0) {
      processSelectedFiles(e.target.files);
    }
  };

  const processSelectedFiles = (fileList) => {
    const newFiles = Array.from(fileList)
      .filter((file) => file.type.startsWith("image/"))
      .map((file) => ({
        id: Math.random().toString(36).substring(2, 9),
        originalFile: file,
        name: file.name,
        size: (file.size / 1024 / 1024).toFixed(2) + " MB",
        previewUrl: URL.createObjectURL(file),
        status: "pending", // pending, converting, done, error
        convertedBlob: null,
        convertedUrl: null,
        extension: file.name.split(".").pop(),
      }));

    setFiles((prev) => [...prev, ...newFiles]);
  };

  const removeFile = (id) => {
    setFiles((prev) => {
      const fileToRemove = prev.find((f) => f.id === id);
      if (fileToRemove) {
        if (fileToRemove.previewUrl)
          URL.revokeObjectURL(fileToRemove.previewUrl);
        if (fileToRemove.convertedUrl)
          URL.revokeObjectURL(fileToRemove.convertedUrl);
      }
      return prev.filter((f) => f.id !== id);
    });
  };

  const convertAll = async () => {
    const pendingFiles = files.filter(
      (f) =>
        f.status === "pending" || f.status === "done" || f.status === "error",
    );
    if (pendingFiles.length === 0) return;

    setIsConverting(true);

    // Limit concurrency to the number of CPU cores, or 4 by default
    const concurrencyLimit = navigator.hardwareConcurrency || 4;
    let activeWorkers = 0;
    let currentIndex = 0;

    return new Promise((resolve) => {
      const runNext = () => {
        // If all files are processed and no workers are active, we are done
        if (currentIndex >= pendingFiles.length && activeWorkers === 0) {
          setIsConverting(false);
          resolve();
          return;
        }

        // Spawn workers up to the concurrency limit
        while (
          activeWorkers < concurrencyLimit &&
          currentIndex < pendingFiles.length
        ) {
          const fileToProcess = pendingFiles[currentIndex];
          currentIndex++;
          activeWorkers++;

          // Update status
          setFiles((prev) =>
            prev.map((f) =>
              f.id === fileToProcess.id ? { ...f, status: "converting" } : f,
            ),
          );

          // Spawn a Web Worker
          const worker = new ConverterWorker();

          worker.onmessage = (e) => {
            const { status, id, blob, error } = e.data;

            if (status === "success") {
              const url = URL.createObjectURL(blob);
              setFiles((prev) =>
                prev.map((f) => {
                  if (f.id === id) {
                    if (f.convertedUrl) URL.revokeObjectURL(f.convertedUrl);
                    return {
                      ...f,
                      status: "done",
                      convertedBlob: blob,
                      convertedUrl: url,
                    };
                  }
                  return f;
                }),
              );
            } else {
              console.error("Error converting file", fileToProcess.name, error);
              setFiles((prev) =>
                prev.map((f) => (f.id === id ? { ...f, status: "error" } : f)),
              );
            }

            worker.terminate();
            activeWorkers--;
            runNext(); // trigger the next file
          };

          // Send data to worker
          worker.postMessage({
            id: fileToProcess.id,
            fileUrl: fileToProcess.previewUrl,
            targetFormat,
          });
        }
      };

      // Start the loop
      runNext();
    });
  };

  const downloadFile = (fileObj) => {
    if (!fileObj.convertedUrl) return;
    const a = document.createElement("a");
    a.href = fileObj.convertedUrl;
    const originalNameWithoutExt =
      fileObj.name.substring(0, fileObj.name.lastIndexOf(".")) || fileObj.name;
    const newExt = CONVERSION_FORMATS[targetFormat].toLowerCase();
    a.download = `${originalNameWithoutExt}_converted.${newExt}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const downloadAllZip = async () => {
    const doneFiles = files.filter(
      (f) => f.status === "done" && f.convertedBlob,
    );
    if (doneFiles.length === 0) return;

    const zip = new JSZip();
    const newExt = CONVERSION_FORMATS[targetFormat].toLowerCase();

    doneFiles.forEach((f) => {
      const originalNameWithoutExt =
        f.name.substring(0, f.name.lastIndexOf(".")) || f.name;
      zip.file(
        `${originalNameWithoutExt}_converted.${newExt}`,
        f.convertedBlob,
      );
    });

    const zipContent = await zip.generateAsync({ type: "blob" });
    const url = URL.createObjectURL(zipContent);
    const a = document.createElement("a");
    a.href = url;
    a.download = `imagenes_convertidas.zip`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const allDone =
    files.length > 0 &&
    files.every((f) => f.status === "done" || f.status === "error");
  const somePending = files.some((f) => f.status === "pending");

  return (
    <>
      <h1>Transforma tus Imágenes</h1>
      <p className="subtitle">
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="1.5rem"
          height="1.5rem"
          viewBox="0 0 24 24"
          style={{
            color: "#955afa",
          }}
        >
          <path
            fill="currentColor"
            d="M8.279 21.234q-.152 0-.293-.058a10.023 10.023 0 0 1 0-18.35a.734.734 0 1 1 .586 1.347a8.55 8.55 0 0 0 0 15.617a.74.74 0 0 1 .38.976a.72.72 0 0 1-.673.468m7.428-.029a.722.722 0 0 1-.293-1.396a8.55 8.55 0 0 0 0-15.616a.735.735 0 0 1 .585-1.347a10.014 10.014 0 0 1 0 18.35a.8.8 0 0 1-.293.01"
          />
          <path
            fill="currentColor"
            d="M18.234 10.764c-.026.216-.106.42-.234.596l-6.354 8.54q-.098.122-.224.215a.9.9 0 0 1-.352.126h-.146a1 1 0 0 1-.312 0a.98.98 0 0 1-.46-.429a.4.4 0 0 1 0-.107a.8.8 0 0 1 0-.46l.616-4.704H6.864a1.14 1.14 0 0 1-1.045-.702a.5.5 0 0 1 0-.108a1.3 1.3 0 0 1 0-.605c.038-.17.112-.329.215-.468l6.325-8.56a.8.8 0 0 1 .38-.303a.98.98 0 0 1 .615 0a.98.98 0 0 1 .459.42a.6.6 0 0 1 0 .117a.8.8 0 0 1 0 .45l-.605 4.713h3.904c.214 0 .424.061.605.176c.193.129.343.312.43.527c.075.179.105.373.087.566"
          />
        </svg>
        Acelerado por Hardware Local
      </p>

      <div className="main-container">
        <div
          className={`dropzone ${isDragging ? "active" : ""}`}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current.click()}
        >
          <input
            type="file"
            multiple
            accept="image/*"
            style={{ display: "none" }}
            ref={fileInputRef}
            onChange={handleFileInput}
          />
          <UploadCloud className="dropzone-icon" />
          <div className="dropzone-text">
            Arrastra tus imágenes aquí o haz clic
          </div>
          <div className="dropzone-subtext">
            Soporta JPG, PNG, WEBP, GIF, SVG. Procesamiento 100% local.
          </div>
        </div>

        {files.length > 0 && (
          <>
            <div className="controls-section">
              <div className="format-selector">
                <label>Convertir a:</label>
                <select
                  value={targetFormat}
                  onChange={(e) => {
                    setTargetFormat(e.target.value);
                    setFiles((prev) =>
                      prev.map((f) => ({ ...f, status: "pending" })),
                    );
                  }}
                  disabled={isConverting}
                >
                  {Object.entries(CONVERSION_FORMATS).map(([mime, label]) => (
                    <option key={mime} value={mime}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>

              <div style={{ display: "flex", gap: "1rem" }}>
                {allDone && (
                  <button
                    className="btn btn-secondary"
                    onClick={downloadAllZip}
                  >
                    <Archive size={20} /> Descargar ZIP
                  </button>
                )}
                <button
                  className="btn"
                  onClick={convertAll}
                  disabled={isConverting || (!somePending && !allDone)}
                >
                  {isConverting ? (
                    <>
                      <RefreshCw size={20} className="status-converting" />{" "}
                      Procesando...
                    </>
                  ) : (
                    <>
                      <ArrowRight size={20} /> Convertir Todas
                    </>
                  )}
                </button>
              </div>
            </div>

            <div className="file-list-container">
              <div className="file-list">
                {files.map((file) => (
                  <div
                    className={`file-item ${file.status === "error" ? "error" : ""} ${file.status === "done" ? "done" : ""}`}
                    key={file.id}
                  >
                    <div className="file-info">
                      <img
                        src={file.previewUrl}
                        alt="preview"
                        className="file-preview"
                      />
                      <div className="file-details">
                        <span className="file-name" title={file.name}>
                          {file.name}
                        </span>
                        <span className="file-size">{file.size}</span>
                      </div>
                    </div>

                    <div className="file-actions">
                      <span className={`status-badge status-${file.status}`}>
                        {file.status === "pending" && "Pendiente"}
                        {file.status === "converting" && "Procesando..."}
                        {file.status === "done" && "Listo"}
                        {file.status === "error" && "Error"}
                      </span>

                      {file.status === "done" ? (
                        <button
                          className="icon-btn"
                          onClick={() => downloadFile(file)}
                          title="Descargar"
                        >
                          <Download size={20} color="#00e676" />
                        </button>
                      ) : null}

                      <button
                        className="icon-btn delete"
                        onClick={() => removeFile(file.id)}
                        disabled={isConverting}
                        title="Eliminar"
                      >
                        <Trash2 size={20} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}
      </div>

      <footer className="app-footer">
        Desarrollado por
        <a
          href="https://github.com/danielMosvich"
          target="_blank"
          rel="noopener noreferrer"
          className="github-link"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="1.5rem"
            height="1.5rem"
            viewBox="0 0 24 24"
          >
            <path
              fill="currentColor"
              d="M12 2A10 10 0 0 0 2 12c0 4.42 2.87 8.17 6.84 9.5c.5.08.66-.23.66-.5v-1.69c-2.77.6-3.36-1.34-3.36-1.34c-.46-1.16-1.11-1.47-1.11-1.47c-.91-.62.07-.6.07-.6c1 .07 1.53 1.03 1.53 1.03c.87 1.52 2.34 1.07 2.91.83c.09-.65.35-1.09.63-1.34c-2.22-.25-4.55-1.11-4.55-4.92c0-1.11.38-2 1.03-2.71c-.1-.25-.45-1.29.1-2.64c0 0 .84-.27 2.75 1.02c.79-.22 1.65-.33 2.5-.33s1.71.11 2.5.33c1.91-1.29 2.75-1.02 2.75-1.02c.55 1.35.2 2.39.1 2.64c.65.71 1.03 1.6 1.03 2.71c0 3.82-2.34 4.66-4.57 4.91c.36.31.69.92.69 1.85V21c0 .27.16.59.67.5C19.14 20.16 22 16.42 22 12A10 10 0 0 0 12 2"
            />
          </svg>
          danielMosvich
        </a>
      </footer>
    </>
  );
}

export default App;
