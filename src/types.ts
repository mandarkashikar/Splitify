export interface ReceiptItem {
  name: string;
  price: number;
}

export interface ReceiptData {
  items: ReceiptItem[];
  subtotal: number;
  tax: number;
  tip: number;
  total: number;
}

export interface Assignment {
  itemIndex: number;
  personName: string;
}

export interface PersonTotal {
  name: string;
  subtotal: number;
  tax: number;
  tip: number;
  total: number;
}

export interface Message {
  role: 'user' | 'assistant';
  content: string;
  id: string;
}
