export interface Supplier {
  id: string;
  name: string;
  unitPrice: string;
  gsm: number;
  moq: string;
  leadTime: string;
  photoPath?: string;
  flaggedGap?: string;
  supplierMessage?: { zh: string; en: string };
}

export interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  suppliers?: Supplier[];
  image?: string; // Stores the URL/dataURI of the uploaded image
}