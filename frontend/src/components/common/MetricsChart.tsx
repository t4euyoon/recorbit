import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { Activity, HardDrive, Cpu, MemoryStick, ArrowUp, ArrowDown, ChevronDown, ChevronUp } from 'lucide-react';
import { api, type Metrics } from '../../services/api';
import { useTranslation } from 'react-i18next';

const STORAGE_KEY = 'metrics-collapsed';

interface ChartData extends Metrics {
    time: string;
}

export function MetricsChart() {
    const { t } = useTranslation();
    const [data, setData] = useState<ChartData[]>([]);
    const [collapsed, setCollapsed] = useState(() => {
        try { return localStorage.getItem(STORAGE_KEY) === 'true'; }
        catch { return false; }
    });

    const { data: metrics } = useQuery({
        queryKey: ['metrics'],
        queryFn: api.getMetrics,
    });

    useEffect(() => {
        if (metrics) {
            setData(prev => {
                const now = new Date();
                const timeStr = `${now.getHours()}:${now.getMinutes().toString().padStart(2, '0')}:${now.getSeconds().toString().padStart(2, '0')}`;
                const newData = [...prev, { ...metrics, time: timeStr }];
                if (newData.length > 20) return newData.slice(newData.length - 20);
                return newData;
            });
        }
    }, [metrics]);

    const toggleCollapsed = () => {
        setCollapsed(prev => {
            const next = !prev;
            try { localStorage.setItem(STORAGE_KEY, String(next)); } catch { }
            return next;
        });
    };

    if (!metrics) {
        return <div className="h-[300px] w-full bg-zinc-900/40 rounded-2xl border border-zinc-800 animate-pulse flex items-center justify-center text-zinc-600">Loading metrics...</div>;
    }

    return (
        <div className={`bg-zinc-900/40 border border-zinc-800 rounded-2xl font-sans transition-all overflow-hidden ${collapsed ? 'p-3 px-5' : 'p-6'}`}>
            {collapsed ? (
                /* Mini Mode: Everything on a single horizontal line */
                <button
                    onClick={toggleCollapsed}
                    className="w-full flex items-center justify-between gap-4 group cursor-pointer"
                >
                    <div className="flex items-center gap-2 shrink-0">
                        <Activity className="w-4 h-4 text-chzzk" />
                        <span className="text-sm font-bold text-white whitespace-nowrap">{t('dashboard.system_metrics', 'System Metrics')}</span>
                    </div>

                    <div className="flex-1 flex items-center justify-end gap-3 sm:gap-4 overflow-hidden mask-right">
                        <div className="flex items-center gap-1.5 whitespace-nowrap">
                            <span className="text-zinc-500 text-[10px] sm:text-xs font-medium uppercase tracking-wider">CPU</span>
                            <span className="text-white font-mono text-[10px] sm:text-xs">{metrics.cpu_usage.toFixed(1)}%</span>
                        </div>
                        <div className="w-px h-3 bg-zinc-800 hidden sm:block" />
                        <div className="flex items-center gap-1.5 whitespace-nowrap">
                            <span className="text-zinc-500 text-[10px] sm:text-xs font-medium uppercase tracking-wider">RAM</span>
                            <span className="text-white font-mono text-[10px] sm:text-xs">{metrics.mem_used.toFixed(1)}GB / {metrics.mem_total.toFixed(0)}GB</span>
                        </div>
                        <div className="w-px h-3 bg-zinc-800 hidden sm:block" />
                        <div className="flex items-center gap-1.5 whitespace-nowrap">
                            <span className="text-zinc-500 text-[10px] sm:text-xs font-medium uppercase tracking-wider">Storage</span>
                            <span className="text-white font-mono text-[10px] sm:text-xs">{metrics.disk_used.toFixed(1)}GB / {metrics.disk_total.toFixed(0)}GB</span>
                        </div>
                        <div className="w-px h-3 bg-zinc-800 hidden lg:block" />
                        <div className="hidden lg:flex items-center gap-1.5 whitespace-nowrap">
                            <span className="text-emerald-500/60 text-[10px] sm:text-xs font-medium uppercase tracking-wider">Down</span>
                            <span className="text-emerald-400 font-mono text-[10px] sm:text-xs">{metrics.download_mbps.toFixed(1)}<span className="text-[10px] sm:text-xs text-emerald-400/60 ml-0.5">Mbps</span></span>
                        </div>
                        <div className="w-px h-3 bg-zinc-800 hidden lg:block" />
                        <div className="hidden lg:flex items-center gap-1.5 whitespace-nowrap">
                            <span className="text-sky-500/60 text-[10px] sm:text-xs font-medium uppercase tracking-wider">Up</span>
                            <span className="text-sky-400 font-mono text-[10px] sm:text-xs">{metrics.upload_mbps.toFixed(1)}<span className="text-[10px] sm:text-xs text-sky-400/60 ml-0.5">Mbps</span></span>
                        </div>
                    </div>

                    <div className="flex items-center gap-2 text-zinc-500 group-hover:text-zinc-300 transition-colors shrink-0 ml-2">
                        <ChevronDown className="w-4 h-4" />
                    </div>
                </button>
            ) : (
                /* Full Mode: Header + Cards + Chart */
                <>
                    <button
                        onClick={toggleCollapsed}
                        className="w-full flex items-center justify-between mb-0 group cursor-pointer"
                    >
                        <h2 className="text-lg font-bold text-white flex items-center gap-2">
                            <Activity className="w-5 h-5 text-chzzk" />
                            {t('dashboard.system_metrics', 'System Metrics')}
                        </h2>
                        <div className="flex items-center gap-2 text-zinc-500 group-hover:text-zinc-300 transition-colors">
                            <ChevronUp className="w-4 h-4" />
                        </div>
                    </button>
                    <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-8 mt-6">
                        <div className="bg-zinc-950 border border-zinc-800/80 rounded-xl p-4 shadow-inner">
                            <div className="flex items-center gap-2 text-zinc-400 text-xs font-semibold uppercase tracking-wider mb-2">
                                <Cpu className="w-4 h-4" /> CPU
                            </div>
                            <div className="text-2xl font-bold text-white">{metrics.cpu_usage.toFixed(1)}<span className="text-sm text-zinc-500 ml-1">%</span></div>
                        </div>
                        <div className="bg-zinc-950 border border-zinc-800/80 rounded-xl p-4 shadow-inner">
                            <div className="flex items-center gap-2 text-zinc-400 text-xs font-semibold uppercase tracking-wider mb-2">
                                <MemoryStick className="w-4 h-4" /> RAM
                            </div>
                            <div className="flex flex-col">
                                <div className="text-2xl font-bold text-white">{metrics.mem_usage.toFixed(1)}<span className="text-sm text-zinc-500 ml-1">%</span></div>
                                <div className="text-xs text-zinc-500 mt-1 tracking-wide">{metrics.mem_used.toFixed(1)}GB / {metrics.mem_total.toFixed(0)}GB</div>
                            </div>
                        </div>
                        <div className="bg-zinc-950 border border-zinc-800/80 rounded-xl p-4 shadow-inner">
                            <div className="flex items-center gap-2 text-zinc-400 text-xs font-semibold uppercase tracking-wider mb-2">
                                <HardDrive className="w-4 h-4" /> Storage
                            </div>
                            <div className="flex flex-col">
                                <div className="text-2xl font-bold text-white">{metrics.disk_usage.toFixed(1)}<span className="text-sm text-zinc-500 ml-1">%</span></div>
                                <div className="text-xs text-zinc-500 mt-1 tracking-wide">{metrics.disk_used.toFixed(1)}GB / {metrics.disk_total.toFixed(0)}GB</div>
                            </div>
                        </div>
                        <div className="bg-zinc-950 border border-zinc-800/80 rounded-xl p-4 shadow-inner">
                            <div className="flex items-center gap-2 text-emerald-400 text-xs font-semibold uppercase tracking-wider mb-2">
                                <ArrowDown className="w-4 h-4" /> {t('metrics.download', 'Download')}
                            </div>
                            <div className="text-2xl font-bold text-emerald-400">{metrics.download_mbps.toFixed(2)}<span className="text-sm text-emerald-400/60 ml-1">Mbps</span></div>
                        </div>
                        <div className="bg-zinc-950 border border-zinc-800/80 rounded-xl p-4 shadow-inner">
                            <div className="flex items-center gap-2 text-sky-400 text-xs font-semibold uppercase tracking-wider mb-2">
                                <ArrowUp className="w-4 h-4" /> {t('metrics.upload', 'Upload')}
                            </div>
                            <div className="text-2xl font-bold text-sky-400">{metrics.upload_mbps.toFixed(2)}<span className="text-sm text-sky-400/60 ml-1">Mbps</span></div>
                        </div>
                    </div>

                    <div className="h-[200px] w-full">
                        <ResponsiveContainer width="100%" height="100%">
                            <AreaChart data={data} margin={{ top: 5, right: 0, left: -20, bottom: 0 }}>
                                <defs>
                                    <linearGradient id="colorDownload" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="5%" stopColor="#34d399" stopOpacity={0.3} />
                                        <stop offset="95%" stopColor="#34d399" stopOpacity={0} />
                                    </linearGradient>
                                    <linearGradient id="colorUpload" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="5%" stopColor="#38bdf8" stopOpacity={0.3} />
                                        <stop offset="95%" stopColor="#38bdf8" stopOpacity={0} />
                                    </linearGradient>
                                </defs>
                                <CartesianGrid strokeDasharray="3 3" stroke="#27272a" vertical={false} />
                                <XAxis dataKey="time" stroke="#52525b" fontSize={10} tickLine={false} axisLine={false} />
                                <YAxis stroke="#52525b" fontSize={10} tickLine={false} axisLine={false} tickFormatter={(v) => `${v} Mbps`} />
                                <Tooltip
                                    contentStyle={{ backgroundColor: '#18181b', borderColor: '#27272a', borderRadius: '12px', fontSize: '12px' }}
                                    formatter={(value: any, name: any) => [`${Number(value).toFixed(2)} Mbps`, name]}
                                />
                                <Legend
                                    verticalAlign="top"
                                    height={30}
                                    iconType="circle"
                                    wrapperStyle={{ fontSize: '12px', color: '#a1a1aa' }}
                                />
                                <Area type="monotone" dataKey="download_mbps" name={t('metrics.download', 'Download')} stroke="#34d399" strokeWidth={2} fillOpacity={1} fill="url(#colorDownload)" isAnimationActive={false} />
                                <Area type="monotone" dataKey="upload_mbps" name={t('metrics.upload', 'Upload')} stroke="#38bdf8" strokeWidth={2} fillOpacity={1} fill="url(#colorUpload)" isAnimationActive={false} />
                            </AreaChart>
                        </ResponsiveContainer>
                    </div>
                </>
            )}
        </div>
    );
}
