export interface LiveConfig {
  model: string;
  systemInstruction?: string;
}

export interface AudioStreamerConfig {
  sampleRate: number;
}

export type ConnectionState = 'disconnected' | 'connecting' | 'connected' | 'error';

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  isFinal: boolean; // For streaming partial results
  timestamp: number;
}

export type Persona = 'hr_recruiter' | 'hiring_manager' | 'team_lead';