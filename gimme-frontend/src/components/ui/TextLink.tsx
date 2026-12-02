import { Link, type LinkProps } from 'react-router'

/** Inline link in the accent color (e.g. "Forgot password?", "Sign up") */
export default function TextLink({ className = '', ...props }: LinkProps) {
  return (
    <Link
      className={`font-semibold text-accent underline-offset-4 hover:underline forest:text-text burgundy:text-accent ${className}`}
      {...props}
    />
  )
}
