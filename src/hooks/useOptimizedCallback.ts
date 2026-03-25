import { useCallback, useRef, useEffect } from 'react';

/**
 * Hook to create a stable callback that doesn't change on every render
 * but always has access to the latest values
 * Useful for event handlers to prevent unnecessary re-renders
 */
export function useStableCallback<T extends (...args: any[]) => any>(callback: T): T {
  const callbackRef = useRef(callback);

  useEffect(() => {
    callbackRef.current = callback;
  });

  return useCallback(((...args) => callbackRef.current(...args)) as T, []);
}
