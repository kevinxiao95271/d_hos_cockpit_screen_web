<template>
  <div class="ds-main">
    <!-- ═══ HEADER ═══ -->
    <header class="hd">
      <div class="hd-left">
        <span class="hd-icon">&#x2B21;</span>
        <span class="hd-title">浙江省质控工作大屏驾驶舱</span>
      </div>
      <nav class="hd-nav">
        <span class="nav-tab active">综合总览</span>
        <span class="nav-tab" @click="goTo('/ds/cockpit')">质控分布</span>
        <span class="nav-tab" @click="goTo('/ds/qcb')">三级质控网络</span>
      </nav>
      <div class="hd-right">
        <span class="hd-clock">{{ clock }}</span>
      </div>
    </header>

    <!-- ═══ HEADLINE STATS ═══ -->
    <div class="headline">
      <div class="hl-item" v-for="s in headlineStats" :key="s.id">
        <div class="hl-num" :style="{ color: s.color }">
          <span class="hl-val">{{ s.value }}</span>
          <span class="hl-unit">{{ s.unit }}</span>
        </div>
        <div class="hl-label">{{ s.label }}</div>
        <div v-if="s.sub" class="hl-sub">{{ s.sub }}</div>
      </div>
    </div>

    <!-- ═══ BODY ═══ -->
    <div v-if="initErr" class="err-mask">
      <p>{{ initErr }}</p>
      <button class="err-btn" @click="init">重新加载</button>
    </div>

    <div v-else class="body">
      <!-- ─── LEFT COLUMN ─── -->
      <div class="col col-left">
        <div class="panel task-panel">
          <div class="ph">
            <span class="ph-dec"></span>
            <span class="ph-title">任务概况</span>
          </div>
          <div class="task-list">
            <div
              v-for="t in tasks"
              :key="t.taskId"
              class="task-item"
              :class="{ active: selectedTask?.taskId === t.taskId }"
              @click="selectTask(t)"
            >
              <div class="ti-row1">
                <span class="ti-name">{{ t.taskName }}</span>
              </div>
              <div class="ti-row2">
                <span class="ti-meta">{{ t.statYear }} 年{{ t.statQuarter ? ' Q' + t.statQuarter : '度' }}任务</span>
                <span
                  v-if="taskStatsMap[t.taskId]"
                  class="ti-rate"
                >
                  通过率 {{ taskStatsMap[t.taskId].passRatePct }}%
                </span>
              </div>
              <div v-if="taskStatsMap[t.taskId]" class="ti-bar-wrap">
                <div
                  class="ti-bar"
                  :style="{ width: taskStatsMap[t.taskId].passRatePct + '%' }"
                ></div>
              </div>
            </div>
          </div>
        </div>

        <div class="panel pie-panel">
          <div class="ph">
            <span class="ph-dec"></span>
            <span class="ph-title">上报状态分布</span>
            <span class="ph-sub">{{ selectedTask?.taskName || '—' }}</span>
          </div>
          <div ref="pieRef" class="chart-canvas"></div>
        </div>

        <div class="panel trend-panel">
          <div class="ph">
            <span class="ph-dec"></span>
            <span class="ph-title">各期工作量对比</span>
            <span class="ph-sub">会议 &middot; 培训 &middot; 调研 &middot; 指导 &middot; 竞赛 &middot; 发表</span>
          </div>
          <div ref="trendRef" class="chart-canvas"></div>
        </div>
      </div>

      <!-- ─── CENTER COLUMN ─── -->
      <div class="col col-center">
        <div class="panel map-panel">
          <div class="ph">
            <span class="ph-dec"></span>
            <span class="ph-title">质控中心覆盖地图</span>
            <span class="ph-sub">点击城市查看详情</span>
          </div>
          <div v-if="mapLoading" class="map-loading">
            <div class="spin"></div>
            <span>地图加载中&hellip;</span>
          </div>
          <div v-else ref="mapRef" class="map-canvas"></div>
          <div class="map-drill-btn" @click="goTo('/ds/cockpit')">
            &#9654; 进入质控中心分布专题
          </div>
        </div>

        <div class="panel city-bar-panel">
          <div class="ph">
            <span class="ph-dec"></span>
            <span class="ph-title">城市区县覆盖率</span>
          </div>
          <div ref="cityBarRef" class="chart-canvas"></div>
        </div>
      </div>

      <!-- ─── RIGHT COLUMN ─── -->
      <div class="col col-right">
        <div class="panel rank-panel">
          <div class="ph">
            <span class="ph-dec"></span>
            <span class="ph-title">机构覆盖排行</span>
            <span class="ph-sub">按覆盖区县数</span>
          </div>
          <div class="rank-list">
            <div
              v-for="(org, i) in rankedOrgs"
              :key="org.orgId"
              class="rank-item"
            >
              <span class="ri-no" :class="i < 3 ? 'ri-top' : ''">{{ i + 1 }}</span>
              <div class="ri-info">
                <div class="ri-name">{{ org.orgName }}</div>
                <div class="ri-bar-wrap">
                  <div
                    class="ri-bar"
                    :style="{ width: (org.countyCoveredCount / 90 * 100).toFixed(0) + '%', background: rankBarColor(i) }"
                  ></div>
                </div>
              </div>
              <div class="ri-nums">
                <span class="ri-city">{{ org.cityCoveredCount }}市</span>
                <span class="ri-county">{{ org.countyCoveredCount }}县</span>
              </div>
            </div>
          </div>
        </div>

        <div class="panel activity-panel">
          <div class="ph">
            <span class="ph-dec"></span>
            <span class="ph-title">近期上报动态</span>
            <span class="ph-badge-pending">待接入</span>
          </div>
          <div class="activity-placeholder">
            <div class="ap-icon">&#x23F3;</div>
            <div class="ap-text">后端接口开发中</div>
            <div class="ap-hint">GET /ds/recent?limit=15</div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted, nextTick } from 'vue'
