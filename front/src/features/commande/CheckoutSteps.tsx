import { useTranslation } from 'react-i18next'

/** Indicateur d'étapes du tunnel (E06 à E08) : l'étape courante est annoncée (aria-current), pas seulement colorée. */
export function CheckoutSteps({ current }: { current: 1 | 2 | 3 }) {
  const { t } = useTranslation()
  const labels = [t('checkout.step1'), t('checkout.step2'), t('checkout.step3')]

  return (
    <ol className="steps" aria-label={t('checkout.steps')}>
      {labels.map((label, i) => {
        const n = i + 1
        const state = n < current ? 'done' : n === current ? 'current' : ''
        return (
          <li key={label} className={state} aria-current={n === current ? 'step' : undefined}>
            <span className="step-num" aria-hidden="true">
              {n < current ? '✓' : n}
            </span>
            {label}
            {n < current ? <span className="visually-hidden"> ({t('checkout.stepDone')})</span> : null}
          </li>
        )
      })}
    </ol>
  )
}
