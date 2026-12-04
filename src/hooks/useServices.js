import { useEffect, useState } from 'react'
import { getServices } from '../lib/api'
import { DEFAULT_SERVICES } from '../lib/services'

let cache = null
export const resetServices = () => { cache = null }

// Daftar layanan + harga (dari database, dengan cadangan bawaan)
export function useServices() {
  const [list, setList] = useState(cache || DEFAULT_SERVICES)
  useEffect(() => { if (!cache) getServices().then((s) => { cache = s; setList(s) }) }, [])
  return list
}