import { useRouter } from 'vue-router'
import * as echarts from 'echarts'
import { fetchRegions, fetchTasks, fetchOrgs, fetchProvince, fetchStatSummary, fetchStatTrend } from '@/api/ds.js'

// ─── ECharts geo registration ────────────────────────────────────────
let geoRegistered = false
async function ensureGeo() {
  if (geoRegistered) return
  const r = await fetch('/geo/330000_full.json')
  const geo = await r.json()
  echarts.registerMap('zhejiang', geo)
  geoRegistered = true
}

// ─── State ────────────────────────────────────────────────────────────
const router = useRouter()
const clock = ref('')
const initErr = ref('')

const tasks        = ref([])
const orgs         = ref([])
const provinceData = ref(null)
const regions      = ref(null)
const selectedTask = ref(null)
const statSummary  = ref(null)
const statTrend    = ref(null)
const mapLoading   = ref(true)

const mapRef     = ref(null)
const pieRef     = ref(null)
const trendRef   = ref(null)
const cityBarRef = ref(null)

let mapInst     = null
let pieInst     = null
let trendInst   = null
let cityBarInst = null
let clockTimer  = null

// ─── Clock ───────────────────────────────────────────────────────────
function tickClock() {
  const now = new Date()
  const pad = n => String(n).padStart(2, '0')
  clock.value = `${now.getFullYear()}-${pad(now.getMonth()+1)}-${pad(now.getDate())}  ${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`
}

// ─── Computed ─────────────────────────────────────────────────────────
const passedOrgs = computed(() => orgs.value.filter(o => o.submitStatus === 2))
const submittedOrgs = computed(() => orgs.value.filter(o => o.submitStatus >= 1))

const taskStatsMap = computed(() => {
  const map = {}
  if (selectedTask.value) {
    const passedCount    = passedOrgs.value.length
    const submittedCount = submittedOrgs.value.length
    const total          = orgs.value.length || 1
    map[selectedTask.value.taskId] = {
      passRatePct: Math.round(passedCount / total * 100),
      submitRatePct: Math.round(submittedCount / total * 100),
    }
  }
  return map
})

const rankedOrgs = computed(() =>
  [...orgs.value]
    .sort((a, b) => (b.countyCoveredCount - a.countyCoveredCount) || (b.cityCoveredCount - a.cityCoveredCount))
    .slice(0, 10)
)

