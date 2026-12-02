import { Component, type ErrorInfo, type ReactNode } from 'react';
import { Toast } from '../components/Toast';

interface Props {
  title: string;
  children: ReactNode;
}

interface State {
  hasError: boolean;
}

export class WidgetErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error(`Widget "${this.props.title}" failed to render:`, error, info);
  }

  render(): ReactNode {
    if (this.state.hasError) {
      return (
        <Toast
          tone="danger"
          title={`${this.props.title} unavailable`}
          description="This widget encountered an error and could not be displayed."
        />
      );
    }
    return this.props.children;
  }
}
