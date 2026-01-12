import type { Conversation } from "./conversation";

export type DrilldownHandler = (title: string, conversations: Conversation[]) => void;

export type WeekRange = { start: string; end: string };

export type WeeklyRow = {
  date: string;
  weekday?: string;
  count: number;
  conversations: Conversation[];
};

export type SentimentBucket = {
  count: number;
  conversations: Conversation[] | null;
};

export type DashboardData = {
  weekRange: WeekRange;

  weeklyNewConversations: WeeklyRow[];
  conversationVolume: WeeklyRow[];

  sentimentDistribution: {
    positive: SentimentBucket;
    neutral: SentimentBucket;
    negative: SentimentBucket;
  };

  flagFrequency: Array<{
    flag: string;
    count: number;
    conversations: Conversation[];
  }>;

  productMentions: Array<{
    product: string;
    count: number;
    conversations: Conversation[];
  }>;

  topOrganizations: Array<{
    id: string;
    name: string;
    conversationCount: number;
    conversations: Conversation[];
  }>;

  topCustomers: Array<{
    id: string;
    name: string;
    conversationCount: number;
    conversations: Conversation[];
  }>;
};
