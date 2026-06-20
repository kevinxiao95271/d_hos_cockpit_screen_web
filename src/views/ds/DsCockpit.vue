<template>
  <div class="ds-cockpit">

    <!-- ══ HEADER ══════════════════════════════════════════════════════ -->
    <header class="hd">
      <div class="hd-brand">
        <span class="hd-back" @click="$router.push('/ds/main')">&larr; 总览</span>
        <svg class="hd-icon" viewBox="0 0 32 32" fill="none">
          <path d="M16 2 L30 10 L30 22 L16 30 L2 22 L2 10 Z"
                stroke="#69c0ff" stroke-width="1.5" fill="rgba(22,119,255,0.2)"/>
          <path d="M16 2 L16 30 M2 10 L30 10 M2 22 L30 22"
                stroke="#69c0ff" stroke-width="0.8" stroke-dasharray="3,2"/>
          <circle cx="16" cy="16" r="3" fill="#69c0ff"/>
        </svg>
        <span class="hd-title">浙江省质控中心覆盖驾驶舱</span>
      </div>

      <div class="hd-nav">
        <template v-if="viewMode === 'city' && drillCity">
          <span class="nav-link" @click="backToProvince">浙江省</span>
          <span class="nav-sep"> &rsaquo; </span>
          <span class="nav-cur">{{ drillCity.cityName }}</span>
        </template>
        <template v-else-if="viewMode === 'org' && orgDetail">
          <span class="nav-link" @click="backToProvince">浙江省</span>
          <span class="nav-sep"> &rsaquo; </span>
          <span class="nav-cur">{{ orgDetail.orgName }}</span>
        </template>
        <template v-else>
          <span class="nav-cur">浙江省总览</span>
        </template>
      </div>

      <div class="hd-right">
        <span class="hd-clock">{{ timeStr }}</span>
        <div class="hd-ctrl">
          <span class="ctrl-lbl">任务</span>
          <select v-model="selectedTaskId" class="task-sel" @change="onTaskChange">
            <option value="">请选择任务&hellip;</option>
            <option v-for="t in tasks" :key="t.taskId" :value="t.taskId">{{ t.taskName }}</option>
          </select>
        </div>
      </div>
    </header>

    <!-- ══ KPI STRIP ════════════════════════════════════════════════════ -->
    <div class="kpi-strip">
      <div v-for="kpi in kpiCards" :key="kpi.id" class="kpi-card" :style="`--a:${kpi.color}`">
        <div class="kc-body">
          <div class="kc-val">
            <span class="kc-num">{{ kpi.num }}</span>
            <span class="kc-sub">{{ kpi.sub }}</span>
          </div>
          <div class="kc-label">{{ kpi.label }}</div>
        </div>
        <div class="kc-progress">
          <div class="kc-prog-fill" :style="`width:${kpi.pct}%; background:${kpi.color}`"></div>
        </div>
      </div>
    </div>

    <!-- ══ BODY ══════════════════════════════════════════════════════════ -->
    <div class="body">

      <!-- ── LEFT COLUMN: Map + Bottom Row ─────────────────────────── -->
      <div class="col-left">

        <div class="map-wrap">
          <div class="map-grid-bg"></div>
          <div ref="chartRef" class="map-canvas"></div>
          <button v-if="viewMode !== 'province'" class="back-btn" @click="backToProvince">
            &larr; 返回省级总览
          </button>
          <div v-if="loading" class="map-loader">
            <div class="loader-spin"></div>数据加载中&hellip;
          </div>
          <div v-if="initError && !loading" class="map-error">
            <div class="err-icon">!</div>
            <div class="err-msg">{{ initError }}</div>
            <button class="err-retry" @click="retryInit">重新加载</button>
          </div>
          <div v-if="viewMode === 'province' && provinceData && !loading" class="map-hint">
            点击城市下钻区县
          </div>
        </div>

        <!-- Bottom: matrix (city mode) OR stat panels (default) -->
        <div v-if="viewMode === 'city' && cityData" class="bot-matrix">
          <div class="matrix-hd">
            <span class="m-title">机构覆盖矩阵 &middot; {{ drillCity?.cityName }}</span>
            <span class="m-hint">点击机构名查看专属视图 &nbsp;&#9679; 已覆盖</span>
          </div>
          <div class="matrix-scroll">
            <table class="mtbl">
              <thead>
                <tr>
                  <th class="col-org">机构</th>
                  <th class="col-city">市级</th>
                  <th v-for="c in cityData.counties" :key="c.countyId" class="col-cn">{{ c.countyName }}</th>
                  <th class="col-rate">覆盖率</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="org in cityData.orgs" :key="org.orgId">
                  <td class="cell-org" @click="viewOrgDetail(org.orgId)">
                    <span class="badge" :class="org.submitStatus === 2 ? 'bd-pass' : 'bd-sub'">{{ org.submitStatusLabel }}</span>
                    {{ org.orgName }}
                  </td>
                  <td class="cell-bit" :class="{ covered: org.hasCityQc }">{{ org.hasCityQc ? '&#9679;' : '' }}</td>
                  <td v-for="c in cityData.counties" :key="c.countyId"
                      class="cell-bit" :class="{ covered: org.countyBits?.[c.countyId] }">
                    {{ org.countyBits?.[c.countyId] ? '&#9679;' : '' }}
                  </td>
                  <td class="cell-rate">
                    {{ org.coveredCountyCount }}/{{ org.countyTotal }}
                    <small v-if="org.countyTotal > 0">({{ Math.round(org.coveredCountyCount / org.countyTotal * 100) }}%)</small>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <div v-else class="bot-stats">
          <div class="bs-panel">
            <div class="bs-hd"><span class="bs-dot"></span>任务概况</div>
            <template v-if="selectedTask">
              <div class="bs-task-name">{{ selectedTask.taskName }}</div>
              <div class="bs-task-meta">
                <span class="bs-year">{{ selectedTask.statYear }}年</span>
                <span v-if="selectedTask.statQuarter" class="bs-q">Q{{ selectedTask.statQuarter }}</span>
              </div>
              <div class="bs-task-date">数据截止：{{ dateStr }}</div>
            </template>
            <div v-else class="bs-empty">请选择任务</div>
          </div>

          <div class="bs-panel">
            <div class="bs-hd"><span class="bs-dot" style="background:#52c41a"></span>上报状态</div>
            <div class="bs-bars" v-if="orgs.length">
              <div class="bs-bar-row">
                <span class="bs-bar-label">已通过</span>
                <div class="bs-bar-track">
                  <div class="bs-bar-fill" :style="`width:${orgs.length ? passedCount/orgs.length*100 : 0}%;background:#52c41a`"></div>
                </div>
                <span class="bs-bar-val">{{ passedCount }}/{{ orgs.length }}</span>
              </div>
              <div class="bs-bar-row">
                <span class="bs-bar-label">已提交</span>
                <div class="bs-bar-track">
                  <div class="bs-bar-fill" :style="`width:${orgs.length ? submittedCount/orgs.length*100 : 0}%;background:#1677ff`"></div>
                </div>
                <span class="bs-bar-val">{{ submittedCount }}/{{ orgs.length }}</span>
              </div>
              <div class="bs-bar-row">
                <span class="bs-bar-label">零覆盖</span>
                <div class="bs-bar-track">
                  <div class="bs-bar-fill" :style="`width:${orgs.length ? zeroCount/orgs.length*100 : 0}%;background:#bfbfbf`"></div>
                </div>
                <span class="bs-bar-val">{{ zeroCount }}/{{ orgs.length }}</span>
              </div>
            </div>
            <div v-else class="bs-empty">暂无数据</div>
          </div>

          <div class="bs-panel">
            <div class="bs-hd"><span class="bs-dot" style="background:#13c2c2"></span>覆盖速览</div>
            <div class="bs-nums" v-if="provinceData">
              <div class="bs-num-item">
                <span class="bs-big">{{ provinceData.cityQcCount }}</span>
                <span class="bs-denom">/{{ provinceData.cityTotal }}</span>
                <span class="bs-unit">城市</span>
              </div>
              <div class="bs-num-item">
                <span class="bs-big">{{ provinceData.countyQcCount }}</span>
                <span class="bs-denom">/{{ provinceData.countyTotal }}</span>
                <span class="bs-unit">区县</span>
              </div>
              <div class="bs-num-item">
                <span class="bs-big" :style="`color:${countyRatePct >= 80 ? '#52c41a' : '#faad14'}`">
                  {{ countyRatePct }}
                </span>
                <span class="bs-unit">%覆盖率</span>
              </div>
            </div>
            <div v-else class="bs-empty">暂无数据</div>
          </div>
        </div>
      </div>

      <!-- ── MIDDLE COLUMN: 3 stacked chart panels ──────────────────── -->
      <div class="col-mid">

        <div class="mid-panel">
          <div class="panel-hd">
            <span class="ph-dot"></span>月度上报趋势
            <span class="ph-tag">模拟数据</span>
          </div>
          <div ref="lineRef" class="chart-fill"></div>
        </div>

        <div class="mid-panel">
          <div class="panel-hd">
            <span class="ph-dot"></span>
            <template v-if="viewMode === 'city' && drillCity">
              区县覆盖情况
              <span class="ph-sub">{{ drillCity.cityName }}</span>
            </template>
            <template v-else>
              城市覆盖排行
              <span class="ph-sub">按区县覆盖率排序</span>
            </template>
          </div>
          <div ref="barRef" class="chart-fill"></div>
        </div>

        <div class="mid-panel mid-panel-sm">
          <div class="panel-hd">
            <span class="ph-dot"></span>机构上报状态
          </div>
          <div class="pie-row">
            <div ref="pieRef" class="pie-canvas"></div>
            <div class="pie-legend" v-if="orgs.length">
              <div class="pl-item">
                <i class="pl-dot" style="background:#52c41a"></i>
                <span class="pl-label">已通过</span>
                <span class="pl-val">{{ passedCount }}</span>
              </div>
              <div class="pl-item">
                <i class="pl-dot" style="background:#1677ff"></i>
                <span class="pl-label">已提交</span>
                <span class="pl-val">{{ submittedCount }}</span>
              </div>
              <div class="pl-item">
                <i class="pl-dot" style="background:#d9d9d9"></i>
                <span class="pl-label">零覆盖</span>
                <span class="pl-val">{{ zeroCount }}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- ── RIGHT COLUMN: Org filter ───────────────────────────────── -->
      <div class="col-right">

        <div v-if="viewMode === 'org' && orgDetail" class="org-detail">
          <div class="od-name">{{ orgDetail.orgName }}</div>
          <span class="od-status" :class="orgDetail.submitStatus === 2 ? 'od-pass' : 'od-sub'">
            {{ orgDetail.submitStatusLabel }}
          </span>
          <div class="od-nums">
            <div class="od-num">
              <div class="od-val">{{ orgDetail.cityCoveredCount }}<span class="od-t">/11</span></div>
              <div class="od-lbl">覆盖城市</div>
            </div>
            <div class="od-num">
              <div class="od-val">{{ orgDetail.countyCoveredCount }}<span class="od-t">/90</span></div>
              <div class="od-lbl">覆盖区县</div>
            </div>
          </div>
        </div>

        <div class="op-hd">
          <span class="op-title">
            质控机构
            <span class="op-count">
              ({{ viewMode === 'city' && drillCity ? filteredOrgs.length + '/' + orgs.length : orgs.length }})
            </span>
          </span>
          <span v-if="viewMode === 'city' && drillCity" class="op-city-tag">{{ drillCity.cityName }}</span>
          <label v-else-if="orgs.length" class="op-all">
            <input
              type="checkbox"
              :ref="el => { if (el) el.indeterminate = someSelected }"
              :checked="allSelected"
              @change="toggleAll"
            />全选
          </label>
        </div>

        <div class="op-scroll">
          <label
            v-for="org in filteredOrgs"
            :key="org.orgId"
            class="op-item"
            :class="{ 'op-focused': viewMode === 'org' && orgDetail?.orgId === org.orgId }"
          >
            <input type="checkbox" :value="org.orgId" v-model="selectedOrgIds" @change="onOrgFilterChange" />
            <span class="op-name" :title="org.orgName" @click.prevent="viewOrgDetail(org.orgId)">
              {{ org.orgName }}
            </span>
            <span class="op-cov">{{ org.cityCoveredCount }}市</span>
            <span class="op-bdg" :class="org.submitStatus === 2 ? 'bdg-g' : 'bdg-b'">
              {{ org.submitStatusLabel }}
            </span>
          </label>
          <div v-if="!orgs.length && selectedTaskId && !loading" class="op-empty">暂无机构数据</div>
          <div v-if="!selectedTaskId" class="op-empty">请先选择任务</div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted, nextTick, watch } from 'vue'
