import { Component, type ErrorInfo, type ReactNode } from 'react'
import { isChunkLoadError } from '@/lib/chunkRecovery'

interface State {
  error: Error | null
}

/**
 * Global error boundary — catches any unhandled React render exception
 * and shows a clean branded fallback instead of a blank white page.
 */
export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { error: null }

  static getDerivedStateFromError(error: Error): State {
    return { error }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[HELPAMART] Unhandled render error:', error, info.componentStack)
  }

  render() {
    if (this.state.error) {
      const staleBundle = isChunkLoadError(this.state.error)
      return (
        <div
          style={{
            minHeight: '100vh',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: '#FAF7F0',
            fontFamily: 'Inter, system-ui, sans-serif',
            padding: '2rem',
          }}
        >
          <div style={{ textAlign: 'center', maxWidth: '480px' }}>
            <img
              src="/brand/helpamart-monogram.svg"
              alt="Helpamart"
              width={44}
              height={43}
              style={{ height: '44px', width: 'auto', display: 'block', margin: '0 auto 1rem' }}
            />
            <h1
              style={{
                fontSize: '1.75rem',
                fontWeight: 700,
                color: '#151515',
                marginBottom: '0.75rem',
                lineHeight: 1.3,
              }}
            >
              {staleBundle ? 'A fresh update is ready.' : 'Something went wrong.'}
            </h1>
            <p style={{ color: '#6b7280', fontSize: '0.9rem', marginBottom: '2rem' }}>
              {staleBundle
                ? 'Helpamart was just updated. Refresh to load the latest version — your current link is preserved.'
                : "We're sorry — something unexpected happened. Please try refreshing the page."}
            </p>
            <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center', flexWrap: 'wrap' }}>
              <button
                onClick={() => window.location.reload()}
                style={{
                  background: '#151515',
                  color: 'white',
                  border: 'none',
                  borderRadius: '0.75rem',
                  padding: '0.75rem 1.5rem',
                  fontSize: '0.875rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                {staleBundle ? 'Refresh to update' : 'Refresh page'}
              </button>
              <a
                href="/"
                style={{
                  background: 'white',
                  color: '#151515',
                  border: '1px solid #d6d3cb',
                  borderRadius: '0.75rem',
                  padding: '0.75rem 1.5rem',
                  fontSize: '0.875rem',
                  fontWeight: 600,
                  textDecoration: 'none',
                }}
              >
                Go home
              </a>
            </div>
          </div>
        </div>
      )
    }

    return this.props.children
  }
}
