import React, { useState, useRef, useEffect, useCallback } from 'react';
import { createRoot } from 'react-dom/client';
import { GoogleGenAI } from "@google/genai";
import { 
  Upload, 
  Image as ImageIcon, 
  Layers, 
  Settings, 
  Download, 
  RotateCcw, 
  RotateCw,
  Sparkles,
  Shirt,
  Coffee,
  ShoppingBag,
  Smartphone,
  Box,
  Layout,
  Sun,
  Camera,
  Home,
  Loader2,
  CheckCircle2,
  Plus,
  Minus,
  Trash2,
  ExternalLink,
  Eye,
  Undo2,
  Redo2,
  Square,
  ImagePlus,
  X,
  GripVertical,
  History,
  AlertCircle,
  Umbrella,
  Trees,
  Monitor,
  Cloudy,
  Move,
  Moon,
  Zap,
  Scissors
} from 'lucide-react';

// --- Types ---
type ProductType = 't-shirt' | 'hoodie' | 'mug' | 'tote' | 'phone case';
type SceneType = 'studio' | 'lifestyle' | 'flat-lay' | 'outdoor' | 'beach' | 'forest' | 'cozy office' | 'custom';
type OutlineStyle = 'solid' | 'dashed' | 'dotted';

interface ArtworkState {
  data: string;
  name: string;
  x: number; // Percentage 0-100
  y: number; // Percentage 0-100
  scale: number; // 0.1 to 2.0
  rotation: number; // Degrees 0-360
  opacity: number; // 0 to 1
  outlineThickness: number; // 1 to 5
  outlineStyle: OutlineStyle;
  shadowIntensity: number; // 0 to 1
  shadowOffsetX: number; // -20 to 20
  shadowOffsetY: number; // -20 to 20
}

interface MockupResult {
  id: string;
  url: string;
  product: ProductType;
  scene: string; 
  timestamp: number;
}

const PRODUCTS: { id: ProductType; icon: React.ElementType; label: string }[] = [
  { id: 't-shirt', icon: Shirt, label: 'Premium T-Shirt' },
  { id: 'hoodie', icon: Box, label: 'Heavy Hoodie' },
  { id: 'mug', icon: Coffee, label: 'Ceramic Mug' },
  { id: 'tote', icon: ShoppingBag, label: 'Cotton Tote' },
  { id: 'phone case', icon: Smartphone, label: 'Phone Case' },
];

const SCENES: { id: SceneType; icon: React.ElementType; label: string }[] = [
  { id: 'studio', icon: Layout, label: 'Studio Minimal' },
  { id: 'lifestyle', icon: Home, label: 'Urban Lifestyle' },
  { id: 'flat-lay', icon: Camera, label: 'Flat-Lay' },
  { id: 'outdoor', icon: Sun, label: 'Outdoor Natural' },
  { id: 'beach', icon: Umbrella, label: 'Beachside' },
  { id: 'forest', icon: Trees, label: 'Deep Forest' },
  { id: 'cozy office', icon: Monitor, label: 'Cozy Office' },
];

const MAX_HISTORY = 50;

