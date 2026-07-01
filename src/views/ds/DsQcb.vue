<template>
  <div class="ds-qcb">
    <!-- ══ HEADER ══════════════════════════════════════════════════════ -->
    <header class="hd">
      <div class="hd-brand">
        <span class="hd-back" @click="$router.push('/ds/main')">&larr; 总览</span>
        <svg class="hd-icon" viewBox="0 0 32 32" fill="none">
          <path d="M16 2 L28 8 L28 24 L16 30 L4 24 L4 8 Z"
                stroke="#69c0ff" stroke-width="1.5" fill="rgba(22,119,255,0.15)"/>
          <path d="M16 2 L16 30 M4 8 L28 8 M4 24 L28 24"
                stroke="#69c0ff" stroke-width="0.7" stroke-dasharray="3,2"/>
          <circle cx="16" cy="15" r="3.5" fill="#69c0ff"/>
        </svg>
        <span class="hd-title">三级质控网络</span>
      </div>
      <div class="hd-right">
        <span class="hd-orgcount" v-if="orgs.length">{{ orgs.length }} 个机构</span>
        <span class="hd-clock">{{ timeStr }}</span>
      </div>
    </header>

    <!-- ══ BODY ════════════════════════════════════════════════════════ -->
    <div class="body">

      <!-- ── LEFT: 机构列表 ────────────────────────────────────────── -->
      <div class="col-left">
        <div class="section-title">质控机构</div>
        <div class="org-list">
          <div
            v-for="org in orgs"
            :key="org.orgId"
            class="org-card"
            :class="{ active: activeOrgId === org.orgId }"
            @click="onOrgClick(org)"
          >
            <div class="oc-name">
              <span class="oc-star" v-if="org._highlight">&starf;</span>
              {{ org.orgName }}
            </div>
            <div class="oc-stats">
              覆盖 {{ org.cityCoveredCount }} 市 · {{ org.countyCoveredCount }} 区县
            </div>
          </div>
        </div>
      </div>

      <!-- ── RIGHT: 地图 + 下钻面板 ───────────────────────────────── -->
      <div class="col-right">

        <!-- 地图 -->
        <div class="map-wrap">
          <div class="map-grid-bg"></div>
          <div ref="chartRef" class="map-canvas"></div>
          <div v-if="loading" class="map-loader">
            <div class="loader-spin"></div>数据加载中&hellip;
          </div>
          <div v-if="initError && !loading" class="map-error">
            <div class="err-icon">!</div>
            <div class="err-msg">{{ initError }}</div>
            <button class="err-retry" @click="retryInit">重新加载</button>
          </div>
        </div>

        <!-- 下钻面板 -->
        <div v-if="drillCity" class="drill-panel">
          <div class="dp-header">
            <span class="dp-city">{{ drillCity.cityName }}</span>
            <span class="dp-badge" :class="drillCity.hasCityQc ? 'green' : 'gray'">
              hasCityQc={{ drillCity.hasCityQc }}
            </span>
            <span class="dp-orginfo">{{ drillCityData?.orgCount || 0 }} 个质控中心覆盖</span>
            <button class="dp-close" @click="clearDrill">&times;</button>
          </div>
          <div class="dp-body">
            <div class="dp-scroll">
              <!-- 区县行 -->
              <div class="dp-county-row">
                <template v-for="c in drillCityData?.counties || []" :key="c.countyId">
                  <div class="dp-cell county-cell" :class="{ covered: c.hasCountyQc }">
                    {{ c.countyName }}
                  </div>
                </template>
              </div>
              <!-- 机构矩阵行 -->
              <div class="dp-matrix" v-if="drillCityData?.counties">
                <div
                  v-for="org in orgs"
                  :key="org.orgId"
                  class="dp-matrix-row"
                >
                  <template v-for="c in drillCityData.counties" :key="c.countyId">
                    <div class="dp-cell matrix-cell" :class="{ covered: c.coveredOrgCount > 0 }">
                      {{ c.coveredOrgCount }}
                    </div>
                  </template>
                  <div class="dp-cell org-label-cell">{{ org.orgName }}</div>
                </div>
              </div>
            </div>
          </div>
        </div>

      </div>

    </div>
  </div>
