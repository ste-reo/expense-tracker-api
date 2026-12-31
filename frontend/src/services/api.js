const REQUEST_TIMEOUT_MS = 10000

async function request(path, options = {}) {
  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS)

  try {
    const response = await fetch(path, {
      ...options,
      signal: controller.signal,
    })

    if (response.status === 204) {
      return null
    }

    let data

    try {
      data = await response.json()
    } catch (error) {
      if (controller.signal.aborted || error.name === 'AbortError') {
        throw error
      }

      if (response.ok) {
        throw new Error('The server returned an invalid JSON response.', {
          cause: error,
        })
      }
    }

    if (!response.ok) {
      throw new Error(data?.error ?? `Request failed with status ${response.status}.`)
    }

    return data
  } catch (error) {
    if (controller.signal.aborted || error.name === 'AbortError') {
      throw new Error('The request timed out after 10 seconds.', { cause: error })
    }

    if (error instanceof TypeError) {
      throw new Error('The request could not be completed.', { cause: error })
    }

    throw error
  } finally {
    clearTimeout(timeoutId)
  }
}

function jsonRequest(method, body) {
  return {
    method,
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  }
}

export function getExpenses() {
  return request('/api/expenses').then((expenses) => {
    const isExpense = (expense) => {
      if (
        expense === null ||
        typeof expense !== 'object' ||
        typeof expense.description !== 'string' ||
        typeof expense.category !== 'string' ||
        typeof expense.expense_date !== 'string'
      ) {
        return false
      }

      const validId = typeof expense.id === 'string'
        ? /^[1-9]\d*$/.test(expense.id)
        : Number.isSafeInteger(expense.id) && expense.id > 0
      const amount = String(expense.amount)
      const numericAmount = Number(amount)
      const validAmount =
        ['string', 'number'].includes(typeof expense.amount) &&
        /^\d+(?:\.\d{1,2})?$/.test(amount) &&
        Number.isFinite(numericAmount) &&
        numericAmount > 0 &&
        numericAmount <= 9999999999.99

      return validId && validAmount
    }

    if (!Array.isArray(expenses) || !expenses.every(isExpense)) {
      throw new Error('The server returned an unexpected expenses response.')
    }

    return expenses
  })
}

export function createExpense(expense) {
  return request('/api/expenses', jsonRequest('POST', expense))
}

export function updateExpense(id, expense) {
  return request(
    `/api/expenses/${encodeURIComponent(id)}`,
    jsonRequest('PUT', expense),
  )
}

export function deleteExpense(id) {
  return request(`/api/expenses/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  })
}
