import { useEffect, useRef, useState } from 'react';
import { Terminal, X, TriangleAlert as AlertTriangle, Info } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { api, type Streamer, type StreamerLog } from '../../services/api';

interface LogViewerProps {
    streamer: Streamer;
    onClose: () => void;
    newLog?: string;
}

function formatIsoTime(dateString: string): string {
    const d = new Date(dateString);
    if (isNaN(d.getTime())) return dateString;

    const yyyy = d.getFullYear();
    const MM = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    const HH = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    const ss = String(d.getSeconds()).padStart(2, '0');

    return `${yyyy}-${MM}-${dd} ${HH}:${mm}:${ss}`;
}

export function LogViewer({ streamer, onClose, newLog }: LogViewerProps) {
    const { t } = useTranslation();
    const [logs, setLogs] = useState<StreamerLog[]>([]);
    const [isConnected, setIsConnected] = useState(false);
    const [showErrorsOnly, setShowErrorsOnly] = useState(false);
    const [isLoadingHistory, setIsLoadingHistory] = useState(false);
    const [hasMore, setHasMore] = useState(true);
    const scrollRef = useRef<HTMLDivElement>(null);
    const endRef = useRef<HTMLDivElement>(null);

    const [isPrepending, setIsPrepending] = useState(false);
    const [lastScrollHeight, setLastScrollHeight] = useState(0);
    const isFirstLoad = useRef(true);

    const limit = 20;

    const fetchLogs = async (currentOffset: number) => {
        try {
            setIsLoadingHistory(true);
            const data = await api.getLogHistory(streamer.ID, limit, currentOffset);
            if (data && data.length > 0) {
                if (currentOffset > 0) {
                    setIsPrepending(true);
                    setLastScrollHeight(scrollRef.current?.scrollHeight || 0);
                }
                setLogs(prev => {
                    if (currentOffset === 0) return data;
                    return [...data, ...prev];
                });
                if (data.length < limit) setHasMore(false);
            } else {
                setHasMore(false);
            }
        } catch (err) {
            console.error("Failed to fetch log history", err);
        } finally {
            setIsLoadingHistory(false);
        }
    };

    // Correctly restore scroll position after logs are prepended
    useEffect(() => {
        if (isPrepending && scrollRef.current) {
            const scrollContainer = scrollRef.current;
            const scrollDiff = scrollContainer.scrollHeight - lastScrollHeight;
            scrollContainer.scrollTop = scrollDiff;
            setIsPrepending(false);
        }
    }, [logs, isPrepending, lastScrollHeight]);

    // Fetch History on Mount
    useEffect(() => {
        setHasMore(true);
        fetchLogs(0);
    }, [streamer.ID]);

    useEffect(() => {
        // Scroll to bottom on initial load or when new logs arrive (if at bottom)
        if (scrollRef.current && logs.length > 0) {
            const container = scrollRef.current;

            if (isFirstLoad.current) {
                // Force instant scroll to bottom on first load
                container.scrollTop = container.scrollHeight;
                isFirstLoad.current = false;
            } else if (!isPrepending) {
                // If not prepending (i.e., new log via SSE), scroll to bottom if we were already near bottom
                const isNearBottom = container.scrollHeight - container.scrollTop - container.clientHeight < 100;
                if (isNearBottom) {
                    container.scrollTop = container.scrollHeight;
                }
            }
        }
    }, [logs, isPrepending]);

    const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
        const { scrollTop } = e.currentTarget;
        // Trigger load at top, but with a small threshold to be safe
        if (scrollTop <= 5 && !isLoadingHistory && hasMore) {
            const nextOffset = logs.length;
            fetchLogs(nextOffset);
        }
    };

    useEffect(() => {
        if (newLog) {
            setLogs(prev => {
                // Parse newLog format if it comes with LEVEL::Line
                let level = "INFO";
                let message = newLog;
                if (newLog.includes("::")) {
                    const parts = newLog.split("::", 2);
                    level = parts[0];
                    message = parts[1];
                }

                const newEvent: StreamerLog = {
                    ID: Date.now(), // Fake ID for react key
                    StreamerID: streamer.ID,
                    Level: level,
                    Message: message,
                    CreatedAt: new Date().toISOString()
                };

                // Prevent duplicates
                if (prev.length > 0 && prev[prev.length - 1].Message === message) {
                    return prev;
                }
                return [...prev, newEvent];
            });

            // Assume connected if receiving logs
            if (newLog.includes('--- 연결 오류') || newLog.includes('ERROR')) {
                setIsConnected(false);
            } else {
                setIsConnected(true);
            }
        }
    }, [newLog]);

    return (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 z-[100]">
            <div className="bg-[#0c0c0c]/95 backdrop-blur-xl border border-zinc-800/80 rounded-2xl w-full max-w-4xl h-[80vh] flex flex-col shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-300">

                {/* Header */}
                <div className="h-14 border-b border-zinc-900/50 bg-[#111]/80 backdrop-blur-md flex items-center px-5 justify-between shrink-0 shadow-sm">
                    <div className="flex items-center gap-3">
                        <Terminal className="w-5 h-5 text-zinc-400" />
                        <span className="font-mono text-sm font-semibold tracking-wide text-zinc-300 font-sans">
                            {t('log.title', { name: streamer.StreamerName, id: streamer.ChannelID })}
                        </span>

                        {/* Error Filter Toggle */}
                        <div className="ml-4 flex items-center gap-2">
                            <label className="flex items-center gap-2 text-xs text-zinc-400 cursor-pointer hover:text-zinc-300 transition-colors">
                                <input
                                    type="checkbox"
                                    checked={showErrorsOnly}
                                    onChange={(e) => setShowErrorsOnly(e.target.checked)}
                                    className="rounded border-zinc-700 bg-zinc-800/50 text-red-500 focus:ring-red-500 focus:ring-offset-zinc-900"
                                />
                                {t('log.show_errors_only', 'Show Errors Only')}
                            </label>
                        </div>

                        <div className="flex gap-1.5 items-center ml-4 border-l border-zinc-700/50 pl-4">
                            <span className="relative flex h-2 w-2">
                                {isConnected && <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-chzzk opacity-75"></span>}
                                <span className={`relative inline-flex rounded-full h-2 w-2 ${isConnected ? 'bg-chzzk' : 'bg-red-500'}`}></span>
                            </span>
                            <span className="text-[10px] text-zinc-500 uppercase font-bold tracking-widest">
                                {isConnected ? t('log.status_connected', 'Connected') : t('log.status_disconnected', 'Disconnected')}
                            </span>
                        </div>
                    </div>
                    <button
                        onClick={onClose}
                        className="w-8 h-8 flex items-center justify-center rounded-lg text-zinc-500 hover:text-white hover:bg-red-500/20 transition-colors"
                    >
                        <X className="w-5 h-5" />
                    </button>
                </div>

                {/* Retention Notice - Sticky Header */}
                <div className="bg-[#0c0c0c] border-b border-zinc-900/50 px-5 py-3 shrink-0 z-10 w-full shadow-sm">
                    <div className="flex items-start gap-3 bg-blue-500/10 border border-blue-500/20 p-3 rounded-xl">
                        <Info className="w-4 h-4 text-blue-400 mt-0.5 shrink-0" />
                        <p className="text-xs text-blue-300/80 leading-snug">
                            {t('log.retention_notice', 'Notice: Logs are stored in the database. Only logs from the last 7 days are retained to optimize storage.')}
                        </p>
                    </div>
                </div>

                {/* Terminal Body */}
                <div
                    ref={scrollRef}
                    className="flex-1 p-5 overflow-y-auto font-mono text-[13px] leading-relaxed text-zinc-300 bg-transparent select-text relative"
                    style={{ scrollbarWidth: 'thin', scrollbarColor: '#27272a transparent', overflowAnchor: 'none' }}
                    onScroll={handleScroll}
                >
                    {isLoadingHistory && hasMore && (
                        <div className="flex justify-center py-2 text-zinc-600 font-mono animate-pulse text-xs mb-2">
                            {t('log.loading_more', 'Loading older logs...')}
                        </div>
                    )}

                    {!hasMore && logs.length > 0 && (
                        <div className="flex justify-center py-2 text-zinc-600 font-mono text-xs mb-2 italic">
                            {t('log.end_of_logs', 'End of logs')}
                        </div>
                    )}

                    {logs.length === 0 && !isLoadingHistory ? (
                        <div className="text-center text-zinc-600 italic mt-10">No logs found.</div>
                    ) : (
                        <div className="flex flex-col gap-1">
                            {logs
                                .filter(log => showErrorsOnly ? log.Level === 'ERROR' : true)
                                .map((log, idx) => {
                                    let className = "break-words pl-1 hover:bg-white/5 rounded px-1 transition-colors";
                                    if (log.Level === 'ERROR') className += " text-red-400 font-medium";
                                    else if (log.Level === 'WARN') className += " text-yellow-400/90";
                                    else if (log.Message.includes('SUCCESS') || log.Message.includes('completed')) className += " text-chzzk";
                                    else if (log.Message.startsWith('---')) className += " text-zinc-500 italic font-semibold";

                                    const timeLabel = formatIsoTime(log.CreatedAt);
                                    const match = log.Message.match(/^(\[[^\]]+\])(.*)$/);
                                    const tag = match ? match[1] : null;
                                    const messageContent = match ? match[2] : log.Message;

                                    return (
                                        <div key={log.ID || idx} className={`${className} flex items-start gap-0`}>
                                            <span className="text-zinc-600 mr-3 select-none text-[11px] w-[140px] shrink-0 font-mono tracking-tight pt-0.5">
                                                {timeLabel}
                                            </span>
                                            <div className="flex-1 flex items-start min-w-0">
                                                {log.Level === 'ERROR' && <AlertTriangle className="w-3.5 h-3.5 shrink-0 mr-2 mt-1 text-red-500" />}
                                                <span className="opacity-90 break-all">
                                                    {tag && <span className="text-indigo-400/90 font-bold mr-1">{tag}</span>}
                                                    {messageContent}
                                                </span>
                                            </div>
                                        </div>
                                    );
                                })}
                            <div ref={endRef} className="h-4" />
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