</template>

<script setup>
import { ref, reactive, onMounted, onBeforeUnmount, nextTick, watch } from 'vue'
import * as echarts from 'echarts'
import { fetchQcbProvince, fetchQcbCity, fetchQcbOrgs, fetchQcbOrg } from '@/api/ds'

// ── 状态 ─────────────────────────────────────────────────────
const chartRef = ref(null)
let mapInst = null
let registeredMaps = {}
const loading = ref(true)
const initError = ref('')
const timeStr = ref('')
const activeOrgId = ref(null)

const orgs = ref([])
const provinceData = ref(null)
const drillCity = ref(null)
const drillCityData = ref(null)

// ── 时钟 ─────────────────────────────────────────────────────
let clockTimer = null
const updateClock = () => {
  const d = new Date()
  timeStr.value = d.getFullYear() + '-' +
    String(d.getMonth() + 1).padStart(2, '0') + '-' +
    String(d.getDate()).padStart(2, '0') + ' ' +
    String(d.getHours()).padStart(2, '0') + ':' +
    String(d.getMinutes()).padStart(2, '0') + ':' +
    String(d.getSeconds()).padStart(2, '0')
}

// ── 机构点击 ────────────────────────────────────────────────
const onOrgClick = async (org) => {
  if (activeOrgId.value === org.orgId) {
    // 取消选中
    activeOrgId.value = null
    renderProvinceMap()
    return
  }
  try {
    const detail = await fetchQcbOrg(org.orgId)
    activeOrgId.value = org.orgId
    // 标注高亮标识
    orgs.value.forEach(o => {
      o._highlight = o.orgId === org.orgId
    })
    renderProvinceMap(detail)
  } catch (e) {
    console.error('[Qcb] fetchOrg error:', e)
  }
}

// ── 城市下钻 ────────────────────────────────────────────────
const onMapClick = async (params) => {
  if (!params.data) return
  const city = params.data._city
  if (!city) return

  try {
    const data = await fetchQcbCity(city.cityId)
    drillCity.value = city
    drillCityData.value = data

    // 加载城市 GeoJSON
    const mapName = `${city.countyParentId}00_full`
    const geoFile = `/geo/${mapName}.json`
    if (!registeredMaps[mapName]) {
      const r = await fetch(geoFile)
      const geo = await r.json()
      echarts.registerMap(mapName, geo)
      registeredMaps[mapName] = true
    }
    renderCityMap(mapName, city, data)
  } catch (e) {
    console.error('[Qcb] fetchCity error:', e)
  }
}

// ── 返回省级 ────────────────────────────────────────────────
const clearDrill = () => {
  drillCity.value = null
  drillCityData.value = null
  activeOrgId.value = null
  orgs.value.forEach(o => o._highlight = false)
  renderProvinceMap()
}

// ── GeoJSON 注册 ────────────────────────────────────────────
const PROVINCE_MAP = '330000_full'
let provinceGeoRegistered = false

const ensureProvinceGeo = async () => {
  if (provinceGeoRegistered) return
  const r = await fetch(`/geo/${PROVINCE_MAP}.json`)
  const geo = await r.json()
  echarts.registerMap(PROVINCE_MAP, geo)
  provinceGeoRegistered = true
  registeredMaps[PROVINCE_MAP] = true
}