const headlineStats = computed(() => {
  const s = statSummary.value
  return [
    { id: 1, value: s?.meetingCount     ?? '—', unit: '场', sub: s ? s.meetingAttendeeTotal     + ' 人次' : '', label: '学术会议', color: '#00d4ff' },
    { id: 2, value: s?.trainingCount    ?? '—', unit: '场', sub: s ? s.trainingAttendeeTotal    + ' 人次' : '', label: '专业培训', color: '#00e59b' },
    { id: 3, value: s?.surveyCount      ?? '—', unit: '次', sub: '', label: '调研走访', color: '#1677ff' },
    { id: 4, value: s?.guidanceCount    ?? '—', unit: '次', sub: '', label: '质控指导', color: '#fa8c16' },
    { id: 5, value: s?.competitionCount ?? '—', unit: '次', sub: '', label: '技能竞赛', color: '#a855f7' },
    { id: 6, value: s?.publicationCount ?? '—', unit: '篇', sub: '', label: '发表论文', color: '#ff7875' },
  ]
})

// ─── Helpers ─────────────────────────────────────────────────────────
function goTo(path) { router.push(path) }

function rankBarColor(i) {
  if (i === 0) return 'linear-gradient(90deg,#ff7700,#ffb300)'
  if (i === 1) return 'linear-gradient(90deg,#aaa,#ddd)'
  if (i === 2) return 'linear-gradient(90deg,#c84b11,#e67e22)'
  return 'linear-gradient(90deg,#1677ff,#00d4ff)'
}

// ─── Chart builders ──────────────────────────────────────────────────
function buildMapOption(pd) {
  if (!pd || !regions.value) return null
  const cityRateMap = {}
  ;(pd.cities || []).forEach(c => { cityRateMap[c.cityName] = c })

  const mapData = regions.value.cities.map(city => {
    const d = cityRateMap[city.cityName] || {}
    return {
      name: city.cityName,
      value: d.orgCoveredCount ?? 0,
      extra: d,
    }
  })
  const maxVal = Math.max(...mapData.map(d => d.value || 0), 1)

  return {
    backgroundColor: 'transparent',
    tooltip: {
      trigger: 'item', confine: true,
      backgroundColor: 'rgba(0,15,40,0.95)',
      borderColor: 'rgba(0,200,255,0.4)',
      textStyle: { color: '#cce8ff', fontSize: 12 },
      formatter(p) {
        const d = p.data?.extra || {}
        const rate = d.countyQcRate != null ? (d.countyQcRate * 100).toFixed(1) + '%' : '—'
        return `<b>${p.name}</b><br/>覆盖区县: ${d.countyQcCount ?? '—'}<br/>覆盖机构: ${d.orgCoveredCount ?? '—'}<br/>区县覆盖率: ${rate}`
      },
    },
    visualMap: {
      type: 'continuous', min: 0, max: maxVal,
      show: true, left: 8, bottom: 30,
      orient: 'vertical', itemWidth: 8, itemHeight: 60,
      text: ['多', '少'],
      textStyle: { color: 'rgba(160,210,255,0.7)', fontSize: 10 },
      inRange: { color: ['#0a2a5e', '#00d4ff'] },
    },
    series: [{
      type: 'map',
      map: 'zhejiang', roam: true,
      data: mapData,
      label: { show: true, fontSize: 10, color: 'rgba(180,220,255,0.85)' },
      emphasis: {
        label: { color: '#fff', fontWeight: 700 },
        itemStyle: { areaColor: 'rgba(0,200,255,0.55)', shadowColor: 'rgba(0,200,255,0.4)', shadowBlur: 12 },
      },
      itemStyle: {
        borderColor: 'rgba(0,200,255,0.35)', borderWidth: 1,
        areaColor: 'rgba(0,50,110,0.75)',
      },
      selectedMode: false,
    }],
  }
}

