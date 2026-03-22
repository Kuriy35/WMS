export const mapUnit = (unit?: string): string => {
  if (!unit) return '-';
  const u = unit.toUpperCase();
  const map: Record<string, string> = {
    'PCS': 'шт.',
    'KG': 'кг.',
    'PACK': 'уп.',
    'LITERS': 'л.',
    'L': 'л.',
    'BOX': 'ящ.',
    'TON': 'т.',
    'GRAMS': 'г.',
    'ML': 'мл.',
    'M3': 'м³.'
  };
  return map[u] || unit;
};

export const extractError = (err: any, fallback: string = 'Виникла помилка'): string => {
  const data = err?.response?.data;
  if (!data) return err?.message || fallback;
  if (typeof data === 'string') return data;
  return data.error || data.message || data.detail || fallback;
};
