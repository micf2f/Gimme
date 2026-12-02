import { Component, type ErrorInfo, type ReactNode } from 'react'
import ErrorPage from '../routes/ErrorPage.tsx'

type Props = { children: ReactNode }
type State = { failed: boolean }

/**
 * Catches crashes while rendering a page and shows the themed 500 page instead of a blank screen.
 * Layout gives it key={pathname}, so moving to another page resets it.
 */
export default class ErrorBoundary extends Component<Props, State> {
  state: State = { failed: false }

  static getDerivedStateFromError(): State {
    return { failed: true }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Page crashed:', error, info.componentStack)
  }

  render() {
    return this.state.failed ? <ErrorPage code={500} /> : this.props.children
  }
}