function buildPieOption(orgList) {
  const passed   = orgList.filter(o => o.submitStatus === 2).length
  const submitted = orgList.filter(o => o.submitStatus === 1).length
  const pending  = orgList.filter(o => !o.submitStatus || o.submitStatus === 0).length
  const rejected = orgList.filter(o => o.submitStatus === 3).length

  return {
    backgroundColor: 'transparent',
    tooltip: {
      trigger: 'item',
      backgroundColor: 'rgba(0,15,40,0.95)',
      borderColor: 'rgba(0,200,255,0.3)',
      textStyle: { color: '#cce8ff', fontSize: 12 },
      formatter: '{b}: {c} 家 ({d}%)',
    },
    legend: {
      orient: 'vertical', right: 4, top: 'center',
      textStyle: { color: 'rgba(160,210,255,0.8)', fontSize: 11 },
      icon: 'circle', itemWidth: 8, itemHeight: 8,
    },
    series: [{
      type: 'pie',
      radius: ['42%', '68%'],
      center: ['38%', '50%'],
      data: [
        { value: passed,    name: '已通过', itemStyle: { color: '#00e59b' } },
        { value: submitted, name: '待审核', itemStyle: { color: '#1677ff' } },
        { value: rejected,  name: '已驳回', itemStyle: { color: '#ff4d4f' } },
        { value: pending,   name: '未提交', itemStyle: { color: 'rgba(100,150,200,0.4)' } },
      ].filter(d => d.value > 0),
      label: { show: false },
      itemStyle: { borderRadius: 4, borderColor: 'rgba(0,10,25,0.6)', borderWidth: 2 },
      emphasis: { scale: true, scaleSize: 8 },
    }],
  }
}

function buildTrendOption(trendData) {
  const METRICS = [
    { key: 'meetingCount',     name: '会议' },
    { key: 'trainingCount',    name: '培训' },
    { key: 'surveyCount',      name: '调研' },
    { key: 'guidanceCount',    name: '指导' },
    { key: 'competitionCount', name: '竞赛' },
    { key: 'publicationCount', name: '发表' },
  ]
  const xData   = METRICS.map(m => m.name)
  const periods = trendData?.periods || []

  const periodColors = [
    'rgba(22,119,255,0.55)',
    { type: 'linear', x: 0, y: 0, x2: 0, y2: 1, colorStops: [{ offset: 0, color: '#00d4ff' }, { offset: 1, color: '#1677ff' }] },
  ]

  const series = periods.map((p, i) => ({
    name: p.label || (p.statYear + (p.statQuarter ? ' Q' + p.statQuarter : '')),
    type: 'bar', barGap: '15%', barMaxWidth: 16,
    data: METRICS.map(m => p[m.key] ?? 0),
    itemStyle: {
      color: periodColors[i] ?? periodColors[1],
      borderRadius: [2, 2, 0, 0],
    },
    label: {
      show: true, position: 'top', fontSize: 9,
      color: 'rgba(180,220,255,0.75)',
      formatter: params => params.value > 0 ? params.value : '',
    },
  }))

  return {
    backgroundColor: 'transparent',
    grid: { top: 28, right: 8, bottom: 22, left: 8, containLabel: true },
    legend: {
      top: 2, right: 4,
      textStyle: { color: 'rgba(140,200,255,0.7)', fontSize: 10 },
      icon: 'roundRect', itemWidth: 10, itemHeight: 5,
    },
    tooltip: {
      trigger: 'axis', axisPointer: { type: 'shadow' },
      backgroundColor: 'rgba(0,15,40,0.95)',
      borderColor: 'rgba(0,200,255,0.3)',
      textStyle: { color: '#cce8ff', fontSize: 11 },
    },
    xAxis: {
      type: 'category', data: xData,
      axisLabel: { color: 'rgba(160,210,255,0.8)', fontSize: 10 },
      axisLine: { lineStyle: { color: 'rgba(0,200,255,0.2)' } },
      axisTick: { show: false },
    },
    yAxis: {
      type: 'value', minInterval: 1,
      axisLabel: { color: 'rgba(120,170,230,0.6)', fontSize: 9 },
      splitLine: { lineStyle: { color: 'rgba(0,200,255,0.08)', type: 'dashed' } },
      axisLine: { show: false }, axisTick: { show: false },
    },
    series: series.length ? series : [{
      name: '暂无数据', type: 'bar', data: [0,0,0,0,0,0],
      itemStyle: { color: 'rgba(100,150,200,0.2)' },
    }],
  }
}

