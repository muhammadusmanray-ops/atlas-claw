import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Shield, Lock, Eye, EyeOff, Bot, Mail, Zap } from 'lucide-react';
import { authService } from '../services/authService';

interface LoginProps {
    onLogin: () => void;
}

const Login: React.FC<LoginProps> = ({ onLogin }) => {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [loading, setLoading] = useState(false);
    const [errorMsg, setErrorMsg] = useState('');

    const handleLogin = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        setErrorMsg('');

        try {
            await authService.login(email, password);
            onLogin();
        } catch (err: any) {
            setErrorMsg(err.message || 'Authentication failed');
            setLoading(false);
        }
    };

    const handleBypass = () => {
        onLogin();
    };

    return (
        <div className="min-h-screen bg-black flex items-center justify-center p-4 overflow-hidden relative">
            {/* Background Grid & Scan Line */}
            <div className="absolute inset-0 bg-[url('https://grainy-gradients.vercel.app/noise.svg')] opacity-20 pointer-events-none"></div>
            <div className="absolute inset-0 bg-grid-nvidia pointer-events-none opacity-10"></div>
            <div className="scan-line-v h-full w-[2px] bg-nvidia/40 absolute top-0 left-1/4 animate-scan-slow pointer-events-none"></div>

            <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="relative z-10 w-full max-w-md"
            >
                <div className="glass-panel p-8 robotic-border overflow-hidden relative">
                    <div className="scan-line"></div>

                    <div className="text-center mb-8">
                        <div className="inline-flex p-4 bg-nvidia/20 rounded-2xl mb-4 border border-nvidia/30 shadow-glow">
                            <Bot className="text-nvidia w-12 h-12" />
                        </div>
                        <h1 className="text-3xl font-black text-white tracking-tighter uppercase mb-2">Cortex Auth</h1>
                        <p className="text-[10px] text-nvidia font-mono uppercase tracking-[0.3em]">Neural Security Protocol V4.0</p>
                    </div>

                    <form onSubmit={handleLogin} className="space-y-6">
                        <div className="space-y-2">
                            <label className="text-[10px] font-mono text-slate-500 uppercase tracking-widest block ml-1">Commander Email</label>
                            <div className="relative">
                                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" size={18} />
                                <input
                                    type="email"
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                    placeholder="Enter mission email..."
                                    className="w-full bg-black/60 border border-slate-800 focus:border-nvidia rounded-xl py-3 pl-10 pr-4 text-sm text-white outline-none transition-all placeholder:text-slate-700"
                                    required
                                />
                            </div>
                        </div>

                        <div className="space-y-2">
                            <label className="text-[10px] font-mono text-slate-500 uppercase tracking-widest block ml-1">Authentication Key</label>
                            <div className="relative">
                                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" size={18} />
                                <input
                                    type={showPassword ? 'text' : 'password'}
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    placeholder="Enter encrypted key..."
                                    className={`w-full bg-black/60 border ${errorMsg ? 'border-red-500' : 'border-slate-800'} focus:border-nvidia rounded-xl py-3 pl-10 pr-12 text-sm text-white outline-none transition-all placeholder:text-slate-700`}
                                    required
                                />
                                <button
                                    type="button"
                                    onClick={() => setShowPassword(!showPassword)}
                                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-nvidia"
                                >
                                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                                </button>
                            </div>
                            {errorMsg && (
                                <motion.p
                                    initial={{ opacity: 0 }}
                                    animate={{ opacity: 1 }}
                                    className="text-[9px] font-mono text-red-500 uppercase tracking-widest text-center mt-2"
                                >
                                    {errorMsg}
                                </motion.p>
                            )}
                        </div>

                        <button
                            type="submit"
                            disabled={loading}
                            className="w-full bg-nvidia hover:shadow-[0_0_30px_rgba(118,185,0,0.5)] text-black font-black py-4 rounded-xl transition-all uppercase tracking-widest flex items-center justify-center gap-2 group overflow-hidden relative"
                        >
                            {loading ? (
                                <div className="flex items-center gap-3">
                                    <div className="w-4 h-4 border-2 border-black border-t-transparent rounded-full animate-spin"></div>
                                    <span>Syncing...</span>
                                </div>
                            ) : (
                                <>
                                    <span>Initiate Uplink</span>
                                    <Shield className="group-hover:translate-x-1 transition-transform" size={18} />
                                </>
                            )}
                            <div className="absolute inset-0 bg-white/20 translate-x-[-100%] group-hover:translate-x-[100%] transition-transform duration-700"></div>
                        </button>

                        <button
                            type="button"
                            onClick={handleBypass}
                            className="w-full bg-black/40 border border-slate-800 text-slate-500 py-3 rounded-xl text-[10px] font-mono uppercase tracking-[0.2em] hover:text-nvidia hover:border-nvidia/50 transition-all flex items-center justify-center gap-2 mt-4"
                        >
                            <Zap size={12} /> Tactical Bypass (Dev Mode)
                        </button>
                    </form>

                    <div className="mt-8 pt-6 border-t border-slate-800 text-center">
                        <p className="text-[9px] text-slate-600 font-mono uppercase tracking-[0.1em]">
                            Proprietary Intelligence System developed by <br />
                            <span className="text-nvidia font-bold">Muhammad Usman Ray</span>
                        </p>
                    </div>
                </div>

                {/* Secondary Security Info */}
                <div className="mt-6 flex justify-between px-2">
                    <div className="flex items-center gap-2">
                        <div className="w-1.5 h-1.5 rounded-full bg-toxic animate-pulse"></div>
                        <span className="text-[8px] font-mono text-slate-500 uppercase tracking-widest">Database: PostgreSQL Active</span>
                    </div>
                    <span className="text-[8px] font-mono text-slate-500 uppercase tracking-widest">Tier-3 Encryption Locked</span>
                </div>
            </motion.div>
        </div>
    );
};

export default Login;
