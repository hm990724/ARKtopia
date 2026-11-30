import type { V10 } from './game-v10';

const measures = [
  ['stamina', '현장 ST', 'battery', false],
  ['mind', '정신력', 'medicine', false],
  ['pressure', '추적 위험', 'filter', true],
  ['infection', '감염도', 'filter', true],
] as const;

const items = [
  ['scrap', '고철', 'scrap'], ['parts', '부품', 'parts'], ['food', '식량', 'food'],
  ['knowledge', '지식', 'knowledge'], ['clues', '단서', 'clue'],
  ['stimulant', 'ST 회복제', 'medicine'], ['masker', '추적 차폐제', 'filter'],
] as const;

export type FieldChange = {
  label: string;
  icon: string;
  before: number;
  after: number;
  percent: boolean;
  meter: boolean;
  harmful: boolean;
};

export function fieldEventChanges(before: V10, after: V10): FieldChange[] {
  const readMeasure = (s: V10, key: typeof measures[number][0]) =>
    key === 'pressure' ? s.field?.pressure ?? 0 : s[key];
  const readItem = (s: V10, key: typeof items[number][0]) =>
    key === 'stimulant' || key === 'masker' ? s.run?.consumables?.[key] ?? 0 : s[key];
  return [
    ...measures.map(([key,label,icon,adverse]) => {
      const previous = readMeasure(before,key), current = readMeasure(after,key);
      return {label,icon,before:previous,after:current,percent:adverse,meter:true,harmful:adverse?current>previous:current<previous};
    }),
    ...items.map(([key,label,icon]) => {
      const previous = readItem(before,key), current = readItem(after,key);
      return {label,icon,before:previous,after:current,percent:false,meter:false,harmful:current<previous};
    }),
  ].filter(row => row.before !== row.after);
}
