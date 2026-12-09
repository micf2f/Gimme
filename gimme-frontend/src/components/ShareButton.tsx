import { useTranslation } from 'react-i18next'
import { CheckIcon, ShareIcon } from '@heroicons/react/24/solid'
import { useCopyToClipboard } from '../utils/useCopyToClipboard.ts'

type Props = {
  /** Link to copy; the button is disabled until it's known */
  url: string | null
}

/** Round icon button that copies the guest share link and shows "Link copied!" under it for a few seconds */
export default function ShareButton({ url }: Props) {
  const { t } = useTranslation()
  const { feedback, copy } = useCopyToClipboard()

  function onClick() {
    if (url) void copy(url)
  }

  const copied = feedback === 'copied'

  return (
    <div className='relative shrink-0'>
      <button
        type='button'
        onClick={onClick}
        disabled={!url}
        aria-label={t('wishlist.share')}
        title={t('wishlist.shareTitle')}
        className={`inline-flex size-8 cursor-pointer items-center justify-center rounded-control border border-border bg-surface transition-colors hover:border-accent/50 hover:bg-surface-2 hover:text-accent disabled:cursor-wait disabled:opacity-60 funny:border-2 ${
          copied ? 'text-accent' : 'text-muted'
        }`}
      >
        {copied ? <CheckIcon className='size-4' aria-hidden='true' /> : <ShareIcon className='size-4' aria-hidden='true' />}
      </button>

      {/* Polite live region: screen readers announce the result too */}
      <p
        role='status'
        aria-live='polite'
        className={`pointer-events-none absolute top-full left-0 z-10 mt-2 rounded-control sm:right-0 sm:left-auto border border-border bg-surface px-3 py-1.5 font-body text-sm font-medium tracking-normal whitespace-nowrap normal-case shadow-card transition duration-200 funny:border-2 ${
          feedback ? 'translate-y-0 opacity-100' : '-translate-y-1 opacity-0'
        } ${feedback === 'failed' ? 'text-danger' : 'text-accent'}`}
      >
        {feedback === 'failed' ? t('common.copyFailed') : feedback === 'copied' ? t('common.linkCopied') : ''}
      </p>
    </div>
  )
}