// ── 省级地图渲染 ────────────────────────────────────────────
const renderProvinceMap = (highlightOrg) => {
  if (!provinceData.value || !provinceGeoRegistered) return
  const pd = provinceData.value
  const hCities = highlightOrg ? new Set(highlightOrg.cities.map(c => c.cityId)) : null

  const cities = pd.cities.map(c => ({
    ...c,
    _heat: c.hasCityQc ? Math.max(0.3, c.orgCoveredCount / 3) : 0.08
  }))

  const CHART_HEIGHT_COLORS = ['#d9d9d9', '#91d5ff', '#40a9ff', '#1677ff']
  const pieces = [
    { min: 0, max: 0.05, color: '#d9d9d9', label: '无覆盖' }
  ]
  if (hCities) {
    // 高亮模式：被选中机构覆盖的城市
    cities.forEach(c => {
      if (hCities.has(c.cityId)) {
        c._heat = 0.9
      } else {
        c._heat = 0
        c.hasCityQc = 0
      }
    })
    pieces.length = 0
    pieces.push(
      { min: 0, max: 0.05, color: '#d9d9d9', label: '未覆盖' },
      { min: 0.8, max: 1.0, color: '#1677ff', label: '已覆盖' }
    )
  } else {
    pieces.push(
      { min: 0.2, max: 0.45, color: '#91d5ff', label: '1 个机构' },
      { min: 0.45, max: 0.75, color: '#40a9ff', label: '2 个机构' },
      { min: 0.75, max: 1.1, color: '#1677ff', label: '3 个机构' }
    )
  }

  const option = {
    tooltip: {
      trigger: 'item',
      backgroundColor: 'rgba(255,255,255,0.96)',
      borderColor: '#e8e8e8',
      textStyle: { color: '#333', fontSize: 13 },
      formatter(params) {
        if (!params.data || !params.data._city) return params.name
        const c = params.data._city
        const rate = (c.countyQcRate * 100).toFixed(1)
        const stars = hCities && hCities.has(c.cityId) ? '★ 已覆盖' : ''
        return [
          `<b>${c.cityName}</b>`,
          `覆盖机构: ${c.orgCoveredCount} / ${c.orgTotalCount}`,
          `区县覆盖: ${c.countyQcCount} / ${c.countyTotal} (${rate}%)`,
          stars
        ].filter(Boolean).join('<br/>')
      }
    },
    visualMap: {
      show: true,
      left: 16,
      bottom: 16,
      pieces,
      orient: 'horizontal',
      textStyle: { color: '#666', fontSize: 11 }
    },
    series: [{
      type: 'map',
      map: PROVINCE_MAP,
      roam: false,
      label: { show: true, color: '#333', fontSize: 13, fontWeight: 'bold' },
      itemStyle: { borderColor: '#fff', borderWidth: 1.5, areaColor: '#f0f0f0' },
      emphasis: { label: { fontSize: 15, fontWeight: 'bold' }, itemStyle: { areaColor: '#ffd666' } },
      data: cities.map(c => ({
        name: c.cityName,
        value: c._heat,
        _city: c
      })),
      zoom: 1.15,
      center: [120.2, 29.2]
    }]
  }

  mapInst.setOption(option, true)
  mapInst.off('click')
  mapInst.on('click', onMapClick)
}

// ── 城市下钻地图渲染 ────────────────────────────────────────
const renderCityMap = (mapName, city, detail) => {
  const counties = detail.counties || []
  const option = {
    tooltip: {
      trigger: 'item',
      backgroundColor: 'rgba(255,255,255,0.96)',
      borderColor: '#e8e8e8',
      textStyle: { color: '#333', fontSize: 13 },
      formatter(params) {
        if (!params.data || !params.data._county) return params.name
        const c = params.data._county
        return [
          `<b>${c.countyName}</b>`,
          `质控覆盖: ${c.hasCountyQc ? '是' : '否'}`,
          `覆盖机构: ${c.coveredOrgCount} / ${c.orgTotalCount}`
        ].join('<br/>')
      }
    },
    visualMap: {
      show: true,
      left: 16,
      bottom: 16,
      pieces: [
        { min: 0, max: 0.1, color: '#d9d9d9', label: '无覆盖' },
        { min: 0.5, max: 1.1, color: '#40a9ff', label: '已覆盖' }
      ],
      orient: 'horizontal',
      textStyle: { color: '#666', fontSize: 11 }
    },
    series: [{
      type: 'map',
      map: mapName,
      roam: false,
      label: { show: true, color: '#333', fontSize: 11 },
      itemStyle: { borderColor: '#fff', borderWidth: 1.2, areaColor: '#f0f0f0' },
      emphasis: { label: { fontSize: 13, fontWeight: 'bold' }, itemStyle: { areaColor: '#ffd666' } },
      data: counties.map(c => ({
        name: c.countyName,
        value: c.hasCountyQc ? 1 : 0,
        _county: c
      }))
    }]
  }
  mapInst.setOption(option, true)
  mapInst.off('click')
}

