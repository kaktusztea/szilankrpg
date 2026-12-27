import 'react';

// Dynamic values reach the stylesheet as CSS custom properties: style={{ '--név': érték }}.
declare module 'react' {
  interface CSSProperties {
    [változó: `--${string}`]: string | number | undefined;
  }
}
