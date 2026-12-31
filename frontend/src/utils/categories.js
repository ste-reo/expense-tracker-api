export const DEFAULT_CATEGORIES = [
  'Food & Groceries',
  'Transport',
  'Bills & Utilities',
  'Shopping',
  'Entertainment',
  'Education',
  'Health',
  'Housing',
  'Subscriptions',
  'Other',
]
export const CUSTOM_CATEGORY_STORAGE_KEY = 'expense-tracker-custom-categories'

export function loadCustomCategories() {
  let saved

  try {
    saved = window.localStorage.getItem(CUSTOM_CATEGORY_STORAGE_KEY)
  } catch {
    return {
      categories: [],
      warning: 'Custom categories could not be loaded from this browser.',
    }
  }

  if (!saved) {
    return { categories: [], warning: '' }
  }

  let parsed

  try {
    parsed = JSON.parse(saved)
  } catch {
    return {
      categories: [],
      warning: 'Saved custom categories could not be read.',
    }
  }

  if (!Array.isArray(parsed) || parsed.some((category) => typeof category !== 'string')) {
    return {
      categories: [],
      warning: 'Saved custom categories have an invalid format.',
    }
  }

  const defaultKeys = new Set(DEFAULT_CATEGORIES.map((category) => category.toLowerCase()))
  const seen = new Set(defaultKeys)
  const categories = parsed.reduce((result, category) => {
    const name = category.trim()
    const key = name.toLowerCase()

    if (name && !seen.has(key)) {
      seen.add(key)
      result.push(name)
    }

    return result
  }, [])

  return { categories, warning: '' }
}
