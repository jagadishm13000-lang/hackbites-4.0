import { useEffect, useRef, useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { ChevronLeft, ChevronRight, FileText, ZoomIn, ZoomOut } from 'lucide-react';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

interface ReportDocumentPreviewProps {
  /** Either a browser File object, a server URL like /api/reports/:id/file, or pasted report text */
  file?: File | null;
  url?: string | null;
  textContent?: string | null;
  mimeType: string;
  fileName: string;
  maxHeightClass?: string;
}

export default function ReportDocumentPreview({
  file,
  url,
  textContent,
  mimeType,
  fileName,
  maxHeightClass = 'max-h-[540px]',
}: ReportDocumentPreviewProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [imageObjectUrl, setImageObjectUrl] = useState<string | null>(null);
  const [loadedText, setLoadedText] = useState<string | null>(null);
  const [pdfDoc, setPdfDoc] = useState<pdfjsLib.PDFDocumentProxy | null>(null);
  const [pageNumber, setPageNumber] = useState<number>(1);
  const [numPages, setNumPages] = useState<number>(0);
  const [scale, setScale] = useState<number>(1.15);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const isPdf = mimeType === 'application/pdf' || fileName.toLowerCase().endsWith('.pdf');
  const isText = mimeType === 'text/plain' || fileName.toLowerCase().endsWith('.txt');

  // Manage text content for pasted reports
  useEffect(() => {
    if (!isText) {
      setLoadedText(null);
      return;
    }
    if (typeof textContent === 'string' && textContent.length > 0) {
      setLoadedText(textContent);
      return;
    }
    let cancelled = false;
    async function readText() {
      setLoading(true);
      setError(null);
      try {
        if (file) {
          const text = await file.text();
          if (!cancelled) setLoadedText(text);
        } else if (url) {
          const resp = await fetch(url);
          if (!resp.ok) throw new Error('Unable to load saved report text.');
          const text = await resp.text();
          if (!cancelled) setLoadedText(text);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Unable to preview report text.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void readText();
    return () => {
      cancelled = true;
    };
  }, [file, url, textContent, isText]);

  // Manage local object URL for File images
  useEffect(() => {
    if (isPdf || isText) {
      setImageObjectUrl(null);
      return;
    }
    if (file) {
      const objUrl = URL.createObjectURL(file);
      setImageObjectUrl(objUrl);
      return () => URL.revokeObjectURL(objUrl);
    }
    setImageObjectUrl(url ?? null);
  }, [file, url, isPdf, isText]);

  // Load PDF document via PDF.js
  useEffect(() => {
    if (!isPdf) {
      setPdfDoc(null);
      setNumPages(0);
      return;
    }

    let cancelled = false;
    let loadingTask: pdfjsLib.PDFDocumentLoadingTask | null = null;

    async function loadPdf() {
      setLoading(true);
      setError(null);
      try {
        let dataSource: ArrayBuffer | string;
        if (file) {
          dataSource = await file.arrayBuffer();
        } else if (url) {
          const resp = await fetch(url);
          if (!resp.ok) throw new Error('Unable to fetch stored PDF document.');
          dataSource = await resp.arrayBuffer();
        } else {
          return;
        }

        loadingTask = pdfjsLib.getDocument({ data: dataSource });
        const loadedDoc = await loadingTask.promise;
        if (cancelled) {
          await loadingTask.destroy();
          return;
        }
        setPdfDoc(loadedDoc);
        setNumPages(loadedDoc.numPages);
        setPageNumber(1);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Could not render PDF preview.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadPdf();

    return () => {
      cancelled = true;
      if (loadingTask) {
        loadingTask.destroy().catch(() => undefined);
      }
    };
  }, [file, url, isPdf]);

  // Render active PDF page to canvas
  useEffect(() => {
    if (!pdfDoc || !canvasRef.current) return;
    let cancelled = false;

    async function renderPage() {
      if (!pdfDoc || !canvasRef.current) return;
      try {
        const page = await pdfDoc.getPage(pageNumber);
        if (cancelled) return;
        const viewport = page.getViewport({ scale });
        const canvas = canvasRef.current;
        const context = canvas.getContext('2d');
        if (!context) return;

        const outputScale = Math.min(window.devicePixelRatio || 1, 2);
        canvas.width = Math.floor(viewport.width * outputScale);
        canvas.height = Math.floor(viewport.height * outputScale);
        canvas.style.width = `${Math.floor(viewport.width)}px`;
        canvas.style.height = `${Math.floor(viewport.height)}px`;

        const transform = outputScale !== 1 ? [outputScale, 0, 0, outputScale, 0, 0] : undefined;
        await page.render({
          canvasContext: context,
          canvas,
          viewport,
          transform,
        }).promise;
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Unable to draw PDF page.');
        }
      }
    }

    renderPage();

    return () => {
      cancelled = true;
    };
  }, [pdfDoc, pageNumber, scale]);

  return (
    <div className="rounded-2xl border border-[#EAE0E7] bg-[#FAF5F8] overflow-hidden flex flex-col">
      {/* Toolbar */}
      <div className="px-4 py-2.5 bg-white border-b border-[#EFE3EB] flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <FileText className="w-4 h-4 text-[#9E3A5C] shrink-0" />
          <span className="text-xs font-medium text-[#261E2D] truncate">{fileName}</span>
        </div>

        {!isText && (
          <div className="flex items-center gap-1.5 shrink-0">
            {isPdf && numPages > 1 && (
              <div className="flex items-center gap-1 mr-1">
                <button
                  type="button"
                  onClick={() => setPageNumber((p) => Math.max(1, p - 1))}
                  disabled={pageNumber <= 1}
                  aria-label="Previous PDF page"
                  className="p-1.5 rounded-lg text-[#5A4C63] hover:bg-[#F5EBF1] disabled:opacity-35 cursor-pointer"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <span className="text-xs text-[#6B5D73] tabular-nums px-1">
                  {pageNumber} / {numPages}
                </span>
                <button
                  type="button"
                  onClick={() => setPageNumber((p) => Math.min(numPages, p + 1))}
                  disabled={pageNumber >= numPages}
                  aria-label="Next PDF page"
                  className="p-1.5 rounded-lg text-[#5A4C63] hover:bg-[#F5EBF1] disabled:opacity-35 cursor-pointer"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() => setScale((s) => Math.max(0.65, Number((s - 0.15).toFixed(2))))}
              aria-label="Zoom out preview"
              className="p-1.5 rounded-lg text-[#5A4C63] hover:bg-[#F5EBF1] cursor-pointer"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <span className="text-xs text-[#6B5D73] font-mono tabular-nums w-10 text-center">
              {Math.round(scale * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setScale((s) => Math.min(2.2, Number((s + 0.15).toFixed(2))))}
              aria-label="Zoom in preview"
              className="p-1.5 rounded-lg text-[#5A4C63] hover:bg-[#F5EBF1] cursor-pointer"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Preview Canvas / Image / Text Body */}
      <div className={`overflow-auto p-4 flex justify-center items-start ${maxHeightClass} min-h-[280px]`}>
        {loading && (
          <div className="py-16 text-center text-xs text-[#6B5D73]">
            {isText ? 'Loading pasted report text…' : 'Rendering PDF report pages…'}
          </div>
        )}

        {error && !loading && (
          <div className="py-12 px-4 text-center max-w-sm">
            <p className="text-sm font-medium text-[#9E3A5C]">Preview unavailable</p>
            <p className="text-xs text-[#6B5D73] mt-1">{error}</p>
          </div>
        )}

        {!loading && !error && isText && loadedText !== null && (
          <div className="w-full rounded-xl bg-white border border-[#EFE3EB] p-4 shadow-xs">
            <pre className="whitespace-pre-wrap break-words font-mono text-xs leading-relaxed text-[#2F2433]">
              {loadedText}
            </pre>
          </div>
        )}

        {!loading && !error && isPdf && (
          <canvas
            ref={canvasRef}
            className="rounded-lg shadow-sm bg-white max-w-full h-auto"
          />
        )}

        {!loading && !error && !isPdf && !isText && imageObjectUrl && (
          <img
            src={imageObjectUrl}
            alt={`Ultrasound report preview: ${fileName}`}
            referrerPolicy="no-referrer"
            style={{ transform: `scale(${scale})`, transformOrigin: 'top center' }}
            className="rounded-lg shadow-sm max-w-full h-auto transition-transform duration-150"
          />
        )}
      </div>
    </div>
  );
}
