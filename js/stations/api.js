'use strict';

// Radio-Browser-API mit Spiegelservern, Timeout und Abbruch.
const apiGet = async function apiGet(path, params = {}, externalSignal = null) {
  const query = new URLSearchParams(params).toString();
  let lastError = null;
  for (const origin of API_MIRRORS) {
    if (externalSignal?.aborted) throw new DOMException('Abgebrochen', 'AbortError');
    const controller = new AbortController();
    const onAbort = () => controller.abort();
    externalSignal?.addEventListener('abort', onAbort, {once:true});
    const timeout = setTimeout(() => controller.abort(), 11500);
    try {
      const response = await fetch(`${origin}/json/${path}${query ? '?' + query : ''}`, {
        method:'GET', signal:controller.signal, mode:'cors', cache:'no-store',
        headers:{'Accept':'application/json'}
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json();
      setApiStatus('online', 'Signal verbunden');
      return data;
    } catch (error) {
      if (externalSignal?.aborted) throw error;
      lastError = error;
    } finally {
      clearTimeout(timeout);
      externalSignal?.removeEventListener('abort', onAbort);
    }
  }
  setApiStatus('offline','API nicht erreichbar');
  throw lastError || new Error('Radio Browser ist nicht erreichbar.');
};
