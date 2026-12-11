export type ChatRole = 'user' | 'assistant';

export type ChatMessageStatus = 'sending' | 'failed' | 'cancelled';

export interface ChatMessage {
  id: string;
  role: ChatRole;
  content: string;
  createdAt: number;
  status?: ChatMessageStatus;
}

export interface ChatRecipeContext {
  name: string;
  category?: string;
  ingredients: string[];
  instructions?: string;
}

export interface ChatRequest {
  messages: Pick<ChatMessage, 'role' | 'content'>[];
  recipeContext?: ChatRecipeContext;
}

export interface ChatApiErrorBody {
  code?: string;
  error?: string;
  details?: {
    validationIssues?: string[];
    upstreamCode?: string;
    upstreamMessage?: string;
  };
}