function buildCityBarOption(pd) {
  if (!pd?.cities || !regions.value) return null
  const cityMap = {}
  pd.cities.forEach(c => { cityMap[c.cityName] = c })

  const items = regions.value.cities
    .map(city => ({
      name: city.cityName.replace('市', ''),
      rate: cityMap[city.cityName]?.countyQcRate ?? 0,
      covered: cityMap[city.cityName]?.countyQcCount ?? 0,
      total: cityMap[city.cityName]?.countyTotal ?? 0,
    }))
    .sort((a, b) => b.rate - a.rate)

  return {
    backgroundColor: 'transparent',
    grid: { top: 6, right: 52, bottom: 4, left: 4, containLabel: true },
    tooltip: {
      trigger: 'axis', axisPointer: { type: 'none' },
      backgroundColor: 'rgba(0,15,40,0.95)',
      borderColor: 'rgba(0,200,255,0.3)',
      textStyle: { color: '#cce8ff', fontSize: 11 },
      formatter(p) {
        const d = items.find(x => x.name === p[0].name) || {}
        return `${p[0].name}<br/>覆盖率 ${(p[0].value*100).toFixed(1)}%<br/>已覆盖 ${d.covered}/${d.total} 个区县`
      },
    },
    xAxis: {
      type: 'value', min: 0, max: 1,
      axisLabel: { formatter: v => (v * 100).toFixed(0) + '%', fontSize: 9, color: 'rgba(120,170,230,0.6)' },
      splitLine: { lineStyle: { color: 'rgba(0,200,255,0.08)', type: 'dashed' } },
      axisLine: { show: false }, axisTick: { show: false },
    },
    yAxis: {
      type: 'category', data: items.map(i => i.name),
      axisLabel: { fontSize: 10, color: 'rgba(160,210,255,0.8)' },
      axisLine: { lineStyle: { color: 'rgba(0,200,255,0.15)' } },
      axisTick: { show: false },
    },
    series: [{
      type: 'bar',
      data: items.map(i => ({
        value: i.rate,
        itemStyle: {
          color: {
            type: 'linear', x: 0, y: 0, x2: 1, y2: 0,
            colorStops: [{ offset: 0, color: '#0d4fbd' }, { offset: 1, color: '#00d4ff' }],
          },
          borderRadius: [0, 3, 3, 0],
        },
      })),
      barMaxWidth: 10,
      label: {
        show: true, position: 'right',
        formatter: p => (p.value * 100).toFixed(0) + '%',
        fontSize: 9, color: 'rgba(150,200,255,0.75)',
      },
    }],
  }
}

// ─── Resize / Init ──────────────────────────────────────────────────
function resizeAll() {
  ;[mapInst, pieInst, trendInst, cityBarInst].forEach(c => c?.resize())
}

function afterPaint() {
  return new Promise(resolve => {
    nextTick(() => requestAnimationFrame(resolve))
  })
}

function safeInit(el, inst, option) {
  if (!el || !option) return inst
  const w = el.clientWidth
  const h = el.clientHeight
  if (!w || !h) {
    console.warn('[DsMain] skip chart init &ndash; DOM size is 0', el)
    return inst
  }
  if (inst) inst.dispose()
  const c = echarts.init(el, null, { renderer: 'canvas' })
  c.setOption(option)
  return c
}

function initAllCharts() {
  mapInst     = safeInit(mapRef.value,     mapInst,     buildMapOption(provinceData.value))
  pieInst     = safeInit(pieRef.value,     pieInst,     buildPieOption(orgs.value))
  trendInst   = safeInit(trendRef.value,   trendInst,   buildTrendOption(statTrend.value))
  cityBarInst = safeInit(cityBarRef.value, cityBarInst, buildCityBarOption(provinceData.value))
}

