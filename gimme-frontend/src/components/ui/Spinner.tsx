export default function Spinner({ label, className = 'py-2' }: { label: string, className?: string }) {
  return (
    <div className={`flex justify-center ${className}`} role='status' aria-label={label}>
      <span className='size-8 animate-spin rounded-full border-2 border-border border-t-accent' />
    </div>
  )
}
