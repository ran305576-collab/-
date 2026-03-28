/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useCallback } from 'react';
import { Upload, Download, Grid3X3, RefreshCw, CheckCircle2, AlertCircle } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface CroppedFrame {
  id: number;
  dataUrl: string;
  blob: Blob;
}

export default function App() {
  const [originalImage, setOriginalImage] = useState<string | null>(null);
  const [frames, setFrames] = useState<CroppedFrame[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const processImage = useCallback(async (file: File) => {
    setIsProcessing(true);
    setError(null);
    setFrames([]);

    try {
      const img = new Image();
      const objectUrl = URL.createObjectURL(file);
      
      await new Promise((resolve, reject) => {
        img.onload = resolve;
        img.onerror = reject;
        img.src = objectUrl;
      });

      const { width, height } = img;

      // 验证是否能被3整除 (虽然用户说一定可以，但增加健壮性)
      if (width % 3 !== 0 || height % 3 !== 0) {
        console.warn('Image dimensions are not perfectly divisible by 3, but we will proceed with integer division.');
      }

      const frameWidth = Math.floor(width / 3);
      const frameHeight = Math.floor(height / 3);
      const newFrames: CroppedFrame[] = [];

      for (let row = 0; row < 3; row++) {
        for (let col = 0; col < 3; col++) {
          const canvas = document.createElement('canvas');
          canvas.width = frameWidth;
          canvas.height = frameHeight;
          const ctx = canvas.getContext('2d');

          if (!ctx) throw new Error('Could not get canvas context');

          // 裁剪逻辑: 从原图中按坐标切出 1/3
          ctx.drawImage(
            img,
            col * frameWidth, row * frameHeight, frameWidth, frameHeight, // 源坐标
            0, 0, frameWidth, frameHeight // 目标坐标
          );

          const dataUrl = canvas.toDataURL('image/png');
          
          // 获取 Blob 用于高质量下载
          const blob = await new Promise<Blob>((resolve) => {
            canvas.toBlob((b) => resolve(b!), 'image/png');
          });

          newFrames.push({
            id: row * 3 + col + 1,
            dataUrl,
            blob
          });
        }
      }

      setOriginalImage(objectUrl);
      setFrames(newFrames);
    } catch (err) {
      setError('处理图片时出错，请确保上传的是有效的图片文件。');
      console.error(err);
    } finally {
      setIsProcessing(false);
    }
  }, []);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) processImage(file);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (file) processImage(file);
  };

  const downloadFrame = (frame: CroppedFrame) => {
    const url = URL.createObjectURL(frame.blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `frame_${frame.id}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const downloadAll = async () => {
    for (const frame of frames) {
      downloadFrame(frame);
      // 稍微延迟一下防止浏览器拦截
      await new Promise(r => setTimeout(r, 100));
    }
  };

  const reset = () => {
    setOriginalImage(null);
    setFrames([]);
    setError(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  return (
    <div className="min-h-screen bg-[#f5f5f5] text-[#1a1a1a] font-sans p-4 md:p-8">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <header className="mb-12 text-center">
          <motion.div 
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            className="inline-flex items-center justify-center p-3 bg-white rounded-2xl shadow-sm mb-4"
          >
            <Grid3X3 className="w-8 h-8 text-[#4a4a4a]" />
          </motion.div>
          <h1 className="text-4xl font-light tracking-tight mb-2">Grid Splitter</h1>
          <p className="text-[#9e9e9e] text-sm uppercase tracking-widest">九宫格自动切图工具</p>
        </header>

        <main>
          <AnimatePresence mode="wait">
            {!originalImage ? (
              <motion.div
                key="upload"
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                onDragOver={(e) => e.preventDefault()}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                className="group relative cursor-pointer"
              >
                <div className="aspect-video bg-white rounded-[32px] border-2 border-dashed border-[#e5e5e5] group-hover:border-[#4a4a4a] transition-colors flex flex-col items-center justify-center p-12 text-center shadow-sm">
                  <div className="w-16 h-16 bg-[#f0f0f0] rounded-full flex items-center justify-center mb-6 group-hover:scale-110 transition-transform">
                    <Upload className="w-8 h-8 text-[#4a4a4a]" />
                  </div>
                  <h3 className="text-xl font-medium mb-2">点击或拖拽图片上传</h3>
                  <p className="text-[#9e9e9e] max-w-xs">支持 3x3 布局的规则图片，我们将自动为您切分为 9 张独立图片。</p>
                  <input 
                    type="file" 
                    ref={fileInputRef}
                    onChange={handleFileChange}
                    accept="image/*"
                    className="hidden"
                  />
                </div>
              </motion.div>
            ) : (
              <motion.div
                key="results"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="space-y-8"
              >
                {/* Actions Bar */}
                <div className="flex flex-wrap items-center justify-between gap-4 bg-white p-4 rounded-2xl shadow-sm border border-[#f0f0f0]">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-[#e8f5e9] rounded-full flex items-center justify-center">
                      <CheckCircle2 className="w-6 h-6 text-[#2e7d32]" />
                    </div>
                    <div>
                      <p className="font-medium">处理完成</p>
                      <p className="text-xs text-[#9e9e9e]">已成功切分为 9 个画幅</p>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button 
                      onClick={reset}
                      className="flex items-center gap-2 px-4 py-2 rounded-xl border border-[#e5e5e5] hover:bg-[#f5f5f5] transition-colors text-sm font-medium"
                    >
                      <RefreshCw className="w-4 h-4" />
                      重新上传
                    </button>
                    <button 
                      onClick={downloadAll}
                      className="flex items-center gap-2 px-6 py-2 rounded-xl bg-[#1a1a1a] text-white hover:bg-[#333] transition-colors text-sm font-medium shadow-lg shadow-black/10"
                    >
                      <Download className="w-4 h-4" />
                      全部下载
                    </button>
                  </div>
                </div>

                {/* Grid Preview */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {frames.map((frame, index) => (
                    <motion.div
                      key={frame.id}
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: index * 0.05 }}
                      className="group relative bg-white rounded-2xl overflow-hidden shadow-sm border border-[#f0f0f0]"
                    >
                      <div className="aspect-square bg-[#f9f9f9] flex items-center justify-center overflow-hidden">
                        <img 
                          src={frame.dataUrl} 
                          alt={`Frame ${frame.id}`}
                          className="w-full h-full object-contain"
                          referrerPolicy="no-referrer"
                        />
                      </div>
                      <div className="p-4 flex items-center justify-between">
                        <span className="text-xs font-mono text-[#9e9e9e]">frame_{frame.id}</span>
                        <button 
                          onClick={() => downloadFrame(frame)}
                          className="p-2 hover:bg-[#f5f5f5] rounded-lg transition-colors"
                          title="下载单张"
                        >
                          <Download className="w-4 h-4 text-[#4a4a4a]" />
                        </button>
                      </div>
                    </motion.div>
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Error Message */}
          <AnimatePresence>
            {error && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="mt-6 p-4 bg-red-50 border border-red-100 rounded-2xl flex items-center gap-3 text-red-700"
              >
                <AlertCircle className="w-5 h-5 flex-shrink-0" />
                <p className="text-sm">{error}</p>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Loading State */}
          {isProcessing && (
            <div className="fixed inset-0 bg-white/80 backdrop-blur-sm z-50 flex flex-col items-center justify-center">
              <div className="w-12 h-12 border-4 border-[#e5e5e5] border-t-[#1a1a1a] rounded-full animate-spin mb-4" />
              <p className="font-medium animate-pulse">正在处理图片...</p>
            </div>
          )}
        </main>

        {/* Footer */}
        <footer className="mt-20 pt-8 border-t border-[#e5e5e5] text-center">
          <p className="text-[#9e9e9e] text-xs">
            &copy; {new Date().getFullYear()} Grid Splitter. 保持原始分辨率，无损裁剪。
          </p>
        </footer>
      </div>
    </div>
  );
}