async function selectTask(task) {
  if (selectedTask.value?.taskId === task.taskId) return
  selectedTask.value = task

  try {
    const [orgData, pd, summaryData] = await Promise.all([
      fetchOrgs(task.taskId),
      fetchProvince(task.taskId),
      fetchStatSummary(task.taskId).catch(() => null),
    ])
    orgs.value         = Array.isArray(orgData) ? orgData : (orgData?.list || [])
    provinceData.value = pd
    statSummary.value  = summaryData

    await afterPaint()

    const updateOrInit = (inst, el, option) => {
      if (inst && option) { inst.setOption(option, true); return inst }
      return safeInit(el, inst, option)
    }
    mapInst     = updateOrInit(mapInst,     mapRef.value,     buildMapOption(pd))
    pieInst     = updateOrInit(pieInst,     pieRef.value,     buildPieOption(orgs.value))
    cityBarInst = updateOrInit(cityBarInst, cityBarRef.value, buildCityBarOption(pd))
  } catch (e) {
    console.error('[DsMain] selectTask error', e)
  }
}

async function init() {
  initErr.value  = ''
  mapLoading.value = true
  try {
    await ensureGeo()
    const [regData, taskData, trendData] = await Promise.all([
      fetchRegions(),
      fetchTasks(),
      fetchStatTrend().catch(() => null),
    ])
    regions.value  = regData
    tasks.value    = Array.isArray(taskData) ? taskData : (taskData?.list || [])
    statTrend.value = trendData

    const firstTask = tasks.value[0]
    if (firstTask) {
      selectedTask.value = firstTask
      const [orgData, pd, summaryData] = await Promise.all([
        fetchOrgs(firstTask.taskId),
        fetchProvince(firstTask.taskId),
        fetchStatSummary(firstTask.taskId).catch(() => null),
      ])
      orgs.value         = Array.isArray(orgData) ? orgData : (orgData?.list || [])
      provinceData.value = pd
      statSummary.value  = summaryData
    }

    mapLoading.value = false
    await afterPaint()
    initAllCharts()
  } catch (e) {
    console.error('[DsMain] init error', e)
    initErr.value    = `加载失败：${e.message}`
    mapLoading.value = false
  }
}

onMounted(() => {
  tickClock()
  clockTimer = setInterval(tickClock, 1000)
  window.addEventListener('resize', resizeAll)
  init()
})

onUnmounted(() => {
  clearInterval(clockTimer)
  window.removeEventListener('resize', resizeAll)
  ;[mapInst, pieInst, trendInst, cityBarInst].forEach(c => c?.dispose())
})
</script>

<style scoped>
.ds-main {
  --bg:      #040e1e;
  --bg2:     #061428;
  --panel:   rgba(4, 18, 42, 0.88);
  --border:  rgba(0, 170, 255, 0.18);
  --cyan:    #00d4ff;
  --blue:    #1677ff;
  --green:   #00e59b;
  --gold:    #fa8c16;
  --text1:   rgba(220, 240, 255, 0.92);
  --text2:   rgba(150, 200, 255, 0.65);
  --text3:   rgba(90, 140, 200, 0.45);
  --glow:    rgba(0, 190, 255, 0.07);

  width: 100vw; height: 100vh;
  background: var(--bg);
  color: var(--text1);
  display: flex; flex-direction: column;
  overflow: hidden;
  font-family: 'PingFang SC', 'Microsoft YaHei', 'Helvetica Neue', sans-serif;
  user-select: none;
}

.hd {
  flex-shrink: 0; height: 52px;
  display: flex; align-items: center; padding: 0 20px;
  background: linear-gradient(180deg, rgba(0,40,100,0.6) 0%, rgba(0,20,55,0.4) 100%);
  border-bottom: 1px solid rgba(0,200,255,0.15);
  position: relative; z-index: 10;
}
.hd::after {
  content: ''; position: absolute; bottom: 0; left: 0; right: 0; height: 1px;
  background: linear-gradient(90deg, transparent 0%, rgba(0,200,255,0.45) 50%, transparent 100%);
}
.hd-left { display: flex; align-items: center; gap: 10px; flex: 1; }
.hd-icon { font-size: 22px; color: var(--cyan); text-shadow: 0 0 12px var(--cyan); }
.hd-title { font-size: 18px; font-weight: 700; letter-spacing: 2px; color: var(--text1); text-shadow: 0 0 16px rgba(0,200,255,0.4); }
.hd-nav { display: flex; gap: 4px; }
.nav-tab {
  padding: 5px 18px; font-size: 13px; color: var(--text2);
  border: 1px solid transparent; border-radius: 2px; cursor: pointer; transition: all 0.2s;
}
.nav-tab:hover { color: var(--cyan); border-color: rgba(0,200,255,0.25); }
.nav-tab.active { color: var(--cyan); border-color: rgba(0,200,255,0.35); background: rgba(0,200,255,0.07); text-shadow: 0 0 8px rgba(0,200,255,0.4); }
.hd-right { flex: 1; text-align: right; }
.hd-clock { font-size: 13px; color: var(--text2); letter-spacing: 1px; font-variant-numeric: tabular-nums; }

