import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { onShortcut, takePending } from '../shortcuts/shortcuts'
import { patchFood, seedFoods, subscribeFoods, type FoodWithId } from '../data/foods'
import {
  canEditRole,
  CATEGORIES,
  visibleMealTypes,
  type PlannerWithId,
  type Role,
} from '../data/types'
import { toExportFile } from '../foods/exchange'
import { EMPTY_FILTER, filterFoods, type FoodFilter } from '../foods/filter'
import { daysLabel, prepMealsLabel } from '../foods/limits'
import { weekLimitLabels, weekLimitsOf } from '../foods/weekLimits'
import { he } from '../i18n/he'
import { RecipeLink } from './RecipeLink'
import { FoodEditor } from './FoodEditor'
import { FoodImportDialog } from './FoodImportDialog'
import { PaprikaImportDialog } from './PaprikaImportDialog'
import { dinerNames } from '../diners/labels'
import { cookOptions } from '../cooks/cooks'
import { PAPRIKA_SHORTCUT_HASH } from '../foods/shortcut'

type Props = {
  uid: string
  planner: PlannerWithId
  role: Role
  planners: PlannerWithId[]
}

type Editing = { kind: 'new' } | { kind: 'edit'; food: FoodWithId }

function downloadJson(data: unknown, filename: string) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}

