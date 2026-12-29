export function getTodayDateString(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getYesterdayDateString(date = new Date()): string {
  const d = new Date(date);
  d.setDate(d.getDate() - 1);
  return getTodayDateString(d);
}

export function getLastNDaysStrings(days: number): string[] {
  const result: string[] = [];
  const today = new Date();
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    result.push(getTodayDateString(d));
  }
  return result;
}
