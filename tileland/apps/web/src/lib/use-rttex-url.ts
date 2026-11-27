import { useEffect, useState } from 'react';

import { loadRttexObjectUrl } from './rttex';

export function useRttexUrl(url: string, trim = false): string | undefined {
  const [objectUrl, setObjectUrl] = useState<string>();

  useEffect(() => {
    let active = true;
    setObjectUrl(undefined);
    void loadRttexObjectUrl(url, trim)
      .then(loadedUrl => {
        if (active) setObjectUrl(loadedUrl);
      })
      .catch(() => {
        if (active) setObjectUrl(undefined);
      });
    return () => {
      active = false;
    };
  }, [url, trim]);

  return objectUrl;
}
