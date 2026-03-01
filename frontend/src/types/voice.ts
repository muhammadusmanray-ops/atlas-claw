export enum ConnectionState {
    DISCONNECTED = 'DISCONNECTED',
    CONNECTING = 'CONNECTING',
    CONNECTED = 'CONNECTED',
    ERROR = 'ERROR'
}

export interface Message {
    id: string;
    role: 'user' | 'assistant';
    text: string;
    isComplete: boolean;
}
