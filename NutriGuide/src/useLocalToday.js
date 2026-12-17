import { useEffect, useState } from 'react';
import { localDateKey } from './dates';

export function useLocalToday() {
  const [today, setToday] = useState(() => localDateKey());

  useEffect(() => {
    const now = new Date();
    const nextMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    const timer = window.setTimeout(() => setToday(localDateKey()), Math.max(1000, nextMidnight.getTime() - now.getTime() + 50));
    return () => window.clearTimeout(timer);
  }, [today]);

  return today;
}
