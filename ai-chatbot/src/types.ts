export interface Message {
  id: string;
  sender: "user" | "bot";
  text: string;
  timestamp: string;
}

export interface ChatSession {
  id: string;
  title: string;
  messages: Message[];
  persona: string;
  temperature: number;
  lastUpdated: string;
}

export interface Persona {
  id: string;
  name: string;
  tagline: string;
  description: string;
  systemInstruction: string;
  icon: string;
  placeholder: string;
}