.headline {
  flex-shrink: 0; height: 84px;
  display: flex; align-items: center; justify-content: center; gap: 0;
  background: linear-gradient(180deg, rgba(0,20,55,0.35) 0%, rgba(0,10,30,0.2) 100%);
  border-bottom: 1px solid rgba(0,200,255,0.1); padding: 0 32px;
}
.hl-item { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; position: relative; }
.hl-item + .hl-item::before {
  content: ''; position: absolute; left: 0; top: 15%; bottom: 15%; width: 1px;
  background: linear-gradient(180deg, transparent, rgba(0,200,255,0.25), transparent);
}
.hl-num { font-size: 32px; font-weight: 800; line-height: 1; letter-spacing: -0.5px; display: flex; align-items: baseline; gap: 3px; }
.hl-val { filter: drop-shadow(0 0 8px currentColor); }
.hl-unit { font-size: 14px; font-weight: 400; color: var(--text2); }
.hl-label { font-size: 11px; color: var(--text2); margin-top: 5px; letter-spacing: 0.5px; }
.hl-sub   { font-size: 10px; color: var(--text3); margin-top: 2px; }

.body { flex: 1; display: flex; gap: 8px; padding: 8px; overflow: hidden; min-height: 0; }
.err-mask { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 16px; color: var(--text2); font-size: 14px; }
.err-btn { padding: 6px 20px; border: 1px solid var(--cyan); background: rgba(0,200,255,0.1); color: var(--cyan); border-radius: 3px; cursor: pointer; font-size: 13px; }
.err-btn:hover { background: rgba(0,200,255,0.2); }

.col { display: flex; flex-direction: column; gap: 8px; min-height: 0; }
.col-left  { width: 25%; flex-shrink: 0; }
.col-center { flex: 1; min-width: 0; }
.col-right { width: 24%; flex-shrink: 0; }

.panel {
  background: var(--panel); border: 1px solid var(--border); border-radius: 3px;
  box-shadow: 0 0 24px var(--glow), inset 0 0 16px rgba(0,80,180,0.03);
  display: flex; flex-direction: column; overflow: hidden; position: relative; min-height: 0;
}
.panel::before, .panel::after {
  content: ''; position: absolute; width: 10px; height: 10px;
  border-color: var(--cyan); border-style: solid; opacity: 0.5; pointer-events: none; z-index: 2;
}
.panel::before { top: 0; left: 0; border-width: 1px 0 0 1px; }
.panel::after  { bottom: 0; right: 0; border-width: 0 1px 1px 0; }

