import type { RecipeSource } from '../data/types'
import { he } from '../i18n/he'
import { safeUrl } from '../foods/recipe'

/** מקור המתכון בקצרה: קישור שנפתח בלשונית חדשה, או טקסט (ספר ועמוד, אפליקציה, הערה) */
export function RecipeLink({ recipe }: { recipe: RecipeSource }) {
  const url = safeUrl(recipe.url)
  const label = he.recipe.describe(recipe)
  if (url) {
    return (
      <a className="recipe-link" href={url} target="_blank" rel="noopener noreferrer">
        {label}
        <span className="visually-hidden"> {he.recipe.opensInNewTab}</span>
      </a>
    )
  }
  return <span className="recipe-link">{label}</span>
}
