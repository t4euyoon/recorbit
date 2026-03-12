import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { Metrics, Streamer } from '../services/api';

interface LogEventData {
    streamerId: number;
    line: string;
}

export function useSSE(viewingId?: string): string {
    const queryClient = useQueryClient();
    const [lastLog, setLastLog] = useState<string>('');

    useEffect(() => {
        let url = '/api/sse';
        if (viewingId) {
            url += `?viewing=${viewingId}`;
        }
        const eventSource = new EventSource(url, { withCredentials: true });

        eventSource.onopen = () => {
            // if (viewingId) {
            //     setLastLog(`--- 연동 성공: 스트리머 ID ${viewingId} ---`);
            // }
        };

        eventSource.onmessage = (e) => {
            try {
                const event = JSON.parse(e.data);
                if (event.type === 'metrics') {
                    queryClient.setQueryData<Metrics>(['metrics'], event.data);
                } else if (event.type === 'status') {
                    queryClient.setQueryData<Streamer[]>(['streamers'], event.data);
                } else if (event.type === 'log') {
                    const logData = event.data as LogEventData;
                    if (viewingId && logData.streamerId.toString() === viewingId) {
                        setLastLog(logData.line);
                    }
                }
            } catch (err) {
                console.error("SSE parse error", err);
            }
        };

        eventSource.onerror = (e) => {
            console.error("SSE Error", e);
            if (viewingId) {
                setLastLog("--- 연결 오류 또는 재연결 중 ---");
            }
        };

        return () => {
            eventSource.close();
            setLastLog('');
        };
    }, [viewingId, queryClient]);

    return lastLog;
}
