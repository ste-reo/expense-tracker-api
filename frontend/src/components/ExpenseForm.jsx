import { useState } from 'react'
import { getCalendarDate, getLocalCalendarDate } from '../utils/formatters.js'

const MAX_EXPENSE_AMOUNT = 9999999999.99
const ADD_CATEGORY_OPTION = '__add_custom_category__'

function ExpenseForm({
  categories,
  expense,
  isBusy,
  onAddCategory,
  onCancel,
  onSubmit,
}) {
  const [values, setValues] = useState(() =>
    expense
      ? {
          description: expense.description ?? '',
          amount: expense.amount == null ? '' : String(expense.amount),
          category:
            categories.find(
              (category) =>
                category.toLowerCase() === expense.category?.toLowerCase(),
            ) ?? expense.category ?? '',
          expense_date: getCalendarDate(expense.expense_date),
        }
      : {
          description: '',
          amount: '',
          category: '',
          expense_date: getLocalCalendarDate(),
        },
  )
  const [validationError, setValidationError] = useState('')
  const [isAddingCategory, setIsAddingCategory] = useState(false)
  const [newCategory, setNewCategory] = useState('')

  function handleChange(event) {
    if (isBusy) {
      return
    }

    const { name, value } = event.target
    setValues((current) => ({ ...current, [name]: value }))
    setValidationError('')
  }

  function handleCategoryChange(event) {
    if (isBusy) {
      return
    }

    const { value } = event.target
    setValidationError('')

    if (value === ADD_CATEGORY_OPTION) {
      setIsAddingCategory(true)
      setNewCategory('')
      setValues((current) => ({ ...current, category: '' }))
      return
    }

    setIsAddingCategory(false)
    setValues((current) => ({ ...current, category: value }))
  }

  function handleAddCategory() {
    if (isBusy) {
      return
    }

    const category = newCategory.trim()

    if (!category) {
      setValidationError('Enter a category name.')
      return
    }

    const savedCategory = onAddCategory(category)
    setValues((current) => ({ ...current, category: savedCategory }))
    setIsAddingCategory(false)
    setNewCategory('')
    setValidationError('')
  }

  function handleSubmit(event) {
    event.preventDefault()

    if (isBusy) {
      return
    }

    const description = values.description.trim()
    const category = values.category.trim()
    const amountText = values.amount.trim()
    const amount = Number(amountText)

    if (!description || !category || !values.expense_date) {
      setValidationError('Complete all fields before saving.')
      return
    }

    if (
      !/^\d+(?:\.\d{1,2})?$/.test(amountText) ||
      !Number.isFinite(amount) ||
      amount <= 0 ||
      amount > MAX_EXPENSE_AMOUNT
    ) {
      setValidationError(
        'Enter a positive amount up to 9999999999.99 with no more than two decimal places.',
      )
      return
    }

    onSubmit({
      description,
      amount: amountText,
      category,
      expense_date: values.expense_date,
    })
  }

  return (
    <form className="expense-form" onSubmit={handleSubmit}>
      <label className="field-group" htmlFor="expense-description">
        <span>Description</span>
        <input
          autoComplete="off"
          id="expense-description"
          name="description"
          onChange={handleChange}
          placeholder="e.g. Weekly groceries"
          required
          disabled={isBusy}
          value={values.description}
        />
      </label>

      <div className="field-row">
        <label className="field-group" htmlFor="expense-amount">
          <span>Amount</span>
          <div className="amount-input-wrap">
            <span aria-hidden="true">₦</span>
            <input
              id="expense-amount"
              inputMode="decimal"
              min="0.01"
              name="amount"
              onChange={handleChange}
              max={MAX_EXPENSE_AMOUNT}
              placeholder="0.00"
              required
              step="0.01"
              type="number"
              disabled={isBusy}
              value={values.amount}
            />
          </div>
        </label>

        <label className="field-group" htmlFor="expense-date">
          <span>Date</span>
          <input
            id="expense-date"
            name="expense_date"
            onChange={handleChange}
            required
            type="date"
            disabled={isBusy}
            value={values.expense_date}
          />
        </label>
      </div>

      <div className="field-group">
        <label htmlFor="expense-category">Category</label>
        <select
          id="expense-category"
          name="category"
          onChange={handleCategoryChange}
          required
          disabled={isBusy}
          value={isAddingCategory ? ADD_CATEGORY_OPTION : values.category}
        >
          <option value="" disabled>Select a category</option>
          {categories.map((category) => (
            <option key={category} value={category}>{category}</option>
          ))}
          <option value={ADD_CATEGORY_OPTION}>Add a custom category...</option>
        </select>
        {isAddingCategory && (
          <div className="category-create-row">
            <input
              aria-label="New category name"
              autoComplete="off"
              disabled={isBusy}
              onChange={(event) => setNewCategory(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault()
                  handleAddCategory()
                }
              }}
              placeholder="Name this category"
              value={newCategory}
            />
            <button
              className="button button-secondary"
              disabled={isBusy}
              onClick={handleAddCategory}
              type="button"
            >
              Add
            </button>
          </div>
        )}
      </div>

      {validationError && (
        <p className="form-error" role="alert">{validationError}</p>
      )}

      <div className="form-actions">
        {expense && (
          <button
            className="button button-secondary"
            disabled={isBusy}
            onClick={onCancel}
            type="button"
          >
            Cancel
          </button>
        )}
        <button className="button button-primary submit-button" disabled={isBusy} type="submit">
          {isBusy ? 'Saving...' : expense ? 'Save changes' : 'Add expense'}
        </button>
      </div>
    </form>
  )
}

export default ExpenseForm