import * as echarts from 'echarts'
import { fetchRegions, fetchTasks, fetchOrgs, fetchProvince, fetchCity, fetchOrg } from '@/api/ds'

const CITY_ADCODE = {
  101: 330100, 102: 330200, 103: 330300, 104: 330400, 105: 330500,
  106: 330600, 107: 330700, 108: 330800, 109: 330900, 110: 331000, 111: 331100,
}
const DATAV = '/geo'

const chartRef = ref(null)
const lineRef  = ref(null)
const barRef   = ref(null)
const pieRef   = ref(null)
let chartInst = null, lineChart = null, barChart = null, pieChart = null

const loading        = ref(false)
const initError      = ref('')
const regions        = ref(null)
const tasks          = ref([])
const selectedTaskId = ref('')
const orgs           = ref([])
const selectedOrgIds = ref([])
const provinceData   = ref(null)
const cityData       = ref(null)
const orgDetail      = ref(null)
const drillCity      = ref(null)
const viewMode       = ref('province')

const now = ref(new Date())
let clockTimer = null
const timeStr = computed(() => {
  const d = now.value, p = n => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())}  ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`
})
const dateStr = computed(() => {
  const d = now.value, p = n => String(n).padStart(2, '0')
  return `${d.getFullYear()}/${p(d.getMonth()+1)}/${p(d.getDate())}`
})

const allSelected = computed(() =>
  orgs.value.length > 0 && selectedOrgIds.value.length === orgs.value.length
)
const someSelected = computed(() =>
  selectedOrgIds.value.length > 0 && selectedOrgIds.value.length < orgs.value.length
)
const orgIdsParam = computed(() => {
  if (!orgs.value.length) return undefined
  if (!selectedOrgIds.value.length || selectedOrgIds.value.length === orgs.value.length) return undefined
  return selectedOrgIds.value.join(',')
})
const selectedTask   = computed(() => tasks.value.find(t => t.taskId === selectedTaskId.value) || null)
const passedCount    = computed(() => orgs.value.filter(o => o.submitStatus === 2).length)
const submittedCount = computed(() => orgs.value.filter(o => o.submitStatus === 1).length)
const zeroCount      = computed(() => orgs.value.filter(o => o.cityCoveredCount === 0).length)

const filteredOrgs = computed(() => {
  if (viewMode.value === 'city' && cityData.value?.orgs?.length) {
    const cityOrgIds = new Set(cityData.value.orgs.map(o => o.orgId))
    return orgs.value.filter(o => cityOrgIds.has(o.orgId))
  }
  return orgs.value
})
const countyRatePct  = computed(() => {
  if (!provinceData.value?.countyTotal) return '—'
  return (provinceData.value.countyQcCount / provinceData.value.countyTotal * 100).toFixed(1)
})

const kpiCards = computed(() => {
  const d = provinceData.value
  const safe = (n, t) => t ? Math.round(n / t * 100) : 0
  return [
    { id: 1, label: '参与机构数',  num: d ? d.submittedOrgCount : '—', sub: d ? ` / ${orgs.value.length}` : '',    color: '#1677ff', pct: safe(d?.submittedOrgCount, orgs.value.length) },
    { id: 2, label: '已覆盖城市',  num: d ? d.cityQcCount : '—',        sub: d ? ` / ${d.cityTotal}` : '',         color: '#13c2c2', pct: safe(d?.cityQcCount, d?.cityTotal) },
    { id: 3, label: '已覆盖区县',  num: d ? d.countyQcCount : '—',      sub: d ? ` / ${d.countyTotal}` : '',       color: '#52c41a', pct: safe(d?.countyQcCount, d?.countyTotal) },
    { id: 4, label: '区县覆盖率',  num: countyRatePct.value,                   sub: countyRatePct.value !== '—' ? '%' : '',color: '#faad14', pct: parseFloat(countyRatePct.value) || 0 },
    { id: 5, label: '已通过上报',  num: passedCount.value || '—',        sub: orgs.value.length ? ` / ${orgs.value.length}` : '', color: '#722ed1', pct: safe(passedCount.value, orgs.value.length) },
    { id: 6, label: '零覆盖机构',  num: zeroCount.value !== undefined ? zeroCount.value : '—', sub: ' 个',         color: '#eb2f96', pct: safe(zeroCount.value, orgs.value.length) },
  ]
})

// ── GeoJSON ──
async function loadGeoJSON(adcode, mapName) {
  if (echarts.getMap(mapName)) return
  const geo = await fetch(`${DATAV}/${adcode}_full.json`).then(r => r.json())
  echarts.registerMap(mapName, geo)
}

// ── chart init ──
function initCharts() {
  if (chartRef.value && !chartInst) { chartInst = echarts.init(chartRef.value); chartInst.on('click', onMapClick) }
  if (lineRef.value  && !lineChart)    lineChart  = echarts.init(lineRef.value)
  if (barRef.value   && !barChart)     barChart   = echarts.init(barRef.value)
  if (pieRef.value   && !pieChart)     pieChart   = echarts.init(pieRef.value)
}

function onResize() {
  [chartInst, lineChart, barChart, pieChart].forEach(c => c?.resize())
}

// ── chart option builders ──

function buildLineOption() {
  const months = ['1月','2月','3月','4月','5月','6月','7月','8月','9月','10月','11月','12月']
  const cov    = [0,6,14,23,32,41,51,58,66,72,79,84]
  const orgsN  = [0,2,4,6,8,10,11,11,12,12,13,13]
  return {
    backgroundColor: 'transparent',
    legend: { data: ['区县覆盖累计','参与机构数'], top: 4, right: 8, textStyle: { fontSize: 10, color: '#9fb8d8' }, itemWidth: 10, itemHeight: 6 },
    grid: { top: 30, right: 14, bottom: 22, left: 32 },
    xAxis: { type: 'category', data: months, boundaryGap: false, axisLabel: { fontSize: 10, color: '#9fb8d8' }, axisLine: { lineStyle: { color: '#e0ecf9' } }, axisTick: { show: false } },
    yAxis: [
      { type: 'value', name: '区县', nameTextStyle: { fontSize: 9, color: '#9fb8d8' }, nameGap: 4, axisLabel: { fontSize: 9, color: '#9fb8d8' }, splitLine: { lineStyle: { color: '#eef3fb', type: 'dashed' } } },
      { type: 'value', name: '机构', nameTextStyle: { fontSize: 9, color: '#9fb8d8' }, nameGap: 4, axisLabel: { fontSize: 9, color: '#9fb8d8' }, splitLine: { show: false } },
    ],
    series: [
      { name: '区县覆盖累计', type: 'line', data: cov, smooth: true, lineStyle: { color: '#1677ff', width: 2 }, itemStyle: { color: '#1677ff' }, areaStyle: { color: { type: 'linear', x: 0, y: 0, x2: 0, y2: 1, colorStops: [{ offset: 0, color: 'rgba(22,119,255,0.15)' }, { offset: 1, color: 'rgba(22,119,255,0)' }] } }, symbol: 'circle', symbolSize: 4 },
      { name: '参与机构数', type: 'line', yAxisIndex: 1, data: orgsN, smooth: true, lineStyle: { color: '#13c2c2', width: 2 }, itemStyle: { color: '#13c2c2' }, areaStyle: { color: { type: 'linear', x: 0, y: 0, x2: 0, y2: 1, colorStops: [{ offset: 0, color: 'rgba(19,194,194,0.15)' }, { offset: 1, color: 'rgba(19,194,194,0)' }] } }, symbol: 'circle', symbolSize: 4 },
    ],
    tooltip: { trigger: 'axis', backgroundColor: '#fff', borderColor: '#1677ff', borderWidth: 1, padding: [8,12], textStyle: { color: '#0c2461', fontSize: 11 } },
  }
}

function buildBarOption(data) {
  if (!data?.cities || !regions.value) return null
  const cityMap = {}; data.cities.forEach(c => { cityMap[c.cityName] = c })
  const items = regions.value.cities
    .map(city => ({ name: city.cityName.replace('市',''), rate: cityMap[city.cityName]?.countyQcRate ?? 0 }))
    .sort((a, b) => b.rate - a.rate)
  return {
    backgroundColor: 'transparent',
    grid: { top: 6, right: 46, bottom: 6, left: 4, containLabel: true },
    tooltip: { trigger: 'axis', axisPointer: { type: 'none' }, backgroundColor: '#fff', borderColor: '#1677ff', borderWidth: 1, padding: [8,12], textStyle: { color: '#0c2461', fontSize: 12 }, formatter(p) { return `${p[0].name}<br/>覆盖率 ${(p[0].value*100).toFixed(1)}%` } },
    xAxis: { type: 'value', min: 0, max: 1, axisLabel: { formatter: v => (v*100).toFixed(0)+'%', fontSize: 10, color: '#9fb8d8' }, splitLine: { lineStyle: { color: '#eef3fb', type: 'dashed' } }, axisLine: { show: false }, axisTick: { show: false } },
    yAxis: { type: 'category', data: items.map(i => i.name), axisLabel: { fontSize: 10, color: '#0c2461' }, axisLine: { lineStyle: { color: '#e0ecf9' } }, axisTick: { show: false } },
    series: [{ type: 'bar', data: items.map(i => ({ value: i.rate, itemStyle: { color: i.rate >= 0.8 ? '#1677ff' : i.rate >= 0.5 ? '#69b1ff' : i.rate > 0 ? '#bae0ff' : '#e8f0f9', borderRadius: [0,3,3,0] } })), barMaxWidth: 14, label: { show: true, position: 'right', formatter: p => (p.value*100).toFixed(0)+'%', fontSize: 10, color: '#5a7a9f' } }],
  }
}

function buildPieOption(orgsList) {
  const list = orgsList || orgs.value
  if (!list.length) return {}
  const passed = list.filter(o => o.submitStatus === 2).length
  const submitted = list.filter(o => o.submitStatus === 1).length
  const zero = list.filter(o => !o.submitStatus || o.submitStatus === 0).length
  const data = [
    { name: '已通过', value: passed, itemStyle: { color: '#52c41a' } },
    { name: '已提交', value: submitted, itemStyle: { color: '#1677ff' } },
    { name: '零覆盖', value: zero, itemStyle: { color: '#d9d9d9' } },
  ].filter(d => d.value > 0)
  return {
    backgroundColor: 'transparent',
    tooltip: { trigger: 'item', formatter: p => `${p.name}: ${p.value} 个 (${p.percent}%)` },
    series: [{ type: 'pie', radius: ['42%','68%'], center: ['50%','50%'], data, label: { show: false }, emphasis: { label: { show: true, fontSize: 12, fontWeight: '700' } } }],
  }
}

function buildCityBarOption(data) {
  if (!data?.counties?.length) return null
  const items = [...data.counties]
    .map(c => ({ name: c.countyName, rate: c.orgTotalCount > 0 ? c.coveredOrgCount / c.orgTotalCount : 0, covered: c.coveredOrgCount, total: c.orgTotalCount }))
    .sort((a, b) => b.rate - a.rate)
  return {
    backgroundColor: 'transparent',
    grid: { top: 6, right: 46, bottom: 6, left: 4, containLabel: true },
    tooltip: { trigger: 'axis', axisPointer: { type: 'none' }, backgroundColor: '#fff', borderColor: '#1677ff', borderWidth: 1, padding: [8,12], textStyle: { color: '#0c2461', fontSize: 12 }, formatter(p) { const d = items.find(x => x.name === p[0].name) || {}; return `${p[0].name}<br/>覆盖率 ${(p[0].value*100).toFixed(1)}%<br/>${d.covered}/${d.total} 家机构覆盖` } },
    xAxis: { type: 'value', min: 0, max: 1, axisLabel: { formatter: v => (v*100).toFixed(0)+'%', fontSize: 10, color: '#9fb8d8' }, splitLine: { lineStyle: { color: '#eef3fb', type: 'dashed' } }, axisLine: { show: false }, axisTick: { show: false } },
    yAxis: { type: 'category', data: items.map(i => i.name), axisLabel: { fontSize: 10, color: '#0c2461' }, axisLine: { lineStyle: { color: '#e0ecf9' } }, axisTick: { show: false } },
    series: [{ type: 'bar', data: items.map(i => ({ value: i.rate, itemStyle: { color: i.rate >= 0.8 ? '#1677ff' : i.rate >= 0.5 ? '#69b1ff' : i.rate > 0 ? '#bae0ff' : '#e8f0f9', borderRadius: [0,3,3,0] } })), barMaxWidth: 14, label: { show: true, position: 'right', formatter: p => (p.value*100).toFixed(0)+'%', fontSize: 10, color: '#5a7a9f' } }],
  }
}

function updateSideCharts() {
  lineChart?.setOption(buildLineOption(), true)
  if (provinceData.value) barChart?.setOption(buildBarOption(provinceData.value), true)
  if (orgs.value.length)  pieChart?.setOption(buildPieOption(), true)
}

// ── map option builders ──
function buildProvinceOption(data, isOrgMode = false) {
  const cityMap = {}
  ;(data.cities || []).forEach(c => { cityMap[c.cityName] = c })
  const mapData = (regions.value?.cities || []).map(city => {
    const d = cityMap[city.cityName] || {}
    return { name: city.cityName, value: isOrgMode ? (d.countyQcCount ?? 0) : (d.orgCoveredCount ?? 0), cityId: city.cityId, extra: d, isOrgMode }
  })
  const maxVal = Math.max(...mapData.map(d => d.value || 0), 1)
  return {
    backgroundColor: 'transparent',
    tooltip: {
      trigger: 'item', confine: true, backgroundColor: '#fff', borderColor: '#1677ff', borderWidth: 1, padding: [10,14], textStyle: { color: '#0c2461', fontSize: 13 },
      formatter(params) {
        if (!params.data) return params.name
        const d = params.data.extra || {}
        if (isOrgMode) return [`<b>${params.name}</b>`, `覆盖区县：${d.countyQcCount ?? 0} / ${d.countyTotal ?? '—'}`, d.hasCityQc ? '&#9989; 有市级质控中心' : '&#9711; 无'].join('<br/>')
        return [`<b>${params.name}</b>`, `覆盖机构：${d.orgCoveredCount ?? '—'} / ${d.orgTotalCount ?? '—'}`, `区县覆盖：${d.countyQcCount ?? '—'} / ${d.countyTotal ?? '—'} (${((d.countyQcRate || 0)*100).toFixed(1)}%)`, d.hasCityQc ? '&#9989; 有市级质控中心' : '&#9711; 无市级质控中心'].join('<br/>')
      },
    },
    visualMap: { type: 'continuous', min: 0, max: maxVal, show: true, left: 10, bottom: 10, orient: 'vertical', itemWidth: 10, itemHeight: 60, text: ['多','少'], textStyle: { color: '#0c2461', fontSize: 10 }, inRange: { color: ['#ddeeff','#0958d9'] } },
    series: [{ type: 'map', map: 'zhejiang', roam: false, aspectScale: 0.85, data: mapData, label: { show: true, fontSize: 12, color: '#1a3a6b', fontWeight: '500' }, emphasis: { label: { color: '#fff', fontWeight: '700' }, itemStyle: { areaColor: '#4096ff' } }, itemStyle: { borderColor: '#5b8cda', borderWidth: 1 }, selectedMode: false }],
  }
}

function buildCityOption(data, mapName) {
  const mapData = (data.counties || []).map(c => ({ name: c.countyName, value: c.coveredOrgCount ?? 0, extra: c }))
  const maxVal  = Math.max(...mapData.map(d => d.value || 0), 1)
  return {
    backgroundColor: 'transparent',
    tooltip: { trigger: 'item', confine: true, backgroundColor: '#fff', borderColor: '#1677ff', borderWidth: 1, padding: [10,14], textStyle: { color: '#0c2461', fontSize: 13 }, formatter(params) { if (!params.data) return params.name; const d = params.data.extra || {}; return [`<b>${params.name}</b>`, `覆盖机构：${d.coveredOrgCount ?? '—'} / ${d.orgTotalCount ?? '—'}`, d.hasCountyQc ? '&#9989; 有县级质控中心' : '&#9711; 无'].join('<br/>') } },
    visualMap: { type: 'continuous', min: 0, max: maxVal, show: true, left: 10, bottom: 10, orient: 'vertical', itemWidth: 10, itemHeight: 60, text: ['多','少'], textStyle: { color: '#0c2461', fontSize: 10 }, inRange: { color: ['#ddeeff','#0958d9'] } },
    series: [{ type: 'map', map: mapName, roam: true, data: mapData, label: { show: true, fontSize: 11, color: '#1a3a6b' }, emphasis: { label: { color: '#fff' }, itemStyle: { areaColor: '#4096ff' } }, itemStyle: { borderColor: '#5b8cda', borderWidth: 1 }, selectedMode: false }],
  }
}

// ── event handlers ──
async function onMapClick(params) {
  if (viewMode.value !== 'province' || !selectedTaskId.value || !regions.value) return
  const cityInfo = regions.value.cities.find(c => c.cityName === params.name)
  if (!cityInfo) return
  await drillIntoCity(cityInfo)
}

async function drillIntoCity(cityInfo) {
  loading.value = true
  try {
    const adcode = CITY_ADCODE[cityInfo.cityId], mapName = `city_${adcode}`
    await loadGeoJSON(adcode, mapName)
    const data = await fetchCity(cityInfo.cityId, selectedTaskId.value, orgIdsParam.value)
    cityData.value = data; drillCity.value = cityInfo; viewMode.value = 'city'
    chartInst.setOption(buildCityOption(data, mapName), true)
    const cityBarOpt = buildCityBarOption(data)
    if (cityBarOpt) barChart?.setOption(cityBarOpt, true)
    if (data.orgs?.length) pieChart?.setOption(buildPieOption(data.orgs), true)
  } finally { loading.value = false }
}

async function backToProvince() {
  viewMode.value = 'province'; drillCity.value = null; cityData.value = null; orgDetail.value = null
  if (provinceData.value) {
    chartInst.setOption(buildProvinceOption(provinceData.value), true)
    barChart?.setOption(buildBarOption(provinceData.value), true)
    pieChart?.setOption(buildPieOption(), true)
  }
}

async function viewOrgDetail(orgId) {
  if (!selectedTaskId.value) return
  loading.value = true
  try {
    const data = await fetchOrg(orgId, selectedTaskId.value)
    orgDetail.value = data; drillCity.value = null; cityData.value = null; viewMode.value = 'org'
    chartInst.setOption(buildProvinceOption({ cities: data.cities }, true), true)
  } finally { loading.value = false }
}

async function onTaskChange() {
  if (!selectedTaskId.value) return
  loading.value = true; viewMode.value = 'province'; drillCity.value = null; cityData.value = null; orgDetail.value = null
  try {
    const [orgsData, provData] = await Promise.all([fetchOrgs(selectedTaskId.value), fetchProvince(selectedTaskId.value)])
    orgs.value = orgsData; selectedOrgIds.value = orgsData.map(o => o.orgId); provinceData.value = provData
    await loadGeoJSON(330000, 'zhejiang')
    chartInst.setOption(buildProvinceOption(provData), true)
    updateSideCharts()
  } finally { loading.value = false }
}

async function onOrgFilterChange() {
  if (!selectedTaskId.value) return
  loading.value = true
  try {
    const provData = await fetchProvince(selectedTaskId.value, orgIdsParam.value)
    provinceData.value = provData
    updateSideCharts()
    if (viewMode.value === 'province') {
      chartInst.setOption(buildProvinceOption(provData), true)
    } else if (viewMode.value === 'org') {
      orgDetail.value = null; viewMode.value = 'province'; chartInst.setOption(buildProvinceOption(provData), true)
    } else if (viewMode.value === 'city' && drillCity.value) {
      const adcode = CITY_ADCODE[drillCity.value.cityId], mapName = `city_${adcode}`
      const cData = await fetchCity(drillCity.value.cityId, selectedTaskId.value, orgIdsParam.value)
      cityData.value = cData; chartInst.setOption(buildCityOption(cData, mapName), true)
    }
  } finally { loading.value = false }
}

function toggleAll(e) {
  selectedOrgIds.value = e.target.checked ? orgs.value.map(o => o.orgId) : []
  onOrgFilterChange()
}

watch(viewMode, async () => { await nextTick(); chartInst?.resize() })

async function retryInit() {
  initError.value = ''; loading.value = true
  try {
    const [regData, tasksData] = await Promise.all([fetchRegions(), fetchTasks()])
    regions.value = regData; tasks.value = tasksData
    if (tasksData.length) { selectedTaskId.value = tasksData[0].taskId; await onTaskChange() }
  } catch (err) {
    console.error('[DsCockpit]', err)
    initError.value = `接口加载失败（${err?.message || '未知错误'}），请确认后端服务已启动`
  } finally { loading.value = false }
}

onMounted(async () => {
  await nextTick()
  initCharts()
  window.addEventListener('resize', onResize)
  clockTimer = setInterval(() => { now.value = new Date() }, 1000)
  await retryInit()
})

onUnmounted(() => {
  window.removeEventListener('resize', onResize)
  clearInterval(clockTimer)
  ;[chartInst, lineChart, barChart, pieChart].forEach(c => c?.dispose())
  chartInst = lineChart = barChart = pieChart = null
})
</script>

<style scoped>
*, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

.ds-cockpit {
  --c1: #1677ff;  --c2: #13c2c2;  --c3: #52c41a;  --c4: #faad14;
  --td: #0c2461;  --tm: #5a7a9f;  --tl: #9fb8d8;
  --bd: #d0e4f7;  --bg: #f0f6ff;  --bs: #f5f9ff;
  width: 100vw; height: 100vh;
  display: flex; flex-direction: column;
  background: var(--bg);
  font-family: 'PingFang SC', 'Microsoft YaHei', 'Segoe UI', sans-serif;
  overflow: hidden; color: var(--td);
}

.hd {
  flex: none; height: 50px;
  display: flex; align-items: center; padding: 0 16px; gap: 12px;
  background: linear-gradient(90deg, #071e47 0%, #0d3a8a 52%, #1677ff 100%);
  box-shadow: 0 2px 16px rgba(22,119,255,.45); z-index: 100;
}
.hd-brand { flex: none; display: flex; align-items: center; gap: 8px; }
.hd-back { font-size: 12px; color: rgba(100,180,255,0.7); cursor: pointer; padding: 3px 8px; border: 1px solid rgba(100,180,255,0.2); border-radius: 2px; transition: color 0.15s, border-color 0.15s; }
.hd-back:hover { color: #69c0ff; border-color: rgba(105,192,255,0.45); }
.hd-icon  { width: 24px; height: 24px; flex: none; }
.hd-title { font-size: 16px; font-weight: 700; color: #fff; letter-spacing: 1px; white-space: nowrap; }
.hd-nav   { flex: 1; text-align: center; font-size: 13px; }
.nav-link { color: #69c0ff; cursor: pointer; }
.nav-link:hover { color: #fff; text-decoration: underline; }
.nav-sep  { color: rgba(255,255,255,.3); }
.nav-cur  { color: rgba(255,255,255,.8); }
.hd-right { flex: none; display: flex; align-items: center; gap: 12px; }
.hd-clock { font-size: 11px; color: rgba(255,255,255,.5); font-variant-numeric: tabular-nums; white-space: nowrap; }
.hd-ctrl  { display: flex; align-items: center; gap: 6px; }
.ctrl-lbl { font-size: 11px; color: rgba(255,255,255,.55); }
.task-sel { height: 28px; min-width: 210px; padding: 0 8px; border: 1px solid rgba(255,255,255,.2); border-radius: 5px; background: rgba(255,255,255,.1); color: #fff; font-size: 12px; cursor: pointer; outline: none; }
.task-sel option { background: #0c2461; color: #fff; }

.kpi-strip { flex: none; height: 66px; display: flex; background: #fff; border-bottom: 1px solid var(--bd); box-shadow: 0 1px 6px rgba(22,119,255,.07); }
.kpi-card { flex: 1; display: flex; align-items: center; padding: 0 14px; border-right: 1px solid var(--bd); border-top: 3px solid var(--a); position: relative; overflow: hidden; }
.kpi-card:last-child { border-right: none; }
.kc-body { flex: 1; }
.kc-val  { display: flex; align-items: baseline; gap: 2px; }
.kc-num  { font-size: 24px; font-weight: 700; color: var(--td); line-height: 1; }
.kc-sub  { font-size: 12px; color: var(--tl); }
.kc-label { font-size: 11px; color: var(--tl); margin-top: 3px; }
.kc-progress { position: absolute; bottom: 0; left: 0; right: 0; height: 3px; background: #eef3fb; }
.kc-prog-fill { height: 100%; transition: width .7s ease; opacity: .5; }

.body { flex: 1; display: flex; overflow: hidden; min-height: 0; }

.col-left { flex: none; width: 42%; display: flex; flex-direction: column; border-right: 1px solid var(--bd); overflow: hidden; }

.map-wrap { flex: 1; position: relative; overflow: hidden; background: linear-gradient(145deg, #e4f0ff 0%, #eef6ff 100%); }
.map-grid-bg { position: absolute; inset: 0; background-image: radial-gradient(circle, rgba(22,119,255,.1) 1px, transparent 1px); background-size: 26px 26px; pointer-events: none; z-index: 0; }
.map-canvas { position: relative; width: 100%; height: 100%; z-index: 1; }
.back-btn { position: absolute; top: 12px; left: 12px; z-index: 10; padding: 5px 14px; background: #fff; color: var(--c1); border: 1px solid #91caff; border-radius: 20px; font-size: 12px; cursor: pointer; box-shadow: 0 2px 8px rgba(22,119,255,.2); transition: all .2s; }
.back-btn:hover { background: var(--c1); color: #fff; }
.map-loader { position: absolute; top: 50%; left: 50%; transform: translate(-50%,-50%); z-index: 20; display: flex; align-items: center; gap: 8px; background: rgba(255,255,255,.92); padding: 10px 18px; border-radius: 8px; font-size: 13px; color: var(--c1); box-shadow: 0 4px 16px rgba(0,0,0,.1); }
.loader-spin { width: 14px; height: 14px; border-radius: 50%; border: 2px solid #91caff; border-top-color: var(--c1); animation: spin .75s linear infinite; flex: none; }
@keyframes spin { to { transform: rotate(360deg); } }
.map-error { position: absolute; top: 50%; left: 50%; transform: translate(-50%,-50%); z-index: 20; display: flex; flex-direction: column; align-items: center; gap: 10px; background: rgba(255,255,255,.95); padding: 22px 30px; border-radius: 10px; box-shadow: 0 4px 20px rgba(0,0,0,.1); text-align: center; max-width: 360px; }
.err-icon  { width: 38px; height: 38px; border-radius: 50%; background: #fff2f0; border: 2px solid #ffccc7; color: #ff4d4f; font-size: 18px; font-weight: 700; display: flex; align-items: center; justify-content: center; }
.err-msg   { font-size: 12px; color: #5a5a6e; line-height: 1.6; }
.err-retry { padding: 5px 18px; background: var(--c1); color: #fff; border: none; border-radius: 5px; font-size: 12px; cursor: pointer; }
.err-retry:hover { background: #0958d9; }
.map-hint  { position: absolute; bottom: 10px; right: 10px; z-index: 5; font-size: 10px; color: rgba(12,36,97,.35); background: rgba(255,255,255,.6); padding: 3px 9px; border-radius: 10px; pointer-events: none; }

.bot-matrix { flex: none; height: 210px; display: flex; flex-direction: column; border-top: 2px solid var(--c1); background: #fff; }
.matrix-hd { flex: none; display: flex; justify-content: space-between; align-items: center; padding: 5px 12px; background: var(--bs); border-bottom: 1px solid var(--bd); }
.m-title { font-size: 12px; font-weight: 600; color: var(--td); }
.m-hint  { font-size: 10px; color: var(--tl); }
.matrix-scroll { flex: 1; overflow: auto; }
.matrix-scroll::-webkit-scrollbar { width: 3px; height: 3px; }
.matrix-scroll::-webkit-scrollbar-thumb { background: #c8daf0; border-radius: 2px; }
.mtbl { border-collapse: collapse; white-space: nowrap; font-size: 11px; min-width: 100%; }
.mtbl th { position: sticky; top: 0; background: #eef5ff; color: var(--td); padding: 4px 6px; border: 1px solid var(--bd); font-weight: 600; z-index: 2; }
.col-org  { position: sticky; left: 0; z-index: 3 !important; min-width: 140px; max-width: 180px; text-align: left; background: #eef5ff; }
.col-city { min-width: 40px; }
.col-cn   { min-width: 46px; }
.col-rate { min-width: 68px; }
.mtbl td { padding: 3px 6px; border: 1px solid #e8f0f9; text-align: center; color: #b0c8e0; background: #fff; }
.mtbl tr:hover td { background: var(--bs); }
.mtbl tr:hover .cell-org { background: #eef5ff; }
.cell-org { position: sticky; left: 0; text-align: left; cursor: pointer; color: var(--c1); background: #fff; z-index: 1; overflow: hidden; text-overflow: ellipsis; max-width: 180px; }
.cell-org:hover { text-decoration: underline; }
.cell-bit.covered { color: var(--c1); font-weight: 800; }
.cell-rate { color: var(--tm); font-size: 10px; }
.cell-rate small { color: var(--tl); }
.badge { display: inline-block; font-size: 9px; padding: 1px 3px; border-radius: 2px; margin-right: 3px; }
.bd-pass { background: #f6ffed; color: #52c41a; border: 1px solid #b7eb8f; }
.bd-sub  { background: #e6f4ff; color: var(--c1); border: 1px solid #91caff; }

.bot-stats { flex: none; height: 210px; display: flex; border-top: 2px solid var(--c1); background: #fff; }
.bs-panel { flex: 1; padding: 10px 12px; display: flex; flex-direction: column; border-right: 1px solid var(--bd); }
.bs-panel:last-child { border-right: none; }
.bs-hd { display: flex; align-items: center; gap: 5px; font-size: 11px; font-weight: 600; color: var(--td); margin-bottom: 8px; flex: none; }
.bs-dot { width: 5px; height: 5px; border-radius: 50%; background: var(--c1); flex: none; }
.bs-empty { font-size: 11px; color: var(--tl); }
.bs-task-name { font-size: 12px; font-weight: 500; color: var(--td); line-height: 1.4; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; margin-bottom: 6px; }
.bs-task-meta { display: flex; align-items: center; gap: 4px; margin-bottom: 4px; }
.bs-year { font-size: 13px; font-weight: 700; color: var(--td); }
.bs-q { font-size: 11px; font-weight: 600; color: var(--c1); background: #e6f4ff; padding: 1px 5px; border-radius: 3px; }
.bs-task-date { font-size: 10px; color: var(--tl); }
.bs-bars { flex: 1; display: flex; flex-direction: column; justify-content: center; gap: 10px; }
.bs-bar-row { display: flex; align-items: center; gap: 6px; }
.bs-bar-label { font-size: 11px; color: var(--tm); width: 36px; flex: none; }
.bs-bar-track { flex: 1; height: 10px; background: #f0f5ff; border-radius: 5px; overflow: hidden; }
.bs-bar-fill  { height: 100%; border-radius: 5px; transition: width .6s ease; }
.bs-bar-val   { font-size: 11px; color: var(--td); flex: none; }
.bs-nums { flex: 1; display: flex; flex-direction: column; justify-content: center; gap: 10px; }
.bs-num-item { display: flex; align-items: baseline; gap: 2px; }
.bs-big   { font-size: 28px; font-weight: 800; color: var(--c1); line-height: 1; }
.bs-denom { font-size: 13px; color: var(--tl); }
.bs-unit  { font-size: 10px; color: var(--tm); margin-left: 2px; }

.col-mid { flex: 1; display: flex; flex-direction: column; gap: 6px; padding: 6px; min-width: 0; background: #fff; }
.mid-panel { flex: 1; display: flex; flex-direction: column; border: 1px solid var(--bd); border-radius: 4px; overflow: hidden; }
.mid-panel-sm { flex: none; height: 150px; }
.panel-hd { display: flex; align-items: center; gap: 5px; padding: 6px 10px; background: var(--bs); border-bottom: 1px solid var(--bd); font-size: 11px; font-weight: 600; color: var(--td); flex: none; }
.ph-dot { width: 5px; height: 5px; border-radius: 50%; background: var(--c1); flex: none; }
.ph-tag  { margin-left: auto; font-size: 10px; font-weight: 400; color: var(--tl); background: #eef3fb; padding: 1px 5px; border-radius: 3px; }
.ph-sub  { margin-left: auto; font-size: 10px; font-weight: 400; color: var(--tl); }
.chart-fill { flex: 1; min-height: 0; }

.pie-row { flex: 1; display: flex; align-items: center; min-height: 0; }
.pie-canvas { flex: none; width: 55%; height: 100%; }
.pie-legend { flex: 1; display: flex; flex-direction: column; justify-content: center; gap: 8px; padding: 0 8px 0 0; }
.pl-item { display: flex; align-items: center; gap: 6px; }
.pl-dot  { width: 8px; height: 8px; border-radius: 2px; flex: none; }
.pl-label { flex: 1; font-size: 11px; color: var(--tm); }
.pl-val   { font-size: 13px; font-weight: 600; color: var(--td); }

.col-right { flex: none; width: 250px; display: flex; flex-direction: column; background: #fff; overflow: hidden; }
.org-detail { flex: none; padding: 10px 12px; background: var(--bs); border-bottom: 1px solid var(--bd); }
.od-name   { font-size: 13px; font-weight: 700; color: var(--td); }
.od-status { display: inline-block; font-size: 10px; padding: 2px 7px; border-radius: 3px; margin: 5px 0 8px; }
.od-pass   { background: #f6ffed; color: #52c41a; border: 1px solid #b7eb8f; }
.od-sub    { background: #e6f4ff; color: var(--c1); border: 1px solid #91caff; }
.od-nums   { display: flex; gap: 8px; }
.od-num    { flex: 1; text-align: center; background: #fff; border-radius: 6px; padding: 7px 4px; border: 1px solid var(--bd); }
.od-val    { font-size: 18px; font-weight: 700; color: var(--c1); }
.od-t      { font-size: 11px; color: var(--tl); font-weight: 400; }
.od-lbl    { font-size: 10px; color: var(--tl); margin-top: 2px; }

.op-hd { flex: none; display: flex; justify-content: space-between; align-items: center; padding: 8px 12px; background: var(--bs); border-bottom: 1px solid var(--bd); }
.op-title { font-size: 12px; font-weight: 600; color: var(--td); }
.op-count { font-size: 11px; color: var(--tl); font-weight: 400; }
.op-all   { display: flex; align-items: center; gap: 4px; font-size: 11px; color: var(--tm); cursor: pointer; }
.op-all input { cursor: pointer; }
.op-city-tag { font-size: 10px; padding: 1px 6px; background: rgba(22,119,255,0.1); color: #1677ff; border: 1px solid rgba(22,119,255,0.25); border-radius: 10px; }
.op-scroll { flex: 1; overflow-y: auto; padding: 2px 0; }
.op-scroll::-webkit-scrollbar { width: 3px; }
.op-scroll::-webkit-scrollbar-thumb { background: #c8daf0; border-radius: 2px; }
.op-item { display: flex; align-items: center; gap: 5px; padding: 5px 12px; cursor: pointer; transition: background .12s; user-select: none; }
.op-item:hover  { background: var(--bs); }
.op-focused     { background: #e6f4ff !important; }
.op-item input  { flex: none; cursor: pointer; }
.op-name { flex: 1; font-size: 11px; color: var(--c1); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.op-name:hover { text-decoration: underline; }
.op-cov  { flex: none; font-size: 10px; color: var(--tl); width: 24px; text-align: right; }
.op-bdg  { flex: none; font-size: 9px; padding: 1px 4px; border-radius: 2px; }
.bdg-g   { background: #f6ffed; color: #52c41a; border: 1px solid #b7eb8f; }
.bdg-b   { background: #e6f4ff; color: var(--c1); border: 1px solid #91caff; }
.op-empty { padding: 16px; text-align: center; font-size: 12px; color: #c0c8d8; }
</style>
