import { Component } from 'react';
import { Button } from './Button.jsx';
import { ErrorState } from './States.jsx';

// Without a boundary, an error while rendering (such as a chart file that cannot be
// downloaded) removes the whole page. This keeps the damage to the part that failed.
export class ErrorBoundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;

    const { title = 'Something went wrong', message = 'Reload the page to try again.' } = this.props;
    return (
      <ErrorState title={title} message={message}>
        {/* A failed lazy import is remembered by React, so only a reload fetches it again. */}
        <Button variant="secondary" onClick={() => window.location.reload()}>
          Reload page
        </Button>
      </ErrorState>
    );
  }
}
