import { useCallback, useEffect, useState } from 'react'

// Ambil data + status loading. reload() untuk muat ulang setelah aksi.
export function useAsync(fn, deps = []) {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const run = useCallback(() => {
    setLoading(true)
    fn().then(setData).catch(setError).finally(() => setLoading(false))
  }, deps) // eslint-disable-line
  useEffect(run, [run])
  return { data, loading, error, reload: run }
}
