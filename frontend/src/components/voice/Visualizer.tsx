import React from 'react';
import { ConnectionState } from '../../types/voice';
import { Cpu, Radio, Activity } from 'lucide-react';

interface VisualizerProps {
    volume: number;
    state: ConnectionState;
    onToggle: () => void;
}

const Visualizer: React.FC<VisualizerProps> = ({ volume, state, onToggle }) => {
    const isConnected = state === ConnectionState.CONNECTED;
    const isConnecting = state === ConnectionState.CONNECTING;

    return (
        <div className="relative flex flex-col items-center justify-center">

            {/* Gaming HUD / Tech Decor - Box Style */}
            <div className={`absolute inset-0 flex items-center justify-center pointer-events-none transition-opacity duration-500 ${isConnected ? 'opacity-100' : 'opacity-30'}`}>
                {/* Outer Rotating Box Border */}
                <div className={`absolute w-72 h-72 border border-dashed border-gray-300/40 animate-[spin_10s_linear_infinite] ${isConnected ? 'border-red-500/30' : 'border-nvidia/30'}`}></div>

                {/* Inner Counter-Rotating Box */}
                <div className={`absolute w-60 h-60 border border-gray-300/20 animate-[spin_15s_linear_infinite_reverse]`}></div>

                {/* Corner Brackets */}
                <div className="absolute w-80 h-80 flex justify-between flex-col">
                    <div className="flex justify-between w-full">
                        <div className="w-8 h-8 border-t-2 border-l-2 border-gray-400/50"></div>
                        <div className="w-8 h-8 border-t-2 border-r-2 border-gray-400/50"></div>
                    </div>
                    <div className="flex justify-between w-full">
                        <div className="w-8 h-8 border-b-2 border-l-2 border-gray-400/50"></div>
                        <div className="w-8 h-8 border-b-2 border-r-2 border-gray-400/50"></div>
                    </div>
                </div>
            </div>

            {/* Main Interaction Button - Box Shape */}
            <button
                onClick={onToggle}
                className="relative group focus:outline-none z-10"
            >
                {/* Connection Pulse - constrained to box shape */}
                {isConnected && (
                    <div className="absolute inset-0 bg-red-500/20 animate-ping opacity-75 rounded-2xl"></div>
                )}

                {/* Main Box Container */}
                <div
                    className={`
            relative w-48 h-48 flex items-center justify-center transition-all duration-500 ease-out shadow-[0_0_60px_rgba(0,0,0,0.1)] rounded-2xl
            ${isConnected
                            ? 'bg-gradient-to-br from-red-600 via-red-500 to-rose-600 shadow-red-500/40 border-4 border-red-500/50'
                            : isConnecting
                                ? 'bg-gradient-to-br from-amber-400 to-orange-500 shadow-orange-500/40 animate-pulse border-4 border-orange-400/50'
                                : 'bg-gradient-to-br from-slate-800 via-slate-900 to-black shadow-nvidia/20 hover:shadow-nvidia/40 hover:scale-105 border-4 border-nvidia/30'
                        }
          `}
                >
                    {/* Tech Grid Background Overlay */}
                    <div className="absolute inset-0 rounded-2xl opacity-30 bg-[linear-gradient(45deg,transparent_25%,rgba(255,255,255,0.1)_50%,transparent_75%,transparent_100%)] bg-[length:10px_10px]"></div>

                    {/* Inner Border Detail */}
                    <div className="absolute inset-2 border border-white/10 border-t-white/40 rounded-xl"></div>

                    {/* Icons */}
                    <div className="relative z-10 text-white drop-shadow-[0_4px_10px_rgba(0,0,0,0.6)]">
                        {isConnected ? (
                            <div className="flex flex-col items-center gap-1">
                                <Activity className="w-16 h-16 animate-pulse text-white" />
                                <span className="text-[10px] font-mono font-bold tracking-[0.2em] text-white/90">PROCESSING</span>
                            </div>
                        ) : isConnecting ? (
                            <Radio className="w-14 h-14 animate-bounce text-white" />
                        ) : (
                            <div className="flex flex-col items-center gap-2 group-hover:text-nvidia transition-colors">
                                <Cpu className="w-20 h-20 text-gray-200 group-hover:text-nvidia transition-all duration-300" strokeWidth={1} />
                            </div>
                        )}
                    </div>
                </div>
            </button>

            {/* Status Label (HUD Style) */}
            <div className="mt-12 text-center space-y-1 z-10">
                <div className={`inline-flex items-center gap-3 px-6 py-2 border backdrop-blur-md transition-colors duration-300 ${isConnected ? 'bg-red-500/10 border-red-500/40' :
                        'bg-slate-900/5 border-slate-300/50'
                    }`}>
                    <div className={`w-2 h-2 rotate-45 ${isConnected ? 'bg-red-500 animate-ping' : 'bg-nvidia'}`}></div>
                    <h3 className={`text-xs font-bold tracking-[0.2em] uppercase font-mono ${isConnected ? 'text-red-600' : 'text-slate-600'}`}>
                        {isConnected ? 'LIVE FEED ACTIVE' : isConnecting ? 'CONNECTING...' : 'AI DATA CORE: ONLINE'}
                    </h3>
                    <div className={`w-2 h-2 rotate-45 ${isConnected ? 'bg-red-500 animate-ping' : 'bg-nvidia'}`}></div>
                </div>
            </div>

        </div>
    );
};

export default Visualizer;
