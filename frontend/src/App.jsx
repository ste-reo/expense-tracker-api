import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import ExpenseForm from './components/ExpenseForm.jsx'
import ExpenseList from './components/ExpenseList.jsx'
import {
  createExpense,
  deleteExpense,
  getExpenses,
  updateExpense,
} from './services/api.js'
import { amountToKobo, formatKobo } from './utils/formatters.js'
import {
  CUSTOM_CATEGORY_STORAGE_KEY,
  DEFAULT_CATEGORIES,
  loadCustomCategories,
} from './utils/categories.js'
import './App.css'

function App() {
  const [expenses, setExpenses] = useState([])
  const [categoryStore, setCategoryStore] = useState(loadCustomCategories)
  const [categoryWarning, setCategoryWarning] = useState(categoryStore.warning)
  const [isLoading, setIsLoading] = useState(true)
  const [hasLoadedExpenses, setHasLoadedExpenses] = useState(false)
  const [loadError, setLoadError] = useState('')
  const [editingExpense, setEditingExpense] = useState(null)
  const [formVersion, setFormVersion] = useState(0)
  const [isMutating, setIsMutating] = useState(false)
  const [mutationError, setMutationError] = useState('')
  const [notice, setNotice] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedCategory, setSelectedCategory] = useState('')
  const mutationBusy = useRef(false)
  const isMounted = useRef(false)
  const expenseRequestId = useRef(0)
  const expenseRefreshBusy = useRef(false)

  const refreshExpenses = useCallback(async ({ showLoading = true } = {}) => {
    if (showLoading && expenseRefreshBusy.current) {
      return
    }

    const requestId = ++expenseRequestId.current

    if (showLoading) {
      expenseRefreshBusy.current = true
      setIsLoading(true)
    }

    try {
      const records = await getExpenses()
      if (requestId === expenseRequestId.current) {
        setExpenses(records)
        setHasLoadedExpenses(true)
        setLoadError('')
      }
    } catch (error) {
      if (requestId === expenseRequestId.current) {
        setLoadError(error.message)
      }
    } finally {
      if (requestId === expenseRequestId.current) {
        setIsLoading(false)
        expenseRefreshBusy.current = false
      }
    }
  }, [])

  useEffect(() => {
    let isActive = true
    isMounted.current = true

    queueMicrotask(() => {
      if (isActive) {
        void refreshExpenses()
      }
    })

    return () => {
      isActive = false
      isMounted.current = false
      expenseRequestId.current += 1
      expenseRefreshBusy.current = false
    }
  }, [refreshExpenses])

  const total = useMemo(
    () =>
      expenses.reduce((sum, expense) => {
        const amount = amountToKobo(expense.amount)
        return amount === null ? sum : sum + amount
      }, 0n),
    [expenses],
  )

  const allCategories = useMemo(() => {
    const seen = new Set()
    return [
      ...DEFAULT_CATEGORIES,
      ...categoryStore.categories,
      ...expenses.map((expense) => expense.category),
    ].filter((category) => {
      const key = category.toLowerCase()
      if (seen.has(key)) {
        return false
      }
      seen.add(key)
      return true
    })
  }, [categoryStore.categories, expenses])

  const filteredExpenses = useMemo(() => {
    const query = searchQuery.trim().toLowerCase()
    return expenses.filter((expense) => {
      const matchesQuery =
        !query ||
        expense.description.toLowerCase().includes(query) ||
        expense.category.toLowerCase().includes(query)
      const matchesCategory =
        !selectedCategory ||
        expense.category.toLowerCase() === selectedCategory.toLowerCase()
      return matchesQuery && matchesCategory
    })
  }, [expenses, searchQuery, selectedCategory])

  const hasFilters = Boolean(searchQuery.trim() || selectedCategory)

  function handleAddCategory(category) {
    const existing = allCategories.find(
      (item) => item.toLowerCase() === category.toLowerCase(),
    )
    if (existing) {
      return existing
    }

    const updatedCategories = [...categoryStore.categories, category]
    setCategoryStore({ categories: updatedCategories, warning: '' })

    try {
      window.localStorage.setItem(
        CUSTOM_CATEGORY_STORAGE_KEY,
        JSON.stringify(updatedCategories),
      )
      setCategoryWarning('')
    } catch {
      setCategoryWarning(
        'Category added for this session, but could not be saved in this browser.',
      )
    }

    return category
  }

  async function handleRetry() {
    if (mutationBusy.current || expenseRefreshBusy.current) {
      return
    }

    await refreshExpenses()
  }

  async function handleSave(values) {
    if (mutationBusy.current) {
      return
    }

    mutationBusy.current = true
    setIsMutating(true)
    setMutationError('')
    setNotice('')

    try {
      if (editingExpense) {
        await updateExpense(editingExpense.id, values)
        if (!isMounted.current) {
          return
        }
        setNotice('Expense updated successfully.')
      } else {
        await createExpense(values)
        if (!isMounted.current) {
          return
        }
        setNotice('Expense added successfully.')
      }

      setEditingExpense(null)
      setFormVersion((version) => version + 1)
      await refreshExpenses({ showLoading: false })
    } catch (error) {
      if (isMounted.current) {
        setMutationError(error.message)
      }
    } finally {
      mutationBusy.current = false
      if (isMounted.current) {
        setIsMutating(false)
      }
    }
  }

  function handleEdit(expense) {
    if (mutationBusy.current) {
      return
    }

    setMutationError('')
    setNotice('')
    setEditingExpense(expense)
  }

  function handleCancelEdit() {
    if (mutationBusy.current) {
      return
    }

    setEditingExpense(null)
    setFormVersion((version) => version + 1)
    setMutationError('')
  }

  async function handleDelete(expense) {
    if (mutationBusy.current) {
      return
    }

    const confirmed = window.confirm(
      `Delete "${expense.description}"? This action cannot be undone.`,
    )

    if (!confirmed) {
      return
    }

    mutationBusy.current = true
    setIsMutating(true)
    setMutationError('')
    setNotice('')

    try {
      await deleteExpense(expense.id)
      if (!isMounted.current) {
        return
      }
      setNotice('Expense deleted successfully.')

      if (editingExpense?.id === expense.id) {
        setEditingExpense(null)
        setFormVersion((version) => version + 1)
      }

      await refreshExpenses({ showLoading: false })
    } catch (error) {
      if (isMounted.current) {
        setMutationError(error.message)
      }
    } finally {
      mutationBusy.current = false
      if (isMounted.current) {
        setIsMutating(false)
      }
    }
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <a className="brand" href="/" aria-label="Expense Tracker home">
          <span className="brand-mark" aria-hidden="true">E</span>
          <span>Expense <span className="brand-light">Tracker</span></span>
        </a>
      </header>

      <main className="dashboard">
        <section className="welcome-row">
          <h1>Expenses</h1>
        </section>

        <section className="summary" aria-label="Expense summary">
          <article className="summary-card">
            <div className="summary-card-top">
              <span className="summary-label">TOTAL SPENT</span>
              <span className="summary-count">
                {expenses.length} {expenses.length === 1 ? 'expense' : 'expenses'}
              </span>
            </div>
            <p className="summary-value">
              {hasLoadedExpenses
                ? formatKobo(total)
                : isLoading
                  ? 'Loading...'
                  : 'Unavailable'}
            </p>
          </article>
        </section>

        {(mutationError || notice) && (
          <div
            className={`feedback-message ${mutationError ? 'feedback-error' : 'feedback-success'}`}
            role={mutationError ? 'alert' : 'status'}
          >
            <span>{mutationError || notice}</span>
            <button
              type="button"
              className="feedback-dismiss"
              onClick={() => {
                setMutationError('')
                setNotice('')
              }}
              aria-label="Dismiss message"
            >
              ×
            </button>
          </div>
        )}

        <div className="content-grid">
          <section className="panel" aria-labelledby="form-title">
            <div className="panel-heading">
              <h2 id="form-title">
                {editingExpense ? 'Edit expense' : 'Add an expense'}
              </h2>
            </div>
            <ExpenseForm
              key={`${editingExpense?.id ?? 'new'}-${formVersion}`}
              categories={allCategories}
              expense={editingExpense}
              isBusy={isMutating}
              onAddCategory={handleAddCategory}
              onCancel={handleCancelEdit}
              onSubmit={handleSave}
            />
            {categoryWarning && (
              <p className="category-storage-warning" role="status">
                {categoryWarning}
              </p>
            )}
          </section>

          <section className="panel" aria-labelledby="expenses-title">
            <div className="panel-heading list-heading">
              <h2 id="expenses-title">Transactions</h2>
              <span className="record-count">
                {filteredExpenses.length === expenses.length
                  ? `${expenses.length} ${expenses.length === 1 ? 'transaction' : 'transactions'}`
                  : `${filteredExpenses.length} of ${expenses.length} ${expenses.length === 1 ? 'transaction' : 'transactions'}`}
              </span>
            </div>

            <div className="expense-filters">
              <label className="search-control">
                <span className="visually-hidden">Search expenses</span>
                <input
                  onChange={(event) => setSearchQuery(event.target.value)}
                  placeholder="Search expenses"
                  type="search"
                  value={searchQuery}
                />
              </label>
              <label className="filter-control">
                <span className="visually-hidden">Filter by category</span>
                <select
                  onChange={(event) => setSelectedCategory(event.target.value)}
                  value={selectedCategory}
                >
                  <option value="">All categories</option>
                  {allCategories.map((category) => (
                    <option key={category} value={category}>{category}</option>
                  ))}
                </select>
              </label>
            </div>

            {loadError && (
              <div className="load-error" role="alert">
                <p>
                  {expenses.length > 0
                    ? 'Refresh failed; the displayed expense data may be outdated.'
                    : 'Expense data could not be loaded.'}{' '}
                  {loadError}
                </p>
                <button
                  className="button button-secondary"
                  type="button"
                  disabled={isMutating || isLoading}
                  onClick={handleRetry}
                >
                  Try again
                </button>
              </div>
            )}

            <ExpenseList
              expenses={filteredExpenses}
              totalExpenseCount={expenses.length}
              isLoading={isLoading}
              isMutating={isMutating}
              hasError={Boolean(loadError)}
              hasFilters={hasFilters}
              onDelete={handleDelete}
              onEdit={handleEdit}
            />
          </section>
        </div>
      </main>
    </div>
  )
}

export default App
