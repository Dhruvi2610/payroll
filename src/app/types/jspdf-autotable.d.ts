declare module 'jspdf-autotable' {
  import { jsPDF } from 'jspdf';

  export interface AutoTableOptions {
    head?: any[][];
    body?: any[][];
    startY?: number;
    margin?: { left?: number; right?: number; top?: number; bottom?: number };
    styles?: {
      fontSize?: number;
      cellPadding?: number;
      [key: string]: any;
    };
    headStyles?: {
      fillColor?: number[];
      [key: string]: any;
    };
    theme?: 'striped' | 'grid' | 'plain';
    [key: string]: any;
  }

  export default function autoTable(doc: jsPDF, options: AutoTableOptions): void;
}
