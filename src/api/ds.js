import axios from 'axios'

// 独立 axios 实例（不带 token），DS 接口无需登录
const http = axios.create({ timeout: 30000 })

http.interceptors.response.use(
  res => {
    if (res.data?.code === 200) return res.data.data
    return Promise.reject(new Error(res.data?.message || res.data?.msg || '请求失败'))
  },
  err => Promise.reject(err)
)

// --- 质控地图 /ds/qc ---
export const fetchRegions = () =>
  http.get('/ds/qc/regions')

export const fetchTasks = () =>
  http.get('/ds/qc/tasks')

export const fetchOrgs = (taskId) =>
  http.get('/ds/qc/orgs', { params: { taskId } })

export const fetchProvince = (taskId, orgIds) => {
  const params = { taskId }
  if (orgIds) params.orgIds = orgIds
  return http.get('/ds/qc/province', { params })
}

export const fetchCity = (cityId, taskId, orgIds) => {
  const params = { taskId }
  if (orgIds) params.orgIds = orgIds
  return http.get(`/ds/qc/city/${cityId}`, { params })
}

export const fetchOrg = (orgId, taskId) =>
  http.get(`/ds/qc/org/${orgId}`, { params: { taskId } })

// --- 统计折线 /ds/stat ---
export const fetchStatSummary = (taskId) =>
  http.get('/ds/stat/summary', { params: { taskId } })

export const fetchStatTrend = () =>
  http.get('/ds/stat/trend')

// --- 三级质控网络 /ds/qcb ---
export const fetchQcbProvince = () =>
  http.get('/ds/qcb/province')

export const fetchQcbCity = (cityId) =>
  http.get(`/ds/qcb/city/${cityId}`)

export const fetchQcbOrgs = () =>
  http.get('/ds/qcb/orgs')

export const fetchQcbOrg = (orgId) =>
  http.get(`/ds/qcb/org/${orgId}`)
