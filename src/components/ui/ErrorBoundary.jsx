import React from 'react';
import { AlertTriangle } from 'lucide-react';

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error('ErrorBoundary caught an error:', error, errorInfo);
  }

  handleReset = () => {
    this.setState({ hasError: false, error: null });
  };

  render() {
    if (this.state.hasError) {
      return (
        <div role="alert" className="min-h-[400px] flex flex-col items-center justify-center text-center p-8" dir="rtl">
          <div className="w-12 h-12 rounded-full bg-warning-soft text-warning inline-flex items-center justify-center mb-4">
            <AlertTriangle className="w-6 h-6" strokeWidth={1.75} aria-hidden="true" />
          </div>
          <h2 className="text-xl font-bold text-ink mb-2">خطایی رخ داده است</h2>
          <p className="text-sm text-ink-muted mb-4 max-w-md">
            متأسفانه مشکلی در بارگذاری این بخش پیش آمد. لطفاً صفحه را دوباره بارگذاری کنید.
          </p>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={this.handleReset}
              className="min-h-[40px] px-4 py-2 bg-accent text-accent-fg rounded-lg text-sm font-medium hover:bg-accent-hover transition-colors cursor-pointer"
            >
              تلاش دوباره
            </button>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="min-h-[40px] px-4 py-2 bg-surface border border-border-strong text-ink rounded-lg text-sm font-medium hover:bg-subtle transition-colors cursor-pointer"
            >
              بارگذاری مجدد صفحه
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}