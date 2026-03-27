import { format } from 'date-fns';
import { uk } from 'date-fns/locale';

export const mapUnit = (unit?: string): string => {
  if (!unit) return '-';
  const u = unit.toUpperCase();
  const map: Record<string, string> = {
    'PCS': 'шт',
    'KG': 'кг',
    'PACK': 'уп',
    'LITERS': 'л',
    'L': 'л',
    'BOX': 'ящ',
    'TON': 'т',
    'GRAMS': 'г',
    'ML': 'мл',
    'M3': 'м³'
  };
  return map[u] || unit;
};

export const extractError = (err: any, fallback: string = 'Виникла помилка'): string => {
  const data = err?.response?.data;
  if (!data) return err?.message || fallback;
  if (typeof data === 'string') return data;
  return data.error || data.message || data.detail || fallback;
};

export const formatDate = (dateInput: string | Date | null | undefined, formatStr: string = 'dd MMMM yyyy HH:mm'): string => {
  if (!dateInput) return '—';
  
  let date: Date;
  if (typeof dateInput === 'string') {
    let s = dateInput;
    if (!s.includes('Z') && !s.includes('+') && !s.match(/-\d{2}:\d{2}$/)) {
      s += 'Z';
    }
    date = new Date(s);
  } else {
    date = dateInput;
  }

  if (isNaN(date.getTime())) return '—';
  
  return format(date, formatStr, { locale: uk });
};