export function FoodsScreen({ uid, planner, role, planners }: Props) {
  // "/" (DESIGN §8.1): פוקוס לחיפוש. אם השדה עוד לא קיים (המאגר נטען), כשיופיע
  const [searchPending] = useState(() => Boolean(takePending('search')))
  const focusWhenReady = useRef(searchPending)
  const searchRef = useRef<HTMLInputElement | null>(null)
  const setSearchInput = useCallback((el: HTMLInputElement | null) => {
    searchRef.current = el
    if (el && focusWhenReady.current) {
      focusWhenReady.current = false
      el.focus()
    }
  }, [])
  useEffect(
    () =>
      onShortcut((action) => {
        if (action !== 'search') return false
        if (searchRef.current) searchRef.current.focus()
        else focusWhenReady.current = true
        return true
      }),
    [],
  )

  const canEdit = canEditRole(role)
  const shownMeals = visibleMealTypes(planner.settings)
  const weekLimits = useMemo(() => weekLimitsOf(planner.settings), [planner.settings])
  const [foods, setFoods] = useState<FoodWithId[]>()
  const [error, setError] = useState(false)
  const [filter, setFilter] = useState<FoodFilter>(EMPTY_FILTER)
  const [editing, setEditing] = useState<Editing>()
  const [importing, setImporting] = useState<'file' | 'planner' | 'paprika'>()
  // v1.11.0: הקיצור של פפריקה פותח את #/foods/paprika: מסך הייבוא, מהלוח
  const [fromShortcut, setFromShortcut] = useState(false)
  useEffect(() => {
    const check = () => {
      if (window.location.hash !== PAPRIKA_SHORTCUT_HASH) return
      window.history.replaceState(null, '', '#/foods')
      if (!canEdit) return
      setFromShortcut(true)
      setImporting('paprika')
    }
    check()
    window.addEventListener('hashchange', check)
    return () => window.removeEventListener('hashchange', check)
  }, [canEdit])
  const [seeding, setSeeding] = useState(false)
  const cooks = useMemo(() => cookOptions(planner), [planner])

  useEffect(
    () =>
      subscribeFoods(planner.id, setFoods, (e) => {
        console.error(e)
        setError(true)
      }),
    [planner.id],
  )

  const visible = useMemo(() => (foods ? filterFoods(foods, filter) : []), [foods, filter])
  const activeCount = foods?.filter((f) => !f.archived).length ?? 0

  const update = (changes: Partial<FoodFilter>) => setFilter((f) => ({ ...f, ...changes }))

  const handleExport = () => {
    if (!foods) return
    const date = new Date().toISOString().slice(0, 10)
    downloadJson(toExportFile(foods, planner.name), `foods-${date}.json`)
  }

  const handleSeed = async () => {
    setSeeding(true)
    try {
      await seedFoods(planner.id, uid)
    } catch (e) {
      console.error(e)
      setError(true)
    } finally {
      setSeeding(false)
    }
  }

  const toggleFavorite = (food: FoodWithId) =>
    patchFood(planner.id, uid, food.id, { favorite: !food.favorite }).catch((e) => {
      console.error(e)
      setError(true)
    })

  return (
    <section className="card">
      <div className="card-title-row">
        <h2>{he.foods.title}</h2>
        <div className="toolbar">
          {canEdit && (
            <button
              type="button"
              className="button-primary"
              onClick={() => setEditing({ kind: 'new' })}
            >
              {he.foods.add}
            </button>
          )}
          <details className="menu">
            <summary className="button-secondary">{he.foods.more}</summary>
            <div
              className="menu-items"
              onClick={(e) => {
                // סגירת התפריט אחרי בחירה
                const details = e.currentTarget.closest('details')
                if (details) details.open = false
              }}
            >
              <button type="button" onClick={handleExport} disabled={!foods?.length}>
                {he.foods.exportFile}
              </button>
              {canEdit && (
                <>
                  <button type="button" onClick={() => setImporting('file')}>
                    {he.foods.importFile}
                  </button>
                  <button type="button" onClick={() => setImporting('planner')}>
                    {he.foods.copyFromPlanner}
                  </button>
                  <button type="button" onClick={() => setImporting('paprika')}>
                    {he.foods.importPaprika}
                  </button>
                </>
              )}
            </div>
          </details>
        </div>
      </div>

      {!canEdit && (
        <p className="notice-inline">
          {role === 'requester' ? he.foods.requesterNotice : he.foods.viewerNotice}
        </p>
      )}
      {error && (
        <p className="error" role="alert">
          {he.foods.error}
        </p>
      )}

      {!foods && <p className="notice">{he.loading}</p>}

      {foods && foods.length === 0 && (
        <div className="empty-state">
          <p>{he.foods.empty}</p>
          {canEdit && (
            <button
              type="button"
              className="button-primary"
              onClick={handleSeed}
              disabled={seeding}
            >
              {seeding ? he.foods.loadingSeed : he.foods.loadSeed}
            </button>
          )}
        </div>
      )}

      {foods && foods.length > 0 && (
        <>
          <div className="filters">
            <input
              ref={setSearchInput}
              type="search"
              value={filter.search}
              placeholder={he.foods.search}
              aria-label={he.foods.search}
              onChange={(e) => update({ search: e.target.value })}
            />
            <div className="chip-row" role="group" aria-label={he.foodEditor.categories}>
              {(['all', ...CATEGORIES] as const).map((c) => (
                <button
                  key={c}
                  type="button"
                  className={filter.category === c ? 'chip selected' : 'chip'}
                  aria-pressed={filter.category === c}
                  onClick={() => update({ category: c })}
                >
                  {c === 'all' ? he.foods.all : he.categories[c]}
                </button>
              ))}
            </div>
            <div className="chip-row">
              <button
                type="button"
                className={filter.favoritesOnly ? 'chip selected' : 'chip'}
                aria-pressed={filter.favoritesOnly}
                onClick={() => update({ favoritesOnly: !filter.favoritesOnly })}
              >
                ★ {he.foods.favoritesOnly}
              </button>
              <button
                type="button"
                className={filter.showArchived ? 'chip selected' : 'chip'}
                aria-pressed={filter.showArchived}
                onClick={() => update({ showArchived: !filter.showArchived })}
              >
                {he.foods.showArchived}
              </button>
              {cooks.length > 1 && (
                <label className="cook-filter">
                  <span>{he.cooks.filter}</span>
                  <select
                    value={filter.cook ?? ''}
                    onChange={(e) => update({ cook: e.target.value || undefined })}
                  >
                    <option value="">{he.cooks.filterAll}</option>
                    {cooks.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </div>
          </div>

          <p className="muted small">
            {filter.showArchived
              ? he.foods.count(visible.length, foods.length - activeCount)
              : he.foods.count(visible.length, activeCount)}
          </p>

          {visible.length === 0 ? (
            <p className="notice">{he.foods.noResults}</p>
          ) : (
            <ul className="food-list">
              {visible.map((food) => (
                <li key={food.id}>
                  <button
                    type="button"
                    className={food.favorite ? 'star on' : 'star'}
                    aria-pressed={Boolean(food.favorite)}
                    aria-label={food.favorite ? he.foods.removeFavorite : he.foods.addFavorite}
                    disabled={!canEdit}
                    onClick={() => toggleFavorite(food)}
                  >
                    {food.favorite ? '★' : '☆'}
                  </button>
                  <div className="food-main">
                    <span className="food-name">{food.name}</span>
                    {food.recipe && <RecipeLink recipe={food.recipe} />}
                    <span className="food-meta">
                      {food.categories.map((c) => (
                        <span key={c} className={`tag tag-${c}`}>
                          {c === 'protein' && food.meat
                            ? he.protein.meatTag
                            : c === 'carb' && food.carbSize
                              ? he.carb.tags[food.carbSize]
                              : he.categories[c]}
                        </span>
                      ))}
                      {daysLabel(food) && <span className="tag">{daysLabel(food)}</span>}
                      {prepMealsLabel(food) && <span className="tag">{prepMealsLabel(food)}</span>}
                      {weekLimitLabels(food, weekLimits).map((label) => (
                        <span key={label} className="tag">
                          {label}
                        </span>
                      ))}
                      {food.upgradeOnly && <span className="tag">{he.upgrades.tag}</span>}
                      {dinerNames(food.likedBy ?? [], planner.settings.diners ?? []).length > 0 && (
                        <span className="tag diners-tag">
                          <span className="visually-hidden">{he.diners.foodTitle}: </span>
                          {he.diners.foodTag(
                            dinerNames(food.likedBy ?? [], planner.settings.diners ?? []).join(
                              ', ',
                            ),
                          )}
                        </span>
                      )}
                      {cooks.length > 1 && food.cooks?.length ? (
                        <span className="tag cook-tag">
                          {he.cooks.badge(
                            food.cooks
                              .map((c) => cooks.find((m) => m.id === c)?.name)
                              .filter(Boolean)
                              .join(', '),
                          )}
                        </span>
                      ) : null}
                      <span className="muted small">
                        {food.mealTypes
                          .filter((m) => shownMeals.includes(m))
                          .map((m) => he.mealTypes[m])
                          .join(' · ')}
                      </span>
                    </span>
                  </div>
                  {canEdit && (
                    <button
                      type="button"
                      className="button-secondary small"
                      onClick={() => setEditing({ kind: 'edit', food })}
                    >
                      {he.foods.edit}
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      {editing && foods && (
        <FoodEditor
          plannerId={planner.id}
          uid={uid}
          food={editing.kind === 'edit' ? editing.food : undefined}
          allFoods={foods}
          shownMeals={shownMeals}
          cooks={cooks}
          diners={planner.settings.diners}
          weekLimits={weekLimits}
          onClose={() => setEditing(undefined)}
        />
      )}

      {importing === 'paprika' && foods && (
        <PaprikaImportDialog
          plannerId={planner.id}
          uid={uid}
          existing={foods}
          shownMeals={shownMeals}
          fromShortcut={fromShortcut}
          onClose={() => {
            setImporting(undefined)
            setFromShortcut(false)
          }}
        />
      )}

      {importing && importing !== 'paprika' && foods && (
        <FoodImportDialog
          source={importing}
          plannerId={planner.id}
          uid={uid}
          existing={foods}
          otherPlanners={planners.filter((p) => p.id !== planner.id)}
          onClose={() => setImporting(undefined)}
        />
      )}
    </section>
  )
}
