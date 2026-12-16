import React from 'react';
import ReactDOM from 'react-dom/client';
import './styles/tokens.css';
import './styles/app.css';
import { App } from './App';

interface ErrorBoundaryState {
  error: Error | null;
}

class StartupErrorBoundary extends React.Component<
  React.PropsWithChildren,
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('NadaEQ React render failure:', error, info.componentStack);
  }

  render() {
    if (this.state.error) {
      return (
        <main
          style={{
            minHeight: '100vh',
            display: 'grid',
            placeItems: 'center',
            padding: 24,
            boxSizing: 'border-box',
            background: '#0b0e13',
            color: '#e8edf5',
            fontFamily: 'Segoe UI, sans-serif',
          }}
        >
          <section
            role="alert"
            style={{
              width: 'min(760px, 100%)',
              padding: 24,
              border: '1px solid #713f46',
              borderRadius: 12,
              background: '#151922',
            }}
          >
            <h1 style={{ margin: '0 0 12px', color: '#fca5a5', fontSize: 20 }}>
              NadaEQ не смог отобразить интерфейс
            </h1>
            <p style={{ color: '#aab4c3' }}>
              Произошла ошибка React. Передайте этот текст разработчику:
            </p>
            <pre
              style={{
                whiteSpace: 'pre-wrap',
                overflowWrap: 'anywhere',
                maxHeight: '45vh',
                overflow: 'auto',
                padding: 12,
                borderRadius: 8,
                background: '#090b0f',
                color: '#fecaca',
                userSelect: 'text',
              }}
            >
              {this.state.error.stack || this.state.error.message}
            </pre>
            <button
              type="button"
              onClick={() => window.location.reload()}
              style={{
                marginTop: 12,
                padding: '9px 14px',
                border: 0,
                borderRadius: 7,
                background: '#2563eb',
                color: '#fff',
                cursor: 'pointer',
              }}
            >
              Перезапустить интерфейс
            </button>
          </section>
        </main>
      );
    }
    return this.props.children;
  }
}

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error('NadaEQ startup failed: #root element is missing from index.html');
}

ReactDOM.createRoot(rootElement).render(
  <React.StrictMode>
    <StartupErrorBoundary>
      <App />
    </StartupErrorBoundary>
  </React.StrictMode>,
);
