import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
} from 'react';

let turnstileScriptPromise = null;

function loadTurnstileScript() {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  if (turnstileScriptPromise) return turnstileScriptPromise;

  turnstileScriptPromise = new Promise((resolve, reject) => {
    let script = document.querySelector('script[data-udukku-turnstile="true"]');

    const onLoad = () => {
      if (window.turnstile) resolve(window.turnstile);
      else reject(new Error('Cloudflare Turnstile did not initialize.'));
    };
    const onError = () => reject(new Error('Cloudflare Turnstile could not load.'));

    if (script) {
      script.addEventListener('load', onLoad, { once: true });
      script.addEventListener('error', onError, { once: true });
      return;
    }

    script = document.createElement('script');
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    script.async = true;
    script.defer = true;
    script.dataset.udukkuTurnstile = 'true';
    script.addEventListener('load', onLoad, { once: true });
    script.addEventListener('error', onError, { once: true });
    document.head.appendChild(script);
  });

  turnstileScriptPromise = turnstileScriptPromise.catch((error) => {
    turnstileScriptPromise = null;
    throw error;
  });

  return turnstileScriptPromise;
}

function FormProtectionFields({
  onTokenChange,
  honeypot,
  onHoneypotChange,
  resetKey,
}) {
  const widgetContainerRef = useRef(null);
  const widgetIdRef = useRef(null);
  const skippedInitialResetRef = useRef(false);
  const honeypotId = useId();
  const [message, setMessage] = useState('');
  const siteKey = process.env.REACT_APP_TURNSTILE_SITE_KEY;

  useEffect(() => {
    let active = true;

    if (!siteKey) {
      setMessage('Security verification is not configured yet.');
      onTokenChange('');
      return () => {
        active = false;
      };
    }

    loadTurnstileScript()
      .then((turnstile) => {
        if (!active || !widgetContainerRef.current) return;

        widgetIdRef.current = turnstile.render(widgetContainerRef.current, {
          sitekey: siteKey,
          theme: 'auto',
          size: 'flexible',
          appearance: 'interaction-only',
          action: 'public_form',
          callback: (newToken) => {
            if (!active) return;
            onTokenChange(newToken);
            setMessage('');
          },
          'expired-callback': () => {
            if (!active) return;
            onTokenChange('');
            setMessage('Security check expired. Please verify again.');
          },
          'error-callback': () => {
            if (!active) return;
            onTokenChange('');
            setMessage('Security check failed to load. Please try again.');
          },
          'timeout-callback': () => {
            if (!active) return;
            onTokenChange('');
            setMessage('Security check timed out. Please try again.');
          },
        });
      })
      .catch(() => {
        if (!active) return;
        onTokenChange('');
        setMessage('Security check could not load. Refresh the page and try again.');
      });

    return () => {
      active = false;
      if (widgetIdRef.current !== null && window.turnstile?.remove) {
        window.turnstile.remove(widgetIdRef.current);
      }
      widgetIdRef.current = null;
    };
  }, [siteKey, onTokenChange]);

  useEffect(() => {
    if (!skippedInitialResetRef.current) {
      skippedInitialResetRef.current = true;
      return;
    }

    onTokenChange('');
    setMessage('');
    if (widgetIdRef.current !== null && window.turnstile?.reset) {
      window.turnstile.reset(widgetIdRef.current);
    }
  }, [resetKey, onTokenChange]);

  return (
    <>
      <div className="md:col-span-2 mt-4" aria-label="Security verification" data-testid="form-protection">
        <div ref={widgetContainerRef} />
        {message && (
          <p className="mt-2 text-sm text-brown-mid" role="status" aria-live="polite">
            {message}
          </p>
        )}
      </div>

      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          left: '-10000px',
          top: 'auto',
          width: '1px',
          height: '1px',
          overflow: 'hidden',
        }}
      >
        <label htmlFor={honeypotId}>Leave this field empty</label>
        <input
          id={honeypotId}
          type="text"
          name="website"
          value={honeypot}
          onChange={(event) => onHoneypotChange(event.target.value)}
          tabIndex={-1}
          autoComplete="off"
        />
      </div>
    </>
  );
}

export function useFormProtection() {
  const [captchaToken, setCaptchaToken] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const [resetKey, setResetKey] = useState(0);

  const reset = useCallback(() => {
    setCaptchaToken('');
    setHoneypot('');
    setResetKey((current) => current + 1);
  }, []);

  const fields = (
    <FormProtectionFields
      onTokenChange={setCaptchaToken}
      honeypot={honeypot}
      onHoneypotChange={setHoneypot}
      resetKey={resetKey}
    />
  );

  return { captchaToken, honeypot, fields, reset };
}
