import { formatCalendarDate, formatCurrency } from '../utils/formatters.js'

function ExpenseList({
  expenses,
  totalExpenseCount,
  isLoading,
  hasError,
  hasFilters,
  isMutating,
  onDelete,
  onEdit,
}) {
  if (isLoading && totalExpenseCount === 0) {
    return (
      <div className="list-state" role="status">
        <span className="loading-spinner" aria-hidden="true" />
        <p>Loading expenses...</p>
      </div>
    )
  }

  if (totalExpenseCount === 0 && hasError) {
    return null
  }

  if (expenses.length === 0 && hasFilters) {
    return (
      <div className="list-state">
        <p>No expenses match your search or category.</p>
      </div>
    )
  }

  if (expenses.length === 0) {
    return (
      <div className="list-state empty-state">
        <h3>No expenses yet</h3>
      </div>
    )
  }

  return (
    <div className="table-scroll">
      <table className="expense-table">
        <thead>
          <tr>
            <th scope="col">Expense</th>
            <th scope="col">Category</th>
            <th scope="col">Date</th>
            <th scope="col" className="amount-column">Amount</th>
            <th scope="col"><span className="visually-hidden">Actions</span></th>
          </tr>
        </thead>
        <tbody>
          {expenses.map((expense) => (
            <tr key={expense.id}>
              <td>
                <span className="expense-description">{expense.description}</span>
              </td>
              <td>
                <span className="category-pill">{expense.category}</span>
              </td>
              <td className="date-cell">{formatCalendarDate(expense.expense_date)}</td>
              <td className="amount-column expense-amount">
                {formatCurrency(expense.amount)}
              </td>
              <td className="action-cell">
                <button
                  aria-label={`Edit ${expense.description}`}
                  className="action-button edit-button"
                  disabled={isMutating}
                  onClick={() => onEdit(expense)}
                  type="button"
                >
                  Edit
                </button>
                <button
                  aria-label={`Delete ${expense.description}`}
                  className="action-button delete-button"
                  disabled={isMutating}
                  onClick={() => void onDelete(expense)}
                  type="button"
                >
                  Delete
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export default ExpenseList
