import { useEffect, useMemo, useRef, useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useTranslation } from 'react-i18next'
import { InformationCircleIcon, LockClosedIcon } from '@heroicons/react/24/solid'
import { ApiError } from '../../api/client.ts'
import { fromMinorUnits, ITEM_LIMITS, itemImageSrc, itemsApi, type Item, type LinkPreview } from '../../api/items.ts'
import { errorMessages, formOptions } from '../../forms/formHelpers.ts'
import { locales } from '../../i18n/languages.ts'
import { useAppSettings } from '../../theme/settingsContext.ts'
import {
  currencyOptions,
  itemFormFields,
  itemFormSchema,
  lastCurrency,
  rememberCurrency,
  toItemFields,
  type ItemFormInput,
} from '../../forms/itemSchema.ts'
import Button from '../ui/Button.tsx'
import FormAlert from '../ui/FormAlert.tsx'
import TextArea from '../ui/TextArea.tsx'
import TextField from '../ui/TextField.tsx'
import PhotoPicker from './PhotoPicker.tsx'
import { toPhotoChange, type PhotoState } from './photoState.ts'
import { useShopLinkFill } from './useShopLinkFill.ts'

type Props = {
  /** Editing this item; omitted = creating a new one */
  item?: Item
  onSaved: (item: Item) => void
  onCancel: () => void
  /** The server said 409 (list full, or the item got reserved meanwhile): the page should reload the list */
  onConflict?: () => void
}

const KNOWN_CURRENCIES = new Set(Intl.supportedValuesOf('currency'))

function initialValues(item?: Item): ItemFormInput {
  return {
    title: item?.title ?? '',
    url: item?.url ?? '',
    altUrl: item?.altUrl ?? '',
    priceAmount: item?.price ? fromMinorUnits(item.price) : '',
    currency: item?.price?.currency ?? lastCurrency(),
    note: item?.note ?? '',
  }
}