const MockupMasterPro = () => {
  const [artwork, setArtwork] = useState<ArtworkState | null>(null);
  const [selectedProduct, setSelectedProduct] = useState<ProductType>('t-shirt');
  const [selectedScene, setSelectedScene] = useState<SceneType>('studio');
  const [customSceneData, setCustomSceneData] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [results, setResults] = useState<MockupResult[]>([]);
  const [isBatchMode, setIsBatchMode] = useState(false);
  const [batchProgress, setBatchProgress] = useState(0);
  const [bgBlur, setBgBlur] = useState(4); 
  const [printBleed, setPrintBleed] = useState(false);

  const [history, setHistory] = useState<ArtworkState[]>([]);
  const [historyIndex, setHistoryIndex] = useState(-1);
  const isInternalStateUpdate = useRef(false);

  const [isDragging, setIsDragging] = useState(false);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const workspaceRef = useRef<HTMLDivElement>(null);

  const [draggedGalleryItemIndex, setDraggedGalleryItemIndex] = useState<number | null>(null);
  const [dragOverGalleryItemIndex, setDragOverGalleryItemIndex] = useState<number | null>(null);

  const commitToHistory = useCallback((state: ArtworkState) => {
    setHistory(prev => {
      const newHistory = prev.slice(0, historyIndex + 1);
      newHistory.push(JSON.parse(JSON.stringify(state)));
      if (newHistory.length > MAX_HISTORY) newHistory.shift();
      return newHistory;
    });
    setHistoryIndex(prev => {
      const nextIndex = prev + 1;
      return nextIndex >= MAX_HISTORY ? MAX_HISTORY - 1 : nextIndex;
    });
  }, [historyIndex]);

  const handleUndo = useCallback(() => {
    if (historyIndex > 0) {
      const prevIndex = historyIndex - 1;
      const prevState = history[prevIndex];
      isInternalStateUpdate.current = true;
      setArtwork(prevState);
      setHistoryIndex(prevIndex);
    }
  }, [historyIndex, history]);

  const handleRedo = useCallback(() => {
    if (historyIndex < history.length - 1) {
      const nextIndex = historyIndex + 1;
      const nextState = history[nextIndex];
      isInternalStateUpdate.current = true;
      setArtwork(nextState);
      setHistoryIndex(nextIndex);
    }
  }, [historyIndex, history]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const isCtrl = e.ctrlKey || e.metaKey;
      if (isCtrl && e.key.toLowerCase() === 'z') {
        if (e.shiftKey) handleRedo(); else handleUndo();
        e.preventDefault();
      } else if (isCtrl && e.key.toLowerCase() === 'y') {
        handleRedo();
        e.preventDefault();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleUndo, handleRedo]);

  useEffect(() => {
    if (artwork && history.length === 0) commitToHistory(artwork);
  }, [artwork, history.length, commitToHistory]);

  useEffect(() => {
    const saved = localStorage.getItem('mockup_gallery');
    if (saved) try { setResults(JSON.parse(saved)); } catch (e) { console.error("Failed to load gallery", e); }
  }, []);

  useEffect(() => {
    if (results.length >= 0) localStorage.setItem('mockup_gallery', JSON.stringify(results.slice(0, 20)));
  }, [results]);

  const handleUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        const newState: ArtworkState = {
          data: event.target?.result as string,
          name: file.name,
          x: 50,
          y: 45,
          scale: 0.35,
          rotation: 0,
          opacity: 1.0,
          outlineThickness: 2,
          outlineStyle: 'solid',
          shadowIntensity: 0.3,
          shadowOffsetX: 4,
          shadowOffsetY: 6
        };
        setArtwork(newState);
        setHistory([newState]);
        setHistoryIndex(0);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleCustomSceneUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        setCustomSceneData(event.target?.result as string);
        setSelectedScene('custom');
      };
      reader.readAsDataURL(file);
    }
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    if (!artwork) return;
    setIsDragging(true);
    setDragOffset({ x: e.clientX, y: e.clientY });
    e.preventDefault();
  };

  const handleMouseMove = useCallback((e: MouseEvent) => {
    if (!isDragging || !artwork || !workspaceRef.current) return;
    const rect = workspaceRef.current.getBoundingClientRect();
    const movementX = ((e.clientX - dragOffset.x) / rect.width) * 100;
    const movementY = ((e.clientY - dragOffset.y) / rect.height) * 100;
    setArtwork(prev => prev ? ({
      ...prev,
      x: Math.max(0, Math.min(100, prev.x + movementX)),
      y: Math.max(0, Math.min(100, prev.y + movementY))
    }) : null);
    setDragOffset({ x: e.clientX, y: e.clientY });
  }, [isDragging, artwork, dragOffset]);

  const handleMouseUp = useCallback(() => {
    if (isDragging && artwork) commitToHistory(artwork);
    setIsDragging(false);
  }, [isDragging, artwork, commitToHistory]);

  useEffect(() => {
    if (isDragging) {
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
    } else {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    }
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isDragging, handleMouseMove, handleMouseUp]);

  const updateOutlineThickness = (val: number) => {
    if (!artwork) return;
    const nextState = { ...artwork, outlineThickness: Math.max(1, Math.min(5, val)) };
    setArtwork(nextState);
  };

  const updateOutlineStyle = (style: OutlineStyle) => {
    if (!artwork) return;
    const nextState = { ...artwork, outlineStyle: style };
    setArtwork(nextState);
    commitToHistory(nextState);
  };

  const handleSliderMouseUp = () => { if (artwork) commitToHistory(artwork); };

  const generateMockup = async (product: ProductType, scene: string): Promise<string | null> => {
    if (!artwork) return null;
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
      const artworkBase64 = artwork.data.split(',')[1];
      const blurPrompt = bgBlur === 0 ? "sharp focus, no background blur" : `a realistic background blur (bokeh) effect with an intensity equivalent to ${bgBlur}px radius, focusing attention on the product`;
      const shadowDescription = artwork.shadowIntensity > 0 
        ? `with a drop shadow of ${Math.round(artwork.shadowIntensity * 100)}% intensity, offset by X:${Math.round(artwork.shadowOffsetX)}px and Y:${Math.round(artwork.shadowOffsetY)}px to create realistic depth`
        : `with no additional drop shadow`;
      const bleedPrompt = printBleed ? "Include a standard 0.125 inch print bleed area around the product edges for professional printing." : "";
      
      let contentsParts: any[] = [{ inlineData: { data: artworkBase64, mimeType: 'image/png' } }];
      let prompt = "";

      if (scene === 'custom' && customSceneData) {
        const backgroundBase64 = customSceneData.split(',')[1];
        contentsParts.push({ inlineData: { data: backgroundBase64, mimeType: 'image/jpeg' } });
        prompt = `Create a realistic high-resolution product mockup for a ${product} perfectly integrated into the provided background scene image (the second image). 
        Map the first image (artwork) onto the product. Background should have ${blurPrompt}. Center X:${Math.round(artwork.x)}%, Y:${Math.round(artwork.y)}%. 
        Scale ${Math.round(artwork.scale * 100)}%, rotation ${Math.round(artwork.rotation)}°, opacity ${Math.round(artwork.opacity * 100)}%. ${shadowDescription}. ${bleedPrompt}`;
      } else {
        prompt = `Create a professional 3000px high-resolution product mockup for a ${product} in a ${scene} environment. 
        Map the provided artwork onto the ${product}. Background must have ${blurPrompt}. Center X:${Math.round(artwork.x)}%, Y:${Math.round(artwork.y)}%. 
        Scale ${Math.round(artwork.scale * 100)}%, rotation ${Math.round(artwork.rotation)}°, opacity ${Math.round(artwork.opacity * 100)}%. ${shadowDescription}. ${bleedPrompt}
        Follow fabric folds and lighting naturally.`;
      }

      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash-image',
        contents: { parts: [...contentsParts, { text: prompt }] },
        config: { imageConfig: { aspectRatio: "1:1" } }
      });

      const imagePart = response.candidates?.[0]?.content?.parts.find(p => p.inlineData);
      if (imagePart?.inlineData?.data) return `data:image/png;base64,${imagePart.inlineData.data}`;
    } catch (err) { console.error("API Error:", err); }
    return null;
  };

  const handleGenerate = async () => {
    if (!artwork) return;
    setIsGenerating(true);
    const url = await generateMockup(selectedProduct, selectedScene);
    if (url) setResults(prev => [{ id: Math.random().toString(36).substr(2, 9), url, product: selectedProduct, scene: selectedScene === 'custom' ? 'Custom' : selectedScene, timestamp: Date.now() }, ...prev]);
    setIsGenerating(false);
  };

  const handleBatchGenerate = async () => {
    if (!artwork) return;
    setIsBatchMode(true); setIsGenerating(true); setBatchProgress(0);
    const productIds = PRODUCTS.map(p => p.id);
    const batchResults: MockupResult[] = [];
    for (let i = 0; i < productIds.length; i++) {
      const url = await generateMockup(productIds[i], selectedScene);
      if (url) batchResults.push({ id: Math.random().toString(36).substr(2, 9), url, product: productIds[i], scene: selectedScene, timestamp: Date.now() });
      setBatchProgress(((i + 1) / productIds.length) * 100);
    }
    setResults(prev => [...batchResults, ...prev]);
    setIsGenerating(false); setIsBatchMode(false);
  };

  const downloadImage = (url: string, name: string) => {
    const link = document.createElement('a'); link.href = url; link.download = `MockupMaster_${name}.png`; link.click();
  };

  const clearGallery = () => { if (confirm("Clear all renders?")) { setResults([]); localStorage.removeItem('mockup_gallery'); } };

  const canUndo = historyIndex > 0;
  const canRedo = historyIndex < history.length - 1;
  const isHistoryFull = history.length >= MAX_HISTORY;

  const handleGalleryDragStart = (e: React.DragEvent, index: number) => { setDraggedGalleryItemIndex(index); e.dataTransfer.effectAllowed = 'move'; };
  const handleGalleryDragOver = (e: React.DragEvent, index: number) => { e.preventDefault(); setDragOverGalleryItemIndex(index); };
  const handleGalleryDrop = (e: React.DragEvent, index: number) => {
    e.preventDefault();
    if (draggedGalleryItemIndex === null || draggedGalleryItemIndex === index) { setDraggedGalleryItemIndex(null); setDragOverGalleryItemIndex(null); return; }
    const newResults = [...results];
    const [draggedItem] = newResults.splice(draggedGalleryItemIndex, 1);
    newResults.splice(index, 0, draggedItem);
    setResults(newResults); setDraggedGalleryItemIndex(null); setDragOverGalleryItemIndex(null);
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 font-sans selection:bg-indigo-500/30 pb-20">
      <nav className="border-b border-slate-800 bg-slate-900/50 backdrop-blur-md sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="p-2 bg-indigo-600 rounded-lg shadow-lg shadow-indigo-500/20"><Sparkles className="w-6 h-6 text-white" /></div>
            <span className="text-xl font-bold tracking-tight bg-gradient-to-r from-white to-slate-400 bg-clip-text text-transparent">MockupMaster <span className="text-indigo-400">Pro</span></span>
          </div>
          <div className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-400"><span className="px-3 py-1 bg-slate-800 rounded-full text-[10px] text-indigo-400 font-bold border border-slate-700 uppercase tracking-widest">Gemini 2.5 Flash</span></div>
          <a href="https://ai.google.dev/gemini-api/docs/billing" target="_blank" className="text-xs text-slate-500 hover:text-indigo-400 transition-colors flex items-center gap-1">Billing <ExternalLink className="w-3 h-3" /></a>
        </div>
      </nav>

      <main className="max-w-7xl mx-auto px-4 py-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-4 space-y-6">
          <section className="bg-slate-900 rounded-2xl p-6 border border-slate-800 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2"><Upload className="w-5 h-5 text-indigo-400" /><h2 className="font-semibold text-lg">Artwork</h2></div>
              {artwork && <button onClick={() => { setArtwork(null); setHistory([]); setHistoryIndex(-1); }} className="text-xs text-red-400 hover:text-red-300">Remove</button>}
            </div>
            <label className={`relative flex flex-col items-center justify-center w-full h-44 border-2 border-dashed rounded-xl cursor-pointer transition-all duration-300 overflow-hidden ${artwork ? 'border-indigo-500/50 bg-indigo-500/5' : 'border-slate-700 hover:border-indigo-500/50 hover:bg-slate-800'}`}>
              {artwork ? (
                <div className="flex flex-col items-center p-4">
                  <div className="w-24 h-24 bg-slate-800 rounded-lg overflow-hidden border border-slate-700 mb-2 p-1"><img src={artwork.data} className="w-full h-full object-contain" alt="Preview" /></div>
                  <span className="text-xs text-slate-400 truncate max-w-[200px]">{artwork.name}</span>
                </div>
              ) : (
                <div className="flex flex-col items-center text-center px-4">
                  <div className="p-3 bg-slate-800 rounded-full mb-3"><ImageIcon className="w-6 h-6 text-slate-400" /></div>
                  <p className="text-sm font-medium text-slate-300">Drop artwork here</p>
                  <p className="text-xs text-slate-500 mt-1">PNG transparency supported</p>
                </div>
              )}
              <input type="file" className="hidden" accept="image/png,image/jpeg" onChange={handleUpload} />
            </label>
          </section>

          <section className="bg-slate-900 rounded-2xl p-6 border border-slate-800 shadow-xl">
            <div className="flex items-center gap-2 mb-4"><Layers className="w-5 h-5 text-indigo-400" /><h2 className="font-semibold text-lg">Product</h2></div>
            <div className="space-y-2">
              {PRODUCTS.map((p) => (
                <button key={p.id} onClick={() => setSelectedProduct(p.id)} className={`w-full flex items-center gap-4 p-3 rounded-xl border transition-all duration-200 ${selectedProduct === p.id ? 'bg-indigo-600 border-indigo-500 shadow-lg shadow-indigo-600/20' : 'bg-slate-800/50 border-slate-700 hover:border-slate-600 text-slate-400'}`}>
                  <div className={`p-2 rounded-lg ${selectedProduct === p.id ? 'bg-white/20' : 'bg-slate-700'}`}><p.icon className="w-5 h-5" /></div>
                  <span className="text-sm font-medium">{p.label}</span>
                </button>
              ))}
            </div>
          </section>

          <section className="bg-slate-900 rounded-2xl p-6 border border-slate-800 shadow-xl">
            <div className="flex items-center gap-2 mb-4"><Settings className="w-5 h-5 text-indigo-400" /><h2 className="font-semibold text-lg">Scene</h2></div>
            <div className="grid grid-cols-2 gap-3 mb-4">
              {SCENES.map((s) => (
                <button key={s.id} onClick={() => setSelectedScene(s.id)} className={`flex flex-col items-center gap-3 p-4 rounded-xl border transition-all duration-200 ${selectedScene === s.id ? 'bg-indigo-600 border-indigo-500 shadow-lg shadow-indigo-600/20' : 'bg-slate-800/50 border-slate-700 hover:border-slate-600 text-slate-400'}`}>
                  <s.icon className="w-6 h-6" /><span className="text-xs font-medium text-center">{s.label}</span>
                </button>
              ))}
            </div>
            <div className="pt-2 border-t border-slate-800">
               <label className={`flex items-center gap-3 p-3 rounded-xl border cursor-pointer transition-all duration-200 ${selectedScene === 'custom' ? 'bg-indigo-600/20 border-indigo-500 text-indigo-300' : 'bg-slate-800/30 border-slate-800 hover:border-slate-700 text-slate-500'}`}>
                 <div className="w-10 h-10 bg-slate-800 rounded-lg overflow-hidden flex items-center justify-center border border-slate-700 flex-shrink-0">
                   {customSceneData ? <img src={customSceneData} className="w-full h-full object-cover" alt="Custom" /> : <ImagePlus className="w-5 h-5" />}
                 </div>
                 <div className="flex-1 text-left"><p className="text-xs font-bold uppercase tracking-tight">Custom BG</p></div>
                 <input type="file" className="hidden" accept="image/jpeg,image/png" onChange={handleCustomSceneUpload} />
               </label>
            </div>
          </section>

          <section className="bg-slate-900 rounded-2xl p-6 border border-slate-800 shadow-xl">
            <div className="flex items-center gap-2 mb-4"><Zap className="w-5 h-5 text-indigo-400" /><h2 className="font-semibold text-lg">Render Settings</h2></div>
            <div className="space-y-6">
              <div className="space-y-2">
                <div className="flex items-center justify-between"><span className="text-xs font-bold text-slate-400 uppercase tracking-widest flex items-center gap-2"><Cloudy className="w-3 h-3" /> Blur Intensity</span><span className="text-[10px] font-mono text-indigo-400">{bgBlur}px</span></div>
                <input type="range" min="0" max="15" step="1" value={bgBlur} onChange={(e) => setBgBlur(parseInt(e.target.value))} className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-indigo-500" />
                <div className="flex justify-between text-[8px] text-slate-600 font-black uppercase"><span>Sharp</span><span>Soft</span></div>
              </div>
              <div className="flex items-center justify-between p-3 bg-slate-800/50 rounded-xl border border-slate-800">
                <div className="flex items-center gap-3"><div className={`p-1.5 rounded-lg transition-colors ${printBleed ? 'bg-indigo-600' : 'bg-slate-700'}`}><Scissors className="w-3.5 h-3.5 text-white" /></div><p className="text-[10px] font-bold text-slate-200 uppercase">Print Bleed</p></div>
                <button onClick={() => setPrintBleed(!printBleed)} className={`w-10 h-5 rounded-full relative transition-all ${printBleed ? 'bg-indigo-500' : 'bg-slate-700'}`}><div className={`absolute top-1 w-3 h-3 bg-white rounded-full transition-all ${printBleed ? 'left-6' : 'left-1'}`} /></button>
              </div>
            </div>
          </section>

          <div className="flex flex-col gap-3 pt-2">
            <button onClick={handleGenerate} disabled={!artwork || isGenerating} className={`flex items-center justify-center gap-3 py-4 px-6 rounded-2xl font-bold transition-all ${!artwork || isGenerating ? 'bg-slate-800 text-slate-600 cursor-not-allowed border border-slate-700' : 'bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-xl shadow-indigo-600/20 active:scale-[0.98]'}`}>
              {isGenerating && !isBatchMode ? <><Loader2 className="w-5 h-5 animate-spin" />Rendering...</> : <><Sparkles className="w-5 h-5" />Render Selected</>}
            </button>
            <button onClick={handleBatchGenerate} disabled={!artwork || isGenerating} className={`flex items-center justify-center gap-3 py-4 px-6 rounded-2xl font-bold transition-all ${!artwork || isGenerating ? 'bg-slate-800 text-slate-600 cursor-not-allowed border border-slate-700' : 'bg-slate-900 border border-indigo-500/30 text-indigo-400 active:scale-[0.98]'}`}>
              {isBatchMode ? <div className="flex items-center gap-2"><Loader2 className="w-5 h-5 animate-spin" />Batch: {Math.round(batchProgress)}%</div> : <><Layout className="w-5 h-5" />Batch Render All</>}
            </button>
          </div>
        </div>

        <div className="lg:col-span-8 space-y-8">
          <section className="bg-slate-900 rounded-3xl overflow-hidden border border-slate-800 shadow-2xl h-[580px] flex flex-col relative group/workspace">
            <div className="p-4 border-b border-slate-800 flex items-center justify-between bg-slate-900/80 backdrop-blur-sm z-10">
              <div className="flex items-center gap-3"><div className="p-1.5 bg-indigo-500/10 rounded-md"><Layout className="w-4 h-4 text-indigo-400" /></div><div><h3 className="text-sm font-bold text-slate-200">Placement Guide</h3></div></div>
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-2 px-3 py-1 bg-slate-950/50 rounded-lg border border-slate-800/50 mr-2"><History className={`w-3 h-3 ${isHistoryFull ? 'text-amber-400' : 'text-slate-500'}`} /><span className="text-[10px] font-mono text-slate-500">{history.length}/{MAX_HISTORY}</span></div>
                <div className="flex items-center gap-1 bg-slate-800 rounded-xl p-1 border border-slate-700 mr-2">
                  <button onClick={handleUndo} disabled={!canUndo} className={`p-1.5 rounded-lg ${canUndo ? 'text-slate-200 hover:bg-slate-700' : 'text-slate-600 cursor-not-allowed'}`}><Undo2 className="w-4 h-4" /></button>
                  <button onClick={handleRedo} disabled={!canRedo} className={`p-1.5 rounded-lg ${canRedo ? 'text-slate-200 hover:bg-slate-700' : 'text-slate-600 cursor-not-allowed'}`}><Redo2 className="w-4 h-4" /></button>
                </div>
              </div>
            </div>

            <div ref={workspaceRef} className="flex-1 relative bg-slate-950 flex items-center justify-center overflow-hidden cursor-crosshair">
              <div className="absolute inset-0 transition-all duration-500" style={{ filter: `blur(${bgBlur}px)` }}>
                <div className="absolute inset-0 opacity-10 flex items-center justify-center pointer-events-none">
                  {selectedProduct === 't-shirt' && <Shirt className="w-80 h-80" />}
                  {selectedProduct === 'hoodie' && <Box className="w-80 h-80" />}
                  {selectedProduct === 'mug' && <Coffee className="w-80 h-80" />}
                  {selectedProduct === 'tote' && <ShoppingBag className="w-80 h-80" />}
                  {selectedProduct === 'phone case' && <Smartphone className="w-80 h-80" />}
                </div>
                {selectedScene === 'custom' && customSceneData && <img src={customSceneData} className="absolute inset-0 w-full h-full object-cover opacity-20 pointer-events-none" />}
              </div>
              <div className="absolute inset-0" style={{ backgroundImage: `radial-gradient(circle, #334155 1px, transparent 1px)`, backgroundSize: '32px 32px', opacity: 0.15 }} />

              {artwork ? (
                <div 
                  className={`absolute group cursor-move select-none ${isDragging ? 'z-50 cursor-grabbing' : 'transition-all duration-200'}`}
                  style={{
                    left: `${artwork.x}%`, top: `${artwork.y}%`,
                    transform: `translate(-50%, -50%) scale(${isDragging ? artwork.scale * 1.18 : artwork.scale}) rotate(${artwork.rotation}deg)`,
                    opacity: artwork.opacity,
                    filter: `drop-shadow(${artwork.shadowOffsetX}px ${artwork.shadowOffsetY}px ${Math.abs(artwork.shadowOffsetX) + Math.abs(artwork.shadowOffsetY)}px rgba(0,0,0,${artwork.shadowIntensity}))`
                  }}
                  onMouseDown={handleMouseDown}
                >
                  {isDragging && (
                    <div className="absolute -top-12 left-1/2 -translate-x-1/2 bg-indigo-600 text-white text-[10px] font-bold py-1 px-3 rounded-full shadow-xl flex items-center gap-2 whitespace-nowrap z-[60] border border-white/20">
                      X: {Math.round(artwork.x)}% Y: {Math.round(artwork.y)}%
                    </div>
                  )}
                  <div 
                    className={`relative p-2 rounded-lg transition-all duration-300 ${isDragging ? 'border-white bg-indigo-500/40 border-dotted shadow-[0_0_80px_rgba(99,102,241,0.6)]' : 'ring-4 ring-indigo-500/10'}`}
                    style={{ borderWidth: `${artwork.outlineThickness}px`, borderColor: isDragging ? 'white' : 'rgba(99, 102, 241, 0.4)', borderStyle: isDragging ? 'dotted' : artwork.outlineStyle }}
                  >
                    {isDragging && <div className="absolute inset-0 flex items-center justify-center pointer-events-none"><div className="p-2 bg-white text-indigo-600 rounded-full shadow-xl"><Move className="w-5 h-5" /></div></div>}
                    <img src={artwork.data} className={`max-w-[400px] h-auto pointer-events-none rounded-sm ${isDragging ? 'opacity-70' : ''}`} alt="Artwork" draggable={false} />
                  </div>
                </div>
              ) : (
                <div className="flex flex-col items-center text-slate-700"><Upload className="w-16 h-16 mb-4 opacity-10 animate-pulse" /><p className="text-sm font-medium">Select artwork to begin</p></div>
              )}

              {artwork && (
                <div className="absolute bottom-6 left-1/2 -translate-x-1/2 bg-slate-900/90 backdrop-blur-xl px-6 py-5 rounded-3xl border border-slate-800 shadow-2xl flex flex-col gap-5 z-20 md:min-w-[540px] max-h-[300px] overflow-y-auto scrollbar-hide">
                  <div className="grid grid-cols-2 gap-8">
                    <div className="flex flex-col gap-2"><span className="text-[10px] font-bold text-slate-500 uppercase flex items-center gap-2"><Layout className="w-3 h-3" /> Scale ({Math.round(artwork.scale * 100)}%)</span><input type="range" min="0.1" max="2.0" step="0.01" value={artwork.scale} onChange={(e) => setArtwork({...artwork, scale: parseFloat(e.target.value)})} onMouseUp={handleSliderMouseUp} className="w-full" /></div>
                    <div className="flex flex-col gap-2"><span className="text-[10px] font-bold text-slate-500 uppercase flex items-center gap-2"><RotateCw className="w-3 h-3" /> Rotate ({Math.round(artwork.rotation)}°)</span><input type="range" min="0" max="360" step="1" value={artwork.rotation} onChange={(e) => setArtwork({...artwork, rotation: parseInt(e.target.value)})} onMouseUp={handleSliderMouseUp} className="w-full" /></div>
                  </div>
                  <div className="pt-2 border-t border-slate-800/50">
                    <span className="text-[10px] font-bold text-slate-500 uppercase flex items-center gap-2 mb-2"><Square className="w-3 h-3" /> Border Thickness & Style</span>
                    <div className="flex items-center gap-4">
                      <div className="flex items-center gap-3 flex-1"><input type="range" min="1" max="5" step="1" value={artwork.outlineThickness} onChange={(e) => updateOutlineThickness(parseInt(e.target.value))} onMouseUp={handleSliderMouseUp} className="flex-1" /></div>
                      <select value={artwork.outlineStyle} onChange={(e) => updateOutlineStyle(e.target.value as OutlineStyle)} className="bg-slate-800 border border-slate-700 text-slate-300 text-[10px] font-bold uppercase py-1.5 px-3 rounded-lg outline-none hover:border-indigo-500 transition-colors">
                        <option value="solid">Solid</option><option value="dashed">Dashed</option><option value="dotted">Dotted</option>
                      </select>
                      <span className="text-[10px] font-mono text-indigo-400 w-10 text-right">{artwork.outlineThickness}px</span>
                    </div>
                  </div>
                  <div className="pt-2 border-t border-slate-800/50">
                    <span className="text-[10px] font-bold text-indigo-400 uppercase flex items-center gap-2 mb-3"><Moon className="w-3 h-3" /> Shadow Mapping</span>
                    <div className="grid grid-cols-2 gap-6">
                      <div className="flex flex-col gap-2"><span className="text-[9px] font-bold text-slate-500 uppercase tracking-widest">Intensity ({Math.round(artwork.shadowIntensity * 100)}%)</span><input type="range" min="0" max="1" step="0.01" value={artwork.shadowIntensity} onChange={(e) => setArtwork({...artwork, shadowIntensity: parseFloat(e.target.value)})} onMouseUp={handleSliderMouseUp} /></div>
                      <div className="flex flex-col gap-2"><span className="text-[9px] font-bold text-slate-500 uppercase tracking-widest">Offset X ({artwork.shadowOffsetX}px)</span><input type="range" min="-20" max="20" step="1" value={artwork.shadowOffsetX} onChange={(e) => setArtwork({...artwork, shadowOffsetX: parseInt(e.target.value)})} onMouseUp={handleSliderMouseUp} /></div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </section>

          <section className="space-y-6 pb-20">
            <div className="flex items-center justify-between"><div className="flex items-center gap-2"><CheckCircle2 className="w-5 h-5 text-indigo-400" /><h2 className="font-semibold text-lg">Output Gallery</h2></div>{results.length > 0 && <button onClick={clearGallery} className="p-2 text-red-500/60 hover:text-red-400"><Trash2 className="w-4 h-4" /></button>}</div>
            {results.length === 0 ? (
              <div className="h-64 border-2 border-dashed border-slate-900 rounded-3xl flex flex-col items-center justify-center text-slate-700 bg-slate-900/20"><Sparkles className="w-8 h-8 opacity-20 mb-2" /><p className="font-medium text-sm">No renders yet</p></div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {results.map((res, index) => (
                  <div key={res.id} draggable onDragStart={(e) => handleGalleryDragStart(e, index)} onDragOver={(e) => handleGalleryDragOver(e, index)} onDrop={(e) => handleGalleryDrop(e, index)} className={`group bg-slate-900 rounded-3xl overflow-hidden border transition-all duration-300 shadow-lg relative cursor-move ${draggedGalleryItemIndex === index ? 'opacity-40 grayscale scale-95' : 'opacity-100'} ${dragOverGalleryItemIndex === index ? 'border-indigo-500 ring-4 ring-indigo-500/20 scale-[1.02]' : 'border-slate-800'}`}>
                    <div className="aspect-square relative overflow-hidden bg-slate-950">
                      <img src={res.url} className="w-full h-full object-cover transition-transform duration-1000 group-hover:scale-110" alt="Mockup" />
                      <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-all duration-500 flex flex-col justify-end p-6 translate-y-4 group-hover:translate-y-0">
                        <div className="flex items-end justify-between gap-4">
                          <div>
                            <div className="flex items-center gap-2 mb-1"><span className="px-2 py-0.5 bg-indigo-500 text-[9px] font-black uppercase rounded text-white">{res.product}</span><span className="text-[9px] font-bold text-slate-400 uppercase">{res.scene}</span></div>
                            <p className="text-xs text-slate-500">Rendered {new Date(res.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</p>
                          </div>
                          <button onClick={() => downloadImage(res.url, res.product)} className="p-3 bg-white text-slate-950 rounded-xl hover:bg-indigo-500 hover:text-white transition-all shadow-xl"><Download className="w-5 h-5" /></button>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </main>

      <footer className="max-w-7xl mx-auto px-4 py-12 border-t border-slate-900 mt-12 flex flex-col md:flex-row items-center justify-between gap-6 opacity-30">
        <div className="flex items-center gap-2"><Sparkles className="w-5 h-5" /><span className="text-xs font-bold uppercase tracking-tighter">MockupMaster Pro v2.5</span></div>
        <p className="text-[10px] font-mono">&copy; 2024 DesignForge. Integrated with Google Gemini.</p>
      </footer>
    </div>
  );
};

const container = document.getElementById('root');
if (container) { const root = createRoot(container); root.render(<MockupMasterPro />); }
