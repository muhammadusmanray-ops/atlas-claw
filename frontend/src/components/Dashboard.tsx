import React, { useState, useEffect } from 'react';
import {
    Bot, Database, Cpu, TrendingUp, Terminal as TerminalIcon, Play,
    Zap, ShieldCheck, CloudCog, Network, Glasses, Settings, Mic, UploadCloud, Key, FileText,
    Radar, ShieldAlert, Activity, Server, HardDrive
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import {
    AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer
} from 'recharts';
import { useLiveSession } from '../hooks/useLiveSession';
import { ConnectionState } from '../types/voice';
import Visualizer from './voice/Visualizer';

const BASE_URL = 'http://localhost:5000';

const INITIAL_MOCK = [
    { name: 'Init', accuracy: 0.10 },
    { name: 'Warmup', accuracy: 0.45 },
    { name: 'Train 1', accuracy: 0.65 },
    { name: 'Train 2', accuracy: 0.82 },
    { name: 'Optimize', accuracy: 0.96 },
];

const AGENTS = [
    { id: 'master', name: 'Master Control', icon: <Cpu />, role: 'Orchestrator' },
    { id: 'data', name: 'Ingestor Unit', icon: <Database />, role: 'Data IO & Cleaning' },
    { id: 'trainer', name: 'Gluon Engine', icon: <TrendingUp />, role: 'Model Training' },
    { id: 'vision', name: 'Anomaly Scanner', icon: <Glasses />, role: 'Outlier Detection' },
    { id: 'intel', name: 'Neural Analyst', icon: <Network />, role: 'Insights Gen' },
    { id: 'deploy', name: 'Ops Agent', icon: <CloudCog />, role: 'Deployment' },
];

const Dashboard = () => {
    const [status, setStatus] = useState('IDLE');
    const [viewMode, setViewMode] = useState<'DASHBOARD' | 'INTEL_SCAN'>('DASHBOARD');
    const [logs, setLogs] = useState<string[]>(['[SYSTEM] Initializing Nvidia Quantum Core...']);
    const [accuracy, setAccuracy] = useState(0);
    const [chartData, setChartData] = useState(INITIAL_MOCK);
    const [activeAgent, setActiveAgent] = useState('master');
    const [showSettings, setShowSettings] = useState(false);
    const [showSecurity, setShowSecurity] = useState(false);
    const [showVoice, setShowVoice] = useState(false);
    const [apiKeys, setApiKeys] = useState({ gemini: '', groq: '', voice: '' });
    const [keyStatus, setKeyStatus] = useState({ gemini: false, groq: false, voice: false });
    const [csvPath, setCsvPath] = useState('');
    const [fileName, setFileName] = useState('');
    const [intelChatQuery, setIntelChatQuery] = useState('');
    const [intelChatResponse, setIntelChatResponse] = useState('Commander, visual data is synchronized. Waiting for query...');
    const [isIntelLoading, setIsIntelLoading] = useState(false);
    const [intelImage, setIntelImage] = useState<string | null>(null);
    const [intelBase64, setIntelBase64] = useState<string | null>(null);
    const fileInputRef = React.useRef<HTMLInputElement>(null);
    const intelFileInputRef = React.useRef<HTMLInputElement>(null);

    const { connect, disconnect, connectionState, messages, volume } = useLiveSession();

    const updateKeyStatus = async () => {
        try {
            const res = await fetch(`${BASE_URL}/get-keys`);
            const data = await res.json();
            setKeyStatus(data.status);
            setApiKeys(data.keys);
        } catch (err) {
            console.error("Key Status Error:", err);
        }
    };

    // Fetch Key Status on mount
    useEffect(() => {
        updateKeyStatus();
    }, []);

    const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        // 15MB file size limit
        const MAX_SIZE = 15 * 1024 * 1024;
        if (file.size > MAX_SIZE) {
            setLogs(prev => [...prev, `[ERROR] Uplink rejected: File '${file.name}' exceeds the 15MB neural buffer limit.`]);
            return;
        }

        setFileName(file.name);
        const formData = new FormData();
        formData.append('file', file);

        try {
            setLogs(prev => [...prev, `[SYSTEM] Preparing neural uplink for ${file.name}...`]);
            const res = await fetch(`${BASE_URL}/upload`, {
                method: 'POST',
                body: formData
            });
            const data = await res.json();
            if (data.status === 'SUCCESS') {
                setCsvPath(data.path);
                setLogs(prev => [...prev, `[SUCCESS] File buffered at ${data.path}`]);
            }
        } catch (err) {
            setLogs(prev => [...prev, `[ERROR] Uplink failed: ${err}`]);
        }
    };

    const handleIntelFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onloadend = () => {
            const base64String = reader.result as string;
            setIntelImage(base64String);
            setIntelBase64(base64String.split(',')[1]); // Just the base64 part
        };
        reader.readAsDataURL(file);
    };

    const runIntelQuery = async () => {
        if (!intelChatQuery.trim() && !intelBase64) return;
        setIsIntelLoading(true);
        setIntelChatResponse('Analyzing multispectral data via Gemini 1.5 Flash...');
        try {
            const res = await fetch(`${BASE_URL}/intel-query`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    query: intelChatQuery || "Analyze this image and provide a tactical report.",
                    image: intelBase64
                })
            });
            const data = await res.json();
            setIntelChatResponse(data.answer || data.message || 'Error communicating with Neural Engine.');
        } catch (err) {
            setIntelChatResponse('System Error: AI Neural Uplink is offline.');
        } finally {
            setIsIntelLoading(false);
            setIntelChatQuery('');
        }
    };

    // Poll backend status
    useEffect(() => {
        let interval: ReturnType<typeof setInterval>;
        if (status === 'RUNNING') {
            interval = setInterval(async () => {
                try {
                    const res = await fetch(`${BASE_URL}/status`);
                    if (res.ok) {
                        const data = await res.json();
                        setStatus(data.status);
                        setLogs(data.logs || []);

                        const latestLog = data.logs[data.logs.length - 1] || "";
                        if (latestLog.includes('cleaner') || latestLog.includes('Data')) setActiveAgent('data');
                        else if (latestLog.includes('train') || latestLog.includes('Gluon')) setActiveAgent('trainer');
                        else if (latestLog.includes('intel') || latestLog.includes('Neural')) setActiveAgent('intel');
                    }
                } catch (err) {
                    console.error("Pipeline Sync Error:", err);
                }
            }, 1000);
        }
        return () => clearInterval(interval);
    }, [status]);

    useEffect(() => {
        if (status === 'COMPLETED') {
            fetch(`${BASE_URL}/metrics`)
                .then(r => r.json())
                .then(data => {
                    if (data && data.accuracy_scores) {
                        const bestAcc = data.accuracy_scores.WeightedEnsemble || data.accuracy_scores.XGBoost || 0;
                        setAccuracy(bestAcc * 100);
                        const newChart = Object.keys(data.accuracy_scores).map(k => ({
                            name: k.substring(0, 10),
                            accuracy: data.accuracy_scores[k]
                        }));
                        setChartData(newChart);
                    }
                }).catch(() => { });
        }
    }, [status]);

    const saveApiKeys = async () => {
        try {
            const res = await fetch(`${BASE_URL}/save-keys`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(apiKeys)
            });
            if (res.ok) {
                setLogs(prev => [...prev, `[SYSTEM] API Gateway Mux synchronized successfully.`]);
                setShowSettings(false);
                // Refresh status
                updateKeyStatus();
            }
        } catch (err) {
            setLogs(prev => [...prev, `[ERROR] Failed to sync keys: ${err}`]);
        }
    };

    const runPipeline = async () => {
        try {
            setStatus('RUNNING');
            setActiveAgent('master');
            await fetch(`${BASE_URL}/execute`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ task: 'full', csv_path: csvPath })
            });
        } catch (err) {
            setLogs(prev => [...prev, `[ERROR] Connection refused. ${err}`]);
            setStatus('ERROR');
        }
    };

    return (
        <div className="min-h-screen p-4 lg:p-8 space-y-6 relative flex">
            <input
                type="file"
                ref={fileInputRef}
                className="hidden"
                accept=".csv,.pdf"
                onChange={handleFileChange}
            />

            {/* Side Action Bar (Gear + Voice) - MOVED TO LEFT */}
            <div className="hidden lg:flex flex-col gap-4 fixed left-6 top-1/4 z-50">
                <button
                    onClick={() => setViewMode('DASHBOARD')}
                    className={`p-3 bg-panel border-2 rounded-xl transition-all shadow-glow flex flex-col items-center justify-center gap-1 group ${viewMode === 'DASHBOARD' ? 'border-nvidia' : 'border-slate-800'}`}
                >
                    <Bot className={viewMode === 'DASHBOARD' ? 'text-nvidia' : 'text-slate-500'} size={24} />
                    <span className={`text-[9px] font-mono uppercase ${viewMode === 'DASHBOARD' ? 'text-nvidia' : 'text-slate-500'}`}>Nexus</span>
                </button>
                <button
                    onClick={() => setViewMode('INTEL_SCAN')}
                    className={`p-3 bg-panel border-2 rounded-xl transition-all shadow-glow flex flex-col items-center justify-center gap-1 group ${viewMode === 'INTEL_SCAN' ? 'border-nvidia' : 'border-slate-800'}`}
                >
                    <Radar className={viewMode === 'INTEL_SCAN' ? 'text-nvidia animate-pulse-slow' : 'text-slate-500'} size={24} />
                    <span className={`text-[9px] font-mono uppercase ${viewMode === 'INTEL_SCAN' ? 'text-nvidia' : 'text-slate-500'}`}>Intel Scan</span>
                </button>
                <button
                    onClick={() => setShowSecurity(!showSecurity)}
                    className="p-3 bg-panel border-2 border-toxic rounded-xl hover:bg-toxic/20 transition-all shadow-glow-toxic flex flex-col items-center justify-center gap-1 group"
                >
                    <ShieldAlert className="text-toxic group-hover:scale-110 transition-transform" size={24} />
                    <span className="text-[9px] font-mono text-toxic uppercase">Security</span>
                </button>
                <button
                    onClick={() => setShowVoice(true)}
                    className="p-3 bg-panel border-2 border-toxic rounded-xl hover:bg-toxic/20 transition-all shadow-glow-toxic flex flex-col items-center justify-center gap-1"
                >
                    <Mic className="text-toxic" size={24} />
                    <span className="text-[9px] font-mono text-toxic uppercase">Voice Engine</span>
                </button>
            </div>

            {/* API Settings Modal */}
            <AnimatePresence>
                {showSettings && (
                    <motion.div
                        initial={{ opacity: 0, scale: 0.95 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.95 }}
                        className="fixed inset-0 z-40 flex items-center justify-center bg-black/60 backdrop-blur-sm"
                    >
                        <div className="bg-panel border border-nvidia p-6 rounded-2xl w-[400px] shadow-glow">
                            <div className="flex justify-between items-center mb-6 border-b border-nvidia/30 pb-3">
                                <h3 className="text-lg font-mono font-bold flex items-center gap-2">
                                    <Key size={18} className="text-nvidia" /> API Gateway Mux
                                </h3>
                                <button onClick={() => setShowSettings(false)} className="text-slate-400 hover:text-white">✕</button>
                            </div>

                            <div className="space-y-4">
                                <div>
                                    <div className="flex justify-between">
                                        <label className="text-xs font-mono text-nvidia mb-1 block uppercase">Gemini 1.5 Flash 2.0 Key</label>
                                        {keyStatus.gemini && <span className="text-[10px] text-toxic font-mono">CONNECTED</span>}
                                    </div>
                                    <input type="password" placeholder="sk-..." className="w-full bg-black border border-slate-700 p-2 rounded text-sm text-white focus:border-nvidia outline-none"
                                        value={apiKeys.gemini} onChange={e => setApiKeys({ ...apiKeys, gemini: e.target.value })} />
                                </div>
                                <div>
                                    <div className="flex justify-between">
                                        <label className="text-xs font-mono text-nvidia mb-1 block uppercase">Groq Llama-3 Brain Key</label>
                                        {keyStatus.groq && <span className="text-[10px] text-toxic font-mono">CONNECTED</span>}
                                    </div>
                                    <input type="password" placeholder="gsk_..." className="w-full bg-black border border-slate-700 p-2 rounded text-sm text-white focus:border-nvidia outline-none"
                                        value={apiKeys.groq} onChange={e => setApiKeys({ ...apiKeys, groq: e.target.value })} />
                                </div>
                                <div>
                                    <div className="flex justify-between">
                                        <label className="text-xs font-mono text-toxic mb-1 block uppercase">Voice Synthesis Key</label>
                                        {keyStatus.voice && <span className="text-[10px] text-toxic font-mono">CONNECTED</span>}
                                    </div>
                                    <input type="password" placeholder="Elevin/OpenAI TTS..." className="w-full bg-black border border-slate-700 p-2 rounded text-sm text-white focus:border-toxic outline-none"
                                        value={apiKeys.voice} onChange={e => setApiKeys({ ...apiKeys, voice: e.target.value })} />
                                </div>
                                <button onClick={saveApiKeys} className="w-full bg-nvidia text-black font-bold py-2 rounded mt-2 hover:bg-nvidia/80 transition uppercase text-sm">Save Configs</button>
                            </div>
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* Voice Uplink Modal */}
            <AnimatePresence>
                {showVoice && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md"
                    >
                        <div className="relative w-full max-w-4xl p-8 flex flex-col items-center">
                            <button
                                onClick={() => { disconnect(); setShowVoice(false); }}
                                className="absolute top-0 right-0 p-4 text-slate-400 hover:text-white"
                            >
                                ✕ CLOSE UPLINK
                            </button>

                            <div className="text-center mb-12">
                                <h2 className="text-4xl font-black text-white tracking-widest uppercase">Voice Uplink</h2>
                                <p className="text-nvidia font-mono text-xs tracking-[0.5em] uppercase mt-2">Gemini Multimodal Live Neural Link</p>
                            </div>

                            <Visualizer
                                volume={volume}
                                state={connectionState}
                                onToggle={() => connectionState === ConnectionState.CONNECTED ? disconnect() : connect(apiKeys.gemini)}
                            />

                            <div className="mt-12 w-full max-w-2xl glass-panel p-6 min-h-[120px] border-t-2 border-nvidia/50">
                                <div className="text-[10px] text-nvidia font-mono uppercase tracking-widest mb-4">Live Neural Transcript</div>
                                {messages.length > 0 ? (
                                    <div className="space-y-2 h-24 overflow-y-auto pr-4 custom-scrollbar">
                                        <p className="text-lg font-medium text-white leading-relaxed">
                                            "{messages[messages.length - 1].text}"
                                        </p>
                                    </div>
                                ) : (
                                    <p className="text-slate-500 italic text-center mt-4">Waiting for neural synchronization...</p>
                                )}
                            </div>
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* Security Architecture Modal */}
            <AnimatePresence>
                {showSecurity && (
                    <motion.div
                        initial={{ opacity: 0, scale: 0.95 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.95 }}
                        className="fixed inset-0 z-40 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
                    >
                        <div className="bg-panel border border-toxic p-8 rounded-2xl w-full max-w-2xl shadow-glow-toxic overflow-hidden relative">
                            <div className="scan-line !bg-toxic/20"></div>
                            <div className="flex justify-between items-center mb-8 border-b border-toxic/30 pb-4">
                                <div>
                                    <h3 className="text-xl font-mono font-bold flex items-center gap-3 text-white">
                                        <ShieldAlert size={24} className="text-toxic" /> ENTERPRISE SHIELD ARCHITECTURE
                                    </h3>
                                    <p className="text-[10px] text-toxic font-mono uppercase mt-1 tracking-widest">High-Performance Data Infrastructure</p>
                                </div>
                                <button onClick={() => setShowSecurity(false)} className="text-slate-400 hover:text-white transition-colors">✕</button>
                            </div>

                            <div className="grid md:grid-cols-2 gap-4">
                                <div className="p-4 bg-black/40 border border-slate-800 rounded-xl hover:border-toxic/50 transition-colors group">
                                    <Database className="text-toxic mb-3 group-hover:scale-110 transition-transform" size={20} />
                                    <h4 className="text-xs font-bold text-white mb-2 uppercase">Neon DB (PostgreSQL)</h4>
                                    <p className="text-[10px] text-slate-400 font-mono leading-relaxed">Serverless vector-ready engine. Perfect for scaling mission data with zero cold starts.</p>
                                </div>
                                <div className="p-4 bg-black/40 border border-slate-800 rounded-xl hover:border-toxic/50 transition-colors group">
                                    <ShieldCheck className="text-toxic mb-3 group-hover:scale-110 transition-transform" size={20} />
                                    <h4 className="text-xs font-bold text-white mb-2 uppercase">Supabase (Auth & Realtime)</h4>
                                    <p className="text-[10px] text-slate-400 font-mono leading-relaxed">Enterprise authentication, real-time Row Level Security (RLS), and dynamic edge storage.</p>
                                </div>
                                <div className="p-4 bg-black/40 border border-slate-800 rounded-xl hover:border-toxic/50 transition-colors group">
                                    <Activity className="text-toxic mb-3 group-hover:scale-110 transition-transform" size={20} />
                                    <h4 className="text-xs font-bold text-white mb-2 uppercase">Pinecone Vector</h4>
                                    <p className="text-[10px] text-slate-400 font-mono leading-relaxed">Neural Embedding Memory for RAG-based context retrieval and mission history.</p>
                                </div>
                                <div className="p-4 bg-black/40 border border-slate-800 rounded-xl hover:border-toxic/50 transition-colors group">
                                    <Zap className="text-toxic mb-3 group-hover:scale-110 transition-transform" size={20} />
                                    <h4 className="text-xs font-bold text-white mb-1 uppercase">Redis Cache</h4>
                                    <p className="text-[10px] text-slate-400 font-mono leading-relaxed">Ultra-low latency buffer for Real-time Neural Voice & High-freq logs.</p>
                                </div>
                            </div>

                            <div className="mt-6 p-4 bg-black/60 rounded-xl border border-toxic/20">
                                <h4 className="text-[10px] font-mono text-toxic uppercase font-bold mb-3 flex items-center gap-2">
                                    <TerminalIcon size={12} /> Neural Security Snippet (Supabase Integration)
                                </h4>
                                <pre className="text-[9px] font-mono text-slate-300 leading-tight overflow-x-auto whitespace-pre">
                                    {`const { data, error } = await supabase.auth.signInWithPassword({
  email: 'commander@nexus.ai',
  password: 'neural_auth_v4',
  options: {
    data: { security_level: 'TIER-3', location: 'GLOBAL' }
  }
});`}
                                </pre>
                            </div>

                            <div className="mt-6 p-4 bg-toxic/10 border border-toxic/20 rounded-xl flex items-start gap-4">
                                <div className="p-2 bg-toxic/20 rounded-lg">
                                    <ShieldCheck size={20} className="text-toxic" />
                                </div>
                                <div>
                                    <h4 className="text-[10px] font-mono text-white uppercase font-bold tracking-widest">Active Security Protocol: TIER-3 AES</h4>
                                    <p className="text-[9px] text-slate-400 font-mono leading-relaxed mt-1">
                                        All neural uplinks are guarded by Supabase RLS policies and Neon DB serverless branching for isolated production environments.
                                    </p>
                                </div>
                            </div>
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>


            {/* Main Content Area */}
            <div className="w-full max-w-[1400px] lg:pl-[80px] mx-auto space-y-6">

                {/* Header Row */}
                <header className="flex flex-col md:flex-row justify-between items-center glass-panel p-4 border-l-4 border-l-nvidia gap-4">
                    <div className="flex items-center gap-4">
                        <div className="p-3 bg-nvidia/20 rounded-xl">
                            <Bot className="text-nvidia w-10 h-10" />
                        </div>
                        <div>
                            <h1 className="text-3xl font-bold tracking-tighter glow-text uppercase">Cortex AI Ensemble</h1>
                            <p className="text-xs text-nvidia uppercase tracking-[0.2em] font-mono">Autonomous Enterprise Intelligence V2</p>
                        </div>
                    </div>
                    <div className="flex items-center gap-4">
                        <div className="flex items-center gap-2 px-4 py-2 bg-black rounded-lg border border-slate-700 min-w-[120px] justify-center">
                            <div className={`w-2.5 h-2.5 rounded-full ${status === 'RUNNING' ? 'bg-toxic animate-ping' : 'bg-nvidia'}`} />
                            <span className="text-sm font-mono tracking-widest uppercase">{status}</span>
                        </div>
                    </div>
                </header>

                {/* Top Action Bar (Upload + Run) */}
                <div className="glass-panel p-4 flex flex-col lg:flex-row items-center justify-between gap-4 border border-slate-800">
                    <div className="flex-1 flex items-center gap-4 w-full">
                        <div className="flex-1 relative">
                            <input
                                type="text"
                                placeholder="Paste raw CSV data or absolute path here..."
                                value={fileName ? `[ATTACHED]: ${fileName}` : csvPath}
                                onChange={(e) => {
                                    setCsvPath(e.target.value);
                                    setFileName(''); // Clear file icon if user manually edits
                                }}
                                className={`w-full bg-black border border-slate-700 rounded-lg p-3 pl-10 text-sm focus:border-nvidia outline-none font-mono ${fileName ? 'text-nvidia font-bold' : 'text-white'}`}
                            />
                            {fileName ? (
                                <FileText className="absolute left-3 top-3.5 text-nvidia animate-pulse" size={18} />
                            ) : (
                                <UploadCloud className="absolute left-3 top-3.5 text-slate-500" size={18} />
                            )}
                        </div>
                        <button
                            onClick={() => fileInputRef.current?.click()}
                            className="bg-slate-800 hover:bg-slate-700 text-white px-4 py-3 rounded-lg font-mono text-sm border border-slate-600 transition"
                        >
                            Browse Local
                        </button>
                    </div>

                    <div className="flex w-full lg:w-auto gap-3">
                        <button
                            onClick={runPipeline}
                            disabled={status === 'RUNNING'}
                            className="flex-1 lg:flex-none flex items-center justify-center gap-2 bg-nvidia hover:bg-[#5a8c00] text-black px-10 py-3 rounded-lg font-bold transition-all shadow-glow tracking-widest disabled:opacity-50 text-base"
                        >
                            <Play size={22} fill="currentColor" /> {status === 'RUNNING' ? 'ORCHESTRATING...' : 'EXECUTE MISSION'}
                        </button>

                        {status === 'COMPLETED' && (
                            <button
                                onClick={() => window.open(`${BASE_URL}/report.pdf`, '_blank')}
                                className="flex-1 lg:flex-none flex items-center justify-center gap-2 bg-white text-black px-6 py-3 rounded-lg font-bold transition-all hover:bg-zinc-300 shadow-glow tracking-widest text-base uppercase"
                            >
                                <FileText size={20} /> VIEW PDF
                            </button>
                        )}
                    </div>
                </div>

                {/* Main Split Grid */}
                {viewMode === 'DASHBOARD' ? (
                    <div className="grid grid-cols-12 gap-6">

                        {/* LEFTSIDE (Col 9) - Graphs, Stats, Nexus */}
                        <div className="col-span-12 lg:col-span-9 flex flex-col gap-6">

                            {/* Upper row in Leftside - Graph + Stats */}
                            <div className="grid grid-cols-12 gap-6">
                                {/* Area Chart */}
                                <div className="col-span-12 xl:col-span-8 glass-panel p-6 h-[350px] relative robotic-border">
                                    <div className="scan-line" />
                                    <h3 className="text-sm font-mono mb-6 flex items-center gap-2 text-slate-300">
                                        <TrendingUp size={18} className="text-nvidia" /> NEURAL GRADIENT DESCENT CURVE
                                    </h3>
                                    <ResponsiveContainer width="100%" height="85%">
                                        <AreaChart data={chartData}>
                                            <defs>
                                                <linearGradient id="colorAcc" x1="0" y1="0" x2="0" y2="1">
                                                    <stop offset="5%" stopColor="#76b900" stopOpacity={0.4} />
                                                    <stop offset="95%" stopColor="#76b900" stopOpacity={0} />
                                                </linearGradient>
                                            </defs>
                                            <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
                                            <XAxis dataKey="name" stroke="#64748b" fontSize={12} tickLine={false} axisLine={false} />
                                            <YAxis stroke="#64748b" fontSize={12} tickLine={false} axisLine={false} />
                                            <Tooltip
                                                contentStyle={{ backgroundColor: '#0f172a', borderColor: '#1e293b', color: '#fff' }}
                                            />
                                            <Area type="monotone" dataKey="accuracy" stroke="#76b900" strokeWidth={3} fillOpacity={1} fill="url(#colorAcc)" />
                                        </AreaChart>
                                    </ResponsiveContainer>
                                </div>

                                {/* Stats */}
                                <div className="col-span-12 xl:col-span-4 flex flex-col gap-6">
                                    <div className="glass-panel p-6 flex-1 flex flex-col items-center justify-center border border-nvidia/30 shadow-glow bg-black/40">
                                        <ShieldCheck className="text-toxic w-12 h-12 mb-4 drop-shadow-[0_0_10px_rgba(57,255,20,0.5)]" />
                                        <span className="text-[10px] uppercase tracking-[0.2em] font-mono text-nvidia mb-2 text-center">Ensemble Validation</span>
                                        <span className="text-4xl font-black text-white glow-text">{accuracy > 0 ? (accuracy.toFixed(1)) : '0.0'}%</span>
                                    </div>
                                    <div className="glass-panel p-6 flex-1 border border-slate-800">
                                        <h3 className="text-xs font-mono mb-3 uppercase text-slate-400">Vercel Edge Link</h3>
                                        <p className="text-[10px] text-slate-300 leading-relaxed mb-4 font-mono">
                                            System ready for scale. Edge endpoints established.
                                        </p>
                                        <div className="w-full bg-slate-900 rounded-full h-2 mb-2 p-[1px] border border-slate-700">
                                            <div className="bg-nvidia h-full rounded-full transition-all duration-1000" style={{ width: accuracy > 0 ? '100%' : '20%' }}></div>
                                        </div>
                                        <div className="flex justify-between items-center text-[9px] uppercase font-mono tracking-widest">
                                            <span className={accuracy > 0 ? 'text-nvidia' : 'text-slate-500'}>Status</span>
                                            <span className={accuracy > 0 ? 'text-nvidia' : 'text-slate-500'}>{accuracy > 0 ? 'ACTIVE/DEPLOYED' : 'WAITING FOR DATA'}</span>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            {/* Wide Table Event Nexus */}
                            <div className="glass-panel p-0 overflow-hidden border-t-2 border-t-nvidia flex-1">
                                <div className="bg-slate-900/50 p-3 border-b border-slate-800 flex justify-between items-center">
                                    <div className="flex items-center gap-2">
                                        <TerminalIcon size={16} className="text-nvidia" />
                                        <span className="text-xs font-mono font-bold uppercase tracking-widest">Event Nexus Console</span>
                                    </div>
                                    <span className="text-[10px] font-mono text-slate-500">{logs.length} Operations Indexed</span>
                                </div>
                                <div className="p-4 font-mono text-[11px] leading-relaxed h-[300px] overflow-y-auto bg-black/80 space-y-1">
                                    {logs.map((log, i) => {
                                        let colorClass = 'text-slate-300';
                                        if (log.includes('SUCCESS') || log.includes('COMPLETED')) colorClass = 'text-toxic font-bold';
                                        else if (log.includes('AGENT')) colorClass = 'text-nvidia';
                                        else if (log.includes('BRIDGE')) colorClass = 'text-blue-400';
                                        else if (log.includes('ERROR') || log.includes('FAIL')) colorClass = 'text-red-500';
                                        else if (log.includes('GROQ')) colorClass = 'text-purple-400';

                                        return (
                                            <div key={i} className="flex gap-4 p-1 hover:bg-slate-900/50 rounded transition-colors group">
                                                <span className="text-slate-600 opacity-50 select-none group-hover:opacity-100 w-16">[{i.toString().padStart(4, '0')}]</span>
                                                <span className={`${colorClass} flex-1`}>{log}</span>
                                            </div>
                                        );
                                    })}
                                    {status === 'RUNNING' && (
                                        <div className="flex gap-4 p-1">
                                            <span className="text-slate-600 opacity-50 w-16">[{logs.length.toString().padStart(4, '0')}]</span>
                                            <span className="text-nvidia animate-pulse">_ blinking cursor...</span>
                                        </div>
                                    )}
                                </div>
                            </div>

                        </div>

                        {/* RIGHTSIDE (Col 3) - Swarm Operatives N8N Flow */}
                        <div className="col-span-12 lg:col-span-3">
                            <div className="glass-panel p-4 h-full border-t-2 border-slate-800 flex flex-col">
                                <h3 className="text-xs font-mono text-slate-500 uppercase flex items-center gap-2 mb-6 pl-2">
                                    <Network size={14} className="text-nvidia" /> Swarm Operatives
                                </h3>
                                <div className="flex flex-col items-center flex-1 py-4">
                                    {AGENTS.map((agent, index) => {
                                        const isActive = activeAgent === agent.id;
                                        const pastActive = ['master', 'data', 'trainer', 'vision', 'intel', 'deploy'].indexOf(activeAgent) > index;
                                        const isComplete = status === 'COMPLETED';

                                        // Color logic: Idle (default), Working (Yellow Pulse), Completed (Solid Gold/Yellow)
                                        const borderColor = (isActive || pastActive || isComplete) ? 'border-yellow-500' : 'border-slate-800';
                                        const glowClass = (isActive) ? 'shadow-yellow-500/30' : (pastActive || isComplete) ? 'shadow-none' : '';

                                        return (
                                            <React.Fragment key={agent.id}>
                                                <div
                                                    className={`w-full p-4 rounded-xl border-2 flex items-center gap-4 transition-all relative overflow-hidden bg-black/40 ${borderColor} ${glowClass} ${isActive ? 'ring-2 ring-yellow-500/30 shadow-lg' : ''} ${!isActive && (pastActive || isComplete) ? 'opacity-100' : isActive ? 'opacity-100' : 'opacity-70'}`}
                                                >
                                                    {isActive && (
                                                        <div className="absolute top-0 left-0 w-1.5 h-full bg-yellow-500 animate-pulse" />
                                                    )}
                                                    <div className={`p-2 rounded-lg ${isActive ? 'text-black bg-yellow-500 shadow-lg' : (pastActive || isComplete) ? 'text-yellow-500 bg-slate-900 border border-yellow-500/50' : 'text-slate-500 bg-slate-900 border border-slate-800'}`}>
                                                        {React.cloneElement(agent.icon, { size: 20 })}
                                                    </div>
                                                    <div className="text-left flex-1 min-w-0">
                                                        <div className={`text-[10px] uppercase font-bold tracking-widest truncate ${isActive || pastActive || isComplete ? 'text-yellow-500' : 'text-slate-500'}`}>{agent.role}</div>
                                                        <div className={`text-sm font-bold truncate ${isActive || pastActive || isComplete ? 'text-white' : 'text-slate-300'}`}>{agent.name}</div>
                                                    </div>
                                                </div>

                                                {/* Connecting Wire */}
                                                {index < AGENTS.length - 1 && (
                                                    <div className="w-1 h-8 bg-slate-800 relative z-0">
                                                        {(isActive || pastActive || isComplete) && (
                                                            <motion.div
                                                                initial={{ height: 0 }}
                                                                animate={{ height: "100%" }}
                                                                className={`absolute top-0 left-0 w-full bg-yellow-500 ${isActive ? 'animate-pulse' : ''}`}
                                                            />
                                                        )}
                                                    </div>
                                                )}
                                            </React.Fragment>
                                        );
                                    })}
                                </div>
                            </div>
                        </div>

                    </div>
                ) : (
                    <motion.div
                        initial={{ opacity: 0, x: 20 }}
                        animate={{ opacity: 1, x: 0 }}
                        className="space-y-6"
                    >
                        <div className="flex items-center justify-between mb-4">
                            <div>
                                <h2 className="text-4xl font-black text-white uppercase tracking-tighter">Intel Scan</h2>
                                <p className="text-nvidia font-mono text-[10px] uppercase tracking-[0.4em]">Multispectral Visual Intelligence Core</p>
                            </div>
                            <div className="h-10 w-10 p-2 bg-nvidia/20 rounded-full border border-nvidia animate-pulse">
                                <Radar className="text-nvidia" />
                            </div>
                        </div>

                        <div className="grid grid-cols-12 gap-6">
                            {/* Scanning Area */}
                            <div
                                onClick={() => intelFileInputRef.current?.click()}
                                className="col-span-12 lg:col-span-7 glass-panel p-4 aspect-video relative overflow-hidden robotic-border cursor-pointer hover:bg-white/5 transition-colors group"
                            >
                                <input
                                    type="file"
                                    ref={intelFileInputRef}
                                    className="hidden"
                                    accept="image/*"
                                    onChange={handleIntelFileChange}
                                />
                                <div className="scan-line !duration-2000"></div>
                                <div className="absolute inset-0 bg-grid-nvidia opacity-10"></div>

                                {intelImage ? (
                                    <img
                                        src={intelImage}
                                        alt="X-Ray Scan"
                                        className="w-full h-full object-contain opacity-80 mix-blend-screen"
                                    />
                                ) : (
                                    <div className="w-full h-full flex flex-col items-center justify-center border-2 border-dashed border-nvidia/30 rounded-lg bg-black/40">
                                        <div className="p-4 bg-nvidia/10 rounded-full mb-4 group-hover:scale-110 transition-transform">
                                            <UploadCloud className="text-nvidia w-12 h-12" />
                                        </div>
                                        <p className="text-nvidia font-mono text-sm uppercase tracking-widest">Deploy Scan Payload</p>
                                        <p className="text-slate-500 text-[10px] mt-2 font-mono uppercase">Click to upload X-ray or mission data</p>
                                    </div>
                                )}

                                <div className="absolute bottom-4 left-4 flex gap-2">
                                    <div className="px-3 py-1 bg-black/80 border border-nvidia rounded text-[10px] font-mono text-nvidia">SECTOR V-88</div>
                                    <div className="px-3 py-1 bg-black/80 border border-nvidia rounded text-[10px] font-mono text-nvidia uppercase">
                                        {intelImage ? 'Status: Uplinked' : 'Status: Awaiting Data'}
                                    </div>
                                </div>
                            </div>

                            {/* Intelligence Report Area */}
                            <div className="col-span-12 lg:col-span-5 flex flex-col gap-4">
                                <div className="glass-panel p-6 flex-1 bg-black/40 border-l-4 border-l-nvidia">
                                    <div className="flex items-center gap-3 mb-6">
                                        <div className="p-2 bg-slate-800 rounded-lg"><FileText size={18} className="text-slate-400" /></div>
                                        <h3 className="text-sm font-bold text-white uppercase tracking-widest">Intelligence Report</h3>
                                    </div>

                                    <div className="space-y-4 text-xs font-mono text-slate-400 leading-relaxed max-h-[400px] overflow-y-auto custom-scrollbar pr-4">
                                        <div className="bg-nvidia/5 p-4 border border-nvidia/20 rounded-lg min-h-[250px]">
                                            <p className="text-nvidia font-bold mb-4 uppercase text-[10px] flex items-center gap-2">
                                                <Radar size={14} className="animate-pulse" /> Neural Analyst Feed
                                            </p>
                                            <p className={isIntelLoading ? "animate-pulse italic" : "text-white whitespace-pre-wrap"}>
                                                {intelChatResponse}
                                            </p>
                                        </div>
                                    </div>
                                </div>

                                <div className="glass-panel p-4 flex flex-col gap-3">
                                    <div className="relative">
                                        <input
                                            type="text"
                                            value={intelChatQuery}
                                            onChange={(e) => setIntelChatQuery(e.target.value)}
                                            onKeyDown={(e) => e.key === 'Enter' && runIntelQuery()}
                                            placeholder="Query Visual Intelligence Agent (Gemini)..."
                                            className="w-full bg-black border border-slate-800 p-3 rounded-xl text-xs text-white outline-none focus:border-nvidia pr-10"
                                            disabled={isIntelLoading}
                                        />
                                        <Zap className={`absolute right-3 top-2.5 ${isIntelLoading ? 'text-slate-600 animate-spin' : 'text-nvidia'}`} size={16} />
                                    </div>
                                    <button
                                        onClick={runIntelQuery}
                                        disabled={isIntelLoading}
                                        className="w-full bg-nvidia text-black font-black py-4 rounded-xl text-sm uppercase tracking-widest hover:shadow-glow transition-all disabled:opacity-50"
                                    >
                                        {isIntelLoading ? 'Processing...' : 'Run Analytic Scan'}
                                    </button>
                                </div>
                            </div>
                        </div>
                    </motion.div>
                )}
            </div>
        </div>
    );
};

export default Dashboard;