export default function ItemForm({ item, onSaved, onCancel, onConflict }: Props) {
  const { t } = useTranslation()
  const { language } = useAppSettings()
  // Currency names in the language on screen
  const currencies = useMemo(() => currencyOptions(locales[language]), [language])
  const isEdit = Boolean(item)
  const existingSrc = item ? itemImageSrc(item) : null
  // A reserved wish (the guest may already be buying it): the name stays, and the link once it has one
  const reserved = Boolean(item?.isReserved)
  const urlLocked = reserved && Boolean(item?.url)
  // Shown once the main link is locked, and kept (editable) after the reservation ends
  const showAltUrl = urlLocked || Boolean(item?.altUrl)

  const [photo, setPhoto] = useState<PhotoState>(existingSrc ? { kind: 'existing', src: existingSrc } : { kind: 'none' })
  const [photoError, setPhotoError] = useState<string | null>(null)

  const { register, handleSubmit, setError, setValue, getValues, control, formState: { errors, isSubmitting } } = useForm({
    ...formOptions,
    resolver: zodResolver(itemFormSchema),
    defaultValues: initialValues(item),
  })

  const priceField = register('priceAmount')
  const currency = useWatch({ control, name: 'currency' })
  const url = useWatch({ control, name: 'url' })

  // Shop link → photo, name and price from the page, but only into what's still empty. What we filled in
  // ourselves (and the person didn't change) may be replaced when they switch to another shop link.
  const filledByShop = useRef<{ title?: string, priceAmount?: string, currency?: string }>({})
  const latestPhoto = useRef(photo)
  useEffect(() => {
    latestPhoto.current = photo
  }, [photo])

  function applyShopPage(preview: LinkPreview): boolean {
    let filled = false
    const auto = filledByShop.current

    const currentPhoto = latestPhoto.current
    if (preview.imageUrl && (currentPhoto.kind === 'none' || (currentPhoto.kind === 'url' && currentPhoto.fromShop))) {
      setPhoto({ kind: 'url', url: preview.imageUrl, fromShop: true })
      setPhotoError(null)
      filled = true
    }

    const title = getValues('title').trim()
    if (preview.title && !reserved && (!title || title === auto.title)) {
      setValue('title', preview.title, { shouldDirty: true, shouldValidate: Boolean(errors.title) })
      auto.title = preview.title
      filled = true
    }

    const amount = getValues('priceAmount').trim()
    const priceIsOurs = amount === auto.priceAmount && getValues('currency') === auto.currency
    if (preview.price && KNOWN_CURRENCIES.has(preview.price.currency) && (!amount || priceIsOurs)) {
      const text = fromMinorUnits(preview.price)
      setValue('priceAmount', text, { shouldDirty: true, shouldValidate: Boolean(errors.priceAmount) })
      setValue('currency', preview.price.currency, { shouldDirty: true })
      auto.priceAmount = text
      auto.currency = preview.price.currency
      filled = true
    }
    return filled
  }

  const shopStatus = useShopLinkFill(url ?? '', item?.url ?? '', applyShopPage)
  const shopNote = shopStatus === 'loading'
    ? t('itemForm.shop.loading')
    : shopStatus === 'filled'
      ? t('itemForm.shop.filled')
      : shopStatus === 'nothing' ? t('itemForm.shop.nothing') : undefined

  const onSubmit = handleSubmit(async (values) => {
    const fields = toItemFields(values)
    const photoChange = toPhotoChange(photo, Boolean(existingSrc))
    try {
      const saved = item
        ? await itemsApi.update(item.id, fields, photoChange)
        : await itemsApi.create(fields, photoChange)
      if (fields.price) rememberCurrency(fields.price.currency)
      onSaved(saved)
    } catch (error) {
      showServerError(error, photoChange.kind === 'file' || photoChange.kind === 'url')
    }
  })

  function showServerError(error: unknown, sentPhoto: boolean) {
    if (!(error instanceof ApiError)) {
      setError('root.server', { type: 'server', message: t('errors.unknown') })
      return
    }
    const fieldErrors = Object.entries(error.fieldErrors).filter(([, messages]) => messages?.length)

    // The only 400s without field errors (and every 413) on these endpoints are about the photo
    if (error.status === 413 || (error.status === 400 && fieldErrors.length === 0 && sentPhoto)) {
      setPhotoError(error.message)
      return
    }
    if (fieldErrors.length) {
      for (const [field, messages = []] of fieldErrors) {
        if (field === 'imageUrl') {
          setPhotoError(messages[0])
          continue
        }
        // The API validates `price` as one object; show it under the amount input
        const target = field === 'price' ? 'priceAmount' : field
        if ((itemFormFields as readonly string[]).includes(target)) {
          setError(target as typeof itemFormFields[number], { type: 'server', message: messages[0], types: { server: messages } })
        }
      }
      return
    }
    if (error.status === 409) onConflict?.()
    setError('root.server', { type: 'server', message: error.message })
  }

  return (
    <form onSubmit={onSubmit} noValidate className='flex flex-col gap-4'>
      {errors.root?.server && <FormAlert>{errors.root.server.message}</FormAlert>}

      {reserved && (
        <div className='flex items-start gap-2.5 rounded-[min(var(--radius-control),0.75rem)] border border-accent/40 bg-accent/10 px-4 py-3 text-sm text-text'>
          <LockClosedIcon className='mt-0.5 size-4 shrink-0 text-accent burgundy:text-gold' aria-hidden='true' />
          <p>{t('itemForm.reservedNotice')}</p>
        </div>
      )}

      <TextField
        label={t('itemForm.url')}
        labelNote={urlLocked ? undefined : t('common.optional')}
        type='url'
        inputMode='url'
        placeholder='https://'
        autoFocus={!isEdit}
        locked={urlLocked}
        hint={shopNote ?? (reserved && !urlLocked ? t('itemForm.urlOnce') : urlLocked ? undefined : t('itemForm.urlFillHint'))}
        {...register('url')}
        errors={errorMessages(errors.url)}
      />

      {showAltUrl && (
        <TextField
          label={t('common.altLink')}
          labelNote={t('common.optional')}
          type='url'
          inputMode='url'
          placeholder='https://'
          hint={t('itemForm.altUrlHint')}
          {...register('altUrl')}
          errors={errorMessages(errors.altUrl)}
        />
      )}

      <TextField
        label={t('itemForm.name')}
        requiredMark
        placeholder={t('itemForm.namePlaceholder')}
        maxLength={ITEM_LIMITS.title + 20}
        locked={reserved}
        {...register('title')}
        errors={errorMessages(errors.title)}
      />

      {/* Price: amount + currency side by side. "12,99" turns into "12.99" while typing. */}
      <fieldset className='flex flex-col gap-1.5'>
        <legend className='mb-1.5 text-sm font-medium text-text'>
          {t('common.price')}
          {' '}
          <span className='font-normal text-muted'>{t('itemForm.priceNote')}</span>
        </legend>
        <div className='flex gap-2'>
          <input
            type='text'
            inputMode='decimal'
            placeholder={t('itemForm.pricePlaceholder')}
            aria-label={t('itemForm.priceAmount')}
            aria-invalid={Boolean(errors.priceAmount)}
            {...priceField}
            onChange={(event) => {
              event.target.value = event.target.value.replace(/,/g, '.')
              void priceField.onChange(event)
            }}
            className={`h-11 min-w-0 flex-1 rounded-control border bg-surface px-4 text-text placeholder:text-muted/70 focus:border-accent focus:ring-2 focus:ring-accent/30 focus:outline-none funny:border-2 ${
              errors.priceAmount ? 'border-danger' : 'border-border'
            }`}
          />
          {/* Closed: just the code ("UAH"). Open: full names ("UAH · Ukrainian Hryvnia").
              A native select always shows the chosen option's full text, so its own text is made transparent
              and the code is drawn on top; the options get the real text colour back. */}
          <div className='relative w-24 shrink-0'>
            <select
              aria-label={t('itemForm.currency')}
              {...register('currency')}
              className='h-11 w-full cursor-pointer rounded-control border border-border bg-surface px-3 text-transparent focus:border-accent focus:ring-2 focus:ring-accent/30 focus:outline-none funny:border-2'
            >
              <optgroup label={t('itemForm.popular')} className='text-text'>
                {currencies.popular.map(({ code, label }) => <option key={code} value={code} className='text-text'>{label}</option>)}
              </optgroup>
              <optgroup label={t('common.allCurrencies')} className='text-text'>
                {currencies.all.map(({ code, label }) => <option key={code} value={code} className='text-text'>{label}</option>)}
              </optgroup>
            </select>
            <span aria-hidden='true' className='pointer-events-none absolute inset-y-0 left-3 flex items-center text-text'>
              {currency}
            </span>
          </div>
        </div>
        {errors.priceAmount && (
          <ul className='flex flex-col gap-0.5 text-sm text-danger'>
            {errorMessages(errors.priceAmount).map(message => <li key={message}>{message}</li>)}
          </ul>
        )}
      </fieldset>

      <PhotoPicker value={photo} onChange={setPhoto} error={photoError} onError={setPhotoError} searching={shopStatus === 'loading'} />

      <TextArea
        label={t('itemForm.note')}
        labelNote={t('common.optional')}
        placeholder={t('itemForm.notePlaceholder')}
        maxLength={ITEM_LIMITS.note + 50}
        {...register('note')}
        errors={errorMessages(errors.note)}
      />

      {!isEdit && (
        <p className='flex items-start gap-2 text-sm text-muted'>
          <InformationCircleIcon className='mt-0.5 size-4 shrink-0 text-accent burgundy:text-gold' aria-hidden='true' />
          {t('itemForm.lockInfo')}
        </p>
      )}

      <div className='flex flex-col-reverse gap-2 sm:flex-row sm:justify-end'>
        <Button type='button' variant='secondary' onClick={onCancel}>{t('common.cancel')}</Button>
        <Button type='submit' loading={isSubmitting}>{isEdit ? t('itemForm.saveChanges') : t('wishlist.add')}</Button>
      </div>
    </form>
  )
}
