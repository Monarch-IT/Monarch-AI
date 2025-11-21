import { distance } from 'fastest-levenshtein';

/**
 * Проверяет, содержит ли текст ключевое слово с учетом расстояния Левенштейна
 * @param text Текст для проверки
 * @param keyword Ключевое слово
 * @param threshold Порог схожести (0-1, где 1 - полное совпадение)
 */
export function containsKeyword(text: string, keyword: string, threshold: number = 0.65): boolean {
  const words = text.toLowerCase().split(/\s+/);
  const keywordLower = keyword.toLowerCase();
  
  // Проверка прямого вхождения
  if (text.toLowerCase().includes(keywordLower)) {
    return true;
  }
  
  // Проверка с использованием расстояния Левенштейна
  for (const word of words) {
    const maxLength = Math.max(word.length, keywordLower.length);
    if (maxLength === 0) continue;
    
    const dist = distance(word, keywordLower);
    const similarity = 1 - (dist / maxLength);
    
    if (similarity >= threshold) {
      return true;
    }
  }
  
  return false;
}

/**
 * Находит лучшее совпадение из списка ключевых слов
 * @param text Текст для проверки
 * @param keywords Массив ключевых слов
 * @param threshold Порог схожести
 */
export function findBestMatch(text: string, keywords: string[], threshold: number = 0.65): string | null {
  let bestMatch: string | null = null;
  let bestSimilarity = threshold;
  
  const textLower = text.toLowerCase();
  const words = textLower.split(/\s+/);
  
  for (const keyword of keywords) {
    const keywordLower = keyword.toLowerCase();
    
    // Прямое вхождение имеет наивысший приоритет
    if (textLower.includes(keywordLower)) {
      return keyword;
    }
    
    // Проверка каждого слова
    for (const word of words) {
      const maxLength = Math.max(word.length, keywordLower.length);
      if (maxLength === 0) continue;
      
      const dist = distance(word, keywordLower);
      const similarity = 1 - (dist / maxLength);
      
      if (similarity > bestSimilarity) {
        bestSimilarity = similarity;
        bestMatch = keyword;
      }
    }
  }
  
  return bestMatch;
}