// ── 初始化 ───────────────────────────────────────────────────
const retryInit = () => {
  initError.value = ''
  loading.value = true
  initPage()
}

const initPage = async () => {
  try {
    await Promise.all([ensureProvinceGeo()])
    const [pd, orgList] = await Promise.all([
      fetchQcbProvince(),
      fetchQcbOrgs()
    ])
    provinceData.value = pd
    orgs.value = orgList
    loading.value = false

    await nextTick()
    await new Promise(r => requestAnimationFrame(r))

    safeInit()
  } catch (e) {
    console.error('[Qcb] init error:', e)
    initError.value = e.message || '加载失败'
    loading.value = false
  }
}

const safeInit = () => {
  const el = chartRef.value
  if (!el || el.clientWidth === 0 || el.clientHeight === 0) {
    setTimeout(safeInit, 200)
    return
  }
  if (mapInst) mapInst.dispose()
  mapInst = echarts.init(el)
  renderProvinceMap()
}

// ── 生命周期 ────────────────────────────────────────────────
onMounted(() => {
  updateClock()
  clockTimer = setInterval(updateClock, 1000)
  initPage()
})

onBeforeUnmount(() => {
  if (clockTimer) clearInterval(clockTimer)
  if (mapInst) mapInst.dispose()
})

watch(drillCity, () => {
  nextTick(() => {
    if (mapInst) mapInst.resize()
  })
})
</script>

<style scoped>
.ds-qcb {
  height: 100vh;
  display: flex;
  flex-direction: column;
  background: #f5f7fa;
  font-family: 'PingFang SC', 'Microsoft YaHei', sans-serif;
}

