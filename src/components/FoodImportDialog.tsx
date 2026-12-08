import { useState, type ChangeEvent } from 'react'
import { applyImport, loadFoodsOnce, type FoodWithId } from '../data/foods'
import type { PlannerWithId } from '../data/types'
import {
  parseImportFile,
  planImport,
  toFoodFields,
  type DuplicateMode,
  type FoodFields,
  type ImportPlan,
} from '../foods/exchange'
import { he } from '../i18n/he'
import { Modal } from './Modal'

type Props = {
  source: 'file' | 'planner'
  plannerId: string
  uid: string
  existing: FoodWithId[]
  otherPlanners: PlannerWithId[]
  onClose: () => void
}

type Step =
  | { kind: 'pick'; error?: string }
  | { kind: 'loading' }
  | { kind: 'preview'; plan: ImportPlan; skipped: number }
  | { kind: 'importing' }
  | { kind: 'done'; message: string }

const MODES: DuplicateMode[] = ['skip', 'replace', 'add']

export function FoodImportDialog({
  source,
  plannerId,
  uid,
  existing,
  otherPlanners,
  onClose,
}: Props) {
  const [step, setStep] = useState<Step>({ kind: 'pick' })
  const [mode, setMode] = useState<DuplicateMode>('skip')

  const preview = (foods: FoodFields[], skipped: number) =>
    setStep({ kind: 'preview', plan: planImport(existing, foods), skipped })

  const handleFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return
    const result = parseImportFile(await file.text())
    if (!result.ok) setStep({ kind: 'pick', error: he.foodImport.errors[result.reason] })
    else preview(result.foods, result.skipped)
  }

  const handlePlanner = async (sourceId: string) => {
    setStep({ kind: 'loading' })
    try {
      const foods = await loadFoodsOnce(sourceId)
      preview(foods.map(toFoodFields), 0)
    } catch (error) {
      console.error(error)
      setStep({ kind: 'pick', error: he.foods.error })
    }
  }

  const handleConfirm = async (plan: ImportPlan) => {
    setStep({ kind: 'importing' })
    try {
      const r = await applyImport(plannerId, uid, plan, mode, existing)
      setStep({ kind: 'done', message: he.foodImport.done(r.added, r.replaced, r.skipped) })
    } catch (error) {
      console.error(error)
      setStep({ kind: 'pick', error: he.foods.error })
    }
  }

  const title = source === 'file' ? he.foodImport.fileTitle : he.foodImport.copyTitle

  return (
    <Modal
      open
      title={title}
      onClose={onClose}
      width={32}
      footer={
        step.kind === 'preview' ? (
          <>
            <button
              type="button"
              className="button-primary"
              disabled={step.plan.fresh.length + step.plan.duplicates.length === 0}
              onClick={() => handleConfirm(step.plan)}
            >
              {he.foodImport.confirm}
            </button>
            <button type="button" className="button-secondary" onClick={onClose}>
              {he.modal.cancel}
            </button>
          </>
        ) : step.kind === 'done' ? (
          <button type="button" className="button-primary" onClick={onClose}>
            {he.modal.close}
          </button>
        ) : undefined
      }
    >
      {step.kind === 'pick' && source === 'file' && (
        <div className="stack-sm">
          <p>{he.foodImport.chooseFile}</p>
          <input type="file" accept="application/json,.json" onChange={handleFile} />
        </div>
      )}

      {step.kind === 'pick' && source === 'planner' && (
        <div className="stack-sm">
          {otherPlanners.length === 0 ? (
            <p>{he.foodImport.noOtherPlanners}</p>
          ) : (
            <>
              <p>{he.foodImport.choosePlanner}</p>
              <ul className="planner-list">
                {otherPlanners.map((p) => (
                  <li key={p.id}>
                    <strong>{p.name}</strong>
                    <button
                      type="button"
                      className="button-secondary"
                      onClick={() => handlePlanner(p.id)}
                    >
                      {he.foodImport.choosePlannerButton}
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      )}

      {step.kind === 'pick' && step.error && (
        <p className="error" role="alert">
          {step.error}
        </p>
      )}

      {(step.kind === 'loading' || step.kind === 'importing') && (
        <p className="notice">
          {step.kind === 'loading' ? he.foodImport.loading : he.foodImport.importing}
        </p>
      )}

      {step.kind === 'preview' && (
        <div className="stack-sm">
          <ul className="summary-list">
            <li>{he.foodImport.summaryFresh(step.plan.fresh.length)}</li>
            {step.plan.duplicates.length > 0 && (
              <li>{he.foodImport.summaryDuplicates(step.plan.duplicates.length)}</li>
            )}
            {step.skipped > 0 && <li>{he.foodImport.summarySkipped(step.skipped)}</li>}
          </ul>

          {step.plan.fresh.length > 0 && (
            <details>
              <summary>{he.foodImport.showNames}</summary>
              <p className="muted small">{step.plan.fresh.map((f) => f.name).join(' · ')}</p>
            </details>
          )}

          {step.plan.duplicates.length > 0 && (
            <fieldset className="radio-group">
              <legend>{he.foodImport.duplicatesQuestion}</legend>
              {MODES.map((m) => (
                <label key={m} className="checkbox">
                  <input
                    type="radio"
                    name="duplicate-mode"
                    checked={mode === m}
                    onChange={() => setMode(m)}
                  />
                  {he.foodImport.modes[m]}
                </label>
              ))}
            </fieldset>
          )}

          {step.plan.fresh.length + step.plan.duplicates.length === 0 && (
            <p>{he.foodImport.nothingToImport}</p>
          )}
        </div>
      )}

      {step.kind === 'done' && <p className="success">{step.message}</p>}
    </Modal>
  )
}
