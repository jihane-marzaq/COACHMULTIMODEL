import axios, { AxiosInstance, AxiosError } from 'axios';
import Cookies from 'js-cookie';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';
const API_ORIGIN = API_BASE_URL.replace(/\/api\/?$/, '');

export interface ApiEnvelope<T> {
  success?: boolean;
  data: T;
  message?: string;
}

export interface ChatResponse {
  reply: string;
  source: 'cloud' | 'fallback';
}

export interface AudioAnalysisResult {
  transcription: string;
  analysis: string;
  source: 'cloud';
}

const apiClient: AxiosInstance = axios.create({
  baseURL: API_BASE_URL,
  timeout: 8000,
});

// ⚡ Timeout réduit car Groq est instantané (10 secondes largement assez)
const chatClient: AxiosInstance = axios.create({
  baseURL: API_BASE_URL,
  timeout: 10000, 
});

const addAuthToken = (config: any) => {
  const token = Cookies.get('auth_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  if (!(config.data instanceof FormData)) {
    config.headers['Content-Type'] = 'application/json';
  }
  return config;
};

apiClient.interceptors.request.use(addAuthToken);
chatClient.interceptors.request.use(addAuthToken);

const handleError = (error: AxiosError) => {
  if (error.code === 'ECONNABORTED') {
    error.message = 'Le coach IA a mis trop de temps à répondre.';
  }
  return Promise.reject(error);
};

apiClient.interceptors.response.use((res) => res, handleError);
chatClient.interceptors.response.use((res) => res, handleError);

export const extractData = <T>(payload: ApiEnvelope<T> | T): T => {
  if (payload && typeof payload === 'object' && 'data' in payload) {
    return (payload as ApiEnvelope<T>).data;
  }
  return payload as T;
};

export const getMediaUrl = (mediaUrl: string): string => {
  if (!mediaUrl) return '';
  if (/^https?:\/\//i.test(mediaUrl)) return mediaUrl;
  return `${API_ORIGIN}${mediaUrl.startsWith('/') ? '' : '/'}${mediaUrl}`;
};

export const sendChatMessage = async (message: string): Promise<ChatResponse> => {
  const response = await chatClient.post<ApiEnvelope<ChatResponse>>('/chat', { message });
  return extractData(response.data);
};

export const uploadAudioAnalysis = async (audioBlob: Blob): Promise<AudioAnalysisResult> => {
  const formData = new FormData();
  formData.append('audio', audioBlob, 'recording.wav');

  const response = await apiClient.post<ApiEnvelope<AudioAnalysisResult>>('/audio/analyze', formData, {
    headers: {
      'Content-Type': 'multipart/form-data',
    },
  });

  return extractData(response.data);
};


export { apiClient as api };
export default apiClient;

