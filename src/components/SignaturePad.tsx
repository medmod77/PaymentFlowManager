import React, { useRef, useState, useEffect } from 'react';
import { RotateCcw, Check, Sparkles, AlertCircle } from 'lucide-react';

interface SignaturePadProps {
  onSave: (dataUrl: string) => void;
  signerName: string;
  signerRole: string;
  initialSignature?: string;
  label?: string;
}

export const SignaturePad: React.FC<SignaturePadProps> = ({
  onSave,
  signerName,
  signerRole,
  initialSignature,
  label = 'امضای الکترونیکی دیجیتال',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [hasDrawn, setHasDrawn] = useState(false);
  const [currentSigUrl, setCurrentSigUrl] = useState<string | undefined>(initialSignature);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Set canvas dimensions
    canvas.width = canvas.parentElement?.clientWidth || 360;
    canvas.height = 140;

    // Fill white background so export does not have transparent/black artifact
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.strokeStyle = '#1e3a8a'; // Deep blue executive ink
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
  }, []);

  const getPos = (e: React.MouseEvent | React.TouchEvent) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    if ('touches' in e && e.touches[0]) {
      return {
        x: e.touches[0].clientX - rect.left,
        y: e.touches[0].clientY - rect.top,
      };
    }
    const mouseEvent = e as React.MouseEvent;
    return {
      x: mouseEvent.clientX - rect.left,
      y: mouseEvent.clientY - rect.top,
    };
  };

  const startDrawing = (e: React.MouseEvent | React.TouchEvent) => {
    e.preventDefault();
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const pos = getPos(e);
    ctx.beginPath();
    ctx.moveTo(pos.x, pos.y);
    setIsDrawing(true);
    setHasDrawn(true);
  };

  const draw = (e: React.MouseEvent | React.TouchEvent) => {
    if (!isDrawing) return;
    e.preventDefault();
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const pos = getPos(e);
    ctx.lineTo(pos.x, pos.y);
    ctx.stroke();
  };

  const stopDrawing = () => {
    if (!isDrawing) return;
    setIsDrawing(false);
    const canvas = canvasRef.current;
    if (canvas) {
      const dataUrl = canvas.toDataURL('image/png');
      setCurrentSigUrl(dataUrl);
      onSave(dataUrl);
    }
  };

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    setHasDrawn(false);
    setCurrentSigUrl(undefined);
  };

  const generateOfficialSeal = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Draw stylized signature
    ctx.strokeStyle = '#1e3a8a';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(30, 90);
    ctx.bezierCurveTo(70, 20, 110, 120, 150, 40);
    ctx.bezierCurveTo(180, 10, 220, 80, 260, 50);
    ctx.bezierCurveTo(290, 30, 310, 95, 330, 70);
    ctx.stroke();

    // Additional flourish
    ctx.beginPath();
    ctx.moveTo(40, 105);
    ctx.lineTo(310, 98);
    ctx.stroke();

    const dataUrl = canvas.toDataURL('image/png');
    setHasDrawn(true);
    setCurrentSigUrl(dataUrl);
    onSave(dataUrl);
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-xs font-medium text-slate-700">
        <span className="flex items-center gap-1.5 font-semibold text-slate-800">
          <span>{label}</span>
          <span className="text-slate-400 font-normal">({signerRole}: {signerName})</span>
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={generateOfficialSeal}
            className="flex items-center gap-1 text-indigo-700 hover:text-indigo-900 bg-indigo-50 px-2.5 py-1 rounded text-xs transition"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>درج امضای رسمی سیستمی</span>
          </button>
          <button
            type="button"
            onClick={clearCanvas}
            className="flex items-center gap-1 text-slate-600 hover:text-slate-900 bg-slate-100 px-2.5 py-1 rounded text-xs transition"
          >
            <RotateCcw className="w-3 h-3" />
            <span>پاک کردن</span>
          </button>
        </div>
      </div>

      <div className="relative border-2 border-dashed border-slate-300 rounded-lg bg-white overflow-hidden shadow-inner">
        <canvas
          ref={canvasRef}
          onMouseDown={startDrawing}
          onMouseMove={draw}
          onMouseUp={stopDrawing}
          onMouseLeave={stopDrawing}
          onTouchStart={startDrawing}
          onTouchMove={draw}
          onTouchEnd={stopDrawing}
          className="w-full h-[130px] cursor-crosshair touch-none"
        />

        {!hasDrawn && !currentSigUrl && (
          <div className="absolute inset-0 pointer-events-none flex flex-col items-center justify-center text-slate-400 text-xs">
            <span>جهت امضا با ماوس، قلم یا لمس اینجا ترسیم فرمایید</span>
            <span className="text-[11px] text-slate-400 mt-1">یا از دکمه «درج امضای رسمی» استفاده کنید</span>
          </div>
        )}

        {(hasDrawn || currentSigUrl) && (
          <div className="absolute bottom-2 left-2 pointer-events-none flex items-center gap-1 bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded text-[11px] font-medium">
            <Check className="w-3 h-3" />
            <span>امضا ثبت گردید</span>
          </div>
        )}
      </div>

      <p className="text-[11px] text-slate-500 flex items-center gap-1">
        <AlertCircle className="w-3 h-3 text-slate-400 shrink-0" />
        <span>امضای الکترونیکی ثبت شده مستقیماً در فرم صورت‌جلسه ارسالی به تهران الصاق خواهد شد.</span>
      </p>
    </div>
  );
};