/* ----- HEADER ----- */
.hd {
  height: 52px;
  padding: 0 24px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  background: #fff;
  border-bottom: 1px solid #e8ecf1;
  box-shadow: 0 1px 4px rgba(0,0,0,.04);
  flex-shrink: 0;
  z-index: 10;
}
.hd-brand {
  display: flex;
  align-items: center;
  gap: 12px;
}
.hd-back {
  color: #1677ff;
  cursor: pointer;
  font-size: 13px;
  padding: 4px 10px;
  border-radius: 4px;
  transition: background .2s;
}
.hd-back:hover { background: #e6f4ff; }
.hd-icon {
  width: 28px; height: 28px;
}
.hd-title {
  font-size: 17px;
  font-weight: 700;
  color: #1a1a2e;
  letter-spacing: 1px;
}
.hd-right {
  display: flex;
  align-items: center;
  gap: 18px;
}
.hd-orgcount {
  font-size: 13px;
  color: #1677ff;
  font-weight: 600;
  background: #e6f4ff;
  padding: 3px 12px;
  border-radius: 12px;
}
.hd-clock {
  font-size: 14px;
  color: #888;
  font-variant-numeric: tabular-nums;
  font-family: 'SF Mono', 'Consolas', monospace;
}

/* ----- BODY ----- */
.body {
  flex: 1;
  display: flex;
  overflow: hidden;
  gap: 0;
}

/* ----- LEFT COL: 机构列表 ----- */
.col-left {
  width: 200px;
  background: #fff;
  border-right: 1px solid #e8ecf1;
  display: flex;
  flex-direction: column;
  flex-shrink: 0;
}
.section-title {
  padding: 16px 16px 10px;
  font-size: 13px;
  color: #999;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 2px;
}
.org-list {
  flex: 1;
  overflow-y: auto;
  padding: 0 12px 12px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.org-card {
  padding: 14px 12px;
  border-radius: 8px;
  cursor: pointer;
  border: 1.5px solid #e8ecf1;
  background: #fafbfc;
  transition: all .2s;
}
.org-card:hover {
  border-color: #91d5ff;
  background: #f0f7ff;
}
.org-card.active {
  border-color: #1677ff;
  background: #e6f4ff;
  box-shadow: 0 0 0 2px rgba(22,119,255,.15);
}
.oc-name {
  font-size: 14px;
  font-weight: 600;
  color: #1a1a2e;
  margin-bottom: 4px;
}
.oc-star {
  color: #faad14;
  font-size: 16px;
  margin-right: 2px;
}
.oc-stats {
  font-size: 11px;
  color: #999;
}

/* ----- RIGHT COL: 地图 + 下钻 ----- */
.col-right {
  flex: 1;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.map-wrap {
  flex: 1;
  position: relative;
  min-height: 200px;
}
.map-grid-bg {
  position: absolute;
  inset: 0;
  background-image:
    linear-gradient(rgba(0,0,0,.02) 1px, transparent 1px),
    linear-gradient(90deg, rgba(0,0,0,.02) 1px, transparent 1px);
  background-size: 24px 24px;
  z-index: 0;
}
.map-canvas {
  position: absolute;
  inset: 0;
  z-index: 1;
}
.map-loader, .map-error {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  z-index: 3;
  background: rgba(255,255,255,.85);
  font-size: 14px;
  color: #999;
}
.loader-spin {
  width: 32px;
  height: 32px;
  border: 3px solid #e8ecf1;
  border-top-color: #1677ff;
  border-radius: 50%;
  animation: spin .8s linear infinite;
  margin-bottom: 12px;
}
@keyframes spin { to { transform: rotate(360deg); } }

.map-error { color: #ff4d4f; }
.err-icon {
  width: 44px; height: 44px;
  border-radius: 50%;
  background: #fff1f0;
  border: 2px solid #ff4d4f;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 22px;
  font-weight: bold;
  margin-bottom: 8px;
}
.err-msg { font-size: 13px; margin-bottom: 12px; color: #666; }
.err-retry {
  background: #1677ff;
  color: #fff;
  border: none;
  padding: 6px 20px;
  border-radius: 4px;
  cursor: pointer;
  font-size: 13px;
}
.err-retry:hover { background: #4096ff; }

/* ----- 下钻面板 ----- */
.drill-panel {
  height: 185px;
  flex-shrink: 0;
  background: #fff;
  border-top: 2px solid #1677ff;
  display: flex;
  flex-direction: column;
}
.dp-header {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  border-bottom: 1px solid #f0f0f0;
  flex-shrink: 0;
}
.dp-city {
  font-size: 14px;
  font-weight: 700;
  color: #1a1a2e;
}
.dp-badge {
  font-size: 10px;
  padding: 2px 6px;
  border-radius: 8px;
  font-weight: 600;
  font-family: 'SF Mono', 'Consolas', monospace;
}
.dp-badge.green { background: #f6ffed; color: #52c41a; border: 1px solid #b7eb8f; }
.dp-badge.gray  { background: #fafafa;  color: #999;    border: 1px solid #d9d9d9; }
.dp-orginfo { font-size: 11px; color: #888; margin-left: auto; }
.dp-close {
  background: none; border: none; font-size: 20px; color: #999;
  cursor: pointer; line-height: 1; padding: 0 4px;
  margin-left: 4px;
}
.dp-close:hover { color: #333; }
.dp-body {
  flex: 1;
  overflow: hidden;
  padding: 6px 10px 10px;
}
.dp-scroll {
  overflow-x: auto;
}

/* 区县行 */
.dp-county-row {
  display: flex;
  gap: 3px;
  margin-bottom: 4px;
}
.dp-cell {
  flex: 1;
  min-width: 42px;
  height: 22px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 10px;
  border-radius: 3px;
  font-weight: 500;
  white-space: nowrap;
}
.county-cell {
  background: #f5f5f5;
  color: #999;
}
.county-cell.covered {
  background: #f6ffed;
  color: #52c41a;
  border: 1px solid #b7eb8f;
}

/* 机构矩阵 */
.dp-matrix {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.dp-matrix-row {
  display: flex;
  gap: 3px;
}
.matrix-cell {
  background: #f5f5f5;
  color: #bbb;
  font-family: 'SF Mono', 'Consolas', monospace;
  font-size: 11px;
  font-weight: 600;
}
.matrix-cell.covered {
  background: #e6f4ff;
  color: #1677ff;
}
.org-label-cell {
  flex: 1.2;
  min-width: 55px;
  background: transparent;
  color: #1a1a2e;
  font-size: 11px;
  font-weight: 600;
  justify-content: flex-start;
  padding-left: 4px;
}
</style>