.ph {
  flex-shrink: 0; display: flex; align-items: center; gap: 8px;
  padding: 7px 12px 7px 10px; border-bottom: 1px solid rgba(0,200,255,0.1);
  background: rgba(0,100,200,0.05);
}
.ph-dec { width: 3px; height: 13px; background: linear-gradient(180deg, var(--cyan), rgba(0,200,255,0)); border-radius: 2px; box-shadow: 0 0 6px var(--cyan); }
.ph-title { font-size: 12px; font-weight: 600; color: var(--text1); letter-spacing: 0.5px; flex: 1; }
.ph-sub   { font-size: 10px; color: var(--text3); }
.ph-badge-pending { font-size: 9px; padding: 2px 5px; border: 1px solid rgba(250,140,22,0.5); color: #fa8c16; border-radius: 2px; letter-spacing: 0.5px; }

.task-panel { flex: 0 0 auto; max-height: 240px; }
.pie-panel  { flex: 1; min-height: 0; }
.trend-panel { flex: 1; min-height: 0; }

.task-list { overflow-y: auto; padding: 4px 6px; flex: 1; }
.task-list::-webkit-scrollbar { width: 3px; }
.task-list::-webkit-scrollbar-thumb { background: rgba(0,200,255,0.2); border-radius: 2px; }
.task-item { padding: 8px 8px; border-bottom: 1px solid rgba(0,200,255,0.07); cursor: pointer; transition: background 0.15s; border-radius: 2px; }
.task-item:hover { background: rgba(0,200,255,0.06); }
.task-item.active { background: rgba(0,200,255,0.08); border-left: 2px solid var(--cyan); }
.ti-row1 { display: flex; align-items: center; justify-content: space-between; gap: 6px; }
.ti-name { font-size: 11px; color: var(--text1); flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ti-row2 { display: flex; justify-content: space-between; margin-top: 3px; }
.ti-meta { font-size: 10px; color: var(--text3); }
.ti-rate { font-size: 10px; color: var(--cyan); }
.ti-bar-wrap { height: 2px; background: rgba(0,200,255,0.1); border-radius: 1px; margin-top: 5px; }
.ti-bar { height: 100%; background: linear-gradient(90deg, #1677ff, #00d4ff); border-radius: 1px; transition: width 0.6s ease; }

.chart-canvas { flex: 1; min-height: 0; min-width: 0; }
.map-canvas   { flex: 1; min-height: 0; min-width: 0; }

.map-panel      { flex: 1; min-height: 0; position: relative; }
.city-bar-panel { flex: 0 0 168px; }

.map-loading { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 10px; color: var(--text2); font-size: 12px; }
.spin { width: 24px; height: 24px; border: 2px solid rgba(0,200,255,0.15); border-top-color: var(--cyan); border-radius: 50%; animation: spin 0.8s linear infinite; }
@keyframes spin { to { transform: rotate(360deg); } }

.map-drill-btn {
  flex-shrink: 0; text-align: center; padding: 7px 0; font-size: 11px; color: var(--cyan);
  cursor: pointer; border-top: 1px solid rgba(0,200,255,0.12); background: rgba(0,200,255,0.04);
  letter-spacing: 0.5px; transition: background 0.15s, color 0.15s;
}
.map-drill-btn:hover { background: rgba(0,200,255,0.1); }

.rank-panel    { flex: 1; min-height: 0; }
.activity-panel { flex: 0 0 180px; }

.rank-list { overflow-y: auto; padding: 4px 8px; flex: 1; }
.rank-list::-webkit-scrollbar { width: 3px; }
.rank-list::-webkit-scrollbar-thumb { background: rgba(0,200,255,0.2); border-radius: 2px; }
.rank-item { display: flex; align-items: center; gap: 8px; padding: 6px 0; border-bottom: 1px solid rgba(0,200,255,0.06); }
.ri-no { flex-shrink: 0; width: 18px; height: 18px; display: flex; align-items: center; justify-content: center; font-size: 10px; font-weight: 700; background: rgba(0,100,180,0.25); border-radius: 2px; color: var(--text2); }
.ri-no.ri-top { background: rgba(250,140,22,0.2); color: #fa8c16; }
.ri-info { flex: 1; min-width: 0; }
.ri-name { font-size: 11px; color: var(--text1); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ri-bar-wrap { height: 3px; background: rgba(0,100,180,0.2); border-radius: 2px; margin-top: 4px; }
.ri-bar { height: 100%; border-radius: 2px; transition: width 0.8s ease; }
.ri-nums { flex-shrink: 0; text-align: right; }
.ri-city   { display: block; font-size: 10px; color: var(--cyan); }
.ri-county { display: block; font-size: 10px; color: var(--text2); margin-top: 1px; }

.activity-placeholder { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px; }
.ap-icon { font-size: 22px; }
.ap-text { font-size: 12px; color: var(--text2); }
.ap-hint { font-size: 10px; color: var(--text3); letter-spacing: 0.3px; }
</style>
