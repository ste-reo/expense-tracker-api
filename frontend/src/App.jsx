
import { useEffect, useState } from 'react'

function App() {
  const [health, setHealth] = useState(null)
  const [error, setError] = useState(null)

  useEffect(() => {
    async function checkBackend() {
      try {
        const response = await fetch('/api/health')

        if (!response.ok) {
          throw new Error('Backend health check failed')
        }

        const data = await response.json()
        setHealth(data)
      } catch (err) {
        setError(err.message)
      }
    }

    checkBackend()
  }, [])

  return (
    <main>
      <h1>Expense Tracker</h1>
      <h2>Backend Status</h2>

      {error && <p>Connection failed: {error}</p>}

      {!health && !error && <p>Checking backend...</p>}

      {health && (
        <p>
          {health.status}: {health.message}
        </p>
      )}
    </main>
  )
}

export default App
