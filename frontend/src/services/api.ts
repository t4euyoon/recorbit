import axios from 'axios';
import type { InternalAxiosRequestConfig, AxiosResponse, AxiosError } from 'axios';

export interface Streamer {
    ID: number;
    ChannelID: string;
    StreamerName: string;
    Platform: string;
    IsActive: boolean;
    PreferredQuality: string;
    LiveImageUrl?: string;
    ChannelImageUrl?: string;
    isRecording?: boolean;
    isLive?: boolean;
    liveTitle?: string;
}

export interface RecordFile {
    ID: number;
    StreamerID: number;
    Streamer: Streamer;
    FileName: string;
    FileSize: number;
    StartTime: string;
    EndTime: string;
}

// AppConfig KV store types
export interface ConfigResponse {
    category: string;
    config_key: string;
    value?: string;         // undefined if sensitive
    has_value: boolean;
    is_sensitive: boolean;
    config_status: string;  // "valid" | "invalid" | "expired" | ""
    needs_validation: boolean;
}

export type ConfigGroup = Record<string, ConfigResponse[]>;

// Provider metadata from backend
export type LocalizedText = Record<string, string>;

export interface ProviderConfigField {
    key: string;
    label: LocalizedText;
    type: 'text' | 'number' | 'sensitive';
    required: boolean;
    description?: LocalizedText;
    help_text?: LocalizedText;
}

export interface ProviderMeta {
    id: string;
    name: LocalizedText;
    input_placeholder: LocalizedText;
    config_schema?: ProviderConfigField[];
    guide_markdown?: LocalizedText;
}

export interface FollowingChannel {
    channelId: string;
    channelName: string;
    channelImageUrl: string;
    openLive: boolean;
}

export interface StreamerLog {
    ID: number;
    StreamerID: number;
    Level: string;
    Message: string;
    CreatedAt: string;
}

export interface Metrics {
    cpu_usage: number;
    mem_usage: number;
    mem_used: number;
    mem_total: number;
    disk_usage: number;
    disk_used: number;
    disk_total: number;
    upload_mbps: number;
    download_mbps: number;
}

const API_BASE = '/api';

const client = axios.create({
    baseURL: API_BASE,
});
client.defaults.withCredentials = true;

// Request interceptor doesn't need to append Bearer anymore
client.interceptors.request.use((config: InternalAxiosRequestConfig) => {
    return config;
});

client.interceptors.response.use(
    (response: AxiosResponse) => response,
    (error: AxiosError) => {
        if (error.response?.status === 401) {
            // Check if we are already on the login page to prevent infinite reload loops
            if (window.location.pathname !== '/login') {
                window.dispatchEvent(new Event('auth_required'));
            }
        }
        return Promise.reject(error);
    }
);

export interface SessionStatus {
    is_set: boolean;
    is_valid: boolean;
}

export const api = {
    login: async (user: string, pass: string): Promise<string> => {
        await client.post('/login', { user, pass });
        window.dispatchEvent(new Event('login_success'));
        return 'ok';
    },
    logout: async () => {
        try {
            await client.post('/logout');
        } finally {
            window.dispatchEvent(new Event('auth_required'));
        }
    },
    verifyAuth: async (): Promise<boolean> => {
        const res = await client.get('/auth/verify');
        return res.data.isAuthenticated;
    },
    getStreamers: async (): Promise<Streamer[]> => {
        const res = await client.get('/streamers');
        return res.data;
    },
    addStreamer: async (channelId: string, streamerName: string, platform = 'chzzk'): Promise<Streamer> => {
        const res = await client.post('/streamers', { channelId, streamerName, platform });
        return res.data;
    },
    deleteStreamer: async (id: number, saveRecording = false): Promise<void> => {
        await client.delete(`/streamers/${id}`, { params: { saveRecording } });
    },
    toggleStreamerActive: async (id: number, isActive: boolean): Promise<Streamer> => {
        const res = await client.patch(`/streamers/${id}`, { isActive });
        return res.data;
    },
    getRecords: async (): Promise<RecordFile[]> => {
        const res = await client.get('/records');
        return res.data;
    },
    deleteRecord: async (id: number): Promise<void> => {
        await client.delete(`/records/${id}`);
    },

    // Config (AppConfig KV store)
    getConfigs: async (): Promise<ConfigGroup> => {
        const res = await client.get('/configs');
        return res.data;
    },
    updateConfigs: async (category: string, configs: { key: string; value: string }[], signal?: AbortSignal): Promise<ConfigGroup> => {
        const res = await client.put('/configs', { category, configs }, { signal });
        return res.data;
    },


    getFollowing: async (): Promise<FollowingChannel[]> => {
        const res = await client.get('/chzzk/following');
        return res.data;
    },
    checkSession: async (): Promise<SessionStatus> => {
        const res = await client.get('/auth/session-check');
        return res.data;
    },
    getMetrics: async (): Promise<Metrics> => {
        const res = await client.get('/metrics');
        return res.data;
    },
    getLogHistory: async (id: number, limit: number = 20, offset: number = 0): Promise<StreamerLog[]> => {
        const res = await client.get(`/logs/history/${id}?limit=${limit}&offset=${offset}`);
        return res.data;
    },
    getProviders: async (): Promise<ProviderMeta[]> => {
        const res = await client.get('/providers');
        return res.data;
    },
};
