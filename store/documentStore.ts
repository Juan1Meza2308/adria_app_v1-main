import { create } from 'zustand';
import { TransportDocument, DocumentStatus } from '../types/document';
import { mockDocuments } from '../data/mockData';

interface DocumentStore {
  documents: TransportDocument[];
  selectedDocument: TransportDocument | null;
  isLoading: boolean;
  filter: DocumentStatus | 'all';
  fetchDocuments: () => Promise<void>;
  selectDocument: (doc: TransportDocument | null) => void;
  setFilter: (filter: DocumentStatus | 'all') => void;
  getFilteredDocuments: () => TransportDocument[];
}

export const useDocumentStore = create<DocumentStore>((set, get) => ({
  documents: [],
  selectedDocument: null,
  isLoading: false,
  filter: 'all',

  fetchDocuments: async () => {
    set({ isLoading: true });
    await new Promise((resolve) => setTimeout(resolve, 600));
    set({ documents: mockDocuments, isLoading: false });
  },

  selectDocument: (doc) => set({ selectedDocument: doc }),

  setFilter: (filter) => set({ filter }),

  getFilteredDocuments: () => {
    const { documents, filter } = get();
    if (filter === 'all') return documents;
    return documents.filter((d) => d.status === filter);
  },
}));
