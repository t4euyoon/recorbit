import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

import { api } from '../../services/api';
import { Trash2, FileVideo, Download, Calendar, HardDrive } from 'lucide-react';
import { format, parseISO } from 'date-fns';
import { ConfirmModal } from './Modal';


export function FileList() {
    const queryClient = useQueryClient();
    const [deletingRecord, setDeletingRecord] = useState<any | null>(null);


    const { data: records, isLoading } = useQuery({
        queryKey: ['records'],
        queryFn: api.getRecords,
        refetchInterval: 10000,
    });

    const deleteMutation = useMutation({
        mutationFn: (id: number) => api.deleteRecord(id),
        onSuccess: () => queryClient.invalidateQueries({ queryKey: ['records'] }),
    });

    if (isLoading) {
        return (
            <div className="flex justify-center py-20">
                <div className="w-8 h-8 rounded-full border-2 border-chzzk border-t-transparent animate-spin" />
            </div>
        );
    }

    if (!records || records.length === 0) {
        return (
            <div className="flex flex-col items-center justify-center py-24 text-zinc-500">
                <FileVideo className="w-16 h-16 mb-4 text-zinc-700" />
                <p className="text-lg font-medium text-white mb-1">No recordings found</p>
                <p className="text-sm">Recorded files will appear here when ready.</p>
            </div>
        );
    }

    const formatFileSize = (bytes: number) => {
        if (bytes === 0) return '0 B';
        const k = 1024;
        const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    };

    return (
        <div className="w-full h-full overflow-auto">
            <table className="w-full text-left text-sm text-zinc-400">
                <thead className="bg-zinc-900 sticky top-0 border-b border-zinc-800 text-xs uppercase font-semibold">
                    <tr>
                        <th className="px-6 py-4">Streamer</th>
                        <th className="px-6 py-4">File Name</th>
                        <th className="px-6 py-4">Date</th>
                        <th className="px-6 py-4">Status / Size</th>
                        <th className="px-6 py-4 text-right">Actions</th>
                    </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800 bg-zinc-950">
                    {records.map((record) => {
                        const isRecording = record.FileName === 'Recording in progress...';

                        return (
                            <tr key={record.ID} className="hover:bg-zinc-900/50 transition-colors group">
                                <td className="px-6 py-4 whitespace-nowrap">
                                    <div className="flex items-center gap-3">
                                        <div className="w-8 h-8 rounded bg-zinc-800 flex items-center justify-center font-bold text-white text-xs shrink-0">
                                            {record.Streamer?.StreamerName?.charAt(0).toUpperCase() || '?'}
                                        </div>
                                        <span className="font-medium text-white">{record.Streamer?.StreamerName || 'Unknown'}</span>
                                    </div>
                                </td>
                                <td className="px-6 py-4">
                                    <div className="flex items-center gap-2">
                                        <FileVideo className={isRecording ? "w-4 h-4 text-chzzk" : "w-4 h-4 text-zinc-500"} />
                                        <span className={isRecording ? "font-medium text-chzzk animate-pulse" : "max-w-[200px] lg:max-w-md truncate"}>
                                            {record.FileName}
                                        </span>
                                    </div>
                                </td>
                                <td className="px-6 py-4 whitespace-nowrap">
                                    <div className="flex flex-col gap-1">
                                        <div className="flex items-center gap-1.5 text-zinc-300">
                                            <Calendar className="w-3.5 h-3.5" />
                                            {format(parseISO(record.StartTime), "MMM d, yyyy HH:mm")}
                                        </div>
                                        {!isRecording && record.EndTime && (
                                            <div className="text-xs text-zinc-500 flex items-center gap-1.5 ml-5">
                                                to {format(parseISO(record.EndTime), "HH:mm")}
                                            </div>
                                        )}
                                    </div>
                                </td>
                                <td className="px-6 py-4 whitespace-nowrap">
                                    {isRecording ? (
                                        <span className="px-2.5 py-1 bg-chzzk/10 text-chzzk rounded-full text-xs font-semibold">
                                            IN PROGRESS
                                        </span>
                                    ) : (
                                        <div className="flex items-center gap-1.5 text-zinc-300">
                                            <HardDrive className="w-3.5 h-3.5" />
                                            {formatFileSize(record.FileSize)}
                                        </div>
                                    )}
                                </td>
                                <td className="px-6 py-4 text-right whitespace-nowrap">
                                    <div className="flex justify-end items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                        {!isRecording && (
                                            <button
                                                className="p-2 bg-zinc-800 hover:bg-zinc-700 text-white rounded-lg transition-colors cursor-not-allowed"
                                                title="Download (Placeholder)"
                                            >
                                                <Download className="w-4 h-4" />
                                            </button>
                                        )}
                                        <button
                                            onClick={() => setDeletingRecord(record)}
                                            disabled={deleteMutation.isPending}
                                            className="p-2 bg-red-500/10 hover:bg-red-500/20 text-red-500 rounded-lg transition-colors"
                                            title="Delete Record"
                                        >
                                            <Trash2 className="w-4 h-4" />
                                        </button>
                                    </div>
                                </td>
                            </tr>
                        );
                    })}
                </tbody>
            </table>

            {deletingRecord && (
                <ConfirmModal
                    title="Delete Record"
                    message={`Are you sure you want to delete this recording?\n\n${deletingRecord.FileName}`}
                    onConfirm={() => {
                        deleteMutation.mutate(deletingRecord.ID);
                        setDeletingRecord(null);
                    }}
                    onCancel={() => setDeletingRecord(null)}
                    confirmLabel="Delete"
                    danger
                />
            )}
        </div>
    );
}
