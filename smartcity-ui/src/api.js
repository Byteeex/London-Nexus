export const API_BASE = import.meta.env.VITE_API_BASE || 'http://localhost:3001'

export const fetchJSON = async (path) => {
  const r = await fetch(`${API_BASE}${path}`)
  if(!r.ok) throw new Error('Request failed')
  return r.json()
}

export const authFetchJSON = async (path, options = {}) => {
  const token = localStorage.getItem('smartcity:token')
  const bodyIsFormData = typeof FormData !== 'undefined' && options?.body instanceof FormData
  const headers = {
    ...(options.headers || {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  }
  if (!bodyIsFormData && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json'
  }
  const r = await fetch(`${API_BASE}${path}`, { ...options, headers })
  const ct = r.headers.get('content-type')||''
  const data = ct.includes('json') ? await r.json() : await r.text()
  if(!r.ok) throw new Error(data?.error || (typeof data==='string'? data : 'Request failed'))
  return data
}
